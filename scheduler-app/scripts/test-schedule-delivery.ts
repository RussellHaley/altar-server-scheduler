import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import { updateServiceDetails } from "../src/lib/service-management";
import { recordMassCancellation } from "../src/lib/mass-cancellation";
import { dispatchNotice } from "../src/lib/notice-worker";
import { cancellationTextPreview, priorEventReview, queueReviewedTexts } from "../src/lib/urgent-texts";
import { queueDueReminders } from "../src/lib/scheduled-reminders";

async function main() {
  assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"));
  process.env.SCHEDULER_DELIVERY_MODE = "simulate";
  process.env.SCHEDULER_SMS_ENABLED = "true";
  process.env.SCHEDULER_SMS_DAILY_SEGMENTS = "10";
  const email = randomUUID() + "@example.test";
  const owner = await prisma.userAccount.create({ data: { email, verifiedEmail: email, displayName: "Household", smsConsentAt: new Date(), smsNumber: "+12505550123", servingReminders: true } });
  const other = await prisma.userAccount.create({ data: { email: randomUUID() + "@example.test", displayName: "Unrelated" } });
  for (const accountId of [owner.id, owner.id, other.id]) {
    const browserTokenHash = randomUUID();
    await prisma.deviceSession.create({ data: { accountId, browserHash: browserTokenHash, expiresAt: new Date(Date.now() + 86400000) } });
    await prisma.pushDevice.create({ data: { accountId, endpoint: "https://fcm.googleapis.com/" + randomUUID(),
    browserTokenHash, publicKey: "test", p256dh: "test", auth: "test" } });
  }
  const rota = await prisma.rota.create({ data: { name: "Test", startDate: new Date(), endDate: new Date(Date.now() + 86400000), state: "PUBLISHED" } });
  const mass = await prisma.service.create({ data: { name: "Test Mass", rotaId: rota.id, startsAt: new Date(Date.now() + 21600000) } });
  const role = await prisma.role.create({ data: { name: randomUUID(), abbreviation: randomUUID() } });
  const req = await prisma.positionRequirement.create({ data: { serviceId: mass.id, roleId: role.id, requiredCount: 2, displayOrder: 1 } });
  for (const n of [1,2]) {
    const p = await prisma.serverProfile.create({ data: { firstName: "Child " + n, lastName: "Test", dateOfBirth: new Date("2014-01-01"), kind: "MINOR", managerId: owner.id } });
    await prisma.positionSlot.create({ data: { serviceId: mass.id, requirementId: req.id, slotNumber: n, state: "ASSIGNED", assignment: { create: { profileId: p.id } } } });
  }
  await queueDueReminders();
  await queueDueReminders();
  assert.equal(await prisma.householdNotice.count({ where: { accountId: owner.id, event: { serviceId: mass.id, kind: "reminder" } } }), 1);
  const template = await prisma.serviceTemplate.findFirstOrThrow({ where: { isActive: true, requirements: { some: {} } } });
  await prisma.service.update({ where: { id: mass.id }, data: { templateId: template.id } });
  const nextStart = new Date(+mass.startsAt + 1800000);
  const rollback = new Error("rollback location fixture");
  for (const startsAt of [mass.startsAt, nextStart]) {
    const review = await cancellationTextPreview(prisma, mass.id, { startsAt, location: "Chapel" });
    assert.equal(review?.count, 1);
    await assert.rejects(prisma.$transaction(async tx => {
      await updateServiceDetails(tx, { id: mass.id, name: mass.name, startsAt, location: "Chapel", templateId: template.id }, owner.id, review!.revision);
      const changed = await tx.scheduleNotice.findFirstOrThrow({ where: { serviceId: mass.id, kind: +startsAt === +mass.startsAt ? "relocated" : "rescheduled" } });
      assert.equal(changed.location, "Chapel");
      assert.equal(await tx.noticeDelivery.count({ where: { channel: "sms", notice: { eventId: changed.id } } }), 1);
      throw rollback;
    }), err => err === rollback);
  }
  const preview = await cancellationTextPreview(prisma, mass.id);
  assert.equal(preview?.count, 1);
  await assert.rejects(prisma.$transaction(async tx => { await recordMassCancellation(tx, owner.id, mass); throw new Error("rollback"); }), /rollback/);
  assert.equal(await prisma.scheduleNotice.count({ where: { eventKey: "cancel/" + mass.id } }), 0);
  await prisma.$transaction(tx => recordMassCancellation(tx, owner.id, mass));
  const event = await prisma.scheduleNotice.findUniqueOrThrow({ where: { eventKey: "cancel/" + mass.id } });
  const reviewed = await priorEventReview(prisma, event.id);
  assert.equal(reviewed.preview.revision, preview!.revision);
  assert.deepEqual(reviewed.recipients.map(r => r.accountId), [owner.id]);
  await assert.rejects(prisma.$transaction(tx => queueReviewedTexts(tx, event.id, "stale")), /changed/);
  await Promise.all([1,2].map(() => prisma.$transaction(tx => queueReviewedTexts(tx, event.id, preview!.revision))));
  const jobs = { notice: { eventId: event.id } };
  assert.equal(await prisma.noticeDelivery.count({ where: jobs }), 4);
  await prisma.userAccount.update({ where: { id: owner.id }, data: { smsConsentAt: null } });
  for (let i = 0; i < 30 && await dispatchNotice(); i++) { /* drain rehearsal deliveries */ }
  assert.equal(await prisma.noticeDelivery.count({ where: { ...jobs, status: "simulated" } }), 3);
  assert.equal(await prisma.noticeDelivery.count({ where: { ...jobs, status: "skipped", channel: "sms" } }), 1);
  assert.equal(await prisma.noticeDelivery.count({ where: { notice: { accountId: other.id } } }), 0);
  await prisma.serverProfile.updateMany({ where: { managerId: owner.id }, data: { managerId: other.id } });
  assert.ok((await prisma.householdNotice.findFirstOrThrow({ where: { eventId: event.id } })).withheldAt);
  console.log("Household snapshots, rollback, retries, SMS consent and simulated delivery passed.");
}
main().finally(() => prisma.$disconnect());
