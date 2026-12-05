import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import { ensureStarterConfiguration } from "../prisma/starter-configuration";
import { createServiceWithSlots } from "../src/lib/service-management";
import { savePositionAssignment } from "../src/lib/assignment-management";
import { serviceInstant } from "../src/lib/zoned-time";
import { applyBatch, BatchError, createBatch, getBatch, setBatchApproval, completeProfileDetails, getReview } from "../src/lib/mcp/batches";
import { generateFill } from "../src/lib/mcp/plan-assignments";
import type { Operation } from "../src/lib/mcp/input";
import type { Plan } from "../src/lib/mcp/plan-types";
import { proposeAssignments } from "../src/lib/mcp/solver";
import { eligibleServers, listMasses, listStaffingGaps, rotaChanges } from "../src/lib/mcp/reads";

const connection = new URL(process.env.DATABASE_URL ?? "");
assert.ok(connection.pathname.endsWith("_test"), "Use an isolated database ending in _test");
const suffix = randomUUID().slice(0, 8);
const year = new Date().getUTCFullYear() + 2;
const date = `${year}-01-10`;
const actorId = `mcp-admin-${suffix}`;
const actor = { actorId, environment: "scheduler-mcp-test" };
const key = () => randomUUID();
const expectedError = (code: string) => (error: unknown) => error instanceof BatchError && error.code === code;
const previewOf = (batch: Awaited<ReturnType<typeof createBatch>>) => batch.preview as unknown as Plan;

async function reviewed(operation: Operation, input: unknown) {
  const batch = await createBatch(actor, operation, input);
  assert.deepEqual(previewOf(batch).issues, []);
  await setBatchApproval(actor, batch.id, batch.fingerprint, true);
  return batch;
}

async function run() {
  await ensureStarterConfiguration(prisma);
  await prisma.userAccount.create({ data: { id: actorId, displayName: "MCP Fixture Administrator", email: `${actorId}@example.test`, isAdministrator: true } });
  await prisma.userAccount.create({ data: { id: actorId + "-reader", displayName: "MCP Fixture Reader", email: `${actorId}-reader@example.test` } });
  await assert.rejects(createBatch({ ...actor, actorId: actorId + "-reader" }, "servers", {}), expectedError("FORBIDDEN"));
  const role = await prisma.role.findUniqueOrThrow({ where: { abbreviation: "AC" } });
  const serverImport = {
    schemaVersion: 1, profiles: ["A", "B", "C", "D"].map((value) => ({
      rowId: value, firstName: value, lastName: suffix, dateOfBirth: "1990-01-01", kind: "ADULT",
    })),
    qualifications: ["A", "B", "C", "D"].map((value) => ({ rowId: "role-" + value, profileRowId: value, roleCode: "AC" })),
  };
  const rosterBatch = await reviewed("servers", serverImport);
  const rosterKey = key();
  const rosterApplied = await applyBatch(actor, rosterBatch.id, rosterKey);
  assert.deepEqual((await applyBatch(actor, rosterBatch.id, rosterKey)).receipt, rosterApplied.receipt);
  const people = await prisma.serverProfile.findMany({ where: { lastName: suffix }, orderBy: { firstName: "asc" } });
  assert.equal(people.length, 4);
  assert.equal(await prisma.roleQualification.count({ where: { profileId: { in: people.map(({ id }) => id) }, roleId: role.id } }), 4);
  const minor = await createBatch(actor, "servers", { schemaVersion: 1,
    profiles: [{ rowId: "child", firstName: "Child", lastName: suffix, kind: "MINOR" }], qualifications: [] });
  assert.equal((await getReview(actor, minor.id)).incomplete.length, 1);
  await assert.rejects(setBatchApproval(actor, minor.id, minor.fingerprint, true), expectedError("BLOCKED_PREVIEW"));
  const form = new FormData();
  form.set("date:child", `${year - 11}-01-01`);
  form.set("guardian:child", actorId);
  await completeProfileDetails(actor, minor.id, minor.fingerprint, form);
  const complete = await getBatch(actor, minor.id);
  assert.equal((await getReview(actor, minor.id)).incomplete.length, 0);
  await setBatchApproval(actor, complete.id, complete.fingerprint, true);
  await applyBatch(actor, complete.id, key());
  assert.equal(await prisma.serverProfile.count({ where: { managerId: actorId, kind: "MINOR" } }), 1);
  const unchanged = await reviewed("servers", { schemaVersion: 1, profiles: [],
    qualifications: [{ rowId: "existing", profileId: people[0].id, roleCode: "AC" }] });
  assert.equal(previewOf(unchanged).unchanged.length, 1);
  await assert.rejects(applyBatch(actor, unchanged.id, rosterKey), expectedError("IDEMPOTENCY_CONFLICT"));

  const month = `${year}-01`;
  const rota = await prisma.rota.create({ data: { name: suffix, state: "GENERATED", startDate: new Date(month + "-01"), endDate: new Date(month + "-31") } });
  const formId = (await prisma.serviceTemplate.findUniqueOrThrow({ where: { key: "daily-mass" } })).id;
  const future = serviceInstant(date, "09:30");
  const mass = await prisma.$transaction((tx) => createServiceWithSlots(tx, { rotaId: rota.id, name: "Eligible fixture", startsAt: future, templateId: formId }));
  const simultaneous = await prisma.$transaction((tx) => createServiceWithSlots(tx, { rotaId: rota.id, name: "Simultaneous fixture", startsAt: future, templateId: formId }));
  const slots = await prisma.positionSlot.findMany({ where: { serviceId: mass.id, requirement: { roleId: role.id } }, orderBy: { slotNumber: "asc" } });
  const other = await prisma.positionSlot.findFirstOrThrow({ where: { serviceId: simultaneous.id, requirement: { roleId: role.id } } });
  const weekday = new Date(date + "T00:00:00Z").getUTCDay();
  await prisma.availabilityRule.create({ data: { profileId: people[3].id, dayOfWeek: weekday, isAvailable: true, availableFromMinutes: 10 * 60 } });
  await assert.rejects(prisma.$transaction((tx) => savePositionAssignment(tx, slots[0].id, people[3].id, actorId)), /unavailable/);
  assert.ok(!(await eligibleServers({ slotId: slots[0].id })).items.some((profile) => profile.id === people[3].id));

  const proposal = await generateFill(prisma, { rotaId: rota.id, from: date, to: date });
  const fixturePeople = new Set(people.slice(0, 3).map((person) => person.id));
  assert.ok(proposal.assignments.length >= 3);
  assert.ok(proposal.assignments.every((row) => fixturePeople.has(row.profileId) || row.profileId !== people[3].id));
  const fill = await reviewed("fill", proposal);
  await applyBatch(actor, fill.id, key());
  assert.ok(fill.approvedAt === null); // The returned preview is the original record.
  const booked = await prisma.assignment.findMany({ where: { slot: { serviceId: { in: [mass.id, simultaneous.id] } } } });
  assert.equal(booked.length, new Set(booked.map((a) => a.profileId)).size);
  const already = booked[0];
  const occupiedAtOtherMass = (await prisma.positionSlot.findUniqueOrThrow({ where: { id: already.slotId } })).serviceId;
  const across = occupiedAtOtherMass === mass.id ? other.id : slots[0].id;
  await assert.rejects(prisma.$transaction((tx) => savePositionAssignment(tx, across, already.profileId, actorId)), /same time/);

  const secondDate = `${year}-01-19`;
  const second = await prisma.$transaction((tx) => createServiceWithSlots(tx, { rotaId: rota.id, name: "Stale fixture",
    startsAt: serviceInstant(secondDate, "09:30"), templateId: formId }));
  const secondSlots = await prisma.positionSlot.findMany({ where: { serviceId: second.id, requirement: { roleId: role.id } }, orderBy: { slotNumber: "asc" } });
  const scarce = await reviewed("rota", { schemaVersion: 1, rotaId: rota.id,
    assignments: [{ rowId: "x", slotId: secondSlots[0].id, profileId: people[0].id }] });
  const absence = await reviewed("absence", { profileId: people[0].id, from: secondDate, to: secondDate });
  await applyBatch(actor, absence.id, key());
  await assert.rejects(applyBatch(actor, scarce.id, key()), expectedError("STALE_PREVIEW"));
  const draft = await createBatch(actor, "rota", { schemaVersion: 1, rotaId: rota.id,
    assignments: [
      { rowId: "x", slotId: secondSlots[0].id, profileId: people[1].id },
      { rowId: "y", slotId: secondSlots[1].id, profileId: people[2].id },
    ] });
  await assert.rejects(applyBatch(actor, draft.id, key()), expectedError("APPROVAL_REQUIRED"));
  await setBatchApproval(actor, draft.id, draft.fingerprint, true);
  const applyKey = key();
  const [one, two] = await Promise.all([applyBatch(actor, draft.id, applyKey), applyBatch(actor, draft.id, applyKey)]);
  assert.deepEqual(one.receipt, two.receipt);
  const beforeSwap = await prisma.assignment.findMany({ where: { slotId: { in: secondSlots.map(({ id }) => id) } }, orderBy: { profileId: "asc" } });
  const swap = await reviewed("assignment", { rotaId: rota.id, changes: beforeSwap.map((row, i) => ({
    slotId: row.slotId, expectedAssignmentId: row.id, expectedProfileId: row.profileId, profileId: beforeSwap[1 - i].profileId,
  })) });
  await applyBatch(actor, swap.id, key());
  assert.equal((await prisma.assignment.findUniqueOrThrow({ where: { slotId: beforeSwap[0].slotId } })).profileId, beforeSwap[1].profileId);
  const off = await reviewed("deactivate", { profileId: people[1].id });
  await applyBatch(actor, off.id, key());
  assert.ok((await listStaffingGaps({ rotaId: rota.id, from: date, to: secondDate })).items.some((row) => row.needsCover.length));

  const publish = await reviewed("publish", { rotaId: rota.id });
  await applyBatch(actor, publish.id, key());
  const edits = await reviewed("mass", { changes: [
    { operation: "reschedule", massId: second.id, expected: { date: secondDate, time: "09:30", state: "SCHEDULED" }, date: secondDate, time: "10:30" },
    { operation: "cancel", massId: simultaneous.id, expected: { date, time: "09:30", state: "SCHEDULED" } },
    { operation: "add", rotaId: rota.id, name: "Extra fixture", templateKey: "daily-mass", date: secondDate, time: "18:30", cottaStyle: "lace" },
  ] });
  await applyBatch(actor, edits.id, key());
  assert.deepEqual((await rotaChanges({ rotaId: rota.id })).items.map(({ type }) => type).sort(), ["ADDED", "CANCELLED", "UPDATED"]);
  assert.equal((await listMasses({ rotaId: rota.id, from: date, to: secondDate, cottaStyle: "lace" })).total, 1);
  assert.equal((await listMasses({ rotaId: rota.id, from: date, to: secondDate })).items.some((row) => row.id === simultaneous.id), false);
  assert.equal(await prisma.assignment.count({ where: { slot: { serviceId: simultaneous.id } } }), booked.filter((item) => item.slotId !== slots[0].id && item.slotId !== slots[1].id).length);

  const feb = `${year}-02-03`;
  const schedule = { id: "fixture-ordo-" + suffix, name: "Ordo fixture", time_zone: "America/Vancouver", layers: [], source_files: [] };
  const ordo = {
    schema_version: 1, schedule, ordo: { source: "calendarium-anglicum", profile_id: "fixture", profile_name: "Fixture",
      liturgical_year: year, from: feb, to: feb }, from: feb, to: feb,
    services: [{ id: schedule.id + ":mass", date: feb, weekday: "Tuesday", local_time: "09:30", local_datetime: feb + "T09:30:00",
      time_zone: schedule.time_zone, title: "Ordo Fixture Mass", form: "Daily Mass", template_key: "daily-mass",
      source_rule: "fixture", source_schedule: schedule.id, applied_overrides: [], notes: [] }],
  };
  const importBatch = await reviewed("ordo", ordo);
  await applyBatch(actor, importBatch.id, key());
  const replay = await reviewed("ordo", ordo);
  assert.equal(previewOf(replay).unchanged.length, 1);
  assert.equal(previewOf(replay).changes.length, 0);
  assert.equal((await prisma.rota.findUniqueOrThrow({ where: { sourceId: schedule.id + ":" + feb.slice(0, 7) } })).state, "GENERATED");

  const fixture = (id: string, candidates: string[]) => ({ id, startsAt: future.toISOString(), day: date, massId: "matching",
    helpsMinimum: false, clergy: false, candidates: candidates.map((profileId) => ({ profileId, workload: 0, alreadyServingThatDay: false })) });
  const matching = await proposeAssignments([fixture("1", ["A", "B"]), fixture("2", ["A", "C"]), fixture("3", ["A", "C"])]);
  assert.equal(matching.assignments.length, 3);

  const minimumDate = `${year}-03-10`;
  const minimumRota = await prisma.rota.create({ data: {
    name: "Minimum coverage fixture", state: "GENERATED", startDate: new Date(minimumDate), endDate: new Date(minimumDate),
  } });
  const startsAt = serviceInstant(minimumDate, "09:30");
  const sungForm = await prisma.serviceTemplate.findUniqueOrThrow({ where: { key: "sung-mass" } });
  const [daily, sung] = await prisma.$transaction(async (tx) => [
    await createServiceWithSlots(tx, { rotaId: minimumRota.id, name: "Daily fixture", startsAt, templateId: formId }),
    await createServiceWithSlots(tx, { rotaId: minimumRota.id, name: "Sung fixture", startsAt, templateId: sungForm.id }),
  ]);
  const [assigned, remaining] = await prisma.positionSlot.findMany({ where: { serviceId: daily.id, requirement: { roleId: role.id } }, orderBy: { slotNumber: "asc" } });
  const thurifer = await prisma.role.findUniqueOrThrow({ where: { abbreviation: "TH" } });
  const thuriferSlot = await prisma.positionSlot.findFirstOrThrow({ where: { serviceId: sung.id, requirement: { roleId: thurifer.id } } });
  const candidate = people[0];
  const existingServer = people[2];
  await prisma.roleQualification.create({ data: { profileId: candidate.id, roleId: thurifer.id, grantedById: actorId } });
  await prisma.$transaction((tx) => savePositionAssignment(tx, assigned.id, existingServer.id, actorId));
  const otherServers = await prisma.serverProfile.findMany({ where: { status: "ACTIVE", id: { not: candidate.id } }, select: { id: true } });
  await prisma.serviceUnavailability.createMany({ data: otherServers.flatMap(({ id }) =>
    (id === existingServer.id ? [sung] : [daily, sung]).map(({ id: serviceId }) => ({ profileId: id, serviceId, createdById: actorId })),
  ) });
  const minimumScope = { rotaId: minimumRota.id, from: minimumDate, to: minimumDate };
  assert.deepEqual((await generateFill(prisma, minimumScope)).assignments.map(({ slotId }) => slotId), [thuriferSlot.id]);
  await prisma.serviceUnavailability.create({ data: { profileId: existingServer.id, serviceId: daily.id, createdById: actorId } });
  assert.deepEqual((await generateFill(prisma, minimumScope)).assignments.map(({ slotId }) => slotId), [remaining.id]);
  console.log("PASS: shared eligibility, solver, roster/Ordo imports, stale and idempotent apply, swaps, cancellation and publication history.");
}

run().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
