import { recordMassNotice } from "./schedule-notices";
import { assignmentUnavailable, massAvailabilityInclude, type AssignmentAvailability } from "./mass-availability";
import { Prisma } from "@prisma/client";
import { canEditRota } from "./rota-state";
import { positionLabel } from "./role-label";

export class AssignmentValidationError extends Error {
  constructor(message: string, readonly serviceId?: string) { super(message); }
}

export function assignmentEligibility(
  profile: AssignmentAvailability & { status: string; qualifications: readonly { roleId: string }[] },
  mass: { id: string; startsAt: Date; cancelledAt: Date | null },
  role: { id: string; isActive: boolean },
) {
  if (mass.cancelledAt) return "MASS_CANCELLED";
  if (profile.status !== "ACTIVE") return "SERVER_INACTIVE";
  if (!role.isActive || !profile.qualifications.some(({ roleId }) => roleId === role.id)) return "UNQUALIFIED";
  if (assignmentUnavailable(profile, mass.id, mass.startsAt)) return "UNAVAILABLE";
  return null;
}

export async function savePositionAssignment(tx: Prisma.TransactionClient, slotId: string, profileId: string, actorId: string, replacedSlots = [slotId]) {
  const position = await tx.positionSlot.findUnique({ where: { id: slotId }, select: { serviceId: true } });
  if (!position) throw new AssignmentValidationError("This position no longer exists. Refresh the page.");
  // Serialize changes for a Mass so simultaneous submissions cannot give one server two positions.
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "Service" WHERE id = ${position.serviceId} FOR UPDATE`);
  const slot = await tx.positionSlot.findUnique({ where: { id: slotId }, include: { requirement: { include: { role: true } }, assignment: true, service: { select: { id: true, startsAt: true, cancelledAt: true, rota: { select: { state: true } } } } } });
  if (!slot) throw new AssignmentValidationError("This position no longer exists. Refresh the page.");
  if (!canEditRota(slot.service.rota.state)) throw new AssignmentValidationError("This rota is closed and cannot be edited.", slot.serviceId);
  if (slot.state === "CANCELLED") throw new AssignmentValidationError("This position has been removed from the Mass. Refresh and choose another position.", slot.serviceId);
  // Serialize bookings for one person across Masses sharing a start time.
  await tx.$queryRaw`SELECT id FROM "ServerProfile" WHERE id = ${profileId} FOR UPDATE`;
  const profile = await tx.serverProfile.findUnique({ where: { id: profileId }, include: { qualifications: true, ...massAvailabilityInclude(slot.serviceId) } });
  if (!profile) throw new AssignmentValidationError("This server is no longer active. Choose another server.", slot.serviceId);
  const issue = assignmentEligibility(profile, slot.service, slot.requirement.role);
  if (issue === "SERVER_INACTIVE") throw new AssignmentValidationError("This server is no longer active. Choose another server.", slot.serviceId);
  if (issue === "UNQUALIFIED") throw new AssignmentValidationError("This server is not qualified for this role. Review their qualifications or choose another server.", slot.serviceId);
  if (issue === "UNAVAILABLE") throw new AssignmentValidationError("This server is unavailable for this Mass. Choose another server.", slot.serviceId);
  if (issue === "MASS_CANCELLED") throw new AssignmentValidationError("This Mass has been cancelled.", slot.serviceId);
  const duplicate = await tx.assignment.findFirst({
    where: { profileId, slotId: { notIn: replacedSlots }, slot: { state: "ASSIGNED", service: { startsAt: slot.service.startsAt, cancelledAt: null, rota: { state: { notIn: ["CANCELLED", "REPLACED"] } } } } },
    include: { slot: { include: { requirement: { include: { role: true } } } } },
  });
  if (duplicate) {
    if (duplicate.slot.serviceId !== slot.serviceId) throw new AssignmentValidationError("This server is already assigned to another Mass at the same time.", slot.serviceId);
    const positionName = positionLabel(duplicate.slot);
    throw new AssignmentValidationError(`${profile.firstName} ${profile.lastName} is already assigned as ${positionName} at this Mass. Choose another server, or clear that assignment first.`, slot.serviceId);
  }
  await tx.scheduleNotice.updateMany({ where: { eventKey: { startsWith: "cover/" + slot.id + "/" }, withdrawnAt: null }, data: { withdrawnAt: new Date() } });
  await tx.positionSlot.update({ where: { id: slot.id }, data: { state: "ASSIGNED" } });
  const assignment = await tx.assignment.upsert({ where: { slotId }, update: { profileId, assignedById: actorId }, create: { slotId, profileId, assignedById: actorId } });
  // Filling a position permanently closes earlier withdrawal Undo opportunities for it.
  await tx.assignmentWithdrawal.updateMany({ where: { slotId: slot.id, closedAt: null }, data: { closedAt: new Date() } });
  if (slot.assignment?.profileId !== profileId) await recordMassNotice(tx, slot.serviceId, "assignment", {
    profileIds: slot.assignment ? [slot.assignment.profileId, profileId] : [profileId],
  });
  return { assignment, slotHadAssignment: Boolean(slot.assignment), previousProfileId: slot.assignment?.profileId, serviceId: slot.serviceId };
}

export async function clearPositionAssignment(tx: Prisma.TransactionClient, slotId: string, actorId: string) {
  const assignment = await tx.assignment.findUnique({ where: { slotId }, include: { slot: { select: { serviceId: true } } } });
  if (!assignment) return;
  await recordMassNotice(tx, assignment.slot.serviceId, "assignment", { profileIds: [assignment.profileId] });
  await tx.assignment.delete({ where: { id: assignment.id } });
  await tx.positionSlot.update({ where: { id: slotId }, data: { state: "OPEN" } });
  await tx.auditEvent.create({ data: {
    actorId, entityType: "Assignment", entityId: assignment.id, action: "delete",
    summary: "Cleared server assignment from position slot",
  } });
}
