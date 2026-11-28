import type { StaffingStatus } from "@/lib/mass-staffing";

export function StaffingTooltip({ value, fallback, interactive }: { value: string; fallback: string; interactive: boolean }) {
  let status: StaffingStatus;
  try {
    status = JSON.parse(value);
    if (!Array.isArray(status.shortages) || !status.shortages.length || !status.shortages.every((gap) => typeof gap.role === "string" && typeof gap.count === "number" && gap.count > 0)) return <>{fallback}</>;
  } catch { return <>{fallback}</>; }
  return <div className="staffing-tooltip-content">
    <strong className="staffing-tooltip-heading">{status.missing} {status.severity === "warning" ? "Preferred" : "Unfilled"} Position{status.missing === 1 ? "" : "s"}</strong>
    <ul className="staffing-tooltip-roles" aria-label="Unfilled serving positions">{status.shortages.map((gap) => <li key={gap.role}><span>{gap.role}</span><strong>{gap.count}</strong></li>)}</ul>
    {status.note && <p className="staffing-tooltip-note">{status.note}</p>}
    {interactive && <p className="staffing-tooltip-action">Select the badge to volunteer.</p>}
  </div>;
}
