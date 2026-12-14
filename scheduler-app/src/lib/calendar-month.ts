import { utcMonthKey, utcDateKey, daysPerWeek, monthsPerYear, mondayWeekdayIndex, calendarYearRange, isoDateFormat } from "@/lib/calendar-date";
import { parishDateKey } from "./parish-time";

export function adminMassCalendarHref(rotaId: string, day: string, deleted = false) {
  const query = new URLSearchParams({ rota: rotaId, month: day.slice(0, isoDateFormat.monthLength), day });
  if (deleted) query.set("massDeleted", "1");
  return `/admin/calendar?${query}`;
}

export function parseMonth(value: string | undefined, fallback: string) {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : fallback;
}

type CalendarRota = { id: string; startDate: Date; endDate: Date };

export function calendarServices<T extends { id: string; services: { id: string }[] }>(rotas: T[]) {
  // Overlapping rota ranges must not hide Masses; only repeated IDs identify the same Mass.
  const services = new Map<string, T["services"][number] & { rotaId: string }>();
  for (const rota of rotas) {
    for (const service of rota.services) services.set(service.id, { ...service, rotaId: rota.id });
  }
  return [...services.values()];
}

// Legacy rota links choose an initial date, never a persistent filter on later months.
export function calendarMonth(rotas: CalendarRota[], rotaId: string | undefined, requestedMonth: string | undefined, currentMonth: string) {
  const anchor = rotas.find((rota) => rota.id === rotaId);
  return parseMonth(requestedMonth, anchor ? utcMonthKey(anchor.startDate) : currentMonth);
}

export function calendarMonthChoices(rotas: CalendarRota[], month: string, currentMonth: string) {
  const years = [Number(month.slice(0, isoDateFormat.yearDigits)), Number(currentMonth.slice(0, isoDateFormat.yearDigits)), ...rotas.flatMap((rota) => [rota.startDate.getUTCFullYear(), rota.endDate.getUTCFullYear()])];
  // Include empty months and one surrounding year so dates are selectable independently of rota records.
  const firstYear = Math.max(calendarYearRange.minimum, Math.min(...years) - 1);
  const lastYear = Math.min(calendarYearRange.maximum, Math.max(...years) + 1);
  return Array.from({ length: lastYear - firstYear + 1 }, (_, index) => Array.from({ length: monthsPerYear }, (_, number) => `${String(firstYear + index).padStart(isoDateFormat.yearDigits, "0")}-${String(number + 1).padStart(isoDateFormat.monthDayDigits, "0")}`)).flat();
}

export function calendarMonthRotas<T extends CalendarRota & { services: { startsAt: Date }[] }>(rotas: T[], month: string) {
  return rotas.filter((rota) => (utcMonthKey(rota.startDate) <= month && utcMonthKey(rota.endDate) >= month)
    || rota.services.some((service) => parishDateKey(service.startsAt).slice(0, isoDateFormat.monthLength) === month));
}
export function shiftMonth(month: string, offset: number) {
  const [year, number] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, number - 1 + offset, 1));
  return utcMonthKey(date);
}
export function monthLabel(month: string) {
  return new Intl.DateTimeFormat("en-CA", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
}
export function calendarDays(month: string) {
  const [year, number] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, number - 1, 1));
  const offset = mondayWeekdayIndex(first);
  const monthLength = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const count = Math.ceil((offset + monthLength) / daysPerWeek) * daysPerWeek;
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, number - 1, 1 - offset + index));
    return { date, key: utcDateKey(date), inMonth: date.getUTCMonth() === number - 1 };
  });
}
