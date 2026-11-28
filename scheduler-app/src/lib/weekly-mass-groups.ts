import { holyDayOn } from "./holy-days";
import { serviceWeeks } from "./service-date";

export function weeklyMassGroups<T extends { date: string; time: string }>(rows: T[], isDaily: (row: T) => boolean) {
  return serviceWeeks(rows).map((week) => {
    const daily: T[] = [];
    const visible = new Map<string, { date: string; sunday: boolean; feast: ReturnType<typeof holyDayOn>; services: T[] }>();
    for (const row of week.services) {
      const sunday = new Date(`${row.date}T00:00:00Z`).getUTCDay() === 0;
      const feast = holyDayOn(row.date);
      if (!sunday && !feast && isDaily(row)) { daily.push(row); continue; }
      const group = visible.get(row.date) ?? { date: row.date, sunday, feast, services: [] };
      group.services.push(row);
      visible.set(row.date, group);
    }
    const highlighted = [...visible.values()].sort((a, b) => a.date.localeCompare(b.date));
    return { ...week, daily, highlighted };
  });
}
