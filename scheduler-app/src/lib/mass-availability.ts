import { utcDateKey } from "@/lib/calendar-date";
import { parishDateKey } from "./parish-time";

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
  } as const;
}
