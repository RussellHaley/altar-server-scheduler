import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { z } from "zod";
import QRCode from "qrcode";
import { prisma } from "./prisma";
import { inputLimits } from "./input-limits";
import { dateSchema } from "./monthly-schedule";
import { createEnrollmentToken, hashEnrollmentToken, isInvitationUsable } from "./enrollment";
import { completeEnrollment } from "./enrollment-management";
import { createDeviceSession } from "./device-access";

export const accountInvitationCode = /^[A-Za-z0-9_-]{43}$/u;
export const accountInvitationMinutes = 15;
export const newProfileFields = z.object({
  firstName: z.string().trim().min(1).max(inputLimits.profileName),
  lastName: z.string().trim().min(1).max(inputLimits.profileName),
  dateOfBirth: dateSchema,
});

function invitationKey() {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Configure the scheduler authentication secret before issuing an invitation.");
  return createHmac("sha256", secret).update("scheduler enrollment link encryption v1").digest();
}

export function newInvitationCredential(email: string) {
  const token = createEnrollmentToken();
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", invitationKey(), nonce);
  cipher.setAAD(Buffer.from(email));
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return {
    tokenHash: hashEnrollmentToken(token),
    encryptedToken: Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]).toString("base64url"),
    expiresAt: new Date(Date.now() + accountInvitationMinutes * 60000),
  };
}

export async function invitationPresentation(invitation: { email: string; encryptedToken: string | null }) {
  if (!invitation.encryptedToken) throw new Error("Reissue this invitation to create a shareable link.");
  const payload = Buffer.from(invitation.encryptedToken, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", invitationKey(), payload.subarray(0, 12));
  decipher.setAAD(Buffer.from(invitation.email));
  decipher.setAuthTag(payload.subarray(12, 28));
  const token = Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]).toString("utf8");
  const url = new URL("/access", process.env.AUTH_URL ?? process.env.NEXTAUTH_URL);
  url.hash = token;
  return { url: url.href, qr: await QRCode.toDataURL(url.href) };
}

export async function redeemAccountInvitation(token: string, browserHash?: string) {
  if (!accountInvitationCode.test(token)) return null;
  return prisma.$transaction(async tx => {
    const key = hashEnrollmentToken(token);
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "EnrollmentInvitation" WHERE "tokenHash" = ${key} FOR UPDATE`;
    if (!rows.length) return null;
    const invitation = await tx.enrollmentInvitation.findUniqueOrThrow({ where: { id: rows[0].id } });
    if (!invitation.displayName || !invitation.encryptedToken || !isInvitationUsable(invitation)) return null;
    if (await tx.userAccount.count({ where: { email: invitation.email } })) return null;
    const account = await tx.userAccount.create({ data: {
      email: invitation.email, displayName: invitation.displayName, phonePrimary: invitation.phone,
    } });
    if (invitation.newProfile) {
      const { dateOfBirth, ...names } = newProfileFields.parse(invitation.newProfile);
      const profile = await tx.serverProfile.create({ data: { ...names, kind: "ADULT", dateOfBirth: new Date(dateOfBirth + "T00:00:00Z") } });
      await tx.enrollmentInvitation.update({ where: { id: invitation.id }, data: { targetProfileId: profile.id } });
      await tx.auditEvent.create({ data: { actorId: invitation.createdById, entityType: "ServerProfile", entityId: profile.id, action: "create", summary: "Created adult server through enrollment" } });
    }
    await completeEnrollment(tx, invitation.id, account.id);
    const device = await createDeviceSession(tx, account.id, browserHash);
    return { device, account };
  });
}
