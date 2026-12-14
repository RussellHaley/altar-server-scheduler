import { quietForReminder, reminderLeadMs } from "./reminder-policy";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { recordMassNotice } from "./schedule-notices";

export async function queueDueReminders(now = new Date()) {
  if (quietForReminder(now)) return;
  const until = new Date(+now + reminderLeadMs());
  // One reminder per current Mass time and household, including late assignments.
  const due = await prisma.$queryRaw<{ serviceId: string; accountId: string }[]>(Prisma.sql`
    SELECT DISTINCT s.id AS "serviceId", u.id AS "accountId"
    FROM "Service" s JOIN "Rota" r ON r.id = s."rotaId"
    JOIN "PositionSlot" slot ON slot."serviceId" = s.id
    JOIN "Assignment" a ON a."slotId" = slot.id JOIN "ServerProfile" p ON p.id = a."profileId"
    JOIN "UserAccount" u ON u.id = CASE WHEN p.kind = 'MINOR' THEN p."managerId" ELSE p."accountId" END
    WHERE s."cancelledAt" IS NULL AND r.state = 'PUBLISHED' AND slot.state = 'ASSIGNED'
      AND s."startsAt" > ${now} AND s."startsAt" <= ${until} AND u."servingReminders" AND u."disabledAt" IS NULL
      AND NOT EXISTS (SELECT 1 FROM "ScheduleNotice" e JOIN "HouseholdNotice" h ON h."eventId" = e.id
        WHERE e."serviceId" = s.id AND e.kind = 'reminder' AND e."startsAt" = s."startsAt" AND e."withdrawnAt" IS NULL AND h."withheldAt" IS NULL AND h."accountId" = u.id)
    ORDER BY s.id, u.id LIMIT 100`);
  for (const row of due) await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Service" WHERE id = ${row.serviceId} FOR UPDATE`;
    const service = await tx.service.findFirst({ where: { id: row.serviceId, startsAt: { gt: now, lte: until }, cancelledAt: null, rota: { state: "PUBLISHED" } } });
    if (!service || await tx.householdNotice.count({ where: { accountId: row.accountId, withheldAt: null, event: { serviceId: row.serviceId, kind: "reminder", withdrawnAt: null, startsAt: service.startsAt } } })) return;
    const profiles = await tx.serverProfile.findMany({ where: { OR: [{ kind: "ADULT", accountId: row.accountId }, { kind: "MINOR", managerId: row.accountId }],
      assignments: { some: { slot: { serviceId: row.serviceId, state: "ASSIGNED" } } } }, select: { id: true } });
    if (profiles.length) await recordMassNotice(tx, service.id, "reminder", { profileIds: profiles.map(p => p.id) });
  });
}
