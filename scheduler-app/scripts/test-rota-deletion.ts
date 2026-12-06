import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { RotaState } from "@prisma/client";
import { createPrismaClient } from "../prisma/client";
import { ensureStarterConfiguration } from "../prisma/starter-configuration";
import { createServiceWithSlots } from "../src/lib/service-management";
import { savePositionAssignment } from "../src/lib/assignment-management";
import { deleteRotaRecord } from "../src/lib/rota-deletion";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = createPrismaClient(), prefix = `delete-${randomUUID()}`, actor = `${prefix}-actor`, profileId = `${prefix}-profile`;
const year = new Date().getUTCFullYear() + 2;
async function snapshot(rotaId: string) {
  const rota = await db.rota.findUniqueOrThrow({ where: { id: rotaId } });
  return { rotaId, updatedAt: rota.updatedAt.toISOString(), massCount: await db.service.count({ where: { rotaId } }), assignmentCount: await db.assignment.count({ where: { slot: { service: { rotaId } } } }), confirmation: "delete" };
}
async function main() {
  try {
    await ensureStarterConfiguration(db);
    await db.userAccount.create({ data: { id: actor, email: `${actor}@example.test`, displayName: "Deletion Test", isAdministrator: true } });
    await db.serverProfile.create({ data: { id: profileId, firstName: "Deletion", lastName: "Server", kind: "ADULT", dateOfBirth: new Date("1990-01-01"), accountId: actor } });
    const template = await db.serviceTemplate.findUniqueOrThrow({ where: { key: "low-mass" } });
    const requirement = await db.serviceTemplateRequirement.findFirstOrThrow({ where: { templateId: template.id } });
    await db.roleQualification.create({ data: { profileId, roleId: requirement.roleId, grantedById: actor } });
    const wholeDay = await db.availabilityOverride.create({ data: { profileId, createdById: actor, startsAt: new Date(`${year}-01-20`), endsAt: new Date(`${year}-01-20`), isAvailable: false } });
    let index = 0;
    async function fixture() {
      const fixtureDay = String(index + 1).padStart(2, "0");
      const rota = await db.rota.create({ data: { name: `${prefix}-${index++}`, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-01-31`) } });
      const mass = await db.$transaction((tx) => createServiceWithSlots(tx, { rotaId: rota.id, name: "Deletion fixture Mass", startsAt: new Date(`${year}-01-${fixtureDay}T18:00:00Z`), templateId: template.id }));
      return { rota, mass, slot: await db.positionSlot.findFirstOrThrow({ where: { serviceId: mass.id, requirement: { roleId: requirement.roleId } } }) };
    }
    const changed = await fixture();
    const initial = await snapshot(changed.rota.id);
    for (const confirmation of [undefined, "", "DELETE", " delete", "delete ", "delet"]) {
      await assert.rejects(db.$transaction((tx) => deleteRotaRecord(tx, actor, { ...initial, confirmation })));
    }
    assert.equal(await db.rota.count({ where: { id: changed.rota.id } }), 1);
    const changedState = await db.rota.update({ where: { id: changed.rota.id }, data: { state: "PUBLISHED", publishedAt: new Date(), updatedAt: new Date(new Date(initial.updatedAt).getTime() + 1000) } });
    await assert.rejects(db.$transaction((tx) => deleteRotaRecord(tx, actor, initial)), /changed/);
    assert.equal((await db.rota.findUniqueOrThrow({ where: { id: changed.rota.id } })).state, changedState.state);
    const beforeMass = await snapshot(changed.rota.id);
    await db.$transaction((tx) => createServiceWithSlots(tx, { rotaId: changed.rota.id, name: "New Mass after confirmation", startsAt: new Date(`${year}-01-09T18:00:00Z`), templateId: template.id }));
    await assert.rejects(db.$transaction((tx) => deleteRotaRecord(tx, actor, beforeMass)), /changed/);
    const beforeAssignment = await snapshot(changed.rota.id);
    await db.$transaction((tx) => savePositionAssignment(tx, changed.slot.id, profileId, actor));
    await assert.rejects(db.$transaction((tx) => deleteRotaRecord(tx, actor, beforeAssignment)), /changed/);
    const rollback = await snapshot(changed.rota.id);
    await assert.rejects(db.$transaction(async (tx) => { await deleteRotaRecord(tx, actor, rollback); throw new Error("fixture rollback"); }), /fixture rollback/);
    assert.equal(await db.assignment.count({ where: { slot: { service: { rotaId: changed.rota.id } } } }), 1);
    assert.equal(await db.auditEvent.count({ where: { entityId: changed.rota.id, action: "delete" } }), 0);

    for (const state of ["DRAFT", "GENERATED", "UNDER_REVIEW", "PUBLISHED", "ARCHIVED", "CANCELLED", "REPLACED"] as RotaState[]) {
      const f = await fixture();
      const assignment = await db.$transaction((tx) => savePositionAssignment(tx, f.slot.id, profileId, actor));
      if (state !== "DRAFT") await db.rota.update({ where: { id: f.rota.id }, data: { state, publishedAt: state === "PUBLISHED" ? new Date() : null } });
      const unavailable = await db.serviceUnavailability.create({ data: { serviceId: f.mass.id, profileId, createdById: actor } });
      const withdrawal = await db.assignmentWithdrawal.create({ data: { profileId, slotId: f.slot.id, closedAt: new Date() } });
      const data = await snapshot(f.rota.id);
      const prior = await db.rota.findUniqueOrThrow({ where: { id: f.rota.id } });
      await db.$transaction((tx) => deleteRotaRecord(tx, actor, data));
      assert.equal(await db.rota.count({ where: { id: f.rota.id } }), 0);
      assert.equal(await db.service.count({ where: { id: f.mass.id } }), 0);
      assert.equal(await db.positionRequirement.count({ where: { serviceId: f.mass.id } }), 0);
      assert.equal(await db.positionSlot.count({ where: { serviceId: f.mass.id } }), 0);
      assert.equal(await db.assignment.count({ where: { id: assignment.assignment.id } }), 0);
      assert.equal(await db.serviceUnavailability.count({ where: { id: unavailable.id } }), 0);
      assert.equal(await db.assignmentWithdrawal.count({ where: { id: withdrawal.id } }), 0);
      assert.equal(await db.serverProfile.count({ where: { id: profileId } }), 1);
      assert.equal(await db.userAccount.count({ where: { id: actor } }), 1);
      assert.equal(await db.roleQualification.count({ where: { profileId } }), 1);
      assert.equal(await db.availabilityOverride.count({ where: { id: wholeDay.id } }), 1);
      const audit = await db.auditEvent.findFirstOrThrow({ where: { entityId: f.rota.id, action: "delete" } });
      assert.deepEqual(audit.metadata, { name: f.rota.name, previousState: state, massCount: 1, assignmentCount: 1, previousPublishedAt: prior.publishedAt?.toISOString() ?? null });
    }
    const race = await fixture();
    await db.rota.update({ where: { id: race.rota.id }, data: { state: "PUBLISHED", publishedAt: new Date() } });
    const payload = await snapshot(race.rota.id);
    const attempts = await Promise.allSettled([1, 2].map(() => db.$transaction((tx) => deleteRotaRecord(tx, actor, payload))));
    assert.equal(attempts.filter((attempt) => attempt.status === "fulfilled").length, 1);
    assert.equal(await db.auditEvent.count({ where: { entityId: race.rota.id, action: "delete" } }), 1);
    console.log("PASS typed confirmation, stale publication/Mass/assignment guards, rollback, all seven states, cascading Mass-only removal, preserved profiles/accounts/qualifications/date blocks, audit and competing deletions.");
  } finally {
    await db.rota.deleteMany({ where: { name: { startsWith: prefix } } });
    await db.serverProfile.deleteMany({ where: { id: profileId } });
    await db.auditEvent.deleteMany({ where: { actorId: actor } });
    await db.userAccount.deleteMany({ where: { id: actor } });
    await db.$disconnect();
  }
}
void main().catch((error) => { console.error(error); process.exitCode = 1; });
