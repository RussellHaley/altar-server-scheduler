import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createPrismaClient } from "../prisma/client";
import { ensureStarterConfiguration } from "../prisma/starter-configuration";
import { createServiceWithSlots } from "../src/lib/service-management";
import { savePositionAssignment } from "../src/lib/assignment-management";
import { withdrawalOptions, withdrawAssignment, undoWithdrawal, withdrawalUndoAvailable } from "../src/lib/assignment-withdrawal";
import { volunteerForPosition } from "../src/lib/volunteering";
import { confirmMassUnavailability, setServiceUnavailability } from "../src/lib/service-unavailability";
import { ownCalendarUndos } from "../src/lib/calendar-assignments";

// These integration checks must never create fixtures in the shared parish database.
const database = new URL(process.env.DATABASE_URL ?? "");
assert.ok(database.pathname.endsWith("_test"), "DATABASE_URL must name an isolated database ending in _test");
const db = createPrismaClient();
const prefix = `withdrawal-test-${randomUUID()}-`;
const actor = prefix + "actor", other = prefix + "other", rotaId = prefix + "rota";
const own = prefix + "own", replacement = prefix + "replacement", blocked = prefix + "blocked", inactive = prefix + "inactive", busy = prefix + "busy", child = prefix + "child";
async function main() {
try {
  await ensureStarterConfiguration(db);
  for (const id of [actor, other]) await db.userAccount.create({ data: { id, email: `${id}@example.test`, displayName: id } });
  const ac = await db.role.findUniqueOrThrow({ where: { abbreviation: "AC" } });
  const mc = await db.role.findUniqueOrThrow({ where: { abbreviation: "MC" } });
  for (const id of [own, replacement, blocked, inactive, busy, child]) {
    await db.serverProfile.create({ data: { id, firstName: id === child ? "Child" : "Server", lastName: "Replacement", dateOfBirth: new Date("2000-01-01"), kind: id === child ? "MINOR" : "ADULT", accountId: id === own ? actor : id === replacement ? other : undefined, managerId: id === child ? actor : undefined, status: id === inactive ? "INACTIVE" : "ACTIVE" } });
    await db.roleQualification.create({ data: { profileId: id, roleId: ac.id, grantedById: actor } });
  }
  await db.roleQualification.create({ data: { profileId: busy, roleId: mc.id, grantedById: actor } });
  const year = new Date().getUTCFullYear() + 2;
  const date = `${year}-01-08`;
  await db.rota.create({ data: { id: rotaId, name: "Isolated withdrawal regression", state: "PUBLISHED", startDate: new Date(`${year}-01-01`), endDate: new Date(`${year}-01-31`) } });
  const template = await db.serviceTemplate.findUniqueOrThrow({ where: { key: "sung-mass" } });
  const mass = await db.$transaction((tx) => createServiceWithSlots(tx, { rotaId, name: "Isolated Mass", startsAt: new Date(`${date}T18:00:00Z`), templateId: template.id }));
  const slots = await db.positionSlot.findMany({ where: { serviceId: mass.id, requirement: { roleId: ac.id } }, orderBy: { slotNumber: "asc" } });
  const mcSlot = await db.positionSlot.findFirstOrThrow({ where: { serviceId: mass.id, requirement: { roleId: mc.id } } });
  const slot = slots[0];
  await db.$transaction((tx) => savePositionAssignment(tx, mcSlot.id, busy, actor));
  await db.availabilityOverride.create({ data: { profileId: blocked, startsAt: new Date(date), endsAt: new Date(date), isAvailable: false, createdById: actor } });
  const assignOwn = () => db.$transaction((tx) => savePositionAssignment(tx, slot.id, own, actor));
  const clear = async () => { await db.assignment.deleteMany({ where: { slotId: slot.id } }); await db.positionSlot.update({ where: { id: slot.id }, data: { state: "OPEN" } }); };
  const withdrawal = async () => {
    const assigned = await assignOwn();
    await db.$transaction((tx) => withdrawAssignment(tx, actor, mass.id, assigned.assignment.id));
    return db.assignmentWithdrawal.findFirstOrThrow({ where: { profileId: own, slotId: slot.id, closedAt: null }, orderBy: { createdAt: "desc" } });
  };

  let assigned = await assignOwn();
  // My Schedule confirms Mass-only unavailability before changing an assignment.
  const markUnavailable = (profileId = own, assignmentId = assigned.assignment.id, candidateId?: string, agreed = false, accountId = actor) =>
    db.$transaction((tx) => confirmMassUnavailability(tx, accountId, profileId, mass.id, assignmentId, { profileId: candidateId, agreed }));
  await assert.rejects(markUnavailable(own, assigned.assignment.id, replacement));
  await assert.rejects(markUnavailable(own, assigned.assignment.id, blocked, true));
  await assert.rejects(markUnavailable(own, assigned.assignment.id, replacement, true, other));
  await assert.rejects(markUnavailable(own, "stale-assignment"));
  assert.equal(await db.serviceUnavailability.count({ where: { profileId: own, serviceId: mass.id } }), 0, "failed confirmation must not mark unavailable");
  await markUnavailable();
  assert.equal((await db.assignment.findUniqueOrThrow({ where: { slotId: slot.id } })).profileId, own, "without a replacement the assignment stays in place");
  assert.equal(await db.serviceUnavailability.count({ where: { profileId: own, serviceId: mass.id } }), 1);
  await db.$transaction((tx) => setServiceUnavailability(tx, actor, own, mass.id, false));
  await markUnavailable(own, assigned.assignment.id, replacement, true);
  assert.equal((await db.assignment.findUniqueOrThrow({ where: { slotId: slot.id } })).profileId, replacement);
  assert.equal(await db.serviceUnavailability.count({ where: { profileId: own, serviceId: mass.id } }), 1);
  await db.$transaction((tx) => setServiceUnavailability(tx, actor, own, mass.id, false));
  await clear();
  const childAssignment = await db.$transaction((tx) => savePositionAssignment(tx, slot.id, child, actor));
  const childOptions = await withdrawalOptions(db, actor, mass.id, child);
  assert.equal(childOptions.assignmentId, childAssignment.assignment.id);
  assert.equal((await withdrawalOptions(db, other, mass.id, child)).assignmentId, undefined);
  await markUnavailable(child, childAssignment.assignment.id, replacement, true);
  assert.equal((await db.assignment.findUniqueOrThrow({ where: { slotId: slot.id } })).profileId, replacement, "guardian can arrange the child's agreed replacement");
  await db.$transaction((tx) => setServiceUnavailability(tx, actor, child, mass.id, false));
  await clear();
  assigned = await assignOwn();
  const options = await withdrawalOptions(db, actor, mass.id);
  assert.deepEqual(new Set(options.replacements?.map((profile) => profile.id)), new Set([replacement, child]));
  assert.equal(options.replacements?.find((profile) => profile.id === child)?.name, "Child R.");
  await assert.rejects(db.$transaction((tx) => withdrawAssignment(tx, actor, mass.id, assigned.assignment.id, { profileId: replacement })));
  await assert.rejects(db.$transaction((tx) => withdrawAssignment(tx, other, mass.id, assigned.assignment.id)));
  await assert.rejects(db.$transaction((tx) => withdrawAssignment(tx, actor, mass.id, assigned.assignment.id, { profileId: inactive, agreed: true })));
  assert.equal((await db.assignment.findUniqueOrThrow({ where: { slotId: slot.id } })).profileId, own);

  await db.$transaction((tx) => savePositionAssignment(tx, slots[1].id, replacement, actor));
  await assert.rejects(db.$transaction((tx) => withdrawAssignment(tx, actor, mass.id, assigned.assignment.id, { profileId: replacement, agreed: true })));
  assert.equal((await db.assignment.findUniqueOrThrow({ where: { slotId: slot.id } })).profileId, own, "stale replacement must preserve original assignment");
  await db.assignment.deleteMany({ where: { slotId: slots[1].id } });
  await db.positionSlot.update({ where: { id: slots[1].id }, data: { state: "OPEN" } });
  await db.$transaction((tx) => withdrawAssignment(tx, actor, mass.id, assigned.assignment.id, { profileId: replacement, agreed: true }));
  assert.equal((await db.assignment.findUniqueOrThrow({ where: { slotId: slot.id } })).profileId, replacement);
  assert.equal(await db.assignmentWithdrawal.count({ where: { profileId: own, closedAt: null } }), 0, "immediate replacement must not offer Undo");

  let record = await withdrawal();
  assert.equal(await withdrawalUndoAvailable(db, actor, record.id), true);
  assert.equal(await withdrawalUndoAvailable(db, other, record.id), false);
  assert.equal((await ownCalendarUndos(actor, [mass.id])).get(mass.id)?.id, record.id, "Undo must survive a fresh calendar query");
  await assert.rejects(db.$transaction((tx) => undoWithdrawal(tx, other, record.id)));
  await db.$transaction((tx) => undoWithdrawal(tx, actor, record.id));
  assert.equal((await db.assignment.findUniqueOrThrow({ where: { slotId: slot.id } })).profileId, own);
  assert.ok((await db.assignmentWithdrawal.findUniqueOrThrow({ where: { id: record.id } })).closedAt);

  record = await withdrawal();
  await db.$transaction((tx) => savePositionAssignment(tx, slot.id, replacement, actor));
  await clear();
  assert.equal(await withdrawalUndoAvailable(db, actor, record.id), false, "clearing a subsequently filled position must not revive Undo");
  await assert.rejects(db.$transaction((tx) => undoWithdrawal(tx, actor, record.id)));

  record = await withdrawal();
  const flag = await db.serviceUnavailability.create({ data: { profileId: own, serviceId: mass.id, createdById: actor } });
  await assert.rejects(db.$transaction((tx) => undoWithdrawal(tx, actor, record.id)));
  assert.equal(await db.assignment.count({ where: { slotId: slot.id } }), 0);
  await db.serviceUnavailability.delete({ where: { id: flag.id } });
  const results = await Promise.allSettled([db.$transaction((tx) => undoWithdrawal(tx, actor, record.id)), db.$transaction((tx) => volunteerForPosition(tx, other, mass.id, slot.id))]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1, "Undo and a competing volunteer cannot both claim the slot");
  assert.equal(await db.assignment.count({ where: { slotId: slot.id } }), 1);
  assert.equal(await withdrawalUndoAvailable(db, actor, record.id), false);
  console.log("PASS: My Schedule confirmation with/without replacement, guardian-managed replacement, replacement eligibility/consent/atomicity, privacy, stale/foreign guards, durable exact-slot Undo, permanent expiry after filling, availability recheck and Undo/volunteer concurrency.");
} finally {
  await db.rota.deleteMany({ where: { id: rotaId } });
  await db.serverProfile.deleteMany({ where: { id: { startsWith: prefix } } });
  await db.auditEvent.deleteMany({ where: { actorId: { in: [actor, other] } } });
  await db.userAccount.deleteMany({ where: { id: { in: [actor, other] } } });
  await db.$disconnect();
}

}
void main().catch((error) => { console.error(error); process.exitCode = 1; });
