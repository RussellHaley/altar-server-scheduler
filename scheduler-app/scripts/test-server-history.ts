import assert from "node:assert/strict";
import { createPrismaClient } from "../prisma/client";
import { ensureStarterConfiguration } from "../prisma/starter-configuration";
import { createServiceWithSlots } from "../src/lib/service-management";
import { lastServedDates } from "../src/lib/server-history";
import { parishDateKey } from "../src/lib/parish-time";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = createPrismaClient();
async function main() {
  await ensureStarterConfiguration(db);
  await db.userAccount.create({ data: { id: "qualification-actor", email: "history-admin@example.test", displayName: "History Administrator" } });
  await db.serverProfile.createMany({ data: ([
    ["matrix-alex", "Alex", "ACTIVE"], ["matrix-jamie", "Jamie", "ACTIVE"], ["matrix-inactive", "Inactive", "INACTIVE"],
  ] as const).map(([id, firstName, status]) => ({ id, firstName, lastName: "History", kind: "ADULT", dateOfBirth: new Date("1990-01-01"), status })) });
  const template = await db.serviceTemplate.findUniqueOrThrow({ where: { key: "low-mass" } });
  const published = await db.rota.create({ data: { name: "Published history fixture", startDate: new Date("2026-11-01"), endDate: new Date("2026-11-30"), state: "PUBLISHED", publishedAt: new Date() } });
  const archived = await db.rota.create({ data: { name: "Archived history fixture", startDate: new Date("2026-11-01"), endDate: new Date("2026-11-30"), state: "DRAFT" } });
  const draft = await db.rota.create({ data: { name: "Draft history fixture", startDate: new Date("2026-11-01"), endDate: new Date("2026-11-30"), state: "DRAFT" } });
  async function assign(rotaId: string, startsAt: string, unavailable = false, cancelled = false, profileId = "matrix-jamie") {
    const service = await db.$transaction((tx) => createServiceWithSlots(tx, { rotaId, name: "History fixture Mass", startsAt: new Date(startsAt), templateId: template.id }));
    const slot = await db.positionSlot.findFirstOrThrow({ where: { serviceId: service.id } });
    await db.positionSlot.update({ where: { id: slot.id }, data: { state: cancelled ? "CANCELLED" : "ASSIGNED" } });
    await db.assignment.create({ data: { slotId: slot.id, profileId, assignedById: "qualification-actor" } });
    if (unavailable) await db.serviceUnavailability.create({ data: { serviceId: service.id, profileId: "matrix-jamie", createdById: "qualification-actor" } });
  }
  await assign(published.id, "2026-11-19T17:30:00Z", false, false, "matrix-alex");
  await assign(published.id, "2026-11-17T17:30:00Z");
  await assign(archived.id, "2026-11-19T06:30:00Z");
  await db.rota.update({ where: { id: archived.id }, data: { state: "ARCHIVED" } });
  await assign(published.id, "2026-11-19T18:30:00Z", true);
  await assign(published.id, "2026-11-20T18:30:00Z", false, true);
  await assign(draft.id, "2026-11-17T16:30:00Z");
  await assign(published.id, "2026-11-30T18:30:00Z");
  const dates = await lastServedDates(db, new Date("2026-11-20T20:00:00Z"));
  assert.equal(dates.get("matrix-alex")?.toISOString(), "2026-11-19T17:30:00.000Z");
  assert.equal(dates.get("matrix-jamie")?.toISOString(), "2026-11-19T06:30:00.000Z");
  assert.equal(parishDateKey(dates.get("matrix-jamie")!), "2026-11-18");
  assert.equal(dates.has("matrix-inactive"), false);
  const dateBlock = await db.availabilityOverride.create({ data: { profileId: "matrix-jamie", startsAt: new Date("2026-11-18T00:00:00Z"), endsAt: new Date("2026-11-18T00:00:00Z"), isAvailable: false, createdById: "qualification-actor" } });
  try {
    const blocked = await lastServedDates(db, new Date("2026-11-20T20:00:00Z"));
    assert.equal(blocked.get("matrix-jamie")?.toISOString(), "2026-11-17T17:30:00.000Z", "Whole-day unavailability uses the parish date, including late UTC-night Masses");
    await db.availabilityOverride.update({ where: { id: dateBlock.id }, data: { isAvailable: true } });
    const available = await lastServedDates(db, new Date("2026-11-20T20:00:00Z"));
    assert.equal(available.get("matrix-jamie")?.toISOString(), "2026-11-19T06:30:00.000Z", "Available overrides do not remove serving history");
  } finally { await db.availabilityOverride.delete({ where: { id: dateBlock.id } }); }

  const unpublishedProfile = await db.serverProfile.create({ data: { firstName: "Unpublished", lastName: "History", kind: "ADULT", dateOfBirth: new Date("1990-01-01") } });
  const now = new Date("2026-11-20T20:00:00Z");
  for (const [state, startsAt] of [
    ["DRAFT", "2026-11-19T18:30:00Z"],
    ["GENERATED", "2026-11-20T17:30:00Z"],
    ["UNDER_REVIEW", "2026-11-20T19:30:00Z"],
  ] as const) {
    const rota = await db.rota.create({ data: { name: `${state} history fixture`, startDate: new Date("2026-11-01"), endDate: new Date("2026-11-30"), state: "DRAFT" } });
    const service = await db.$transaction((tx) => createServiceWithSlots(tx, { rotaId: rota.id, name: "Unpublished history Mass", startsAt: new Date(startsAt), templateId: template.id }));
    const slot = await db.positionSlot.findFirstOrThrow({ where: { serviceId: service.id } });
    await db.positionSlot.update({ where: { id: slot.id }, data: { state: "ASSIGNED" } });
    await db.assignment.create({ data: { slotId: slot.id, profileId: unpublishedProfile.id, assignedById: "qualification-actor" } });
    await db.rota.update({ where: { id: rota.id }, data: { state } });
    assert.equal((await lastServedDates(db, now)).get(unpublishedProfile.id)?.toISOString(), new Date(startsAt).toISOString(), `${state} visibility must not hide past assignments`);
    await db.rota.update({ where: { id: rota.id }, data: { state: "PUBLISHED", publishedAt: now } });
    await db.rota.update({ where: { id: rota.id }, data: { state: "UNDER_REVIEW", publishedAt: null } });
    assert.equal((await lastServedDates(db, now)).get(unpublishedProfile.id)?.toISOString(), new Date(startsAt).toISOString(), "Unpublishing must preserve Last served");
    await db.rota.update({ where: { id: rota.id }, data: { state: "CANCELLED" } });
    assert.equal((await lastServedDates(db, now)).has(unpublishedProfile.id), false, "Cancelled rotas must not count");
    await db.rota.update({ where: { id: rota.id }, data: { state: "REPLACED" } });
    assert.equal((await lastServedDates(db, now)).has(unpublishedProfile.id), false, "Replaced rotas must not count");
  }
  console.log("PASS latest served history, parish-local date, unpublished/archived history, unpublishing preservation, no history, future/cancelled/replaced/unavailable exclusions");
}
main().finally(() => db.$disconnect()).catch((error) => { console.error(error); process.exitCode = 1; });
