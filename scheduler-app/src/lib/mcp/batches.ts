import { createHash } from "node:crypto";
import { Prisma, type SchedulingBatch } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma";
import { type Operation, date, id, serverImport } from "./input";
import { planAssignments } from "./plan-assignments";
import { planOrdo } from "./plan-ordo";
import { planMassChanges, planProfileChange, planPublication } from "./plan-operations";
import { planServers } from "./plan-servers";
import { type Plan } from "./plan-types";

export type BatchActor = { actorId: string; environment: string };
const previewMinutes = 30;
const owner = ({ actorId, environment }: BatchActor) => ({ actorId, environment });
const transactionOptions = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 120_000 };

export class BatchError extends Error {
  constructor(readonly code: string, message: string) { super(message); }
}

function planned(db: Prisma.TransactionClient, operation: Operation, input: unknown) {
  switch (operation) {
    case "servers": return planServers(db, input);
    case "ordo": return planOrdo(db, input);
    case "assignment": case "fill": case "rota": return planAssignments(db, operation, input);
    case "absence": case "deactivate": return planProfileChange(db, operation, input);
    case "mass": return planMassChanges(db, input);
    case "publish": return planPublication(db, input);
  }
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === "object") {
    const entries = Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => a.localeCompare(b));
    return Object.fromEntries(entries.map(([key, item]) => [key, canonicalize(item)]));
  }
  return value;
}

function digest(input: unknown, preview: Plan) {
  return createHash("sha256").update(JSON.stringify(canonicalize({ input, preview }))).digest("hex");
}

export function reviewPath(previewId: string) {
  return `/admin/scheduling-batches/${encodeURIComponent(previewId)}`;
}

function visiblePreview(batch: SchedulingBatch) {
  const { changes, unchanged, issues, warnings } = batch.preview as unknown as Plan;
  return { changes, unchanged, issues, warnings };
}

export function summarizeBatch(batch: SchedulingBatch) {
  const preview = visiblePreview(batch);
  const expired = batch.expiresAt <= new Date();
  const status = batch.rejectedAt ? "REJECTED" : batch.appliedAt ? "APPLIED" : expired ? "EXPIRED" : batch.approvedAt ? "APPROVED" : preview.issues.length ? "BLOCKED" : "PREVIEW";
  const limit = 80;
  return { previewId: batch.id, operation: batch.operation, expiresAt: batch.expiresAt.toISOString(),
    status, reviewPath: reviewPath(batch.id), reviewUrl: batch.environment.startsWith("http") ? batch.environment + reviewPath(batch.id) : reviewPath(batch.id),
    canApply: !batch.rejectedAt && !expired && !batch.appliedAt && !preview.issues.length,
    canReject: !batch.rejectedAt && !expired && !batch.appliedAt,
    counts: { changes: preview.changes.length, unchanged: preview.unchanged.length, issues: preview.issues.length, warnings: preview.warnings.length },
    changes: preview.changes.slice(0, limit), unchanged: preview.unchanged.slice(0, limit),
    issues: preview.issues.slice(0, limit), warnings: preview.warnings.slice(0, limit), receipt: batch.receipt };
}

async function assertActor(db: Prisma.TransactionClient, actor: BatchActor) {
  const account = await db.userAccount.findUnique({ where: { id: actor.actorId }, select: { isAdministrator: true } });
  if (!account?.isAdministrator) throw new BatchError("FORBIDDEN", "Administrator access is required.");
}

async function owned(db: Prisma.TransactionClient, actor: BatchActor, previewId: string) {
  await assertActor(db, actor);
  const batch = await db.schedulingBatch.findFirst({ where: { id: previewId, ...owner(actor) } });
  if (!batch) throw new BatchError("BATCH_NOT_FOUND", "The scheduling batch could not be found.");
  return batch;
}

function assertPending(batch: SchedulingBatch) {
  if (batch.rejectedAt) throw new BatchError("BATCH_REJECTED", "This scheduling batch was rejected and cannot be applied.");
  if (batch.appliedAt) throw new BatchError("BATCH_APPLIED", "This batch has already been applied.");
  if (batch.expiresAt <= new Date()) throw new BatchError("PREVIEW_EXPIRED", "Create a fresh preview before applying.");
}

export async function createBatch(actor: BatchActor, operation: Operation, input: unknown) {
  return prisma.$transaction(async (tx) => {
    await assertActor(tx, actor);
    const { preview } = await planned(tx, operation, input);
    // Retain receipts for retries and discard staged inputs after expiration or apply.
    await tx.schedulingBatch.updateMany({
      where: { environment: actor.environment, actorId: actor.actorId, appliedAt: null, expiresAt: { lte: new Date() }, operation: "servers" },
      data: { input: {} },
    });
    return tx.schedulingBatch.create({
      data: { ...owner(actor), operation, input: input as Prisma.InputJsonValue, preview: preview as unknown as Prisma.InputJsonValue,
        fingerprint: digest(input, preview), expiresAt: new Date(Date.now() + previewMinutes * 60_000) },
    });
  }, transactionOptions);
}

export async function validateBatch(actor: BatchActor, operation: Operation, input: unknown) {
  return prisma.$transaction(async (tx) => {
    await assertActor(tx, actor);
    const { preview } = await planned(tx, operation, input);
    const result = { ...preview };
    delete result.revision;
    return { operation, ...result, counts: { changes: preview.changes.length, unchanged: preview.unchanged.length,
      issues: preview.issues.length, warnings: preview.warnings.length }, persisted: false };
  }, transactionOptions);
}

export async function listBatches(actor: BatchActor, input: { cursor?: string; limit?: number; status?: "PREVIEW" | "BLOCKED" | "APPROVED" | "EXPIRED" | "REJECTED" | "APPLIED" }) {
  await assertActor(prisma, actor);
  const offset = Number(input.cursor ?? 0);
  const limit = input.limit ?? 50;
  const status = Prisma.sql`CASE
    WHEN "rejectedAt" IS NOT NULL THEN 'REJECTED'
    WHEN "appliedAt" IS NOT NULL THEN 'APPLIED'
    WHEN "expiresAt" <= NOW() THEN 'EXPIRED'
    WHEN "approvedAt" IS NOT NULL THEN 'APPROVED'
    WHEN jsonb_array_length(COALESCE("preview"->'issues', '[]'::jsonb)) > 0 THEN 'BLOCKED'
    ELSE 'PREVIEW' END`;
  const statusFilter = input.status ? Prisma.sql`AND (${status}) = ${input.status}` : Prisma.empty;
  const where = Prisma.sql`WHERE "actorId" = ${actor.actorId} AND "environment" = ${actor.environment} ${statusFilter}`;
  const [rows, counts] = await Promise.all([
    prisma.$queryRaw<{ id: string; operation: string; createdAt: Date; expiresAt: Date; status: string; changeCount: number; unchangedCount: number; issueCount: number; warningCount: number }[]>(Prisma.sql`
      SELECT id, operation, "createdAt", "expiresAt", ${status} AS status,
        jsonb_array_length(COALESCE("preview"->'changes', '[]'::jsonb))::int AS "changeCount",
        jsonb_array_length(COALESCE("preview"->'unchanged', '[]'::jsonb))::int AS "unchangedCount",
        jsonb_array_length(COALESCE("preview"->'issues', '[]'::jsonb))::int AS "issueCount",
        jsonb_array_length(COALESCE("preview"->'warnings', '[]'::jsonb))::int AS "warningCount"
      FROM "SchedulingBatch" ${where} ORDER BY "createdAt" DESC, id DESC OFFSET ${offset} LIMIT ${limit}`),
    prisma.$queryRaw<{ total: number }[]>(Prisma.sql`SELECT COUNT(*)::int AS total FROM "SchedulingBatch" ${where}`),
  ]);
  return { items: rows.map((batch) => ({ previewId: batch.id, operation: batch.operation, createdAt: batch.createdAt.toISOString(),
    expiresAt: batch.expiresAt.toISOString(), status: batch.status, reviewPath: reviewPath(batch.id),
    counts: { changes: batch.changeCount, unchanged: batch.unchangedCount, issues: batch.issueCount, warnings: batch.warningCount } })),
    total: counts[0]?.total ?? 0, nextCursor: offset + rows.length < (counts[0]?.total ?? 0) ? String(offset + rows.length) : null };
}

export function getBatch(actor: BatchActor, previewId: string) {
  return owned(prisma, actor, previewId);
}

export async function getReview(actor: BatchActor, previewId: string) {
  const batch = await getBatch(actor, previewId);
  let incomplete: { rowId: string; name: string; needsDate: boolean; needsGuardian: boolean }[] = [];
  if (batch.operation === "servers" && !batch.rejectedAt && !batch.appliedAt && batch.expiresAt > new Date()) {
    const input = serverImport.parse(batch.input);
    const guardians = new Set((await prisma.userAccount.findMany({
      where: { id: { in: input.profiles.flatMap((row) => row.managerId ? [row.managerId] : []) } }, select: { id: true },
    })).map(({ id }) => id));
    incomplete = input.profiles.map((row) => ({
      rowId: row.rowId, name: `${row.firstName} ${row.kind === "MINOR" ? row.lastName.slice(0, 1) + "." : row.lastName}`,
      needsDate: !row.dateOfBirth, needsGuardian: row.kind === "MINOR" && !guardians.has(row.managerId ?? ""),
    })).filter((row) => row.needsDate || row.needsGuardian);
  }
  return { ...summarizeBatch(batch), ...visiblePreview(batch), fingerprint: batch.fingerprint, incomplete };
}

async function lockBatch(tx: Prisma.TransactionClient, previewId: string) {
  await tx.$queryRaw`SELECT id FROM "SchedulingBatch" WHERE id = ${previewId} FOR UPDATE`;
}

export async function completeProfileDetails(actor: BatchActor, previewId: string, fingerprint: string, fields: FormData) {
  return prisma.$transaction(async (tx) => {
    await lockBatch(tx, previewId);
    const batch = await owned(tx, actor, previewId);
    assertPending(batch);
    if (batch.operation !== "servers" || batch.fingerprint !== fingerprint) throw new BatchError("STALE_PREVIEW", "Refresh the review before editing.");
    const data = serverImport.parse(batch.input);
    const optionalDate = z.union([date, z.literal("")]).nullable();
    const optionalId = z.union([id, z.literal("")]).nullable();
    data.profiles = data.profiles.map((row) => {
      const dob = optionalDate.parse(fields.get(`date:${row.rowId}`));
      const guardian = optionalId.parse(fields.get(`guardian:${row.rowId}`));
      return { ...row, dateOfBirth: dob || row.dateOfBirth, managerId: guardian || row.managerId };
    });
    const { preview } = await planServers(tx, data);
    await tx.schedulingBatch.update({ where: { id: batch.id }, data: { input: data as Prisma.InputJsonValue,
      preview: preview as unknown as Prisma.InputJsonValue, fingerprint: digest(data, preview), approvedAt: null } });
  }, transactionOptions);
}

export async function setBatchApproval(actor: BatchActor, previewId: string, fingerprint: string, approve: boolean) {
  return prisma.$transaction(async (tx) => {
    await lockBatch(tx, previewId);
    const batch = await owned(tx, actor, previewId);
    assertPending(batch);
    if (batch.fingerprint !== fingerprint) throw new BatchError("STALE_PREVIEW", "Refresh the review before approving.");
    if (approve) await recheck(tx, batch);
    await tx.schedulingBatch.update({ where: { id: batch.id }, data: { approvedAt: approve ? new Date() : null } });
    await tx.auditEvent.create({ data: { actorId: actor.actorId, entityType: "SchedulingBatch", entityId: previewId,
      action: approve ? "approve" : "withdraw-approval", summary: approve ? "Approved scheduling batch" : "Withdrew scheduling batch approval",
      metadata: { fingerprint } } });
  }, transactionOptions);
}

export async function rejectBatch(actor: BatchActor, previewId: string, fingerprint: string) {
  return prisma.$transaction(async (tx) => {
    await lockBatch(tx, previewId);
    const batch = await owned(tx, actor, previewId);
    assertPending(batch);
    if (batch.fingerprint !== fingerprint) throw new BatchError("STALE_PREVIEW", "Refresh the review before rejecting it.");
    await tx.schedulingBatch.update({ where: { id: batch.id }, data: { rejectedAt: new Date(), approvedAt: null, input: {} } });
    await tx.auditEvent.create({ data: { actorId: actor.actorId, entityType: "SchedulingBatch", entityId: previewId,
      action: "reject", summary: "Rejected scheduling batch", metadata: { fingerprint } } });
  }, transactionOptions);
}

export async function rejectOwnedBatch(actor: BatchActor, previewId: string) {
  const batch = await getBatch(actor, previewId);
  return rejectBatch(actor, previewId, batch.fingerprint);
}

async function recheck(tx: Prisma.TransactionClient, batch: SchedulingBatch) {
  const next = await planned(tx, batch.operation as Operation, batch.input);
  if (digest(batch.input, next.preview) !== batch.fingerprint) {
    throw new BatchError("STALE_PREVIEW", "The schedule or server records have changed. Create a fresh preview.");
  }
  if (next.preview.issues.length) throw new BatchError("BLOCKED_PREVIEW", "Resolve the blocking issues before applying.");
  return next;
}

export async function applyBatch(actor: BatchActor, previewId: string, idempotencyKey: string, fingerprint?: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      await lockBatch(tx, previewId);
      const batch = await owned(tx, actor, previewId);
      const existing = await tx.schedulingBatch.findFirst({ where: { ...owner(actor), idempotencyKey }, select: { id: true } });
      if (existing && existing.id !== batch.id) throw new BatchError("IDEMPOTENCY_CONFLICT", "Use a new key for a different batch.");
      if (batch.appliedAt && batch.idempotencyKey === idempotencyKey) return batch;
      assertPending(batch);
      if (fingerprint && batch.fingerprint !== fingerprint) throw new BatchError("STALE_PREVIEW", "Refresh the review before applying.");
      if (!batch.approvedAt) throw new BatchError("APPROVAL_REQUIRED", "Approve the batch on the scheduler review page first.");
      // Share parent and Mass locks with ordinary edits. Serializability covers new rows
      // and changes outside existing locks, including profile availability and date collisions.
      const { changes, unchanged } = visiblePreview(batch);
      const rows = [...changes, ...unchanged];
      const massIds = [...new Set(rows.flatMap((row) => typeof row.massId === "string" ? [row.massId] : []))];
      const parents = await tx.service.findMany({ where: { id: { in: massIds } }, select: { rotaId: true } });
      const rotaIds = [...new Set([...parents.map(({ rotaId }) => rotaId), ...rows.flatMap((row) => typeof row.rotaId === "string" ? [row.rotaId] : [])])];
      if (rotaIds.length) {
        await tx.$queryRaw(Prisma.sql`SELECT id FROM "Rota" WHERE id IN (${Prisma.join(rotaIds)}) ORDER BY id FOR UPDATE`);
        await tx.$queryRaw(Prisma.sql`SELECT id FROM "Service" WHERE "rotaId" IN (${Prisma.join(rotaIds)}) ORDER BY id FOR UPDATE`);
      }
      const next = await recheck(tx, batch);
      const saved = await next.apply(tx, actor.actorId);
      await tx.auditEvent.create({ data: { actorId: actor.actorId, entityType: "SchedulingBatch", entityId: batch.id, action: "apply",
        summary: "Applied reviewed scheduling batch", metadata: { operation: batch.operation, fingerprint: batch.fingerprint, changed: saved.length } } });
      return tx.schedulingBatch.update({ where: { id: batch.id }, data: {
        idempotencyKey, appliedAt: new Date(), input: {}, receipt: { saved, changed: saved.length, unchanged: unchanged.length },
      } });
    }, transactionOptions);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && (
      ["P2034", "P2002"].includes(error.code) ||
      (error.code === "P2010" && /Raw query failed\. Code: `(?:40001|40P01)`/.test(error.message))
    )) {
      const saved = await getBatch(actor, previewId);
      if (saved.appliedAt && saved.idempotencyKey === idempotencyKey) return saved;
      if (await prisma.schedulingBatch.findFirst({ where: { ...owner(actor), idempotencyKey } })) {
        throw new BatchError("IDEMPOTENCY_CONFLICT", "Use a new key for a different batch.");
      }
      throw new BatchError("STALE_PREVIEW", "A concurrent change blocked the batch. Create a fresh preview.");
    }
    throw error;
  }
}
