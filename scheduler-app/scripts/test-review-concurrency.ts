import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createPrismaClient } from "../prisma/client";
import { ensureStarterConfiguration } from "../prisma/starter-configuration";
import { cancelInvitation, completeEnrollment } from "../src/lib/enrollment-management";
import { createServiceWithSlots, updateServiceDetails } from "../src/lib/service-management";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = createPrismaClient(), prefix = `review-${randomUUID()}`, rotaId = `${prefix}-rota`, actor = `${prefix}-actor`;
const lockWaitLimitMs = 3000, lockPollMs = 25;
async function main() {
  try {
    await ensureStarterConfiguration(db);
    await db.userAccount.create({ data: { id: actor, email: `${actor}@example.test`, displayName: "Review concurrency" } });
    await db.rota.create({ data: { id: rotaId, name: prefix, state: "DRAFT", startDate: new Date("2030-01-01"), endDate: new Date("2030-01-31") } });
    const template = await db.serviceTemplate.findUniqueOrThrow({ where: { key: "low-mass" } });
    let release!: () => void, ready!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; }), locked = new Promise<void>(resolve => { ready = resolve; });
    const blocker = db.$transaction(async tx => { await tx.$queryRaw`SELECT id FROM "Rota" WHERE id = ${rotaId} FOR UPDATE`; ready(); await held; }, { timeout: 10000 });
    await locked;
    const input = { rotaId, name: "Simultaneous Mass", templateId: template.id, startsAt: new Date("2030-01-06T18:00:00Z") };
    const competing = Promise.allSettled([db.$transaction(tx => createServiceWithSlots(tx, input)), db.$transaction(tx => createServiceWithSlots(tx, input))]);
    try {
      const deadline = Date.now() + lockWaitLimitMs;
      while (true) {
        const rows = await db.$queryRaw<{ count: bigint }[]>`SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
        if (Number(rows[0].count) >= 2) break;
        assert.ok(Date.now() < deadline, "Both competing creates must reach the database lock");
        await new Promise(resolve => setTimeout(resolve, lockPollMs));
      }
    } finally { release(); }
    await blocker;
    const outcomes = await competing;
    assert.equal(outcomes.filter(result => result.status === "fulfilled").length, 1, "Concurrent duplicate Mass creation must save exactly one Mass");
    assert.equal(await db.service.count({ where: { rotaId } }), 1);
    const other = await db.$transaction(tx => createServiceWithSlots(tx, { ...input, name: "Other Mass", startsAt: new Date("2030-01-07T18:00:00Z") }));
    const first = await db.service.findFirstOrThrow({ where: { rotaId, id: { not: other.id } } });
    const target = { name: "Concurrent edit target", startsAt: new Date("2030-01-08T18:00:00Z"), templateId: template.id };
    const edits = await Promise.allSettled([first, other].map(mass => db.$transaction(tx => updateServiceDetails(tx, { ...target, id: mass.id }, actor))));
    assert.equal(edits.filter(result => result.status === "fulfilled").length, 1, "Two edits cannot create the same Mass identity");
    assert.equal(await db.service.count({ where: { rotaId, name: target.name } }), 1);
    const invitation = await db.enrollmentInvitation.create({ data: { email: `${actor}@example.test`, tokenHash: prefix, expiresAt: new Date("2040-01-01"), createdById: actor } });
    const competingEnrollment = await Promise.allSettled([
      db.$transaction(tx => completeEnrollment(tx, invitation.id, actor)),
      db.$transaction(tx => cancelInvitation(tx, actor, invitation.id)),
    ]);
    assert.equal(competingEnrollment.filter(result => result.status === "fulfilled").length, 1, "Acceptance and cancellation must have only one winner");
    const saved = await db.enrollmentInvitation.findUniqueOrThrow({ where: { id: invitation.id } });
    assert.notEqual(Boolean(saved.usedAt), Boolean(saved.cancelledAt), "An invitation cannot be both used and cancelled");
    assert.equal(await db.auditEvent.count({ where: { entityId: invitation.id, action: { in: ["accept", "cancel"] } } }), 1);
    if (saved.usedAt) await assert.rejects(db.$transaction(tx => cancelInvitation(tx, actor, invitation.id)), /already been used/);
    else { await db.$transaction(tx => cancelInvitation(tx, actor, invitation.id)); await assert.rejects(db.$transaction(tx => completeEnrollment(tx, invitation.id, actor)), /no longer available/); }
    console.log("PASS: concurrent duplicate Mass creation/edits, single invitation acceptance/cancellation winner, stale attempts and atomic audit.");
  } finally { await db.rota.deleteMany({ where: { id: rotaId } }); await db.enrollmentInvitation.deleteMany({ where: { createdById: actor } }); await db.auditEvent.deleteMany({ where: { actorId: actor } }); await db.userAccount.deleteMany({ where: { id: actor } }); await db.$disconnect(); }
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
