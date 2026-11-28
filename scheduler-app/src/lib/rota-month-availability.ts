import { utcDateKey, isoDateFormat } from "@/lib/calendar-date";
import { monthBounds, nextMonth } from "./monthly-schedule";

type RotaDateRange = { startDate: Date | string; endDate: Date | string };
const dateKey = (date: Date | string) => typeof date === "string" ? date.slice(0, isoDateFormat.dateLength) : utcDateKey(date);

export function findRotaForMonth<T extends RotaDateRange>(month: string, rotas: T[]) {
  const bounds = monthBounds(month);
  return rotas.find((rota) => dateKey(rota.startDate) <= bounds.end && dateKey(rota.endDate) >= bounds.start);
}

export function nextUnscheduledMonth(firstMonth: string, rotas: RotaDateRange[]) {
  let month = firstMonth;
  for (;;) {
    const existing = findRotaForMonth(month, rotas);
    if (!existing) return month;
    month = nextMonth(dateKey(existing.endDate).slice(0, isoDateFormat.monthLength));
  }
}
