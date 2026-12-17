import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { clergyRoles, isLowMass } from "../../../prisma/staffing-rules";
import { assignmentEligibility, savePositionAssignment } from "../assignment-management";
import { profileDisplayName } from "../household";
import { parishDateKey, parishTimeKey } from "../parish-time";
import { serviceInstant } from "../zoned-time";
import { assignmentChanges, fill, rotaImport } from "./input";
import { bookingConflict, loadMasses, loadProfiles, massSummary, ordinarySlot, prefersServingTime, rangeInstants, slotSummary, staffingSummary } from "./schedule";
import { issue, plan, result, type Row } from "./plan-types";
import { proposeAssignments, type OpenPosition } from "./solver";

type Proposed = { rowId: string; slotId: string; profileId: string | null; expectedAssignmentId?: string | null; expectedProfileId?: string | null; resolutionError?: { code: string; message: string } };
type AssignmentInputRow = { rowId?: string; slotId?: string; target?: { slotId?: string; date?: string; time?: string; roleCode?: string; number?: number; massName?: string }; profileId: string | null; expectedAssignmentId?: string | null; expectedProfileId?: string | null };
const savedFill = fill.extend({
  status: z.string(),
  assignments: rotaImport.shape.assignments,
  open: z.array(z.strictObject({ slotId: z.string(), candidateCount: z.number().int().min(0) })).max(400),
});

async function resolveAssignmentRows(db: Prisma.TransactionClient, rotaId: string, rows: AssignmentInputRow[]): Promise<Proposed[]> {
  const readable = rows.filter((row) => row.target && !row.target.slotId);
  let masses: Awaited<ReturnType<typeof loadMasses>> = [];
  if (readable.length) {
    const dates = readable.flatMap(({ target }) => target?.date ? [target.date] : []).sort();
    if (dates.length) {
      const end = new Date(`${dates.at(-1)}T00:00:00Z`);
      end.setUTCDate(end.getUTCDate() + 1);
      masses = await loadMasses(db, { rotaId, startsAt: { gte: serviceInstant(dates[0], "00:00"), lt: serviceInstant(end.toISOString().slice(0, 10), "00:00") } });
    }
  }
  return rows.map((row, index) => {
    const target = row.target;
    const address = target && !target.slotId ? target : undefined;
    const rowId = row.rowId ?? row.slotId ?? (address ? `${address.date} ${address.time} ${address.roleCode} ${address.number}` : `row-${index + 1}`);
    if (row.slotId) return { ...row, rowId, slotId: row.slotId };
    if (target?.slotId) return { ...row, rowId, slotId: target.slotId };
    if (!address?.date || !address.time || !address.roleCode || !address.number) return {
      ...row, rowId, slotId: "", resolutionError: { code: "INVALID_POSITION_ADDRESS", message: "Provide a slotId or a complete parish-local date, time, roleCode and position number." },
    };
    const matches = masses.flatMap((mass) => mass.slots
      .filter((slot) => parishDateKey(mass.startsAt) === address.date && parishTimeKey(mass.startsAt) === address.time &&
        slot.requirement.role.abbreviation.toUpperCase() === address.roleCode!.toUpperCase() && slot.slotNumber === address.number &&
        (!address.massName || mass.name.toLowerCase() === address.massName.toLowerCase()))
      .map((slot) => ({ mass, slot })));
    if (!matches.length) return { ...row, rowId, slotId: "", resolutionError: { code: "POSITION_NOT_FOUND", message: `No position matched ${address.date} ${address.time}, role ${address.roleCode}, position ${address.number}${address.massName ? ` at ${address.massName}` : ""}. Check the parish-local date/time, role code, and position number.` } };
    if (matches.length > 1) return { ...row, rowId, slotId: "", resolutionError: { code: "POSITION_AMBIGUOUS", message: `More than one Mass matched ${address.date} ${address.time}, role ${address.roleCode}, position ${address.number}. Add massName or use the slotId from list_slots.` } };
    return { ...row, rowId, slotId: matches[0].slot.id };
  });
}

export async function generateFill(db: Prisma.TransactionClient, scope: z.infer<typeof fill>) {
  const startsAt = rangeInstants(scope.from, scope.to);
  const masses = await loadMasses(db, { rotaId: scope.rotaId, startsAt, cancelledAt: null });
  const profiles = await loadProfiles(db, startsAt);
  const now = new Date();
  const positions: OpenPosition[] = [];
  for (const mass of masses) {
    if (mass.startsAt <= now) continue;
    const day = parishDateKey(mass.startsAt);
    const needsMinimum = isLowMass(mass.template?.key) && !staffingSummary(mass, profiles).minimumMet;
    for (const slot of mass.slots) {
      const role = slot.requirement.role;
      const clergy = clergyRoles.includes(role.abbreviation);
      if (slot.assignment || slot.state !== "OPEN" || (clergy && !scope.includeClergy)) continue;
      const candidates = profiles.filter((profile) => !assignmentEligibility(profile, mass, role) &&
        !bookingConflict(profile, mass, new Set())).map((profile) => ({
        profileId: profile.id, workload: profile.assignments.length,
        alreadyServingThatDay: profile.assignments.some(({ slot }) => parishDateKey(slot.service.startsAt) === day),
        preferred: prefersServingTime(profile, mass),
      }));
      positions.push({ id: slot.id, startsAt: mass.startsAt.toISOString(), day, massId: mass.id, helpsMinimum: needsMinimum && ordinarySlot(slot), clergy, thurifer: role.abbreviation === "TH", candidates });
    }
  }
  const { assignments, status } = await proposeAssignments(positions);
  const filled = new Set(assignments.map(({ slotId }) => slotId));
  return savedFill.parse({
    ...scope, status, assignments: assignments.map((row) => ({ ...row, rowId: row.slotId })),
    open: positions.filter(({ id }) => !filled.has(id)).map(({ id, candidates }) => ({ slotId: id, candidateCount: candidates.length })),
  });
}

export async function planAssignments(db: Prisma.TransactionClient, operation: "rota" | "assignment" | "fill", input: unknown) {
  const preview = plan();
  const data = operation === "assignment" ? assignmentChanges.parse(input) : operation === "fill" ? savedFill.parse(input) : rotaImport.parse(input);
  const rawRows: AssignmentInputRow[] = "changes" in data ? data.changes : data.assignments;
  const rows = await resolveAssignmentRows(db, data.rotaId, rawRows);
  const rota = await db.rota.findUnique({ where: { id: data.rotaId }, select: { state: true } });
  if (!rota || !["DRAFT", "GENERATED", "UNDER_REVIEW", ...(operation === "assignment" ? ["PUBLISHED"] : [])].includes(rota.state)) {
    issue(preview, "ROTA_NOT_EDITABLE", "Choose a rota in an eligible state.");
  }
  const allIds = [...rows.map(({ slotId }) => slotId), ...("open" in data ? data.open.map(({ slotId }) => slotId) : [])];
  const masses = await loadMasses(db, { rotaId: data.rotaId, slots: { some: { id: { in: allIds } } } });
  const slots = new Map(masses.flatMap((mass) => mass.slots.map((slot) => [slot.id, { mass, slot }] as const)));
  const starts = masses.map((mass) => mass.startsAt.getTime());
  const profileIds = "open" in data ? undefined : [...new Set(rows.flatMap((row) => row.profileId ? [row.profileId] : []))];
  const profiles = await loadProfiles(db, starts.length ? { gte: new Date(Math.min(...starts)), lte: new Date(Math.max(...starts)) } : undefined, profileIds);
  const byPerson = new Map(profiles.map((profile) => [profile.id, profile]));
  const changedIds = new Set(rows.filter((row) => {
    const found = slots.get(row.slotId);
    return found && (found.slot.assignment?.profileId ?? null) !== row.profileId;
  }).map(({ slotId }) => slotId));
  const proposedBookings = new Set<string>();
  const seen = new Set<string>();
  const changes: Proposed[] = [];
  for (const row of rows) {
    if (row.resolutionError) { issue(preview, row.resolutionError.code, row.resolutionError.message, row.rowId); continue; }
    if (seen.has(row.slotId)) { issue(preview, "DUPLICATE_SLOT", "The position appears more than once.", row.rowId); continue; }
    seen.add(row.slotId);
    const found = slots.get(row.slotId);
    if (!found || found.mass.cancelledAt || found.mass.startsAt <= new Date() || found.slot.state === "CANCELLED") {
      issue(preview, "POSITION_CLOSED", "Choose an active position at an upcoming Mass on this rota.", row.rowId);
      continue;
    }
    const { mass, slot } = found;
    const before = slotSummary(slot);
    const profile = row.profileId ? byPerson.get(row.profileId) : undefined;
    const change = { rowId: row.rowId, massId: mass.id, mass: mass.name, date: parishDateKey(mass.startsAt),
      startsAt: mass.startsAt.toISOString(), slotId: slot.id, role: before.roleName, position: slot.slotNumber,
      previous: before.server, previousAssignmentId: before.assignmentId, previousProfileId: before.profileId,
      next: profile ? profileDisplayName(profile) : null, profileId: row.profileId, closesUndo: before.undoCount };
    if (operation === "assignment" && (before.assignmentId !== row.expectedAssignmentId || before.profileId !== row.expectedProfileId)) {
      issue(preview, "STALE_POSITION", "The position no longer has the reviewed occupant.", row.rowId);
      continue;
    }
    if (before.profileId === row.profileId) {
      if (!row.profileId || slot.state === "ASSIGNED") preview.unchanged.push(change);
      else issue(preview, "POSITION_CLOSED", "The position is no longer an active assignment.", row.rowId);
      continue;
    }
    if (operation !== "assignment" && (before.assignmentId || slot.state !== "OPEN")) {
      issue(preview, "POSITION_OCCUPIED", "The position is no longer open.", row.rowId);
      continue;
    }
    if (row.profileId) {
      const ineligible = profile ? assignmentEligibility(profile, mass, slot.requirement.role) : "SERVER_INACTIVE";
      if (!profile || ineligible) { issue(preview, ineligible ?? "SERVER_INACTIVE", "The server is inactive, unqualified or unavailable for this position.", row.rowId); continue; }
      const key = JSON.stringify([profile.id, mass.startsAt.toISOString()]);
      if (bookingConflict(profile, mass, changedIds) || proposedBookings.has(key)) {
        issue(preview, "ASSIGNMENT_CONFLICT", "This server would be assigned twice at the same time.", row.rowId);
        continue;
      }
      proposedBookings.add(key);
    }
    preview.changes.push(change);
    changes.push(row);
  }
  if ("open" in data) {
    for (const { slotId, candidateCount } of data.open) {
      const found = slots.get(slotId);
      if (!found || found.mass.cancelledAt || found.slot.state !== "OPEN" || found.slot.assignment) {
        issue(preview, "STALE_POSITION", "A position left open by the solver has changed.", slotId);
        continue;
      }
      const { mass, slot } = found;
      const count = profiles.filter((profile) => !assignmentEligibility(profile, mass, slot.requirement.role) &&
        !bookingConflict(profile, mass, new Set())).length;
      if (count !== candidateCount) {
        issue(preview, "STALE_POSITION", "Eligible candidates for an open position changed. Run the solver again.", slotId);
        continue;
      }
      preview.warnings.push({ code: "OPEN_POSITION", rowId: slotId, message: `${massSummary(mass).date} ${massSummary(mass).time} · ${mass.name} · ${slot.requirement.role.name}: ${candidateCount ? "left open in this proposal" : "no eligible candidates"}.` });
    }
    if (data.status !== "OPTIMAL") preview.warnings.push({ code: "SOLVER_STATUS", message: `Solver status: ${data.status}. Review the proposed coverage.` });
  }
  preview.revision = { rotaState: rota?.state ?? null, masses: masses.map((mass) => ({
    ...massSummary(mass), slots: mass.slots.map(slotSummary),
  })) };
  return result(preview, async (tx, actorId) => {
    const receipts: Row[] = [];
    // Clear moves together before filling their destinations, so the final-state checks
    // apply to swaps without leaving a partially updated Mass.
    if (operation === "assignment") {
      for (const row of changes) {
        const old = slots.get(row.slotId)!.slot.assignment;
        if (!old) continue;
        await tx.assignment.delete({ where: { id: old.id } });
        await tx.positionSlot.update({ where: { id: row.slotId }, data: { state: "OPEN" } });
        await tx.auditEvent.create({ data: { actorId, entityType: "Assignment", entityId: old.id, action: "delete",
          summary: "Cleared assignment through reviewed batch", metadata: { serviceId: slots.get(row.slotId)!.mass.id, slotId: row.slotId, profileId: old.profileId } } });
        if (!row.profileId) receipts.push({ slotId: row.slotId, assignmentId: null });
      }
    }
    for (const row of changes) {
      if (!row.profileId) continue;
      const saved = await savePositionAssignment(tx, row.slotId, row.profileId, actorId);
      if (saved.slotHadAssignment) throw new Error("The reviewed position is no longer open.");
      await tx.auditEvent.create({ data: { actorId, entityType: "Assignment", entityId: saved.assignment.id, action: "create",
        summary: "Saved assignment through reviewed batch", metadata: { serviceId: saved.serviceId, slotId: row.slotId, profileId: row.profileId } } });
      receipts.push({ rotaId: data.rotaId, slotId: row.slotId, assignmentId: saved.assignment.id, serviceId: saved.serviceId });
    }
    return receipts;
  });
}
