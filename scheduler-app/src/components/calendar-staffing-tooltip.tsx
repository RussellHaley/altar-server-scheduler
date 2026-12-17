type CalendarStaffing = { assigned: { name: string; role: string }[]; open: string[] };

export function CalendarStaffingTooltip({ value }: { value: string }) {
  let staffing: CalendarStaffing;
  try {
    staffing = JSON.parse(value);
    if (!Array.isArray(staffing.assigned) || !staffing.assigned.every((item) => typeof item.name === "string" && typeof item.role === "string") ||
      !Array.isArray(staffing.open) || !staffing.open.every((role) => typeof role === "string")) return <>Staffing details unavailable.</>;
  } catch { return <>Staffing details unavailable.</>; }
  return <div className="calendar-staffing-tooltip">
    <section><strong>Scheduled</strong>{staffing.assigned.length ? <ul>{staffing.assigned.map((person, index) => <li key={`${person.name}-${person.role}-${index}`}>{person.name} · {person.role}</li>)}</ul> : <p>No one assigned yet.</p>}</section>
    <section><strong>Open positions</strong>{staffing.open.length ? <ul>{staffing.open.map((role, index) => <li key={`${role}-${index}`}>{role}</li>)}</ul> : <p>No open positions.</p>}</section>
  </div>;
}
