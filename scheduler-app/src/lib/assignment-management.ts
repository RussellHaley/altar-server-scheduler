import { massAvailability, massAvailabilityInclude } from "./mass-availability";
import { Prisma } from "@prisma/client";
import { positionLabel } from "./role-label";

export class AssignmentValidationError extends Error {
  constructor(message: string, readonly serviceId?: string) { super(message); }
}

export async function savePositionAssignment(tx: Prisma.TransactionClient, slotId: string, profileId: string, actorId: string) {
  const position = await tx.positionSlot.findUnique({ where: { id: slotId }, select: { serviceId: true } });
  if (!position) throw new AssignmentValidationError("This position no longer exists. Refresh the page.");
  // Serialize changes for a Mass so simultaneous submissions cannot give one server two positions.
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "Service" WHERE id = ${position.serviceId} FOR UPDATE`);
  const slot = await tx.positionSlot.findUnique({ where: { id: slotId }, include: { requirement: true, assignment: true, service: { select: { startsAt: true } } } });
  if (!slot) throw new AssignmentValidationError("This position no longer exists. Refresh the page.");
  if (slot.state === "CANCELLED") throw new AssignmentValidationError("This position has been removed from the Mass. Refresh and choose another position.", slot.serviceId);
  const profile = await tx.serverProfile.findUnique({ where: { id: profileId }, include: { qualifications: true, ...massAvailabilityInclude(slot.serviceId) } });
  if (!profile || profile.status !== "ACTIVE") throw new AssignmentValidationError("This server is no longer active. Choose another server.", slot.serviceId);
  if (!profile.qualifications.some((qualification) => qualification.roleId === slot.requirement.roleId)) throw new AssignmentValidationError("This server is not qualified for this role. Review their qualifications or choose another server.", slot.serviceId);
  if (massAvailability(profile, slot.serviceId, slot.service.startsAt).unavailable) throw new AssignmentValidationError(`${profile.firstName} ${profile.lastName} is unavailable for this Mass. Choose another server.`, slot.serviceId);
  const duplicate = await tx.assignment.findFirst({ where: { profileId, slot: { serviceId: slot.serviceId }, slotId: { not: slot.id } }, include: { slot: { include: { requirement: { include: { role: true } } } } } });
  if (duplicate) {
    const positionName = positionLabel(duplicate.slot);
    throw new AssignmentValidationError(`${profile.firstName} ${profile.lastName} is already assigned as ${positionName} at this Mass. Choose another server, or clear that assignment first.`, slot.serviceId);
  }
  await tx.positionSlot.update({ where: { id: slot.id }, data: { state: "ASSIGNED" } });
  const assignment = await tx.assignment.upsert({ where: { slotId }, update: { profileId, assignedById: actorId }, create: { slotId, profileId, assignedById: actorId } });
  // Filling a position permanently closes earlier withdrawal Undo opportunities for it.
  await tx.assignmentWithdrawal.updateMany({ where: { slotId: slot.id, closedAt: null }, data: { closedAt: new Date() } });
  return { assignment, slotHadAssignment: Boolean(slot.assignment), previousProfileId: slot.assignment?.profileId, serviceId: slot.serviceId };
}

export async function clearPositionAssignment(tx: Prisma.TransactionClient, slotId: string, actorId: string) {
  const assignment = await tx.assignment.findUnique({ where: { slotId } });
  if (!assignment) return;
  await tx.assignment.delete({ where: { id: assignment.id } });
  await tx.positionSlot.update({ where: { id: slotId }, data: { state: "OPEN" } });
  await tx.auditEvent.create({ data: {
    actorId, entityType: "Assignment", entityId: assignment.id, action: "delete",
    summary: "Cleared server assignment from position slot",
  } });
}
