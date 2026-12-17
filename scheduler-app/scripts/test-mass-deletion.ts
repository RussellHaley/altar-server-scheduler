import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createPrismaClient } from "../prisma/client";
import { ensureStarterConfiguration } from "../prisma/starter-configuration";
import { createServiceWithSlots } from "../src/lib/service-management";
import { deleteMassRecord, massDeletionCounts, massDeletionDetails, massDeletionSlotCounts } from "../src/lib/mass-deletion";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = createPrismaClient();
const prefix = `mass-delete-${randomUUID()}`;
const actorId = `${prefix}-admin`;

async function snapshot(serviceId: string) {
  const mass = await db.service.findUniqueOrThrow({ where: { id: serviceId }, include: {
    rota: true, _count: massDeletionCounts, slots: { include: { assignment: true, _count: massDeletionSlotCounts } },
  } });
  return { serviceId, ...massDeletionDetails(mass), confirmation: "delete" };
}

async function main() {
  await ensureStarterConfiguration(db);
  await db.userAccount.create({ data: { id: actorId, email: `${actorId}@example.test`, displayName: "Deletion Test", isAdministrator: true } });
  const role = await db.role.findUniqueOrThrow({ where: { abbreviation: "AC" } });
  const profiles = await Promise.all(["First", "Second"].map((firstName) =>
    db.serverProfile.create({ data: { firstName, lastName: prefix, kind: "ADULT", dateOfBirth: new Date("1990-01-01") } })));
  const [first, second] = profiles;
  await db.roleQualification.create({ data: { profileId: first.id, roleId: role.id, grantedById: actorId } });
  const day = (date: string) => new Date(`2090-01-${date}T18:00:00Z`);
  const wholeDay = await db.availabilityOverride.create({ data: {
    profileId: first.id, createdById: actorId, startsAt: day("21"), endsAt: day("21"), isAvailable: false,
  } });
  const rota = await db.rota.create({ data: { name: prefix, startDate: day("01"), endDate: day("31") } });
  const template = await db.serviceTemplate.findUniqueOrThrow({ where: { key: "low-mass" } });
  const create = (name: string, date: string) => db.$transaction((tx) => createServiceWithSlots(tx, {
    name, rotaId: rota.id, startsAt: day(date), templateId: template.id,
  }));
  const empty = await create("Empty draft", "10");
  const retained = await create("Retained Mass", "11");
  const mass = await create("Mass to delete", "12");
  const slot = await db.positionSlot.findFirstOrThrow({ where: { serviceId: mass.id, requirement: { roleId: role.id } } });
  const remove = (input: unknown) => db.$transaction((tx) => deleteMassRecord(tx, actorId, input));

  const emptySnapshot = await snapshot(empty.id);
  assert.equal(emptySnapshot.typedConfirmation, false);
  await remove({ ...emptySnapshot, confirmation: "" });

  const beforeHistory = await snapshot(mass.id);
  await db.serviceUnavailability.create({ data: { serviceId: mass.id, profileId: first.id, createdById: actorId } });
  await db.assignmentWithdrawal.create({ data: { slotId: slot.id, profileId: first.id } });
  await assert.rejects(remove(beforeHistory), /changed/);
  const withHistory = await snapshot(mass.id);
  assert.deepEqual([withHistory.assignmentCount, withHistory.availabilityCount, withHistory.withdrawalCount], [0, 1, 1]);
  await assert.rejects(remove({ ...withHistory, confirmation: "" }), /Type delete/);

  await db.serverProfile.update({ where: { id: second.id }, data: { accountId: actorId } });
  const assignment = await db.assignment.create({ data: { slotId: slot.id, profileId: first.id } });
  const beforeReplacement = await snapshot(mass.id);
  await db.assignment.update({ where: { id: assignment.id }, data: { profileId: second.id } });
  await assert.rejects(remove(beforeReplacement), /changed/);
  await db.rota.update({ where: { id: rota.id }, data: { state: "ARCHIVED" } });
  await assert.rejects(remove(await snapshot(mass.id)), /closed/);
  await db.rota.update({ where: { id: rota.id }, data: { state: "PUBLISHED", publishedAt: new Date() } });
  await db.service.update({ where: { id: retained.id }, data: { cancelledAt: new Date() } });
  await assert.rejects(remove(await snapshot(retained.id)), /cancelled and is kept for reference/);
  await db.service.update({ where: { id: retained.id }, data: { cancelledAt: null } });
  const publishedEmpty = await snapshot(retained.id);
  await assert.rejects(remove({ ...publishedEmpty, confirmation: "" }), /Type delete/);

  const current = await snapshot(mass.id);
  const attempts = await Promise.allSettled([remove(current), remove(current)]);
  assert.equal(attempts.filter(({ status }) => status === "fulfilled").length, 1);
  assert.equal(await db.auditEvent.count({ where: { entityType: "Service", entityId: mass.id, action: "delete" } }), 1);
  assert.equal(await db.service.count({ where: { id: mass.id } }), 0);
  const notices = await db.scheduleNotice.findMany({ where: { serviceId: mass.id }, include: { recipients: true } });
  assert.equal(notices.length, 1);
  assert.equal(notices[0].kind, "cancelled");
  assert.equal(notices[0].withdrawnAt, null);
  assert.deepEqual(notices[0].recipients.map(recipient => recipient.accountId), [actorId]);
  assert.equal(await db.scheduleNotice.count({ where: { serviceId: empty.id } }), 0);
  assert.equal(await db.assignment.count({ where: { slotId: slot.id } }), 0);
  assert.equal(await db.assignmentWithdrawal.count({ where: { slotId: slot.id } }), 0);
  assert.equal(await db.serviceUnavailability.count({ where: { serviceId: mass.id } }), 0);
  assert.equal(await db.service.count({ where: { id: retained.id } }), 1);
  assert.equal(await db.roleQualification.count({ where: { profileId: first.id } }), 1);
  assert.equal(await db.availabilityOverride.count({ where: { id: wholeDay.id } }), 1);
  assert.equal(await db.serverProfile.count({ where: { id: { in: profiles.map(({ id }) => id) } } }), 2);
  assert.equal(await db.userAccount.count({ where: { id: actorId } }), 1);
}

main().then(() => console.log("Mass deletion confirmation, stale records, concurrent deletion, audit and data preservation passed."))
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(async () => {
    try {
      await db.rota.deleteMany({ where: { name: prefix } });
      await db.auditEvent.deleteMany({ where: { actorId } });
      await db.serverProfile.deleteMany({ where: { lastName: prefix } });
      await db.userAccount.deleteMany({ where: { id: actorId } });
    } finally {
      await db.$disconnect();
    }
  });
