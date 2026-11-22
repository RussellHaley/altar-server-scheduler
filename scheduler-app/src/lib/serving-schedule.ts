import { parishDateKey, parishWeek } from "./parish-time";

type ScheduledAssignment = { slot: { service: { id: string; startsAt: Date } } };

export function groupByMass<T extends ScheduledAssignment>(assignments: T[]) {
  const groups = new Map<string, { service: T["slot"]["service"]; assignments: T[] }>();
  for (const assignment of [...assignments].sort((a, b) => a.slot.service.startsAt.getTime() - b.slot.service.startsAt.getTime())) {
    const service = assignment.slot.service;
    const group: { service: T["slot"]["service"]; assignments: T[] } = groups.get(service.id) ?? { service, assignments: [] };
    group.assignments.push(assignment);
    groups.set(service.id, group);
  }
  return [...groups.values()];
}

export function splitServingSchedule<T extends ScheduledAssignment>(assignments: T[], now: Date) {
  const week = parishWeek(now);
  const nextWeekRange = parishWeek(now, 1);
  const upcoming = groupByMass(assignments.filter((assignment) => assignment.slot.service.startsAt >= now));
  return {
    week,
    nextWeekRange,
    thisWeek: upcoming.filter((mass) => parishDateKey(mass.service.startsAt) < week.nextStart),
    nextWeek: upcoming.filter((mass) => { const day = parishDateKey(mass.service.startsAt); return day >= week.nextStart && day < nextWeekRange.nextStart; }),
    later: upcoming.filter((mass) => parishDateKey(mass.service.startsAt) >= nextWeekRange.nextStart),
  };
}
