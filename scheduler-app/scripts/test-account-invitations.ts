import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { invitationPresentation, newInvitationCredential, redeemAccountInvitation } from "../src/lib/account-invitation";
import { cancelInvitation } from "../src/lib/enrollment-management";
import { hashEnrollmentToken } from "../src/lib/enrollment";
import { prisma } from "../src/lib/prisma";

async function main() {
  assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"));
  process.env.AUTH_SECRET = randomUUID();
  process.env.AUTH_URL = "https://scheduler.example.test";
  const actor = await prisma.userAccount.create({ data: { email: randomUUID() + "@example.test", displayName: "Admin fixture", isAdministrator: true } });
  async function fixture(extra = {}) {
    const email = randomUUID() + "@example.test";
    const invitation = await prisma.enrollmentInvitation.create({ data: {
      email, displayName: "Adult fixture", createdById: actor.id, ...newInvitationCredential(email), ...extra,
    } });
    const presentation = await invitationPresentation(invitation);
    const token = new URL(presentation.url).hash.slice(1);
    assert.equal(hashEnrollmentToken(token), invitation.tokenHash);
    assert.ok(!invitation.encryptedToken?.includes(token));
    assert.deepEqual(await invitationPresentation(invitation), presentation);
    return { invitation, token };
  }

  const profile = await prisma.serverProfile.create({ data: { firstName: "Existing", lastName: "Adult", kind: "ADULT", dateOfBirth: new Date("1980-01-01") } });
  for (const extra of [{}, { targetProfileId: profile.id }, { newProfile: { firstName: "New", lastName: "Adult", dateOfBirth: "1980-01-01" } }]) {
    const { invitation, token } = await fixture(extra);
    assert.equal(await prisma.userAccount.count({ where: { email: invitation.email } }), 0);
    const attempts = await Promise.all([redeemAccountInvitation(token), redeemAccountInvitation(token)]);
    assert.equal(attempts.filter(Boolean).length, 1);
    const accepted = attempts.find(Boolean)!;
    assert.equal(accepted.account.isAdministrator, false);
    assert.equal(accepted.account.verifiedEmail, null);
    const recorded = await prisma.enrollmentInvitation.findUniqueOrThrow({ where: { id: invitation.id }, include: { targetProfile: true } });
    assert.equal(recorded.usedById, accepted.account.id);
    assert.equal(recorded.encryptedToken, null);
    if (extra.targetProfileId || extra.newProfile) assert.equal(recorded.targetProfile?.accountId, accepted.account.id);
    else assert.equal(recorded.targetProfile, null);
  }

  const cancelled = await fixture();
  await prisma.$transaction(tx => cancelInvitation(tx, actor.id, cancelled.invitation.id));
  assert.equal(await redeemAccountInvitation(cancelled.token), null);
  const expired = await fixture({ expiresAt: new Date(0) });
  assert.equal(await redeemAccountInvitation(expired.token), null);
  const replacement = await prisma.enrollmentInvitation.update({ where: { id: expired.invitation.id }, data: newInvitationCredential(expired.invitation.email) });
  assert.equal(await redeemAccountInvitation(expired.token), null);
  const link = await invitationPresentation(replacement);
  assert.ok(await redeemAccountInvitation(new URL(link.url).hash.slice(1)));
  console.log("Account invitation sharing, profile choices, one-time use, cancellation, expiry and replacement passed.");
}

main().finally(() => prisma.$disconnect());
