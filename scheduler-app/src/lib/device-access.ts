import { randomBytes, randomInt } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { hashEnrollmentToken as hash } from "./enrollment";
import { prisma } from "./prisma";

const lifetime = 15 * 60_000;
export const sessionLifetime = 30 * 86400_000;
export const newSecret = () => randomBytes(20).toString("base64url");
type Purpose = "invite" | "invited-email" | "email" | "verify" | "pair" | "child";
type Db = Prisma.TransactionClient;

export async function lockAccount(tx: Db, id: string) {
  await tx.$queryRaw`SELECT id FROM "UserAccount" WHERE id = ${id} FOR UPDATE`;
}

export async function createDeviceSession(tx: Db, accountId: string, browserHash?: string, id?: string, childProfileId?: string | null) {
  await lockAccount(tx, accountId);
  const owner = await tx.userAccount.findFirst({ where: { id: accountId, disabledAt: null }, select: { id: true } });
  if (!owner) throw new Error("Account unavailable");
  if (browserHash) await tx.deviceSession.updateMany({ where: { accountId, browserHash }, data: { browserHash: null } });
  return tx.deviceSession.create({ data: { id, accountId, childProfileId, browserHash, expiresAt: new Date(Date.now() + sessionLifetime) } });
}

export async function issueGrant(accountId: string, purpose: Purpose, issuerId?: string, childProfileId?: string) {
  return prisma.$transaction(async tx => {
    await lockAccount(tx, accountId);
    const account = await tx.userAccount.findFirst({ where: { id: accountId, disabledAt: null } });
    if (!account || (purpose === "email" && account.email !== account.verifiedEmail)) return;
    if (issuerId && !await tx.deviceSession.count({ where: { id: issuerId, accountId, childProfileId: null, expiresAt: { gt: new Date() } } })) return;
    if ((purpose === "pair" || purpose === "child" || purpose === "verify") && !issuerId) return;
    if (purpose === "child" && (!childProfileId || !await tx.serverProfile.count({ where: { id: childProfileId, kind: "MINOR", managerId: accountId, status: "ACTIVE" } }))) return;
    const recent = await tx.signInGrant.count({ where: { accountId, purpose, createdAt: { gt: new Date(Date.now() - lifetime) } } });
    if (recent >= 5) return;
    const secret = newSecret();
    const grant = await tx.signInGrant.create({ data: { accountId, purpose, issuerId, childProfileId, tokenHash: hash(secret),
      email: account.email, expiresAt: new Date(Date.now() + lifetime) } });
    return { secret, id: grant.id, email: account.email };
  });
}

export async function claimPairing(token: string) {
  const secret = newSecret();
  const code = randomInt(100000, 1000000).toString();
  const result = await prisma.signInGrant.updateMany({ where: { tokenHash: hash(token), purpose: { in: ["pair", "child"] },
    expiresAt: { gt: new Date() }, claimHash: null }, data: { claimHash: hash(secret), approvalHash: hash(code) } });
  return result.count ? { secret, code } : null;
}

export async function approvePairing(issuerId: string, grantId: string, code: string) {
  const where = { id: grantId, issuerId, expiresAt: { gt: new Date() }, attempts: { lt: 5 }, approvedAt: null, purpose: { in: ["pair", "child"] } };
  return prisma.$transaction(async tx => {
    const ok = await tx.signInGrant.updateMany({ where: { ...where, approvalHash: hash(code) }, data: { approvedAt: new Date() } });
    if (!ok.count) await tx.signInGrant.updateMany({ where, data: { attempts: { increment: 1 } } });
    return Boolean(ok.count);
  });
}

export async function redeemGrant(token: string, claim: string, browserHash?: string) {
  if (!/^[A-Za-z0-9_-]{27}$/.test(token)) return null;
  return prisma.$transaction(async tx => {
    const key = { tokenHash: hash(token) };
    const owner = await tx.signInGrant.findUnique({ where: key, select: { accountId: true } });
    if (!owner) return null;
    await lockAccount(tx, owner.accountId);
    const grant = await tx.signInGrant.findUnique({ where: key, include: { account: true, issuer: true } });
    if (!grant || grant.account.disabledAt || grant.expiresAt <= new Date() || grant.email !== grant.account.email ||
        (grant.issuer && grant.issuer.expiresAt <= new Date())) return null;
    if (["pair", "child"].includes(grant.purpose) && (!grant.approvedAt || !claim || grant.claimHash !== hash(claim))) return null;
    if (grant.purpose === "email" && grant.account.email !== grant.account.verifiedEmail) return null;
    if (grant.childProfileId && !await tx.serverProfile.count({ where: { id: grant.childProfileId, managerId: grant.accountId, status: "ACTIVE", kind: "MINOR" } })) return null;
    if (!(await tx.signInGrant.deleteMany({ where: { id: grant.id } })).count) return null;
    if (["verify", "invited-email", "email"].includes(grant.purpose)) await tx.userAccount.update({ where: { id: grant.accountId }, data: { verifiedEmail: grant.email } });
    const device = await createDeviceSession(tx, grant.accountId, browserHash, undefined, grant.childProfileId);
    return { device, account: grant.account };
  });
}

export async function revokeDevices(tx: Db, accountId: string, deviceId?: string, childProfileId?: string) {
  await lockAccount(tx, accountId);
  const where = { accountId, id: deviceId, childProfileId };
  const devices = await tx.deviceSession.findMany({ where, select: { browserHash: true } });
  await tx.pushDevice.deleteMany({ where: { accountId, ...(deviceId || childProfileId ? { browserTokenHash: { in: devices.flatMap(d => d.browserHash ? [d.browserHash] : []) } } : {}) } });
  await tx.deviceSession.deleteMany({ where });
  if (!deviceId) await tx.signInGrant.deleteMany({ where: { accountId, childProfileId } });
}
