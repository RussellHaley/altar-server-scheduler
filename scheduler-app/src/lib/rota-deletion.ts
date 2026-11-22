import { Prisma } from "@prisma/client";
import { z } from "zod";
import { canDeleteRota } from "./rota-state";

export const rotaDeletionSchema = z.object({
  rotaId: z.string().min(1),
  updatedAt: z.iso.datetime(),
  massCount: z.coerce.number().int().nonnegative(),
  assignmentCount: z.coerce.number().int().nonnegative(),
  confirmation: z.literal("delete", { error: "Type delete to confirm permanent deletion." }),
});

export async function deleteRotaRecord(tx: Prisma.TransactionClient, actorId: string, input: unknown) {
  const data = rotaDeletionSchema.parse(input);
  // Lock the rota before its Masses, matching assignment edits' per-Mass serialization.
  // The rota lock also prevents a new Mass from being inserted during confirmation checks.
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "Rota" WHERE id = ${data.rotaId} FOR UPDATE`);
  const rota = await tx.rota.findUnique({ where: { id: data.rotaId } });
  if (!rota) throw new Error("This rota no longer exists. Refresh the page.");
  if (!canDeleteRota(rota.state)) throw new Error("This rota cannot be deleted.");
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "Service" WHERE "rotaId" = ${rota.id} ORDER BY id FOR UPDATE`);
  await tx.$queryRaw(Prisma.sql`SELECT p.id FROM "PositionSlot" p JOIN "Service" s ON s.id = p."serviceId" WHERE s."rotaId" = ${rota.id} ORDER BY p.id FOR UPDATE OF p`);
  await tx.$queryRaw(Prisma.sql`SELECT a.id FROM "Assignment" a JOIN "PositionSlot" p ON p.id = a."slotId" JOIN "Service" s ON s.id = p."serviceId" WHERE s."rotaId" = ${rota.id} ORDER BY a.id FOR UPDATE OF a`);
  const [massCount, assignmentCount] = await Promise.all([
    tx.service.count({ where: { rotaId: rota.id } }),
    tx.assignment.count({ where: { slot: { service: { rotaId: rota.id } } } }),
  ]);
  if (rota.updatedAt.toISOString() !== data.updatedAt || massCount !== data.massCount || assignmentCount !== data.assignmentCount) {
    throw new Error("This rota or its assignments have changed. Refresh the details and review them before deleting.");
  }
  await tx.rota.delete({ where: { id: rota.id } });
  await tx.auditEvent.create({ data: {
    actorId, entityType: "Rota", entityId: rota.id, action: "delete",
    summary: `Deleted rota ${rota.name}, ${massCount} Mass${massCount === 1 ? "" : "es"} and ${assignmentCount} serving assignment${assignmentCount === 1 ? "" : "s"}`,
    metadata: { name: rota.name, previousState: rota.state, massCount, assignmentCount, previousPublishedAt: rota.publishedAt?.toISOString() ?? null },
  } });
  return { rotaId: rota.id };
}
