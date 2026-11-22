import assert from "node:assert/strict";
import test from "node:test";
import { massStaffing, type StaffingSlot } from "./mass-staffing";
import { fullMassStaffing } from "../../prisma/staffing-rules";

function slots(requirements: readonly (readonly [string, number])[], missing: string[] = []): StaffingSlot[] {
  return requirements.flatMap(([role, count]) => Array.from({ length: count }, (_, index) => ({ state: "ASSIGNED", requirement: { requiredCount: count, role: { abbreviation: role, name: role } }, assignment: missing.includes(`${role}${index + 1}`) ? null : { profileId: `${role}-${index + 1}` } })));
}
test("Daily and Low Masses require one server and prefer two; clergy do not count", () => {
  for (const key of ["daily-mass", "low-mass"]) {
    assert.deepEqual([massStaffing(key, []).severity, massStaffing(key, []).missing], ["error", 2]);
    const one = slots([["CE", 1], ["AC", 2]], ["AC2"]);
    assert.deepEqual([massStaffing(key, one).severity, massStaffing(key, one).missing], ["warning", 1]);
    assert.equal(massStaffing(key, slots([["AC", 2]])).severity, "complete");
    assert.equal(massStaffing(key, slots([["CE", 1]])).missing, 2);
  }
});
test("Sung/Solemn require eight servers and Solemn High requires ten, even with legacy incomplete slots", () => {
  assert.equal(massStaffing("solemn-mass", []).missing, 8);
  assert.equal(massStaffing("sung-mass", slots([["AC", 2]] )).missing, 6);
  assert.equal(massStaffing("solemn-high-mass", []).missing, 10);
  assert.equal(massStaffing("solemn-mass", slots(fullMassStaffing)).severity, "complete");
  const ordinary = slots(fullMassStaffing);
  assert.deepEqual([massStaffing("solemn-high-mass", ordinary).severity, massStaffing("solemn-high-mass", ordinary).missing], ["error", 2]);
});
test("a thurifer covering the boat is a warning only when every other required role is filled", () => {
  const boat = massStaffing("solemn-mass", slots(fullMassStaffing, ["BB1"]));
  assert.equal(boat.severity, "warning"); assert.equal(boat.missing, 1); assert.match(boat.detail, /thurifer can handle the boat/);
  const two = massStaffing("solemn-mass", slots(fullMassStaffing, ["BB1", "TB2"]));
  assert.equal(two.severity, "error"); assert.equal(two.missing, 2);
  const noThurifer = massStaffing("solemn-mass", slots(fullMassStaffing, ["TH1", "BB1"]));
  assert.equal(noThurifer.severity, "error"); assert.equal(noThurifer.missing, 2);
});
test("clergy and default bishop-specific positions are excluded from ordinary Mass vacancies", () => {
  // Four distinct torchbearer positions are needed for Solemn High Mass.
  const high = slots([["AC", 2], ["TH", 1], ["CR", 1], ["TB", 4], ["MC", 1], ["BB", 1], ["CE", 1], ["VI", 2]], ["CE1", "VI1", "VI2"]);
  assert.equal(massStaffing("solemn-high-mass", high).missing, 0);
});
test("a server is not counted twice, cancelled positions do not count, and custom staffing is respected", () => {
  const duplicated = slots([["AC", 2]]); duplicated[1].assignment = duplicated[0].assignment;
  assert.equal(massStaffing("low-mass", duplicated).severity, "warning");
  duplicated[0].state = "CANCELLED"; duplicated[1].state = "CANCELLED";
  assert.equal(massStaffing("low-mass", duplicated).severity, "error");
  const custom = slots([["AC", 3]], ["AC3"]);
  assert.equal(massStaffing("custom-mass", custom).missing, 1);
  assert.equal(massStaffing("custom-mass", custom).severity, "error");
});


test("retiring the extra torchbearer pair reduces a high Mass requirement and reopening it restores the count", () => {
  const high = slots([["AC", 2], ["TH", 1], ["CR", 1], ["TB", 4], ["MC", 1], ["BB", 1]]);
  const torches = high.filter((slot) => slot.requirement.role.abbreviation === "TB");
  for (const slot of torches.slice(2)) { slot.state = "CANCELLED"; slot.assignment = null; }
  assert.equal(massStaffing("solemn-high-mass", high).missing, 0);
  for (const slot of torches.slice(2)) slot.state = "OPEN";
  assert.equal(massStaffing("solemn-high-mass", high).missing, 2);
  assert.equal(massStaffing("sung-mass", high).missing, 2);
});

test("structured tooltip rows share the staffing policy and explain minimum/preferred exceptions", () => {
  const high = massStaffing("solemn-high-mass", []);
  assert.equal(high.shortages.reduce((sum, gap) => sum + gap.count, 0), 10);
  assert.equal(high.shortages.find((gap) => gap.role === "Torchbearer")?.count, 4);
  assert.ok(!high.shortages.some((gap) => gap.role === "Celebrant"));
  const low = massStaffing("low-mass", []);
  assert.deepEqual(low.shortages, [{ role: "Altar Server", count: 2 }]);
  assert.match(low.note!, /one server is required/);
  const preferred = massStaffing("low-mass", slots([["AC", 2]], ["AC2"]));
  assert.match(preferred.note!, /Minimum met/);
  const boat = massStaffing("solemn-mass", slots(fullMassStaffing, ["BB1"]));
  assert.deepEqual(boat.shortages, [{ role: "Boat Bearer", count: 1 }]);
  assert.match(boat.note!, /thurifer can carry/);
});

test("team counts match the shortage badge and separate bishop duties from clergy", () => {
  const high = slots([["AC", 2], ["TH", 1], ["CR", 1], ["TB", 4], ["MC", 1], ["BB", 1], ["VI", 2], ["CE", 1], ["DE", 1], ["SD", 1]]);
  for (const slot of high) if (slot.requirement.role.abbreviation !== "TH") slot.assignment = null;
  const result = massStaffing("solemn-high-mass", high);
  assert.equal(result.missing, 9);
  assert.deepEqual(result.team, { assigned: 1, total: 10, additionalRoles: ["VI"], additionalAssigned: 0, additionalTotal: 2 });
  high.find((slot) => slot.requirement.role.abbreviation === "VI")!.assignment = { profileId: "bishop-duty" };
  high.find((slot) => slot.requirement.role.abbreviation === "CE")!.assignment = { profileId: "priest" };
  const changed = massStaffing("solemn-high-mass", high);
  assert.equal(changed.missing, 9); assert.equal(changed.team.assigned, 1); assert.equal(changed.team.additionalAssigned, 1);
});

test("coverage remains consistent for minimum/preferred warnings, retired pairs and custom roles", () => {
  const low = massStaffing("low-mass", slots([["AC", 2], ["VI", 2], ["CE", 1]], ["AC2", "VI1", "VI2"]));
  assert.equal(low.team.assigned, 1); assert.equal(low.team.total, 2); assert.equal(low.missing, 1); assert.equal(low.severity, "warning");
  const boat = massStaffing("solemn-mass", slots(fullMassStaffing, ["BB1"]));
  assert.equal(boat.team.assigned, 7); assert.equal(boat.team.total, 8); assert.equal(boat.missing, 1); assert.equal(boat.severity, "warning");
  const highSlots = slots([["AC", 2], ["TH", 1], ["CR", 1], ["TB", 4], ["MC", 1], ["BB", 1], ["VI", 2]], ["TH1", "VI1", "VI2"]);
  for (const slot of highSlots.filter((slot) => slot.requirement.role.abbreviation === "TB").slice(2)) { slot.state = "CANCELLED"; slot.assignment = null; }
  const high = massStaffing("solemn-high-mass", highSlots);
  assert.equal(high.team.total, 8); assert.equal(high.team.assigned, 7); assert.equal(high.missing, 1);
  const custom = massStaffing("custom", slots([["AC", 3], ["VI", 2], ["CE", 1]], ["AC3", "VI2"]));
  assert.equal(custom.team.total, 5); assert.equal(custom.team.assigned, 3); assert.deepEqual(custom.team.additionalRoles, []);
  for (const status of [low, boat, high, custom, massStaffing("solemn-high-mass", [])]) assert.equal(status.team.total - status.team.assigned, status.missing);
});
