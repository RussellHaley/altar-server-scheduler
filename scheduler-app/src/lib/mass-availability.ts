import { utcDateKey } from "@/lib/calendar-date";
import { parishDateKey, parishTimeKey } from "./parish-time";

type Availability = {
  availabilityOverrides: readonly { startsAt: Date; endsAt: Date; isAvailable: boolean }[];
  serviceUnavailabilities: readonly { serviceId: string }[];
};
export function massAvailability(profile: Availability | undefined, serviceId: string, startsAt: Date) {
  const day = parishDateKey(startsAt);
  const massUnavailable = profile?.serviceUnavailabilities.some((entry) => entry.serviceId === serviceId) ?? false;
  const dateUnavailable = profile?.availabilityOverrides.some((entry) => !entry.isAvailable && utcDateKey(entry.startsAt) <= day && utcDateKey(entry.endsAt) >= day) ?? false;
  return { massUnavailable, dateUnavailable, unavailable: massUnavailable || dateUnavailable };
}

export function massAvailabilityInclude(serviceId: string) {
  return {
    availabilityOverrides: { where: { isAvailable: false }, select: { startsAt: true, endsAt: true, isAvailable: true } },
    serviceUnavailabilities: { where: { serviceId }, select: { serviceId: true } },
    availabilityRules: { select: { dayOfWeek: true, isAvailable: true, availableFromMinutes: true, availableUntilMinutes: true } },
  } as const;
}

export type AssignmentAvailability = Availability & {
  availabilityRules: readonly { dayOfWeek: number; isAvailable: boolean; availableFromMinutes: number | null; availableUntilMinutes: number | null }[];
};

export function assignmentUnavailable(profile: AssignmentAvailability, serviceId: string, startsAt: Date) {
  if (massAvailability(profile, serviceId, startsAt).unavailable) return true;
  const weekday = new Date(`${parishDateKey(startsAt)}T00:00:00Z`).getUTCDay();
  const rule = profile.availabilityRules.find((entry) => entry.dayOfWeek === weekday);
  if (!rule) return false;
  const [hour, minute] = parishTimeKey(startsAt).split(":").map(Number);
  const minutes = hour * 60 + minute;
  return !rule.isAvailable || minutes < (rule.availableFromMinutes ?? 0) || minutes > (rule.availableUntilMinutes ?? 1440);
}
