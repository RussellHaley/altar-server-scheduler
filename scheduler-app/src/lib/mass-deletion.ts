import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { recordCancellationNotice } from "./schedule-notices";
import { lockMass } from "./service-management";

const massDeletionInput = z.object({
  serviceId: z.string().min(1),
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  confirmation: z.union([z.literal(""), z.literal("delete")]),
});

export const massDeletionCounts = { select: { unavailabilities: true } } satisfies Prisma.ServiceCountOutputTypeDefaultArgs;
export const massDeletionSlotCounts = { select: { withdrawals: true } } satisfies Prisma.PositionSlotCountOutputTypeDefaultArgs;

type MassSnapshot = {
  id: string;
  name: string;
  startsAt: Date;
  cancelledAt: Date | null;
  templateId: string | null;
  liturgicalColor: string | null;
  cottaStyle: string | null;
  rota: { state: string; updatedAt: Date };
  _count: { unavailabilities: number };
  slots: { id: string; state: string; assignment: { id: string; profileId: string } | null; _count: { withdrawals: number } }[];
};

export function massDeletionDetails(mass: MassSnapshot) {
  const published = mass.rota.state === "PUBLISHED";
  const assignmentCount = mass.slots.filter((slot) => slot.assignment).length;
  const availabilityCount = mass._count.unavailabilities;
  const withdrawalCount = mass.slots.reduce((count, slot) => count + slot._count.withdrawals, 0);
  // Include assignee identities so a replacement cannot pass a stale count check.
  const slots = mass.slots.map(({ id, state, assignment, _count }) =>
    [id, state, assignment?.id, assignment?.profileId, _count.withdrawals]).sort();
  const revision = createHash("sha256").update(JSON.stringify([
    mass.id, mass.name, mass.startsAt, mass.cancelledAt, mass.templateId, mass.liturgicalColor, mass.cottaStyle,
    mass.rota.state, mass.rota.updatedAt, availabilityCount, slots,
  ])).digest("hex");
  return { published, assignmentCount, availabilityCount, withdrawalCount, revision,
    typedConfirmation: published || assignmentCount + availabilityCount + withdrawalCount > 0 };
}

export async function deleteMassRecord(tx: Prisma.TransactionClient, actorId: string, input: unknown) {
  const data = massDeletionInput.parse(input);
  await lockMass(tx, data.serviceId);
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "PositionSlot" WHERE "serviceId" = ${data.serviceId} ORDER BY id FOR UPDATE`);
  await tx.$queryRaw(Prisma.sql`
    SELECT a.id FROM "Assignment" a
    JOIN "PositionSlot" p ON p.id = a."slotId"
    WHERE p."serviceId" = ${data.serviceId} ORDER BY a.id FOR UPDATE OF a
  `);
  const mass = await tx.service.findUniqueOrThrow({ where: { id: data.serviceId }, include: {
    rota: { select: { state: true, updatedAt: true } },
    _count: massDeletionCounts,
    slots: { select: { id: true, state: true, assignment: { select: { id: true, profileId: true } }, _count: massDeletionSlotCounts } },
  } });
  if (mass.cancelledAt) throw new Error("This Mass has been cancelled and is kept for reference.");
  const { revision, assignmentCount, availabilityCount, withdrawalCount, typedConfirmation } = massDeletionDetails(mass);
  if (data.revision !== revision) throw new Error("This Mass or its related records changed. Refresh the details and review them before deleting.");
  if (typedConfirmation && data.confirmation !== "delete") throw new Error("Type delete to confirm permanent deletion.");

  if (mass.rota.state === "PUBLISHED" && mass.startsAt > new Date() && assignmentCount > 0) {
    // Capture the affected households before cascading deletion removes their assignments.
    await recordCancellationNotice(tx, mass);
  }
  await tx.service.delete({ where: { id: mass.id } });
  await tx.auditEvent.create({ data: {
    actorId, entityType: "Service", entityId: mass.id, action: "delete",
    summary: "Permanently deleted a Mass",
    metadata: { name: mass.name, rotaId: mass.rotaId, startsAt: mass.startsAt.toISOString(), rotaState: mass.rota.state, assignmentCount, availabilityCount, withdrawalCount },
  } });
  return { serviceId: mass.id, rotaId: mass.rotaId, startsAt: mass.startsAt };
}
