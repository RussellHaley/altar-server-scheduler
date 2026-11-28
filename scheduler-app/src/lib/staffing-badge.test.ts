import assert from "node:assert/strict";
import test from "node:test";
import { massStaffing } from "./mass-staffing";
import { showStaffingBadge } from "./staffing-badge";
import { serviceInstant } from "./zoned-time";

test("shortage badges appear only before the Mass starts, for errors and warnings", () => {
  const now = new Date("2026-11-19T18:00:00Z");
  const error = massStaffing("low-mass", []);
  const warning = { ...error, severity: "warning" as const, missing: 1 };
  for (const status of [error, warning]) {
    assert.equal(showStaffingBadge(status, new Date("2026-11-19T17:59:59Z"), now), false);
    assert.equal(showStaffingBadge(status, now, now), false);
    assert.equal(showStaffingBadge(status, new Date("2026-11-19T18:00:01Z"), now), true);
  }
  assert.equal(showStaffingBadge({ ...error, missing: 0 }, new Date("2026-11-20T18:00:00Z"), now), false);
});

test("preview badges compare parish time rather than the browser timezone", () => {
  const status = massStaffing("solemn-mass", []);
  const now = serviceInstant("2026-11-19", "10:00");
  assert.equal(showStaffingBadge(status, { date: "2026-11-19", time: "09:30" }, now), false);
  assert.equal(showStaffingBadge(status, { date: "2026-11-19", time: "10:30" }, now), true);
  assert.equal(showStaffingBadge(status, { date: "2026-11-19", time: "" }, now), false);
  assert.equal(showStaffingBadge(status, { date: "2027-02-30", time: "10:30" }, now), false);
});
