import { test } from "node:test";
import assert from "node:assert/strict";
import { filterCalendarMasses } from "./calendar-scope";

test("calendar scopes separate household assignments from staffing opportunities", () => {
  const masses = [
    { id: "own-complete", ownRole: "Acolyte", staffing: { missing: 0 } },
    { id: "child-needs-servers", householdRoles: [{ name: "Child", role: "Acolyte" }], staffing: { missing: 1 } },
    { id: "unrelated-needs-servers", staffing: { missing: 2 } },
    { id: "unrelated-complete", staffing: { missing: 0 } },
    { id: "withdrawn", withdrawalUndo: { id: "undo" }, staffing: { missing: 1 } },
  ];
  assert.deepEqual(filterCalendarMasses(masses, "all").map((mass) => mass.id), masses.map((mass) => mass.id));
  assert.deepEqual(filterCalendarMasses(masses, "needs-servers").map((mass) => mass.id), ["child-needs-servers", "unrelated-needs-servers", "withdrawn"]);
  assert.deepEqual(filterCalendarMasses(masses, "household").map((mass) => mass.id), ["own-complete", "child-needs-servers", "withdrawn"]);
  assert.equal(masses.length, 5, "filtering does not remove entries from the original calendar");
});
