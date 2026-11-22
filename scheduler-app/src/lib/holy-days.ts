import { utcDateKey, isoDateFormat } from "@/lib/calendar-date";
// Canadian Ordinariate rules: https://ordinariate.net/holy-days-of-obligation
const ascensionDaysAfterEaster = 39;

export const extraMassTime = "18:30";
export const extraMassTemplate = "solemn-high-mass";
export type HolyDay = { date: string; name: string; obligation: boolean };

// Gregorian computus; Ascension is the Thursday 39 days after Easter Sunday.
function easterSunday(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return new Date(Date.UTC(year, Math.floor(n / 31) - 1, n % 31 + 1));
}
export function holyDaysForMonth(month: string): HolyDay[] {
  const year = Number(month.slice(0, isoDateFormat.yearDigits));
  const ascension = easterSunday(year); ascension.setUTCDate(ascension.getUTCDate() + ascensionDaysAfterEaster);
  return [
    { date: `${year}-01-01`, name: "Mary, the Holy Mother of God", always: false },
    { date: utcDateKey(ascension), name: "The Ascension of the Lord", always: true },
    { date: `${year}-08-15`, name: "The Assumption of the Blessed Virgin Mary", always: false },
    { date: `${year}-11-01`, name: "All Saints", always: false },
    { date: `${year}-12-25`, name: "The Nativity of the Lord (Christmas)", always: true },
  ].filter((day) => day.date.startsWith(`${month}-`)).map(({ date, name, always }) => {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    return { date, name, obligation: always || (weekday !== 1 && weekday !== 6) };
  });
}
export function holyDayOn(date: string) { return holyDaysForMonth(date.slice(0, isoDateFormat.monthLength)).find((day) => day.date === date); }
export function additionalHolyDayMasses(month: string) {
  // Sunday Masses already fulfil the Sunday obligation; do not add a third automatically.
  return holyDaysForMonth(month).filter((day) => day.obligation && new Date(`${day.date}T00:00:00Z`).getUTCDay() !== 0)
    .map((day) => ({ id: `holy-day-${day.date}`, date: day.date, name: day.name, time: extraMassTime, templateKey: extraMassTemplate }));
}
export function extraMassDate(min: string, max: string, fallback: string) {
  const day = holyDaysForMonth(min.slice(0, isoDateFormat.monthLength)).find((day) => day.obligation && day.date >= min && day.date <= max);
  return day?.date ?? (fallback >= min && fallback <= max ? fallback : min);
}
