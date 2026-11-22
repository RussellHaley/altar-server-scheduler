import assert from "node:assert/strict";
import test from "node:test";
import { availabilityDate, massTime, parishDateKey } from "./parish-time";

test("services near UTC midnight use the parish calendar day", () => {
  assert.equal(parishDateKey(new Date("2026-11-15T01:00:00Z")), "2026-11-14");
});

test("Mass times follow Vancouver daylight saving time", () => {
  assert.match(massTime(new Date("2026-01-15T18:30:00Z")), /10:30/);
  assert.match(massTime(new Date("2026-07-15T18:30:00Z")), /11:30/);
});

test("unavailable calendar dates do not shift to the previous day", () => {
  assert.equal(availabilityDate(new Date("2026-11-15T00:00:00Z")), "Nov 15, 2026");
});
