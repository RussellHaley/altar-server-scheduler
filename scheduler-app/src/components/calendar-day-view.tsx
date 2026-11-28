import { Checkbox } from "./checkbox";
import type { CalendarScope } from "@/lib/calendar-scope";
import type { ReactNode } from "react";

export function CalendarDayView({ children, month, hasMasses, hasSundayMasses, hiddenAssignments, hiddenUndos, scope = "all" }: {
  children: ReactNode; month: string; hasMasses: boolean; hasSundayMasses: boolean; hiddenAssignments: number; hiddenUndos: number; scope?: CalendarScope;
}) {
  return <div className="calendar-day-view">
    <div className="calendar-phone-controls"><span><span className="calendar-view-sundays">Sundays</span><span className="calendar-view-all-days">All days</span></span><label><Checkbox key={scope} defaultChecked={scope === "household"} data-tooltip="Show weekday and holy-day Masses as well as Sundays" />Show All Days</label></div>
    {(hiddenAssignments > 0 || hiddenUndos > 0) && <p className="calendar-phone-note">{hiddenAssignments > 0 ? hiddenAssignments === 1 ? "Your household has an assignment on another day." : `Your household has ${hiddenAssignments} assignments on other days.` : "You have an Undo action on another day."} Turn on Show All Days to see {hiddenAssignments === 1 || !hiddenAssignments ? "it" : "them"}.</p>}
    {children}
    {!hasMasses && <p className="rota-calendar-empty" role="status">{scope === "household" ? `No household assignments or available withdrawal Undo actions for ${month}. Choose All Masses to view the parish rota.` : scope === "needs-servers" ? `No Masses need servers in ${month}. Choose All Masses to view the parish rota.` : `No Masses are listed for ${month}.`}</p>}
    {hasMasses && !hasSundayMasses && <p className="rota-calendar-empty calendar-phone-empty" role="status">{scope === "all" ? `No Sunday Masses are listed for ${month}.` : `No Sunday Masses match this filter for ${month}.`} Turn on Show All Days to see other Masses.</p>}
  </div>;
}
