import type { Prisma } from "@prisma/client";
import { parishTimeZone } from "./parish-time";

export async function lastServedDates(db: Prisma.TransactionClient, now: Date) {
  // Publication controls parish visibility, not whether an administrator's past assignment is history.
  // Exclude both Mass-only and whole-day unavailability using each Mass's parish-local date.
  const rows = await db.$queryRaw<{ profileId: string; startsAt: Date }[]>`
    SELECT a."profileId", MAX(s."startsAt") AS "startsAt"
    FROM "Assignment" a
    JOIN "PositionSlot" p ON p.id = a."slotId"
    JOIN "Service" s ON s.id = p."serviceId"
    JOIN "Rota" r ON r.id = s."rotaId"
    WHERE s."cancelledAt" IS NULL AND p.state = 'ASSIGNED' AND s."startsAt" <= ${now}
      AND r.state NOT IN ('CANCELLED', 'REPLACED')
      AND NOT EXISTS (
        SELECT 1 FROM "ServiceUnavailability" u
        WHERE u."serviceId" = s.id AND u."profileId" = a."profileId"
      )
      AND NOT EXISTS (
        SELECT 1 FROM "AvailabilityOverride" o
        WHERE o."profileId" = a."profileId" AND o."isAvailable" = false
          AND o."startsAt"::date <= (s."startsAt" AT TIME ZONE 'UTC' AT TIME ZONE ${parishTimeZone})::date
          AND o."endsAt"::date >= (s."startsAt" AT TIME ZONE 'UTC' AT TIME ZONE ${parishTimeZone})::date
      )
    GROUP BY a."profileId"
  `;
  return new Map(rows.map((row) => [row.profileId, row.startsAt]));
}
