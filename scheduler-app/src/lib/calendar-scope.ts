export type CalendarScope = "all" | "needs-servers" | "household";

type ScopedMass = { ownRole?: string; householdRoles?: unknown[]; withdrawalUndo?: unknown; staffing: { missing: number } };

export function filterCalendarMasses<T extends ScopedMass>(masses: T[], scope: CalendarScope): T[] {
  if (scope === "needs-servers") return masses.filter((mass) => mass.staffing.missing > 0);
  if (scope === "household") return masses.filter((mass) => mass.ownRole || mass.householdRoles?.length || mass.withdrawalUndo);
  return masses;
}
