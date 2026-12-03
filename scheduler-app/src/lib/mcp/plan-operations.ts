import type { Prisma } from "@prisma/client";
import { assignmentUnavailable } from "../mass-availability";
import { parishDateKey, parishTimeKey } from "../parish-time";
import { profileDisplayName } from "../household";
import { canEditRota, canPublishRota } from "../rota-state";
import { publicationSnapshot, publishRotaRecord } from "../rota-publication";
import { createServiceWithSlots, updateServiceDetails, usableTemplate } from "../service-management";
import { serviceInstant } from "../zoned-time";
import { utcDateKey } from "../calendar-date";
import { absence, deactivation, massChanges, publication, type Operation } from "./input";
import { liveRotaStates, loadMasses, loadProfiles, massSummary, rangeInstants, slotSummary, staffingSummary } from "./schedule";
import { issue, plan, result, type Row } from "./plan-types";

export async function planProfileChange(db: Prisma.TransactionClient, operation: "absence" | "deactivate", input: unknown) {
  const dates = operation === "absence" ? absence.parse(input) : null;
  const data = dates ?? deactivation.parse(input);
  const now = new Date();
  const range = dates ? rangeInstants(dates.from, dates.to) : undefined;
  const profile = await db.serverProfile.findUnique({ where: { id: data.profileId } });
  const preview = plan();
  if (!profile) issue(preview, "INVALID_PROFILE", "Choose an existing server profile.");
  const masses = await loadMasses(db, { cancelledAt: null, startsAt: { ...range, gt: now },
    rota: { state: { in: [...liveRotaStates] } }, slots: { some: { state: "ASSIGNED", assignment: { profileId: data.profileId } } } });
  preview.revision = masses.map((mass) => ({
    ...massSummary(mass), affected: mass.slots.filter((slot) => slot.assignment?.profileId === data.profileId).map(slotSummary),
  }));
  for (const mass of masses) {
    const details = massSummary(mass);
    preview.warnings.push({ code: "NEEDS_COVER", rowId: mass.id, message: `${details.date} at ${details.time} · ${mass.name}` });
  }
  const description = { profileId: data.profileId, name: profile ? profileDisplayName(profile) : null,
    action: operation === "absence" ? "Mark unavailable" : "Deactivate profile", affectedMasses: masses.length };
  const from = dates ? new Date(dates.from) : undefined;
  const to = dates ? new Date(dates.to) : undefined;
  const existing = from ? await db.availabilityOverride.findFirst({
    where: { profileId: data.profileId, isAvailable: false, startsAt: { lte: from }, endsAt: { gte: to } },
    select: { id: true },
  }) : null;
  const same = Boolean(existing) || (operation === "deactivate" && profile?.status === "INACTIVE");
  const row = { ...description, from: from?.toISOString().slice(0, 10) ?? null, to: to?.toISOString().slice(0, 10) ?? null };
  (same ? preview.unchanged : preview.changes).push(row);
  return result(preview, async (tx, actorId) => {
    if (same) return [];
    if (from && to) {
      const block = await tx.availabilityOverride.create({
        data: { profileId: data.profileId, startsAt: from, endsAt: to, isAvailable: false, createdById: actorId },
      });
      await tx.auditEvent.create({ data: { actorId, entityType: "AvailabilityOverride", entityId: block.id, action: "create",
        summary: "Recorded whole-day unavailability through reviewed batch", metadata: { profileId: data.profileId } } });
      return [{ profileId: data.profileId, overrideId: block.id }];
    }
    await tx.serverProfile.update({ where: { id: data.profileId }, data: { status: "INACTIVE" } });
    await tx.auditEvent.create({ data: { actorId, entityType: "ServerProfile", entityId: data.profileId, action: "status",
      summary: "Deactivated server profile through reviewed batch" } });
    return [{ profileId: data.profileId }];
  });
}

export async function planMassChanges(db: Prisma.TransactionClient, input: unknown) {
  const { changes } = massChanges.parse(input);
  const preview = plan();
  const existing = await loadMasses(db, { id: { in: changes.flatMap((row) => row.operation === "add" ? [] : [row.massId]) } });
  const byId = new Map(existing.map((mass) => [mass.id, mass]));
  const rosters = await loadProfiles(db, undefined, [...new Set(existing.flatMap((mass) => mass.slots.flatMap(({ assignment }) => assignment ? [assignment.profileId] : [])))]);
  const byProfile = new Map(rosters.map((profile) => [profile.id, profile]));
  const seen = new Set<string>();
  const intended = new Set<number>();
  const commands: Array<(tx: Prisma.TransactionClient, actor: string) => Promise<Row>> = [];
  const revisions: Prisma.InputJsonValue[] = existing.map((mass) => ({ ...massSummary(mass), positions: mass.slots.map(slotSummary) }));
  for (const [index, row] of changes.entries()) {
    const rowId = row.operation === "add" ? String(index + 1) : row.massId;
    const current = row.operation === "add" ? undefined : byId.get(row.massId);
    const rotaId = row.operation === "add" ? row.rotaId : current?.rotaId;
    const rota = current?.rota ?? (rotaId ? await db.rota.findUnique({ where: { id: rotaId } }) : null);
    if (!rota || !canEditRota(rota.state)) { issue(preview, "ROTA_NOT_EDITABLE", "Choose an existing Mass on an editable rota.", rowId); continue; }
    const before = current ? massSummary(current) : undefined;
    if (row.operation !== "add") {
      if (!current || !before || seen.has(row.massId) || row.expected.date !== before.date || row.expected.time !== before.time ||
          row.expected.state !== (before.cancelled ? "CANCELLED" : "SCHEDULED")) {
        issue(preview, "STALE_MASS", "The Mass differs from the expected date, time or state.", rowId); continue;
      }
      seen.add(row.massId);
      if (current.startsAt <= new Date()) { issue(preview, "MASS_STARTED", "The Mass has already started.", rowId); continue; }
      if (before.cancelled) {
        if (row.operation === "cancel") preview.unchanged.push({ rowId, ...before });
        else issue(preview, "MASS_CANCELLED", "This Mass has already been cancelled.", rowId);
        continue;
      }
    }
    if (rota.state === "PUBLISHED") preview.warnings.push({ code: "PUBLISHED_CHANGE", rowId, message: "This change affects the published parish calendar." });
    const affected = current?.slots.filter((slot) => slot.assignment).map((slot) => slotSummary(slot).server).join(", ") ?? "";
    if (row.operation === "cancel" && current) {
      preview.changes.push({ rowId, ...before, action: "Cancel Mass", affected });
      commands.push(async (tx, actorId) => {
        await tx.service.update({ where: { id: current.id }, data: { cancelledAt: new Date() } });
        await tx.assignmentWithdrawal.updateMany({ where: { slot: { serviceId: current.id }, closedAt: null }, data: { closedAt: new Date() } });
        await tx.auditEvent.create({ data: { actorId, entityType: "Service", entityId: current.id, action: "cancel",
          summary: "Cancelled Mass through reviewed batch", metadata: { rotaId: current.rotaId } } });
        return { massId: current.id, rotaId: current.rotaId };
      });
      continue;
    }
    if (row.operation === "cancel") continue;
    const startsAt = serviceInstant(row.date, row.time);
    if (startsAt <= new Date() || row.date < utcDateKey(rota.startDate) || row.date > utcDateKey(rota.endDate)) {
      issue(preview, "INVALID_MASS_DATE", "Choose an upcoming date inside the rota.", rowId); continue;
    }
    const collision = await db.service.findFirst({ where: { id: current ? { not: current.id } : undefined, startsAt, cancelledAt: null,
      rota: { state: { in: [...liveRotaStates] } } }, select: { name: true } });
    if (collision || intended.has(startsAt.getTime())) {
      issue(preview, "MASS_CONFLICT", "Another Mass starts at the proposed date and time.", rowId); continue;
    }
    intended.add(startsAt.getTime());
    if (row.operation === "add") {
      const template = await db.serviceTemplate.findUnique({ where: { key: row.templateKey } });
      if (!template?.isActive) { issue(preview, "INVALID_TEMPLATE", "Choose an active Mass form.", rowId); continue; }
      const configured = await usableTemplate(db, template.id);
      revisions.push({ id: template.id, requirements: configured.requirements.map(({ id, roleId, requiredCount }) => ({ id, roleId, requiredCount })) });
      preview.changes.push({ rowId, action: "Add Mass", rotaId: row.rotaId, name: row.name, date: row.date, time: row.time, form: row.templateKey,
        positions: configured.requirements.map(({ abbreviation, requiredCount }) => `${requiredCount} ${abbreviation}`).join(", ") });
      commands.push(async (tx, actorId) => {
        const mass = await createServiceWithSlots(tx, { rotaId: row.rotaId, name: row.name, startsAt, templateId: template.id,
          cottaStyle: row.cottaStyle, liturgicalColor: row.liturgicalColor });
        await tx.auditEvent.create({ data: { actorId, entityType: "Service", entityId: mass.id, action: "create", summary: "Added Mass through reviewed batch" } });
        return { massId: mass.id, rotaId: row.rotaId };
      });
    } else if (current?.templateId) {
      const moved = { ...current, startsAt };
      if (startsAt.getTime() === current.startsAt.getTime()) { preview.unchanged.push({ rowId, ...before }); continue; }
      for (const slot of moved.slots) {
        const profile = slot.assignment ? byProfile.get(slot.assignment.profileId) : undefined;
        if (!profile) continue;
        const name = profileDisplayName(profile);
        if (profile.assignments.some(({ slot: assigned }) => assigned.serviceId !== moved.id && assigned.service.startsAt.getTime() === startsAt.getTime())) {
          issue(preview, "ASSIGNMENT_CONFLICT", `${name} is booked at the new time.`, rowId);
        }
        if (assignmentUnavailable(profile, moved.id, startsAt)) preview.warnings.push({ code: "NEEDS_COVER", rowId, message: `${name} is unavailable at the new time.` });
      }
      preview.changes.push({ rowId, ...before, action: "Reschedule Mass", newDate: row.date, newTime: row.time, affected });
      commands.push(async (tx, actorId) => {
        await updateServiceDetails(tx, { id: current.id, name: current.name, startsAt, templateId: current.templateId! }, actorId);
        return { massId: current.id, rotaId: current.rotaId };
      });
    } else issue(preview, "INVALID_TEMPLATE", "Select a Mass form in the scheduler before rescheduling this Mass.", rowId);
  }
  preview.revision = revisions;
  return result(preview, async (tx, actorId) => {
    const receipts = [];
    for (const command of commands) receipts.push(await command(tx, actorId));
    return receipts;
  });
}

export async function planPublication(db: Prisma.TransactionClient, input: unknown) {
  const { rotaId } = publication.parse(input);
  const rota = await db.rota.findUnique({ where: { id: rotaId } });
  const preview = plan();
  if (!rota || !canPublishRota(rota.state)) issue(preview, "ROTA_NOT_EDITABLE", "Choose an unpublished rota that can be published.");
  const snapshot = await publicationSnapshot(db, rotaId);
  if (!snapshot.length) issue(preview, "EMPTY_ROTA", "Add Masses before publishing.");
  const masses = await loadMasses(db, { rotaId, cancelledAt: null });
  const profiles = await loadProfiles(db, undefined, [...new Set(masses.flatMap((mass) => mass.slots.flatMap(({ assignment }) => assignment ? [assignment.profileId] : [])))]);
  for (const mass of masses) {
    const staffing = staffingSummary(mass, profiles);
    if (staffing.staffing.missing || staffing.needsCover.length || staffing.clergy.filled < staffing.clergy.total) {
      preview.warnings.push({ code: "STAFFING_WARNING", rowId: mass.id, message: `${staffing.date} ${mass.name}: ${staffing.staffing.detail} ${staffing.needsCover.length} assignments need cover. Clergy: ${staffing.clergy.filled}/${staffing.clergy.total}.` });
    }
    preview.changes.push({ ...massSummary(mass), action: "Publish on parish calendar", servingPositions: mass.slots.filter((slot) => slot.assignment).length });
  }
  preview.revision = { state: rota?.state ?? null, snapshot };
  return result(preview, async (tx, actorId) => {
    if (!await publishRotaRecord(tx, actorId, rotaId)) throw new Error("The rota is already published.");
    return [{ rotaId }];
  });
}
