import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createPrismaClient } from "../prisma/client";
import { ensureStarterConfiguration } from "../prisma/starter-configuration";
import { buildCalendarImportPlan, importCalendar } from "../src/lib/calendar-import";
import { createServiceWithSlots } from "../src/lib/service-management";
import { savePositionAssignment } from "../src/lib/assignment-management";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = createPrismaClient(), prefix = `calendar-${randomUUID()}`, actor = `${prefix}-actor`, profileId = `${prefix}-server`;
const year = new Date().getUTCFullYear() + 2;
function fixture(id = prefix) {
  const service = (date: string, time: string) => ({ id: `${id}:${date}`, date, weekday: "Sunday", local_time: time, local_datetime: `${date}T${time}:00`, time_zone: "America/Vancouver", title: "Low Mass", form: "low-mass", template_key: "low-mass", liturgical_title: "Test observance", colour: "violet", cotta_style: "plain", source_rule: "test", source_schedule: id, applied_overrides: [], notes: ["Preserve source notes"] });
  return { schema_version: 1 as const, schedule: { id, name: "Test annual source", time_zone: "America/Vancouver", layers: ["parish"], source_files: ["source.pdf"], review_notes: ["Preserve provenance"], calendar_provenance: { sha256: "test-sha" } }, ordo: { source: "calendarium-anglicum" as const, profile_id: "test", profile_name: "Test source", liturgical_year: year, from: `${year}-11-29`, to: `${year + 1}-01-31` }, from: `${year}-11-29`, to: `${year + 1}-01-31`, services: [service(`${year}-11-30`, "23:30"), service(`${year}-12-06`, "14:30"), service(`${year + 1}-01-03`, "07:30")] };
}
async function main() {
  try {
    await ensureStarterConfiguration(db);
    await db.userAccount.create({ data: { id: actor, email: `${actor}@example.test`, displayName: "Import test" } });
    await db.serverProfile.create({ data: { id: profileId, firstName: "Test", lastName: "Server", kind: "ADULT", dateOfBirth: new Date("1990-01-01"), accountId: actor } });
    const ac = await db.role.findUniqueOrThrow({ where: { abbreviation: "AC" } });
    await db.roleQualification.create({ data: { profileId, roleId: ac.id, grantedById: actor } });
    const input = fixture();
    const plan = buildCalendarImportPlan(input);
    assert.deepEqual(plan.months.map(m => [m.month, m.start, m.end]), [[`${year}-11`, `${year}-11-01`, `${year}-11-30`], [`${year}-12`, `${year}-12-01`, `${year}-12-31`], [`${year+1}-01`, `${year+1}-01-01`, `${year+1}-01-31`]]);
    assert.throws(() => buildCalendarImportPlan({ ...input, services: [{ ...input.services[0], date: `${year}-11-28` }] }));
    assert.throws(() => buildCalendarImportPlan({ ...input, services: [input.services[0], input.services[0]] }));
    assert.throws(() => buildCalendarImportPlan({ ...input, services: [{ ...input.services[0], local_datetime: `${year}-11-30T22:30:00` }] }));
    const count = () => db.rota.count({ where: { sourceId: { startsWith: prefix } } });
    assert.equal((await importCalendar(db, input, true)).months.length, 3); assert.equal(await count(), 0);
    const first = await importCalendar(db, input); assert.equal(await count(), 3); assert.equal(first.massCount, 3);
    const november = await db.rota.findUniqueOrThrow({ where: { id: first.months[0].id! }, include: { services: true } });
    assert.equal(november.services[0].startsAt.toISOString().slice(0,10), `${year}-12-01`, "late evening remains in its parish-local rota month");
    assert.equal(november.services[0].sourceId, input.services[0].id);
    assert.equal(november.services[0].liturgicalColor, "violet"); assert.equal(november.services[0].cottaStyle, "plain");
    assert.match(JSON.stringify(november.sourceMetadata), /Preserve provenance/); assert.match(JSON.stringify(november.sourceMetadata), /test-sha/);
    const again = await importCalendar(db, input); assert.deepEqual(again.months.map(m=>m.id), first.months.map(m=>m.id));
    const template = await db.serviceTemplate.findUniqueOrThrow({ where: { key: "low-mass" } });
    const manual = await db.$transaction(tx=>createServiceWithSlots(tx, { rotaId: first.months[1].id!, name: "Manual Mass retained", startsAt: new Date(`${year}-12-12T18:00:00Z`), templateId: template.id }));
    const manualSlot = await db.positionSlot.findFirstOrThrow({ where: { serviceId: manual.id, requirement: { roleId: ac.id } } });
    await db.$transaction(tx=>savePositionAssignment(tx, manualSlot.id, profileId, actor));
    await importCalendar(db, input);
    assert.equal(await db.assignment.count({ where: { slotId: manualSlot.id } }), 1, "manual assignment survives re-import");
    const imported = await db.service.findUniqueOrThrow({ where: { sourceId: input.services[0].id } });
    const slot = await db.positionSlot.findFirstOrThrow({ where: { serviceId: imported.id, requirement: { roleId: ac.id } } });
    await db.$transaction(tx=>savePositionAssignment(tx, slot.id, profileId, actor));
    const ids = async () => (await db.service.findMany({ where: { rotaId: { in: first.months.map(m=>m.id!) } }, orderBy: { id: "asc" } })).map(m=>m.id);
    const beforeIds = await ids();
    await assert.rejects(importCalendar(db, input), /assignments/); assert.deepEqual(await ids(), beforeIds);
    await db.assignment.deleteMany({ where: { slotId: slot.id } });
    await db.rota.update({ where: { id: first.months[2].id! }, data: { state: "PUBLISHED" } });
    await assert.rejects(importCalendar(db, input), /PUBLISHED/); assert.deepEqual(await ids(), beforeIds, "a protected later month leaves earlier months unchanged");
    const legacy = fixture(`${prefix}-legacy`);
    await db.rota.create({ data: { name: "Legacy annual rota", sourceId: legacy.schedule.id, startDate: new Date(legacy.from), endDate: new Date(legacy.to), state: "PUBLISHED" } });
    await assert.rejects(importCalendar(db, legacy), /whole-file import/);
    assert.equal(await db.rota.count({ where: { sourceId: { startsWith: `${legacy.schedule.id}:` } } }), 0);
    const concurrent = fixture(`${prefix}-concurrent`);
    const outcomes = await Promise.all([importCalendar(db, concurrent), importCalendar(db, concurrent)]);
    assert.deepEqual(outcomes[0].months.map(m=>m.id), outcomes[1].months.map(m=>m.id));
    console.log("PASS: monthly/local-time/year-boundary grouping, dry run, metadata, stable re-imports, manual assignment retention, protected-month atomicity, legacy protection and concurrent imports.");
  } finally {
    const rotas = await db.rota.findMany({ where: { sourceId: { startsWith: prefix } }, select: { id: true } });
    await db.rota.deleteMany({ where: { id: { in: rotas.map(r=>r.id) } } });
    await db.serverProfile.deleteMany({ where: { id: profileId } });
    await db.auditEvent.deleteMany({ where: { OR: [{ entityId: { in: rotas.map(r=>r.id) } }, { actorId: actor }] } });
    await db.userAccount.deleteMany({ where: { id: actor } }); await db.$disconnect();
  }
}
void main().catch(e=>{console.error(e);process.exitCode=1});
