import { daysPerWeek, mondayWeekdayIndex, utcDateKey } from "./calendar-date";

export const parishTimeZone = "America/Vancouver";
const parishDateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: parishTimeZone, year: "numeric", month: "2-digit", day: "2-digit" });
const massDateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: parishTimeZone, weekday: "long", day: "numeric", month: "long", year: "numeric" });
const massTimeFormat = new Intl.DateTimeFormat("en-CA", { timeZone: parishTimeZone, hour: "numeric", minute: "2-digit", hour12: true });
const availabilityDateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const parishShortDateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: parishTimeZone, day: "numeric", month: "short", year: "numeric" });

export function parishDateKey(date: Date) {
  const parts = parishDateFormat.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function massDate(date: Date) { return massDateFormat.format(date); }
const parishClock = new Intl.DateTimeFormat("en-GB", { timeZone: parishTimeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export function parishTimeKey(date: Date) { return parishClock.format(date); }
export function massTime(date: Date) { return massTimeFormat.format(date); }
export function parishShortDate(date: Date) { return parishShortDateFormat.format(date); }
// Availability overrides are calendar dates stored at UTC midnight, not service instants.
export function availabilityDate(date: Date) { return availabilityDateFormat.format(date); }

export function parishWeek(now: Date, offsetWeeks = 0) {
  // Date-only calendar arithmetic avoids shifting week boundaries when daylight saving changes.
  const today = new Date(`${parishDateKey(now)}T00:00:00Z`);
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - mondayWeekdayIndex(today) + offsetWeeks * daysPerWeek);
  const nextStart = new Date(start);
  nextStart.setUTCDate(nextStart.getUTCDate() + daysPerWeek);
  const end = new Date(nextStart);
  end.setUTCDate(end.getUTCDate() - 1);
  return { start: utcDateKey(start), end: utcDateKey(end), nextStart: utcDateKey(nextStart), label: availabilityDateFormat.formatRange(start, end) };
}
