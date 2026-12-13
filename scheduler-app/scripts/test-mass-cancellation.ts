import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createPrismaClient } from "../prisma/client";
import { cancelReviewedMass, cancellationPreview, cancellationSlots } from "../src/lib/mass-cancellation";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = createPrismaClient();
const key = randomUUID();
async function main() {
  const rollback = new Error("Roll back cancellation fixtures");
  await assert.rejects(db.$transaction(async (tx) => {
    const actor = await tx.userAccount.create({ data: { email: key + "@example.test", displayName: "Admin", isAdministrator: true } });
    const profile = await tx.serverProfile.create({ data: { firstName: "Sample", lastName: "Server", kind: "ADULT", accountId: actor.id, dateOfBirth: new Date("1990-01-01") } });
    const startsAt = new Date(Date.now() + 86400000);
    const rota = await tx.rota.create({ data: { name: key, startDate: new Date(), endDate: startsAt } });
    const mass = await tx.service.create({ data: { name: "Test Mass", startsAt, rotaId: rota.id } });
    const other = await tx.service.create({ data: { name: "Other Mass", startsAt, rotaId: rota.id } });
    const role = await tx.role.create({ data: { name: key, abbreviation: key } });
    const requirement = await tx.positionRequirement.create({ data: { serviceId: mass.id, roleId: role.id, requiredCount: 1, displayOrder: 1 } });
    const slot = await tx.positionSlot.create({ data: { serviceId: mass.id, requirementId: requirement.id, slotNumber: 1 } });
    const preview = async () => {
      const saved = await tx.service.findUniqueOrThrow({ where: { id: mass.id }, include: { slots: { select: cancellationSlots }, rota: true } });
      return cancellationPreview(saved, saved.rota.state);
    };
    const cancel = (revision: string) => cancelReviewedMass(tx, actor.id, mass.id, revision);
    const draft = (await preview())!;
    await tx.rota.update({ where: { id: rota.id }, data: { state: "PUBLISHED" } });
    await assert.rejects(cancel(draft.revision), /changed/);
    const empty = (await preview())!;
    await tx.assignment.create({ data: { slotId: slot.id, profileId: profile.id } });
    await assert.rejects(cancel(empty.revision), /changed/);
    const withdrawal = await tx.assignmentWithdrawal.create({ data: { slotId: slot.id, profileId: profile.id } });
    const reviewed = (await preview())!;
    assert.deepEqual(reviewed.assignees, ["Sample Server"]);
    assert.equal(reviewed.published, true);
    await cancel(reviewed.revision);
    assert.equal(await preview(), undefined);
    await assert.rejects(cancel(reviewed.revision), /changed/);
    assert.equal(await tx.assignment.count({ where: { slotId: slot.id } }), 1);
    assert.ok((await tx.assignmentWithdrawal.findUniqueOrThrow({ where: { id: withdrawal.id } })).closedAt);
    assert.equal((await tx.service.findUniqueOrThrow({ where: { id: other.id } })).cancelledAt, null);
    assert.equal(await tx.auditEvent.count({ where: { actorId: actor.id, entityId: mass.id, action: "cancel" } }), 1);
    assert.equal(cancellationPreview({ ...other, slots: [] }, "ARCHIVED"), undefined);
    assert.equal(cancellationPreview({ ...other, slots: [], startsAt: new Date(0) }, "DRAFT"), undefined);
    throw rollback;
  }), (error) => error === rollback);
  console.log("Mass cancellation checks passed.");
}
main().finally(() => db.$disconnect());
