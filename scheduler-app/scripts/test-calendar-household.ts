import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import { householdCalendarRoles, ownCalendarRoles } from "../src/lib/calendar-assignments";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const prefix = `calendar-household-${randomUUID()}-`;
const accountId = prefix + "account", otherId = prefix + "other", rotaId = prefix + "rota", roleId = prefix + "role";
async function main() {
  try {
    for (const id of [accountId, otherId]) await prisma.userAccount.create({ data: { id, email: `${id}@example.test`, displayName: "Calendar Test" } });
    await prisma.role.create({ data: { id: roleId, name: prefix + "Acolyte", abbreviation: prefix + "AC" } });
    await prisma.rota.create({ data: { id: rotaId, name: "Isolated calendar test", state: "PUBLISHED", startDate: new Date("2030-01-01"), endDate: new Date("2030-01-31") } });
    const service = await prisma.service.create({ data: { rotaId, name: "Family Mass", startsAt: new Date("2030-01-06T18:00:00Z") } });
    const requirement = await prisma.positionRequirement.create({ data: { serviceId: service.id, roleId, requiredCount: 4, displayOrder: 0 } });
    for (const [index, name] of ["Adult", "Child", "Sibling", "Unrelated"].entries()) {
      const profile = await prisma.serverProfile.create({ data: { id: prefix + name, firstName: name, lastName: "Example", dateOfBirth: new Date("2015-01-01"), kind: index === 0 ? "ADULT" : "MINOR", accountId: index === 0 ? accountId : undefined, managerId: index === 0 ? undefined : index === 3 ? otherId : accountId } });
      await prisma.positionSlot.create({ data: { serviceId: service.id, requirementId: requirement.id, slotNumber: index + 1, state: "ASSIGNED", assignment: { create: { profileId: profile.id } } } });
    }
    const ids = [service.id];
    const roles = await householdCalendarRoles(accountId, ids);
    assert.deepEqual(roles.get(service.id)?.map((entry) => entry.name), ["Child E.", "Sibling E."]);
    assert.ok(roles.get(service.id)?.every((entry) => entry.role.includes("Acolyte")));
    assert.equal((await ownCalendarRoles(accountId, ids)).size, 1, "adult assignment remains separate for withdrawal controls");
    assert.deepEqual((await householdCalendarRoles(otherId, ids)).get(service.id)?.map((entry) => entry.name), ["Unrelated E."]);
    assert.equal((await householdCalendarRoles(undefined, ids)).size, 0);
    assert.equal((await householdCalendarRoles(accountId, [])).size, 0);
    assert.equal((await householdCalendarRoles(accountId, ["unauthorized-calendar-mass"])).size, 0);
    await prisma.positionSlot.updateMany({ where: { assignment: { profileId: prefix + "Child" } }, data: { state: "CANCELLED" } });
    assert.deepEqual((await householdCalendarRoles(accountId, ids)).get(service.id)?.map((entry) => entry.name), ["Sibling E."]);
    console.log("PASS: household calendar includes all managed minors, excludes other accounts, separates adult actions, and respects Mass scope and cancelled slots.");
  } finally {
    await prisma.rota.deleteMany({ where: { id: rotaId } });
    await prisma.serverProfile.deleteMany({ where: { id: { startsWith: prefix } } });
    await prisma.role.deleteMany({ where: { id: roleId } });
    await prisma.userAccount.deleteMany({ where: { id: { in: [accountId, otherId] } } });
    await prisma.$disconnect();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
