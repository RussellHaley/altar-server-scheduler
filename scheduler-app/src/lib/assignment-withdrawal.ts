import { recordMassNotice } from "./schedule-notices";
import { Prisma } from "@prisma/client";
import { AssignmentValidationError, savePositionAssignment } from "./assignment-management";
import { assignmentUnavailable, massAvailabilityInclude } from "./mass-availability";
import { massDate, massTime } from "./parish-time";
import { positionLabel } from "./role-label";
import { profileDisplayName } from "./household";

export type WithdrawalOptions = { message: string; name?: string; when?: string; role?: string; assignmentId?: string; replacements?: { id: string; name: string }[] };
export async function withdrawalOptions(db: Prisma.TransactionClient, accountId: string | undefined, serviceId: string, householdProfileId?: string): Promise<WithdrawalOptions> {
  if (!accountId) return { message: "Sign in to manage your assignment." };
  const profile: Prisma.ServerProfileWhereInput = householdProfileId
    ? { id: householdProfileId, OR: [{ accountId, kind: "ADULT" }, { managerId: accountId, kind: "MINOR" }] }
    : { accountId, kind: "ADULT" };
  const assignment = await db.assignment.findFirst({ where: { profile, slot: { serviceId, state: "ASSIGNED", service: { cancelledAt: null, rota: { state: "PUBLISHED" } } } }, include: { slot: { include: { service: true, requirement: { include: { role: true } } } } } });
  if (!assignment) return { message: "You are no longer assigned to this published Mass. Refresh your calendar." };
  if (assignment.slot.service.startsAt <= new Date()) return { message: "This Mass has already started. Contact the scheduler to correct an assignment." };
  const candidates = await db.serverProfile.findMany({
    where: { id: { not: assignment.profileId }, status: "ACTIVE", qualifications: { some: { roleId: assignment.slot.requirement.roleId, role: { isActive: true } } }, assignments: { none: { slot: { state: "ASSIGNED", service: { startsAt: assignment.slot.service.startsAt, cancelledAt: null, rota: { state: { notIn: ["CANCELLED", "REPLACED"] } } } } } } },
    include: massAvailabilityInclude(serviceId), orderBy: [{ firstName: "asc" }, { lastName: "asc" }, { id: "asc" }],
  });
  const replacements = candidates.filter((profile) => !assignmentUnavailable(profile, serviceId, assignment.slot.service.startsAt)).map((profile) => ({ id: profile.id, name: profileDisplayName(profile) }));
  return { message: "Are you sure you want to remove your assignment for this Mass? If someone has agreed to cover your role, you can assign them as your replacement.", name: assignment.slot.service.name, when: `${massDate(assignment.slot.service.startsAt)} · ${massTime(assignment.slot.service.startsAt)}`, role: positionLabel(assignment.slot), assignmentId: assignment.id, replacements };
}

export async function withdrawAssignment(tx: Prisma.TransactionClient, accountId: string, serviceId: string, assignmentId: string, replacement: { profileId?: string; agreed?: boolean } = {}) {
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "Service" WHERE id = ${serviceId} FOR UPDATE`);
  const options = await withdrawalOptions(tx, accountId, serviceId);
  if (options.assignmentId !== assignmentId) throw new AssignmentValidationError(options.assignmentId ? "Your assignment changed. Close this dialog and review your current role." : options.message, serviceId);
  const assignment = await tx.assignment.findUniqueOrThrow({ where: { id: assignmentId } });
  await recordMassNotice(tx, serviceId, "withdrawal", { admins: true, profileIds: [assignment.profileId] });
  if (replacement.profileId) {
    if (!replacement.agreed) throw new AssignmentValidationError("Confirm that your replacement has agreed to serve.", serviceId);
    const candidate = options.replacements?.find((profile) => profile.id === replacement.profileId);
    if (!candidate) throw new AssignmentValidationError("That replacement is no longer eligible or available. Refresh the replacement list and choose again.", serviceId);
    await savePositionAssignment(tx, assignment.slotId, candidate.id, accountId);
    await tx.auditEvent.create({ data: { actorId: accountId, entityType: "Assignment", entityId: assignmentId, action: "withdraw-replace", summary: `Withdrew from ${options.role}; assigned agreed replacement`, metadata: { serviceId, profileId: assignment.profileId, replacementProfileId: candidate.id, slotId: assignment.slotId } } });
    return { serviceId, profileId: assignment.profileId, replacementProfileId: candidate.id, replacementName: candidate.name };
  }
  await tx.assignment.delete({ where: { id: assignmentId } });
  await tx.positionSlot.update({ where: { id: assignment.slotId }, data: { state: "OPEN" } });
  await tx.assignmentWithdrawal.create({ data: { profileId: assignment.profileId, slotId: assignment.slotId } });
  await tx.auditEvent.create({ data: { actorId: accountId, entityType: "Assignment", entityId: assignmentId, action: "withdraw", summary: `Withdrew from ${options.role}`, metadata: { serviceId, profileId: assignment.profileId, slotId: assignment.slotId } } });
  return { serviceId, profileId: assignment.profileId, replacementProfileId: undefined, replacementName: undefined };
}

export async function withdrawalUndoAvailable(db: Prisma.TransactionClient, accountId: string | undefined, withdrawalId: string) {
  if (!accountId) return false;
  return Boolean(await db.assignmentWithdrawal.findFirst({ where: { id: withdrawalId, closedAt: null, profile: { accountId, kind: "ADULT" }, slot: { state: "OPEN", assignment: null, service: { cancelledAt: null, startsAt: { gt: new Date() }, rota: { state: "PUBLISHED" } } } }, select: { id: true } }));
}

export async function undoWithdrawal(tx: Prisma.TransactionClient, accountId: string, withdrawalId: string) {
  const original = await tx.assignmentWithdrawal.findFirst({ where: { id: withdrawalId, profile: { accountId, kind: "ADULT" } }, include: { slot: true } });
  if (!original) throw new AssignmentValidationError("This withdrawal is not available for your account.");
  const serviceId = original.slot.serviceId;
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "Service" WHERE id = ${serviceId} FOR UPDATE`);
  if (!await withdrawalUndoAvailable(tx, accountId, withdrawalId)) throw new AssignmentValidationError("Undo is no longer available. The position has been filled or the Mass has changed.", serviceId);
  const restored = await savePositionAssignment(tx, original.slotId, original.profileId, accountId);
  await tx.auditEvent.create({ data: { actorId: accountId, entityType: "Assignment", entityId: restored.assignment.id, action: "undo-withdrawal", summary: "Restored own withdrawn assignment", metadata: { serviceId, profileId: original.profileId, slotId: original.slotId, withdrawalId } } });
  return { serviceId, profileId: original.profileId };
}
