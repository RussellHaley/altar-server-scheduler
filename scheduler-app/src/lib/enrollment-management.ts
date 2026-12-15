import type { Prisma } from "@prisma/client";
import { isInvitationUsable } from "./enrollment";

export async function cancelInvitation(tx: Prisma.TransactionClient, actorId: string, invitationId: string) {
  const invitation = await tx.enrollmentInvitation.findUnique({ where: { id: invitationId } });
  if (!invitation) throw new Error("This invitation no longer exists. Refresh the page.");
  if (invitation.usedAt) throw new Error("This invitation has already been used and cannot be cancelled.");
  if (invitation.cancelledAt) return;
  // Acceptance and cancellation compete on one conditional write; only the winning operation is audited.
  const changed = await tx.enrollmentInvitation.updateMany({ where: { id: invitationId, usedAt: null, cancelledAt: null }, data: { cancelledAt: new Date(), encryptedToken: null } });
  if (!changed.count) throw new Error("This invitation changed while it was being cancelled. Refresh the page.");
  await tx.auditEvent.create({ data: { actorId, entityType: "EnrollmentInvitation", entityId: invitationId, action: "cancel", summary: `Cancelled invitation for ${invitation.email}` } });
}

// Run inside the account-creation transaction so a failed link cannot consume an invitation.
export async function completeEnrollment(tx: Prisma.TransactionClient, invitationId: string, accountId: string) {
  const invitation = await tx.enrollmentInvitation.findUnique({ where: { id: invitationId } });
  const account = await tx.userAccount.findUniqueOrThrow({ where: { id: accountId } });
  if (!invitation || !isInvitationUsable(invitation)) throw new Error("This invitation is no longer available.");
  if (invitation.email.toLowerCase() !== account.email.toLowerCase()) throw new Error("This invitation belongs to a different email address.");
  const accepted = await tx.enrollmentInvitation.updateMany({
    where: { id: invitation.id, usedAt: null, cancelledAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date(), usedById: accountId, encryptedToken: null },
  });
  if (!accepted.count) throw new Error("This invitation is no longer available.");
  if (invitation.targetProfileId) {
    const current = await tx.serverProfile.findUnique({ where: { accountId } });
    if (current && current.id !== invitation.targetProfileId) throw new Error("This account already has a different server profile. Contact your scheduler.");
    const linked = await tx.serverProfile.updateMany({ where: { id: invitation.targetProfileId, kind: "ADULT", OR: [{ accountId: null }, { accountId }] }, data: { accountId } });
    if (!linked.count) throw new Error("This server profile is already linked to another account. Contact your scheduler.");
    await tx.auditEvent.create({ data: { actorId: accountId, entityType: "ServerProfile", entityId: invitation.targetProfileId, action: "account-link", summary: "Linked server profile when invitation was accepted" } });
  }
  await tx.auditEvent.create({ data: { actorId: accountId, entityType: "EnrollmentInvitation", entityId: invitation.id, action: "accept", summary: `Accepted enrollment invitation for ${account.email}` } });
}
