import { recordCancellationNotice } from "./schedule-notices";
import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { massDate, massTime } from "./parish-time";
import { canEditRota } from "./rota-state";
import { lockMass } from "./service-management";

export const cancellationSlots = {
  id: true,
  assignment: { select: { id: true, profileId: true, profile: { select: { firstName: true, lastName: true } } } },
} satisfies Prisma.PositionSlotSelect;

type Mass = Pick<Prisma.ServiceGetPayload<{}>, "id" | "name" | "startsAt" | "cancelledAt" | "rotaId" | "templateId"> & {
  slots: Prisma.PositionSlotGetPayload<{ select: typeof cancellationSlots }>[];
};

export function cancellationPreview(mass: Mass, state: string) {
  if (!canEditRota(state) || mass.cancelledAt || mass.startsAt <= new Date()) return;
  const assignments = mass.slots.flatMap(({ id, assignment }) => assignment ? [{
    slot: id, assignment: assignment.id, profile: assignment.profileId,
    name: `${assignment.profile.firstName} ${assignment.profile.lastName}`,
  }] : []).sort((a, b) => a.slot.localeCompare(b.slot));
  const revision = createHash("sha256").update(JSON.stringify([
    mass.id, mass.rotaId, state, mass.name, mass.startsAt, mass.templateId, assignments,
  ])).digest("hex");
  return {
    id: mass.id, revision, name: mass.name, published: state === "PUBLISHED",
    when: `${massDate(mass.startsAt)} at ${massTime(mass.startsAt)}`,
    assignees: assignments.map(({ name }) => name).sort(),
  };
}

export type CancellationPreview = NonNullable<ReturnType<typeof cancellationPreview>>;

export async function cancelReviewedMass(tx: Prisma.TransactionClient, actorId: string, id: string, revision: string) {
  await lockMass(tx, id);
  await tx.$queryRaw`SELECT id FROM "PositionSlot" WHERE "serviceId" = ${id} ORDER BY id FOR UPDATE`;
  await tx.$queryRaw`SELECT a.id FROM "Assignment" a JOIN "PositionSlot" p ON p.id = a."slotId" WHERE p."serviceId" = ${id} ORDER BY a.id FOR UPDATE OF a`;
  const mass = await tx.service.findUniqueOrThrow({ where: { id }, include: {
    rota: { select: { state: true } }, slots: { select: cancellationSlots },
  } });
  const preview = cancellationPreview(mass, mass.rota.state);
  if (!preview || preview.revision !== revision) {
    throw new Error("The Mass, rota or assignments changed, or the Mass has started. Refresh and review before cancelling.");
  }
  await recordMassCancellation(tx, actorId, mass);
  return mass.rotaId;
}

export async function recordMassCancellation(tx: Prisma.TransactionClient, actorId: string, mass: Pick<Mass, "id" | "rotaId" | "name" | "startsAt">) {
  const now = new Date();
  const changed = await tx.service.updateMany({ where: { id: mass.id, cancelledAt: null, startsAt: { gt: now } }, data: { cancelledAt: now } });
  if (!changed.count) throw new Error("This Mass can no longer be cancelled.");
  await recordCancellationNotice(tx, mass);
  await tx.assignmentWithdrawal.updateMany({ where: { slot: { serviceId: mass.id }, closedAt: null }, data: { closedAt: now } });
  await tx.auditEvent.create({ data: {
    actorId, entityType: "Service", entityId: mass.id, action: "cancel",
    summary: `Cancelled ${mass.name} on ${massDate(mass.startsAt)} at ${massTime(mass.startsAt)}`,
    metadata: { rotaId: mass.rotaId },
  } });
}
