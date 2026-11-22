import { utcDateKey, mondayWeekdayIndex, isoDateFormat } from "@/lib/calendar-date";
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function parseServiceDate(text: string): string | null {
  // The weekday is derived from the date, so editing a day does not require manually correcting its prefix.
  const input = text.trim().replace(/^(?:Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?),?\s+/i, "");
  const match = /^(\d{1,2})\s+([a-z]{3,9})\s+(\d{4})$/i.exec(input);
  const month = match ? months.findIndex((name) => name.toLowerCase() === match[2].slice(0, 3).toLowerCase()) + 1 : 0;
  const value = match && month ? `${match[3]}-${String(month).padStart(2, "0")}-${match[1].padStart(2, "0")}` : input;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && utcDateKey(date) === value ? value : null;
}
export function shortServiceDate(value: string) {
  if (!parseServiceDate(value)) return value;
  return `${Number(value.slice(isoDateFormat.dayStart))} ${months[Number(value.slice(isoDateFormat.monthStart, isoDateFormat.monthLength)) - 1]} ${value.slice(0, isoDateFormat.yearDigits)}`;
}
export function weekdayServiceDate(value: string, style: "long" | "short" = "long") {
  const iso = parseServiceDate(value);
  if (!iso) return value;
  const date = new Date(`${iso}T00:00:00Z`);
  const weekday = new Intl.DateTimeFormat("en-CA", { weekday: style, timeZone: "UTC" }).format(date);
  const month = style === "short" ? months[Number(iso.slice(isoDateFormat.monthStart, isoDateFormat.monthLength)) - 1] : new Intl.DateTimeFormat("en-CA", { month: "long", timeZone: "UTC" }).format(date);
  return `${weekday}, ${Number(iso.slice(isoDateFormat.dayStart))} ${month} ${iso.slice(0, isoDateFormat.yearDigits)}`;
}

export function serviceWeeks<T extends { date: string; time: string }>(rows: T[]) {
  const weeks = new Map<string, T[]>();
  for (const row of [...rows].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))) {
    const date = new Date(`${row.date}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - mondayWeekdayIndex(date));
    const monday = utcDateKey(date);
    weeks.set(monday, [...(weeks.get(monday) ?? []), row]);
  }
  return [...weeks].map(([monday, services]) => ({ monday, services, start: services[0].date, end: services[services.length - 1].date }));
}
