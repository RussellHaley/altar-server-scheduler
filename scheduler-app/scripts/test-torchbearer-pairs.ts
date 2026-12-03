import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createPrismaClient } from "../prisma/client";
import { ensureStarterConfiguration } from "../prisma/starter-configuration";
import { changeTorchbearerPair } from "../src/lib/torchbearer-pairs";
import { createServiceWithSlots, updateServiceDetails } from "../src/lib/service-management";
import { savePositionAssignment } from "../src/lib/assignment-management";
import { massStaffing } from "../src/lib/mass-staffing";
import { volunteerOptions } from "../src/lib/volunteering";
import { withdrawalUndoAvailable } from "../src/lib/assignment-withdrawal";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = createPrismaClient(), prefix = `torch-pair-test-${randomUUID()}-`, actor = prefix + "actor", rotaId = prefix + "rota";
async function main() {
  try {
    await ensureStarterConfiguration(db);
    await db.userAccount.create({ data: { id: actor, email: `${actor}@example.test`, displayName: "Pair Test" } });
    const role = await db.role.findUniqueOrThrow({ where: { abbreviation: "TB" } });
    const ac = await db.role.findUniqueOrThrow({ where: { abbreviation: "AC" } });
    const profiles = ["first", "extra", "undo"].map((name) => prefix + name);
    for (const id of profiles) {
      await db.serverProfile.create({ data: { id, firstName: "Test", lastName: id, kind: "ADULT", dateOfBirth: new Date("1990-01-01"), accountId: id === profiles[2] ? actor : undefined } });
      await db.roleQualification.create({ data: { profileId: id, roleId: role.id, grantedById: actor } });
      await db.roleQualification.create({ data: { profileId: id, roleId: ac.id, grantedById: actor } });
    }
    const year = new Date().getUTCFullYear() + 2;
    await db.rota.create({ data: { id: rotaId, name: "Isolated Pair Test", state: "PUBLISHED", startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-01-31`) } });
    const templates = await db.serviceTemplate.findMany();
    const create = (key: string, day: string) => db.$transaction((tx) => createServiceWithSlots(tx, { rotaId, templateId: templates.find((template) => template.key === key)!.id, name: `${prefix}${key}`, startsAt: new Date(`${year}-01-${day}T18:00:00Z`) }));
    const oddTemplate = await db.serviceTemplate.create({ data: { name: prefix + "odd", requirements: { create: { roleId: role.id, abbreviation: "TB", requiredCount: 3, displayOrder: 0 } } } });
    await assert.rejects(db.$transaction((tx) => createServiceWithSlots(tx, { rotaId, templateId: oddTemplate.id, name: prefix + "invalid", startsAt: new Date(`${year}-01-07T18:00:00Z`) })), /two or four/);
    assert.equal(await db.service.count({ where: { rotaId } }), 0, "invalid odd template creation must roll back completely");
    const sung = await create("sung-mass", "08"), high = await create("solemn-high-mass", "09"), low = await create("low-mass", "10");
    const torches = (id: string) => db.positionSlot.findMany({ where: { serviceId: id, requirement: { roleId: role.id } }, include: { assignment: true }, orderBy: { slotNumber: "asc" } });
    const original = await torches(sung.id);
    await db.$transaction((tx) => changeTorchbearerPair(tx, actor, sung.id, 2, 4, []));
    let slots = await torches(sung.id);
    assert.equal(slots.filter((slot) => slot.state !== "CANCELLED").length, 4);
    assert.deepEqual(slots.slice(0, 2).map((slot) => slot.id), original.map((slot) => slot.id));
    await assert.rejects(db.$transaction((tx) => changeTorchbearerPair(tx, actor, sung.id, 4, 3, [])));
    await assert.rejects(db.$transaction((tx) => changeTorchbearerPair(tx, actor, low.id, 2, 4, [])));
    await db.$transaction((tx) => savePositionAssignment(tx, slots[0].id, profiles[0], actor));
    const extra = await db.$transaction((tx) => savePositionAssignment(tx, slots[2].id, profiles[1], actor));
    const undo = await db.assignmentWithdrawal.create({ data: { profileId: profiles[2], slotId: slots[3].id } });
    await assert.rejects(db.$transaction((tx) => changeTorchbearerPair(tx, actor, sung.id, 4, 2, [])), /assignments changed/);
    assert.equal(await db.assignment.count({ where: { slot: { serviceId: sung.id } } }), 2);
    await db.$transaction((tx) => changeTorchbearerPair(tx, actor, sung.id, 4, 2, [extra.assignment.id]));
    slots = await torches(sung.id);
    assert.equal(slots.filter((slot) => slot.state !== "CANCELLED").length, 2);
    assert.equal(slots[0].assignment?.profileId, profiles[0]);
    assert.equal(slots[2].assignment, null);
    assert.equal(await withdrawalUndoAvailable(db, actor, undo.id), false);
    await assert.rejects(db.$transaction((tx) => savePositionAssignment(tx, slots[2].id, profiles[1], actor)), /removed/);
    assert.ok(!(await volunteerOptions(db, actor, sung.id)).choices.some((choice) => choice.id === slots[2].id || choice.id === slots[3].id));
    await db.$transaction((tx) => changeTorchbearerPair(tx, actor, sung.id, 2, 4, []));
    assert.deepEqual((await torches(sung.id)).map((slot) => slot.id), slots.map((slot) => slot.id), "re-adding a pair must reuse stable slots");
    assert.equal(await withdrawalUndoAvailable(db, actor, undo.id), false, "re-adding the pair must not revive old Undo");
    await db.$transaction((tx) => changeTorchbearerPair(tx, actor, sung.id, 4, 2, []));
    const results = await Promise.allSettled([1, 2].map(() => db.$transaction((tx) => changeTorchbearerPair(tx, actor, sung.id, 2, 4, []))));
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal((await torches(sung.id)).filter((slot) => slot.state !== "CANCELLED").length, 4);

    await db.$transaction((tx) => changeTorchbearerPair(tx, actor, high.id, 4, 2, []));
    let reduced = await db.service.findUniqueOrThrow({ where: { id: high.id }, include: { slots: { include: { assignment: true, requirement: { include: { role: true } } } } } });
    assert.equal(massStaffing("solemn-high-mass", reduced.slots).missing, 8);
    await db.$transaction((tx) => updateServiceDetails(tx, { id: high.id, templateId: high.templateId!, name: high.name, startsAt: new Date(`${year}-01-09T19:00:00Z`) }, actor));
    assert.equal((await torches(high.id)).filter((slot) => slot.state === "CANCELLED").length, 2, "date/time edits preserve the chosen pair count");
    await db.rota.update({ where: { id: rotaId }, data: { state: "ARCHIVED" } });
    await assert.rejects(db.$transaction((tx) => changeTorchbearerPair(tx, actor, high.id, 2, 4, [])), /closed/);
    console.log("PASS: 2↔4 pair changes, exact assignment confirmation, first-pair preservation, cancelled-slot guards, Undo/volunteer exclusion, stable reactivation, concurrent adds, high-Mass vacancy counts and date/time preservation.");
  } finally {
    await db.rota.deleteMany({ where: { id: rotaId } });
    await db.serviceTemplate.deleteMany({ where: { name: { startsWith: prefix } } });
    await db.serverProfile.deleteMany({ where: { id: { startsWith: prefix } } });
    await db.auditEvent.deleteMany({ where: { actorId: actor } });
    await db.userAccount.deleteMany({ where: { id: actor } });
    await db.$disconnect();
  }
}
void main().catch((error) => { console.error(error); process.exitCode = 1; });
