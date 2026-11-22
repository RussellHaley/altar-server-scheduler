import type { StaffingStatus } from "./mass-staffing";
import { serviceInstant } from "./zoned-time";

export type MassStart = Date | { date: string; time: string };

export function showStaffingBadge(status: StaffingStatus, startsAt: MassStart, now = new Date()): boolean {
  if (!status.missing) return false;
  try {
    // Unsaved editor values use parish local time and may be incomplete while typing.
    const instant = startsAt instanceof Date ? startsAt : serviceInstant(startsAt.date, startsAt.time);
    return instant.getTime() > now.getTime();
  } catch {
    return false;
  }
}
