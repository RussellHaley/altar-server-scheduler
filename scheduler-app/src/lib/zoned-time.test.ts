import assert from "node:assert/strict";
import test from "node:test";
import { parishDateKey } from "./parish-time";
import { serviceInstant, serviceTimeValue, zonedLocalDateTimeToUtc } from "./zoned-time";

test("separate parish date/time fields round-trip without using the server's UTC clock", () => {
  const date = serviceInstant("2026-12-06", "15:30");
  assert.equal(parishDateKey(date), "2026-12-06"); assert.equal(serviceTimeValue(date), "15:30");
  assert.notEqual(date.toISOString().slice(11, 16), "15:30");
});

test("historical winter and summer local times use the correct offset", () => {
  assert.equal(zonedLocalDateTimeToUtc("2025-01-15T10:30:00", "America/Vancouver").toISOString(), "2025-01-15T18:30:00.000Z");
  assert.equal(zonedLocalDateTimeToUtc("2025-07-15T10:30:00", "America/Vancouver").toISOString(), "2025-07-15T17:30:00.000Z");
});

test("nonexistent and repeated local times require an explicit correction", () => {
  assert.throws(() => zonedLocalDateTimeToUtc("2025-03-09T02:30:00", "America/Vancouver"), /does not exist/);
  assert.throws(() => zonedLocalDateTimeToUtc("2025-11-02T01:30:00", "America/Vancouver"), /occurs twice/);
  assert.throws(() => serviceInstant("2026-02-30", "10:30"), /valid date/);
  assert.throws(() => serviceInstant("2026-11-15", "25:00"), /valid date/);
});
