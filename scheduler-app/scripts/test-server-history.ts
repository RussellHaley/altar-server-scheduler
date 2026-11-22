import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { createServiceWithSlots } from "../src/lib/service-management";
import { lastServedDates } from "../src/lib/server-history";
import { parishDateKey } from "../src/lib/parish-time";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = new PrismaClient();
async function main() {
  const template = await db.serviceTemplate.findUniqueOrThrow({ where: { key: "low-mass" } });
  const archived = await db.rota.create({ data: { name: "Archived history fixture", startDate: new Date("2026-11-01"), endDate: new Date("2026-11-30"), state: "DRAFT" } });
  const draft = await db.rota.create({ data: { name: "Draft history fixture", startDate: new Date("2026-11-01"), endDate: new Date("2026-11-30"), state: "DRAFT" } });
  async function assign(rotaId: string, startsAt: string, unavailable = false, cancelled = false) {
    const service = await db.$transaction((tx) => createServiceWithSlots(tx, { rotaId, name: "History fixture Mass", startsAt: new Date(startsAt), templateId: template.id }));
    const slot = await db.positionSlot.findFirstOrThrow({ where: { serviceId: service.id } });
    await db.positionSlot.update({ where: { id: slot.id }, data: { state: cancelled ? "CANCELLED" : "ASSIGNED" } });
    await db.assignment.create({ data: { slotId: slot.id, profileId: "matrix-jamie", assignedById: "qualification-actor" } });
    if (unavailable) await db.serviceUnavailability.create({ data: { serviceId: service.id, profileId: "matrix-jamie", createdById: "qualification-actor" } });
  }
  await assign("matrix-rota", "2026-11-17T17:30:00Z");
  await assign(archived.id, "2026-11-19T06:30:00Z");
  await db.rota.update({ where: { id: archived.id }, data: { state: "ARCHIVED" } });
  await assign("matrix-rota", "2026-11-19T18:30:00Z", true);
  await assign("matrix-rota", "2026-11-20T18:30:00Z", false, true);
  await assign(draft.id, "2026-11-20T19:30:00Z");
  await assign("matrix-rota", "2026-11-30T18:30:00Z");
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
  console.log("PASS latest served history, parish-local date, archived history, no history, future/draft/cancelled/unavailable exclusions");
}
main().finally(() => db.$disconnect()).catch((error) => { console.error(error); process.exitCode = 1; });
