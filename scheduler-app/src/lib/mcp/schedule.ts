import type { Prisma } from "@prisma/client";
import { clergyRoles, isLowMass, lowMassMinimumServers, ordinaryServerRoles } from "../../../prisma/staffing-rules";
import { assignmentEligibility } from "../assignment-management";
import { assignmentUnavailable, massAvailability } from "../mass-availability";
import { massStaffing } from "../mass-staffing";
import { parishDateKey, parishTimeKey } from "../parish-time";
import { profileDisplayName } from "../household";
import { serviceInstant } from "../zoned-time";
import { utcDateKey } from "../calendar-date";

export const liveRotaStates = ["DRAFT", "GENERATED", "UNDER_REVIEW", "PUBLISHED"] as const;
const massInclude = {
  rota: { select: { id: true, name: true, state: true, startDate: true, endDate: true } },
  template: { select: { key: true } },
  slots: {
    orderBy: [{ requirement: { displayOrder: "asc" } }, { slotNumber: "asc" }, { id: "asc" }],
    include: {
      requirement: { include: { role: true } },
      assignment: { include: { profile: { select: { id: true, firstName: true, lastName: true, kind: true } } } },
      withdrawals: { where: { closedAt: null }, select: { id: true }, orderBy: { id: "asc" } },
    },
  },
} as const satisfies Prisma.ServiceInclude;
export type SchedulingMass = Prisma.ServiceGetPayload<{ include: typeof massInclude }>;
export type SchedulingSlot = SchedulingMass["slots"][number];

export function rangeInstants(from: string, to: string) {
  const end = new Date(`${to}T00:00:00Z`);
  if (from > to || end.getTime() - Date.parse(from) > 370 * 86_400_000) throw new Error("Choose an ordered date range of at most 371 days.");
  end.setUTCDate(end.getUTCDate() + 1);
  return { gte: serviceInstant(from, "00:00"), lt: serviceInstant(utcDateKey(end), "00:00") };
}

export function loadMasses(db: Prisma.TransactionClient, where: Prisma.ServiceWhereInput) {
  return db.service.findMany({ where, include: massInclude, orderBy: [{ startsAt: "asc" }, { id: "asc" }] });
}

export function loadProfiles(db: Prisma.TransactionClient, startsAt?: Prisma.DateTimeFilter, ids?: string[]) {
  return db.serverProfile.findMany({
    where: ids ? { id: { in: ids } } : { status: "ACTIVE" },
    select: {
      id: true, firstName: true, lastName: true, kind: true, status: true,
      qualifications: { select: { roleId: true, role: { select: { abbreviation: true, isActive: true } } } },
      availabilityRules: { select: { dayOfWeek: true, isAvailable: true, availableFromMinutes: true, availableUntilMinutes: true } },
      weekdayPreferences: { select: { dayOfWeek: true, preferredFromMinutes: true, preferredUntilMinutes: true } },
      availabilityOverrides: { where: { isAvailable: false }, select: { startsAt: true, endsAt: true, isAvailable: true } },
      serviceUnavailabilities: { where: { service: { startsAt } }, select: { serviceId: true } },
      assignments: {
        where: { slot: { state: "ASSIGNED", service: { startsAt, cancelledAt: null, rota: { state: { notIn: ["CANCELLED", "REPLACED"] } } } } },
        select: { slotId: true, slot: { select: { serviceId: true, service: { select: { startsAt: true } } } } },
      },
    },
    orderBy: { id: "asc" },
  });
}
export type SchedulingProfile = Awaited<ReturnType<typeof loadProfiles>>[number];

export function prefersServingTime(profile: SchedulingProfile, mass: SchedulingMass) {
  const dayOfWeek = new Date(`${parishDateKey(mass.startsAt)}T00:00:00Z`).getUTCDay();
  const preference = profile.weekdayPreferences.find((row) => row.dayOfWeek === dayOfWeek);
  if (!preference) return false;
  const [hour, minute] = parishTimeKey(mass.startsAt).split(":").map(Number);
  const time = hour * 60 + minute;
  return (preference.preferredFromMinutes === null || time >= preference.preferredFromMinutes) &&
    (preference.preferredUntilMinutes === null || time <= preference.preferredUntilMinutes);
}

export function bookingConflict(profile: SchedulingProfile, mass: SchedulingMass, excludedSlots: ReadonlySet<string>) {
  return profile.assignments.some(({ slotId, slot }) => !excludedSlots.has(slotId) && +slot.service.startsAt === +mass.startsAt);
}

export function candidateIssue(profile: SchedulingProfile, mass: SchedulingMass, slot: SchedulingSlot, excludedSlots: ReadonlySet<string> = new Set()) {
  return assignmentEligibility(profile, mass, slot.requirement.role) ??
    (bookingConflict(profile, mass, excludedSlots) ? "ALREADY_ASSIGNED" : null);
}

export function massSummary(mass: SchedulingMass) {
  return {
    id: mass.id, rotaId: mass.rotaId, rotaState: mass.rota.state, name: mass.name,
    date: parishDateKey(mass.startsAt), time: parishTimeKey(mass.startsAt), startsAt: mass.startsAt.toISOString(),
    form: mass.template?.key ?? mass.serviceForm, cottaStyle: mass.cottaStyle, cancelled: Boolean(mass.cancelledAt),
  };
}

export function slotSummary(slot: SchedulingSlot) {
  return {
    id: slot.id, role: slot.requirement.role.abbreviation, roleName: slot.requirement.role.name, number: slot.slotNumber,
    state: slot.state, assignmentId: slot.assignment?.id ?? null,
    profileId: slot.assignment?.profileId ?? null,
    server: slot.assignment ? profileDisplayName(slot.assignment.profile) : null,
    undoCount: slot.withdrawals.length,
  };
}

export function staffingSummary(mass: SchedulingMass, profiles: SchedulingProfile[]) {
  const byId = new Map(profiles.map((profile) => [profile.id, profile]));
  const activeSlots = mass.slots.filter((slot) => slot.state !== "CANCELLED");
  const needsCover = activeSlots.filter((slot) => {
    if (!slot.assignment) return false;
    const profile = byId.get(slot.assignment.profileId);
    return !profile || assignmentEligibility(profile, mass, slot.requirement.role) !== null;
  });
  const coverIds = new Set(needsCover.map((slot) => slot.id));
  const staffing = massStaffing(mass.template?.key, mass.slots.map((slot) => ({
    ...slot, assignment: coverIds.has(slot.id) ? null : slot.assignment,
  })));
  const minimum = isLowMass(mass.template?.key) ? lowMassMinimumServers : staffing.team.total;
  const clergy = activeSlots.filter((slot) => clergyRoles.includes(slot.requirement.role.abbreviation));
  return {
    ...massSummary(mass), staffing, minimum, minimumMet: staffing.team.assigned >= minimum,
    open: activeSlots.filter((slot) => slot.state === "OPEN" && !slot.assignment).map(slotSummary),
    needsCover: needsCover.map(slotSummary),
    clergy: { filled: clergy.filter((slot) => slot.assignment && !coverIds.has(slot.id)).length, total: clergy.length },
  };
}

export function servingCoverage(masses: SchedulingMass[], profiles: SchedulingProfile[], roleScope: "servers" | "clergy", now: Date) {
  return profiles.map((profile) => {
    let eligiblePast = 0, creditedPast = 0, upcomingAssigned = 0, eligibleUpcoming = 0, excludedByAvailability = 0, pastQualified = 0, pastUnavailable = 0;
    for (const mass of masses) {
      const slots = mass.slots.filter((slot) => slot.state !== "CANCELLED" &&
        clergyRoles.includes(slot.requirement.role.abbreviation) === (roleScope === "clergy"));
      const canServe = slots.some((slot) => slot.requirement.role.isActive && profile.qualifications.some((q) => q.roleId === slot.requirement.roleId));
      const unavailable = assignmentUnavailable(profile, mass.id, mass.startsAt);
      const assigned = slots.some((slot) => slot.state === "ASSIGNED" && slot.assignment?.profileId === profile.id);
      if (canServe && unavailable) excludedByAvailability++;
      if (mass.startsAt < now) {
        if (canServe) pastQualified++;
        if (canServe && unavailable) pastUnavailable++;
        if (canServe && !unavailable) eligiblePast++;
        if (assigned && !massAvailability(profile, mass.id, mass.startsAt).unavailable) creditedPast++;
      } else {
        if (canServe && !unavailable) eligibleUpcoming++;
        if (assigned) upcomingAssigned++;
      }
    }
    const pastStatus = creditedPast ? "RECORDED_ASSIGNMENT" : eligiblePast ? "ELIGIBLE_UNASSIGNED" :
      !pastQualified ? "NO_MATCHING_POSITIONS" : pastUnavailable === pastQualified ? "UNAVAILABLE_FOR_MATCHES" : "NO_OPPORTUNITY";
    return { profileId: profile.id, name: profileDisplayName(profile), eligiblePast, creditedPast, eligibleUpcoming, upcomingAssigned, excludedByAvailability, pastStatus };
  });
}

export function ordinarySlot(slot: SchedulingSlot) {
  return ordinaryServerRoles.includes(slot.requirement.role.abbreviation);
}
