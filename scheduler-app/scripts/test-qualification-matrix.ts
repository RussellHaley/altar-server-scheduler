import assert from "node:assert/strict";
import { createPrismaClient } from "../prisma/client";
import { ensureStarterConfiguration } from "../prisma/starter-configuration";
import { setQualification } from "../src/lib/qualification-management";
import { createServiceWithSlots } from "../src/lib/service-management";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = createPrismaClient();
async function main() {
  await ensureStarterConfiguration(db);
  await db.userAccount.create({ data: { id: "qualification-actor", email: "russ.haley@gmail.com", displayName: "Matrix Administrator", isAdministrator: true } });
  await db.userAccount.create({ data: { id: "qualification-nonadmin", email: "server@example.test", displayName: "Matrix Server", isAdministrator: false } });
  for (const [id, firstName, status] of [["matrix-alex", "Alex", "ACTIVE"], ["matrix-jamie", "Jamie", "ACTIVE"], ["matrix-inactive", "Inactive", "INACTIVE"]] as const) {
    await db.serverProfile.create({ data: { id, firstName, lastName: "Matrix", kind: "ADULT", dateOfBirth: new Date("1990-01-01"), status, accountId: id === "matrix-alex" ? "qualification-actor" : id === "matrix-jamie" ? "qualification-nonadmin" : undefined } });
  }
  const roles = await db.role.findMany({ where: { isActive: true }, orderBy: { displayOrder: "asc" } });
  const role = roles[0];
  const input = { profileId: "matrix-alex", roleId: role.id, enabled: true, expected: false };
  await db.$transaction((tx) => setQualification(tx, "qualification-actor", input));
  const grant = await db.roleQualification.findUniqueOrThrow({ where: { profileId_roleId: { profileId: input.profileId, roleId: role.id } } });
  assert.equal(grant.grantedById, "qualification-actor");
  await assert.rejects(db.$transaction((tx) => setQualification(tx, "qualification-actor", input)), /changed elsewhere/);
  await assert.rejects(db.$transaction(async (tx) => { await setQualification(tx, "qualification-actor", { ...input, enabled: false, expected: true }); throw new Error("rollback fixture"); }), /rollback fixture/);
  assert.equal(await db.roleQualification.count({ where: { id: grant.id } }), 1);
  const template = await db.serviceTemplate.findUniqueOrThrow({ where: { key: "low-mass" } });
  const rota = await db.rota.create({ data: { id: "matrix-rota", name: "Matrix test only", startDate: new Date("2026-11-01"), endDate: new Date("2026-11-30"), state: "PUBLISHED", publishedAt: new Date() } });
  const mass = await db.$transaction((tx) => createServiceWithSlots(tx, { rotaId: rota.id, name: "Matrix past Mass", startsAt: new Date("2026-11-19T17:30:00Z"), templateId: template.id }));
  const slot = await db.positionSlot.findFirstOrThrow({ where: { serviceId: mass.id } });
  await db.positionSlot.update({ where: { id: slot.id }, data: { state: "ASSIGNED" } });
  const assignment = await db.assignment.create({ data: { slotId: slot.id, profileId: "matrix-alex", assignedById: "qualification-actor" } });
  await db.$transaction((tx) => setQualification(tx, "qualification-actor", { ...input, enabled: false, expected: true }));
  assert.equal(await db.roleQualification.count({ where: { id: grant.id } }), 0);
  assert.equal(await db.assignment.count({ where: { id: assignment.id } }), 1);
  const inactiveRole = await db.role.create({ data: { name: "Retired qualification", abbreviation: "RETIRED-TEST", isActive: false } });
  await assert.rejects(db.$transaction((tx) => setQualification(tx, "qualification-actor", { ...input, roleId: inactiveRole.id })), /inactive/);
  await assert.rejects(db.$transaction((tx) => setQualification(tx, "qualification-actor", { ...input, profileId: "missing" })), /no longer exists/);
  const concurrent = await Promise.allSettled([db.$transaction((tx) => setQualification(tx, "qualification-actor", input)), db.$transaction((tx) => setQualification(tx, "qualification-actor", input))]);
  assert.equal(concurrent.filter((value) => value.status === "fulfilled").length, 1);
  assert.equal(await db.roleQualification.count({ where: { profileId: input.profileId, roleId: role.id } }), 1);
  assert.equal(await db.auditEvent.count({ where: { entityType: "RoleQualification", action: "grant" } }), 2);
  assert.equal(await db.auditEvent.count({ where: { entityType: "RoleQualification", action: "revoke" } }), 1);
  console.log(JSON.stringify({ result: "PASS grant/revoke, audit, assignment preservation, rollback, stale/concurrent writes and inactive-role validation", roleId: role.id, roleName: role.name, profileId: input.profileId }));
}
main().finally(() => db.$disconnect()).catch((error) => { console.error(error); process.exitCode = 1; });
