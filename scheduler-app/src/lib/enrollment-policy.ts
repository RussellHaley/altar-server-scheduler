export const invitationValidityDays = 14;

export function invitationStatus(invitation: { usedAt: Date | null; cancelledAt: Date | null; expiresAt: Date }, now = new Date()) {
  if (invitation.usedAt) return "Used";
  if (invitation.cancelledAt) return "Cancelled";
  return invitation.expiresAt > now ? "Pending" : "Expired";
}
