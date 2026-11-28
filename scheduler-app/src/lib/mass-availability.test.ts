import assert from "node:assert/strict";
import test from "node:test";
import { massAvailability } from "./mass-availability";
import { serviceInstant } from "./zoned-time";
const morning = serviceInstant("2035-01-07", "07:30"), afternoon = serviceInstant("2035-01-07", "15:30");

test("a Mass-only flag does not block another Mass on the same date", () => {
  const profile = { availabilityOverrides: [], serviceUnavailabilities: [{ serviceId: "afternoon" }] };
  assert.equal(massAvailability(profile, "morning", morning).unavailable, false);
  assert.equal(massAvailability(profile, "afternoon", afternoon).massUnavailable, true);
});
test("day/range blocks cover every Mass on included parish dates", () => {
  const profile = { serviceUnavailabilities: [], availabilityOverrides: [{ startsAt: new Date("2035-01-07"), endsAt: new Date("2035-01-09"), isAvailable: false }] };
  assert.equal(massAvailability(profile, "morning", morning).dateUnavailable, true);
  assert.equal(massAvailability(profile, "afternoon", afternoon).dateUnavailable, true);
  assert.equal(massAvailability(profile, "last-day", serviceInstant("2035-01-09", "18:30")).unavailable, true);
  assert.equal(massAvailability(profile, "following-day", serviceInstant("2035-01-10", "09:30")).unavailable, false);
});
test("undoing a Mass-only flag does not clear a separate day block", () => {
  const profile = { serviceUnavailabilities: [], availabilityOverrides: [{ startsAt: new Date("2035-01-07"), endsAt: new Date("2035-01-07"), isAvailable: false }] };
  assert.deepEqual(massAvailability(profile, "afternoon", afternoon), { massUnavailable: false, dateUnavailable: true, unavailable: true });
});
test("a flag follows its Mass identity when its time changes", () => {
  assert.equal(massAvailability({ serviceUnavailabilities: [{ serviceId: "mass" }], availabilityOverrides: [] }, "mass", serviceInstant("2035-01-08", "19:00")).unavailable, true);
});
