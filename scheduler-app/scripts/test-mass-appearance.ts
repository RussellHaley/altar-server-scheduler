import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createPrismaClient } from "../prisma/client";
import { ensureStarterConfiguration } from "../prisma/starter-configuration";
import { createServiceWithSlots, updateServiceDetails, updateServiceAppearance } from "../src/lib/service-management";
import { savePositionAssignment } from "../src/lib/assignment-management";
import { massAppearanceSchema } from "../src/lib/mass-appearance";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = createPrismaClient(), prefix = `appearance-${randomUUID()}`, actor = `${prefix}-actor`, rotaId = `${prefix}-rota`, profileId = `${prefix}-server`;
async function main() {
  try {
    await ensureStarterConfiguration(db);
    await db.userAccount.create({ data: { id: actor, email: `${actor}@example.test`, displayName: "Appearance Test" } });
    const year = new Date().getUTCFullYear() + 2;
    await db.rota.create({ data: { id: rotaId, name: prefix, state: "PUBLISHED", startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-01-31`) } });
    const template = await db.serviceTemplate.findUniqueOrThrow({ where: { key: "low-mass" } });
    const input = { rotaId, name: "Appearance test", startsAt: new Date(`${year}-01-08T18:00:00Z`), templateId: template.id };
    const service = await db.$transaction((tx) => createServiceWithSlots(tx, { ...input, liturgicalColor: "red", cottaStyle: "lace" }));
    assert.equal(service.liturgicalColor, "red"); assert.equal(service.cottaStyle, "lace");
    const slot = await db.positionSlot.findFirstOrThrow({ where: { serviceId: service.id, requirement: { role: { abbreviation: "AC" } } }, include: { requirement: true } });
    await db.serverProfile.create({ data: { id: profileId, firstName: "Test", lastName: "Server", kind: "ADULT", dateOfBirth: new Date("1990-01-01"), accountId: actor } });
    await db.roleQualification.create({ data: { profileId, roleId: slot.requirement.roleId, grantedById: actor } });
    const assignment = await db.$transaction((tx) => savePositionAssignment(tx, slot.id, profileId, actor));
    const edit = { id: service.id, name: input.name, startsAt: input.startsAt, templateId: input.templateId };
    await db.$transaction((tx) => updateServiceDetails(tx, { ...edit, liturgicalColor: "violet", cottaStyle: "plain" }, actor));
    let saved = await db.service.findUniqueOrThrow({ where: { id: service.id } });
    assert.equal(saved.liturgicalColor, "violet"); assert.equal(saved.cottaStyle, "plain");
    await db.$transaction((tx) => updateServiceDetails(tx, { ...edit, startsAt: new Date(`${year}-01-08T19:00:00Z`) }, actor));
    saved = await db.service.findUniqueOrThrow({ where: { id: service.id } });
    assert.equal(saved.liturgicalColor, "violet"); assert.equal(saved.cottaStyle, "plain");
    assert.equal((await db.assignment.findUniqueOrThrow({ where: { id: assignment.assignment.id } })).slotId, slot.id);
    await assert.rejects(db.$transaction((tx) => updateServiceDetails(tx, { ...edit, liturgicalColor: "invalid" as "red" }, actor)));
    await db.$transaction((tx) => updateServiceDetails(tx, { ...edit, ...massAppearanceSchema.parse({ liturgicalColor: "", cottaStyle: "" }) }, actor));
    saved = await db.service.findUniqueOrThrow({ where: { id: service.id } });
    assert.equal(saved.liturgicalColor, null); assert.equal(saved.cottaStyle, null);
    assert.equal(await db.assignment.count({ where: { id: assignment.assignment.id } }), 1);
    await db.service.update({ where: { id: service.id }, data: { liturgicalTitle: "Test feast", sourceMetadata: { source: "appearance-fixture", originalDate: `${year}-01-08` } } });
    const before = await db.service.findUniqueOrThrow({ where: { id: service.id } });
    const slotsBefore = await db.positionSlot.findMany({ where: { serviceId: service.id }, include: { assignment: true }, orderBy: { id: "asc" } });
    const appearanceOnly = await db.$transaction((tx) => updateServiceAppearance(tx, { id: service.id, liturgicalColor: "rose", cottaStyle: "lace" }, actor));
    assert.deepEqual(appearanceOnly, { ...before, liturgicalColor: "rose", cottaStyle: "lace" }, "appearance-only updates preserve every other Mass field");
    assert.deepEqual(await db.positionSlot.findMany({ where: { serviceId: service.id }, include: { assignment: true }, orderBy: { id: "asc" } }), slotsBefore);
    await assert.rejects(db.$transaction((tx) => updateServiceAppearance(tx, { id: service.id, liturgicalColor: "invalid" as "red", cottaStyle: "lace" }, actor)));
    await assert.rejects(db.$transaction((tx) => updateServiceAppearance(tx, { id: service.id, liturgicalColor: "red" }, actor)), "both appearance fields must be explicitly supplied");
    const cleared = await db.$transaction((tx) => updateServiceAppearance(tx, { id: service.id, ...massAppearanceSchema.required().parse({ liturgicalColor: "", cottaStyle: "" }) }, actor));
    assert.equal(cleared.liturgicalColor, null); assert.equal(cleared.cottaStyle, null);
    const audit = await db.auditEvent.findFirstOrThrow({ where: { entityId: service.id, summary: { startsWith: "Updated liturgical details" } }, orderBy: { occurredAt: "desc" } });
    assert.deepEqual(audit.metadata, { previousLiturgicalColor: "rose", liturgicalColor: null, previousCottaStyle: "lace", cottaStyle: null });
    await db.rota.update({ where: { id: rotaId }, data: { state: "ARCHIVED" } });
    await assert.rejects(db.$transaction((tx) => updateServiceAppearance(tx, { id: service.id, liturgicalColor: "red", cottaStyle: "plain" }, actor)), /closed/);
    assert.equal(await db.assignment.count({ where: { id: assignment.assignment.id } }), 1);
    console.log("PASS: appearance creation/general editing/clearing, dedicated appearance-only save, preserved Mass metadata/positions/assignments, explicit-field and invalid-value rejection, closed-rota protection and audit.");
  } finally {
    await db.rota.deleteMany({ where: { id: rotaId } });
    await db.serverProfile.deleteMany({ where: { id: profileId } });
    await db.auditEvent.deleteMany({ where: { actorId: actor } });
    await db.userAccount.deleteMany({ where: { id: actor } });
    await db.$disconnect();
  }
}
void main().catch((error) => { console.error(error); process.exitCode = 1; });
