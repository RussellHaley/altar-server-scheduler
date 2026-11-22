import { showStaffingBadge, type MassStart } from "@/lib/staffing-badge";
import type { StaffingStatus } from "@/lib/mass-staffing";

import { LoadingLink } from "./loading-link";
import { volunteerSignInHref } from "@/lib/sign-in-destination";

export function StaffingBadge({ status, serviceId, startsAt, signInRequired = false }: { status: StaffingStatus; serviceId?: string; startsAt: MassStart; signInRequired?: boolean }) {
  if (!showStaffingBadge(status, startsAt)) return null;
  const label = `${status.severity === "warning" ? "Warning" : "Required servers missing"}: ${status.detail}`;
  if (serviceId && signInRequired) return <LoadingLink href={volunteerSignInHref(serviceId)} className={`staffing-badge staffing-${status.severity}`} data-staffing-tooltip={JSON.stringify(status)} aria-label={`${label} Sign in to volunteer for this Mass`} help={`${status.detail} Sign in to volunteer for this Mass.`} pendingLabel="Opening Sign In…" keepContentWhilePending>{status.missing}</LoadingLink>;
  return serviceId ? <button type="button" className={`staffing-badge staffing-${status.severity}`} data-staffing-tooltip={JSON.stringify(status)} aria-label={`${label} Volunteer for this Mass`} data-tooltip={`${status.detail} View roles you can volunteer for.`} data-volunteer-service={serviceId} aria-haspopup="dialog" aria-controls="mass-volunteer-dialog">{status.missing}</button> : <span className={`staffing-badge staffing-${status.severity}`} data-staffing-tooltip={JSON.stringify(status)} data-tooltip={status.detail} role="img" aria-label={label}>{status.missing}</span>;
}
