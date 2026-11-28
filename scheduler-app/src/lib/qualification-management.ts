import type { Prisma } from "@prisma/client";

export class QualificationValidationError extends Error {}

export async function setQualification(tx: Prisma.TransactionClient, actorId: string, data: { profileId: string; roleId: string; enabled: boolean; expected: boolean }) {
  // Serialize qualification changes for a profile so stale screens cannot overwrite newer decisions.
  const profiles = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "ServerProfile" WHERE id = ${data.profileId} FOR UPDATE`;
  if (!profiles.length) throw new QualificationValidationError("Server profile no longer exists. Refresh the page.");
  const role = await tx.role.findUnique({ where: { id: data.roleId } });
  if (!role) throw new QualificationValidationError("Qualification no longer exists. Refresh the page.");
  if (data.enabled && !role.isActive) throw new QualificationValidationError("This qualification is inactive and cannot be granted.");
  const current = await tx.roleQualification.findUnique({ where: { profileId_roleId: { profileId: data.profileId, roleId: data.roleId } } });
  if (Boolean(current) !== data.expected) throw new QualificationValidationError("This qualification changed elsewhere. Refresh the page before trying again.");
  if (Boolean(current) === data.enabled) return;
  const record = data.enabled
    ? await tx.roleQualification.create({ data: { profileId: data.profileId, roleId: data.roleId, grantedById: actorId } })
    : await tx.roleQualification.delete({ where: { id: current!.id } });
  await tx.auditEvent.create({ data: { actorId, entityType: "RoleQualification", entityId: record.id, action: data.enabled ? "grant" : "revoke", summary: `${data.enabled ? "Granted" : "Revoked"} ${role.name} qualification`, metadata: { profileId: data.profileId, roleId: data.roleId } } });
}
