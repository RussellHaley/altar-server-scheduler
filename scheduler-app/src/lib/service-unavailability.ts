import { Prisma } from "@prisma/client";
import { withdrawalOptions } from "./assignment-withdrawal";
import { AssignmentValidationError, savePositionAssignment } from "./assignment-management";

export async function confirmMassUnavailability(tx: Prisma.TransactionClient, actorId: string, profileId: string, serviceId: string, assignmentId: string, replacement: { profileId?: string; agreed?: boolean } = {}) {
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "Service" WHERE id = ${serviceId} FOR UPDATE`);
  const options = await withdrawalOptions(tx, actorId, serviceId, profileId);
  if (!options.assignmentId || options.assignmentId !== assignmentId) throw new AssignmentValidationError("This assignment has changed. Close the dialog and refresh your schedule.", serviceId);
  if (replacement.profileId && (!replacement.agreed || !options.replacements?.some((candidate) => candidate.id === replacement.profileId))) {
    throw new AssignmentValidationError("Choose a qualified, available replacement and confirm that they have agreed to serve.", serviceId);
  }
  await setServiceUnavailability(tx, actorId, profileId, serviceId, true);
  if (!replacement.profileId) return;
  const assignment = await tx.assignment.findUniqueOrThrow({ where: { id: assignmentId } });
  await savePositionAssignment(tx, assignment.slotId, replacement.profileId, actorId);
  await tx.auditEvent.create({ data: { actorId, entityType: "Assignment", entityId: assignmentId, action: "unavailable-replace", summary: "Assigned agreed replacement for an unavailable household server", metadata: { serviceId, profileId, replacementProfileId: replacement.profileId, slotId: assignment.slotId } } });
}

export async function setServiceUnavailability(tx: Prisma.TransactionClient, actorId: string, profileId: string, serviceId: string, unavailable: boolean) {
  const profile = await tx.serverProfile.findFirst({ where: { id: profileId, OR: [{ kind: "ADULT", accountId: actorId }, { kind: "MINOR", managerId: actorId }] } });
  if (!profile) throw new Error("You can only manage availability for your own household.");
  // Serialize toggles and assignment changes against the same Mass.
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "Service" WHERE id = ${serviceId} FOR UPDATE`);
  const service = await tx.service.findFirst({ where: { id: serviceId, cancelledAt: null, rota: { state: "PUBLISHED" } } });
  if (!service) throw new Error("This Mass is no longer published. Refresh your schedule.");
  if (unavailable && service.startsAt < new Date()) throw new Error("This Mass has already started. Refresh your schedule.");
  const existing = await tx.serviceUnavailability.findUnique({ where: { profileId_serviceId: { profileId, serviceId } } });
  if (unavailable === Boolean(existing)) return;
  const record = unavailable
    ? await tx.serviceUnavailability.create({ data: { profileId, serviceId, createdById: actorId } })
    : await tx.serviceUnavailability.delete({ where: { id: existing!.id } });
  await tx.auditEvent.create({ data: { actorId, entityType: "ServiceUnavailability", entityId: record.id, action: unavailable ? "create" : "delete", summary: unavailable ? "Marked unavailable for one Mass" : "Removed Mass-only unavailability", metadata: { serviceId, profileId } } });
}
