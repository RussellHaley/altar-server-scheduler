import type { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { assignmentEligibility } from "../assignment-management";
import { publicationSnapshot } from "../rota-publication";
import { profileDisplayName } from "../household";
import { utcDateKey } from "../calendar-date";
import { massStaffing } from "../mass-staffing";
import { canEditRota } from "../rota-state";
import { bookingConflict, liveRotaStates, loadMasses, loadProfiles, massSummary, rangeInstants, servingCoverage, slotSummary, staffingSummary } from "./schedule";

type Page = { cursor?: string; limit?: number };
type Range = Page & { from: string; to: string; rotaId?: string; includeUnpublished?: boolean };
function paginate<T>(rows: T[], { cursor, limit = 50 }: Page) {
  const offset = Number(cursor ?? 0);
  return { items: rows.slice(offset, offset + limit), total: rows.length, nextCursor: offset + limit < rows.length ? String(offset + limit) : null };
}

export function massRange(input: Range): Prisma.ServiceWhereInput {
  return {
    startsAt: rangeInstants(input.from, input.to), rotaId: input.rotaId,
    rota: { state: input.includeUnpublished ? { in: [...liveRotaStates] } : "PUBLISHED" },
  };
}

export async function listRotas(input: Range & { states?: readonly (typeof liveRotaStates)[number][] }) {
  rangeInstants(input.from, input.to);
  const rotas = await prisma.rota.findMany({ where: { startDate: { lte: new Date(input.to) }, endDate: { gte: new Date(input.from) },
    state: input.states ? { in: [...input.states] } : undefined },
    orderBy: [{ startDate: "asc" }, { id: "asc" }] });
  return paginate(rotas.map((rota) => ({ id: rota.id, name: rota.name, from: utcDateKey(rota.startDate), to: utcDateKey(rota.endDate), state: rota.state })), input);
}

export async function getRota(input: Page & { rotaId: string; from?: string; to?: string }) {
  const rota = await prisma.rota.findUniqueOrThrow({ where: { id: input.rotaId } });
  const masses = await loadMasses(prisma, { rotaId: rota.id,
    startsAt: rangeInstants(input.from ?? utcDateKey(rota.startDate), input.to ?? utcDateKey(rota.endDate)) });
  return { id: rota.id, name: rota.name, state: rota.state, ...paginate(masses.map((mass) =>
    ({ ...massSummary(mass), slots: mass.slots.map(slotSummary), staffing: mass.cancelledAt ? null : massStaffing(mass.template?.key, mass.slots) })), input) };
}

export async function listMasses(input: Range & { cottaStyle?: string; includeCancelled?: boolean }) {
  const masses = await loadMasses(prisma, { ...massRange(input), cottaStyle: input.cottaStyle,
    cancelledAt: input.includeCancelled ? undefined : null });
  return paginate(masses.map(massSummary), input);
}

async function rangeData(input: Range) {
  const startsAt = rangeInstants(input.from, input.to);
  const masses = await loadMasses(prisma, { ...massRange(input), cancelledAt: null });
  return { masses, profiles: await loadProfiles(prisma, startsAt) };
}

export async function listStaffingGaps(input: Range & { requiredOnly?: boolean; now?: Date }) {
  const { masses, profiles } = await rangeData({ ...input, includeUnpublished: input.includeUnpublished ?? Boolean(input.rotaId) });
  const now = input.now ?? new Date();
  return paginate(masses.filter((mass) => mass.startsAt > now).map((mass) => staffingSummary(mass, profiles))
    .filter(({ open, needsCover, staffing, clergy }) => input.requiredOnly
      ? staffing.severity === "error"
      : open.length || needsCover.length || staffing.missing || clergy.filled < clergy.total), input);
}

export async function getServingCoverage(input: Range & {
  roleScope?: "servers" | "clergy";
  filter?: "eligible_unassigned" | "assigned" | "upcoming_assigned";
  order?: "most_recorded" | "most_upcoming";
  now?: Date;
}) {
  const { masses, profiles } = await rangeData(input);
  const report = servingCoverage(masses, profiles, input.roleScope ?? "servers", input.now ?? new Date())
    .filter((row) => {
      if (input.filter === "eligible_unassigned") return row.pastStatus === "ELIGIBLE_UNASSIGNED";
      if (input.filter === "assigned") return row.creditedPast > 0;
      if (input.filter === "upcoming_assigned") return row.upcomingAssigned > 0;
      return true;
    })
    .sort((a, b) => {
      const priority = input.order === "most_recorded" ? b.creditedPast - a.creditedPast
        : input.order === "most_upcoming" ? b.upcomingAssigned - a.upcomingAssigned
        : Number(b.pastStatus === "ELIGIBLE_UNASSIGNED") - Number(a.pastStatus === "ELIGIBLE_UNASSIGNED");
      return priority || a.name.localeCompare(b.name);
    });
  return { basis: "Recorded assignments. Historical opportunities use current qualifications and recurring availability, plus recorded blocks.", ...paginate(report, input) };
}

export async function findServers(input: Page & { nameQuery: string }) {
  const words = input.nameQuery.trim().split(/\s+/);
  const profiles = await prisma.serverProfile.findMany({
    where: { AND: words.map((word) => ({ OR: [
      { firstName: { contains: word, mode: "insensitive" } },
      { lastName: { contains: word, mode: "insensitive" } },
    ] })) },
    select: { id: true, firstName: true, lastName: true, kind: true, status: true,
      qualifications: { where: { role: { isActive: true } }, select: { role: { select: { abbreviation: true } } } } },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
  });
  return paginate(profiles.map((profile) => ({ id: profile.id, name: profileDisplayName(profile), status: profile.status,
    roles: profile.qualifications.map(({ role }) => role.abbreviation).sort() })), input);
}

export async function listRoles() {
  const roles = await prisma.role.findMany({ where: { isActive: true },
    select: { abbreviation: true, name: true }, orderBy: [{ displayOrder: "asc" }, { abbreviation: "asc" }] });
  return { items: roles.map(({ abbreviation, name }) => ({ code: abbreviation, name })) };
}

export async function eligibleServers(input: Page & { slotId: string; scope?: Range }) {
  const [mass] = await loadMasses(prisma, {
    ...(input.scope ? massRange(input.scope) : {}),
    slots: { some: { id: input.slotId } },
  });
  const slot = mass?.slots.find(({ id }) => id === input.slotId);
  if (!slot || !canEditRota(mass.rota.state) || mass.startsAt <= new Date() || mass.cancelledAt || slot.state === "CANCELLED") {
    throw new Error("Choose a position at an upcoming, active Mass.");
  }
  const profiles = await loadProfiles(prisma, { equals: mass.startsAt });
  const candidates = profiles.filter((profile) => profile.id !== slot.assignment?.profileId &&
    !assignmentEligibility(profile, mass, slot.requirement.role) && !bookingConflict(profile, mass, new Set()));
  return { mass: massSummary(mass), position: slotSummary(slot),
    ...paginate(candidates.map((profile) => ({ id: profile.id, name: profileDisplayName(profile) })), input) };
}

type PublishedMass = Awaited<ReturnType<typeof publicationSnapshot>>[number];
export async function rotaChanges(input: Page & { rotaId: string; revisionId?: string }) {
  const revision = await prisma.rotaPublication.findFirst({
    where: { rotaId: input.rotaId, id: input.revisionId }, orderBy: { publishedAt: "desc" },
  });
  if (!revision) return { status: "BASELINE_UNAVAILABLE", items: [], total: 0, nextCursor: null };
  const before = new Map((revision.snapshot as unknown as PublishedMass[]).map((mass) => [mass.id, mass]));
  const after = new Map((await publicationSnapshot(prisma, input.rotaId)).map((mass) => [mass.id, mass]));
  const cancelled = new Set((await prisma.service.findMany({ where: {
    rotaId: input.rotaId, cancelledAt: { not: null }, id: { in: [...before.keys()] },
  }, select: { id: true } })).map(({ id }) => id));
  const items = [];
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const previous = before.get(id);
    const current = after.get(id);
    if (!previous || !current) {
      items.push({ type: previous ? (cancelled.has(id) ? "CANCELLED" : "REMOVED") : "ADDED", previous: previous ?? null, current: current ?? null });
      continue;
    }
    // Keep comparisons independent of JSONB object-key order.
    const details = [ "name", "startsAt", "form", "cottaStyle", "liturgicalColor" ] as const;
    const fields = details.filter((field) => previous[field] !== current[field]);
    const oldSlots = new Map(previous.slots.map((slot) => [slot.id, slot]));
    const newSlots = new Map(current.slots.map((slot) => [slot.id, slot]));
    const assignments = [...new Set([...oldSlots.keys(), ...newSlots.keys()])].flatMap((slotId) => {
      const a = oldSlots.get(slotId), b = newSlots.get(slotId);
      return a?.profileId !== b?.profileId ? [{ previous: a ?? null, current: b ?? null }] : [];
    });
    if (fields.length || assignments.length) items.push({ type: "UPDATED", previous, current, fields, assignments });
  }
  return { status: "AVAILABLE", revisionId: revision.id, publishedAt: revision.publishedAt.toISOString(), ...paginate(items, input) };
}
