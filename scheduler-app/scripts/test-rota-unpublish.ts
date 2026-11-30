import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createPrismaClient } from "../prisma/client";
import { ensureStarterConfiguration } from "../prisma/starter-configuration";
import { createServiceWithSlots } from "../src/lib/service-management";
import { savePositionAssignment } from "../src/lib/assignment-management";
import { unpublishRotaRecord } from "../src/lib/rota-publication";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = createPrismaClient(), prefix = `unpublish-${randomUUID()}`, actor = `${prefix}-actor`, rotaId = `${prefix}-rota`, profileId = `${prefix}-server`;
async function main() {
  try {
    await ensureStarterConfiguration(db);
    await db.userAccount.create({ data: { id: actor, email: `${actor}@example.test`, displayName: "Unpublish Test" } });
    const publishedAt = new Date(), year = new Date().getUTCFullYear() + 2;
    await db.rota.create({ data: { id: rotaId, name: prefix, state: "PUBLISHED", publishedAt, publishedById: actor, startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-01-31`) } });
    const template = await db.serviceTemplate.findUniqueOrThrow({ where: { key: "low-mass" } });
    const mass = await db.$transaction((tx) => createServiceWithSlots(tx, { rotaId, name: "Unpublish test Mass", startsAt: new Date(`${year}-01-08T18:00:00Z`), templateId: template.id }));
    const slots = await db.positionSlot.findMany({ where: { serviceId: mass.id }, orderBy: { id: "asc" } });
    await db.serverProfile.create({ data: { id: profileId, firstName: "Test", lastName: "Server", kind: "ADULT", dateOfBirth: new Date("1990-01-01"), accountId: actor } });
    const requirement = await db.positionRequirement.findUniqueOrThrow({ where: { id: slots[0].requirementId } });
    await db.roleQualification.create({ data: { profileId, roleId: requirement.roleId, grantedById: actor } });
    const assigned = await db.$transaction((tx) => savePositionAssignment(tx, slots[0].id, profileId, actor));
    const unavailable = await db.serviceUnavailability.create({ data: { serviceId: mass.id, profileId, createdById: actor } });
    await assert.rejects(db.$transaction((tx) => unpublishRotaRecord(tx, actor, rotaId, new Date(0))));
    assert.equal((await db.rota.findUniqueOrThrow({ where: { id: rotaId } })).state, "PUBLISHED");
    const attempts = await Promise.allSettled([1, 2].map(() => db.$transaction((tx) => unpublishRotaRecord(tx, actor, rotaId, publishedAt))));
    assert.equal(attempts.filter((result) => result.status === "fulfilled").length, 1);
    const rota = await db.rota.findUniqueOrThrow({ where: { id: rotaId } });
    assert.equal(rota.state, "UNDER_REVIEW"); assert.equal(rota.publishedAt, null); assert.equal(rota.publishedById, null);
    assert.deepEqual(await db.positionSlot.findMany({ where: { serviceId: mass.id }, orderBy: { id: "asc" } }), slots.map((slot) => slot.id === slots[0].id ? { ...slot, state: "ASSIGNED" } : slot));
    assert.equal(await db.assignment.count({ where: { id: assigned.assignment.id } }), 1);
    assert.equal(await db.serviceUnavailability.count({ where: { id: unavailable.id } }), 1);
    assert.equal(await db.service.count({ where: { id: mass.id, rota: { state: "PUBLISHED" } } }), 0);
    assert.equal(await db.assignment.count({ where: { profileId, slot: { service: { rota: { state: "PUBLISHED" } } } } }), 0);
    assert.equal(await db.auditEvent.count({ where: { entityId: rotaId, action: "unpublish" } }), 1);
    const republishedAt = new Date(publishedAt.getTime() + 1000);
    await db.rota.update({ where: { id: rotaId }, data: { state: "PUBLISHED", publishedAt: republishedAt, publishedById: actor } });
    await assert.rejects(db.$transaction((tx) => unpublishRotaRecord(tx, actor, rotaId, publishedAt)));
    assert.equal(await db.service.count({ where: { id: mass.id, rota: { state: "PUBLISHED" } } }), 1);
    assert.equal(await db.assignment.count({ where: { id: assigned.assignment.id } }), 1);
    await db.$transaction((tx) => unpublishRotaRecord(tx, actor, rotaId, republishedAt));
    await assert.rejects(db.$transaction((tx) => unpublishRotaRecord(tx, actor, rotaId, null)));
    console.log("PASS: unpublish hides parish/server views while retaining Masses, slots, assignments and availability; single audited concurrent change, republishing and stale-publication guards.");
  } finally {
    await db.rota.deleteMany({ where: { id: rotaId } });
    await db.serverProfile.deleteMany({ where: { id: profileId } });
    await db.auditEvent.deleteMany({ where: { actorId: actor } });
    await db.userAccount.deleteMany({ where: { id: actor } });
    await db.$disconnect();
  }
}
void main().catch((error) => { console.error(error); process.exitCode = 1; });
