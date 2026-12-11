import { CalendarContentTransition } from "./calendar-content-transition";
import { isoDateFormat } from "@/lib/calendar-date";
import type { ReactNode } from "react";
import { CalendarMonthPicker } from "./calendar-month-picker";
import { filterCalendarMasses, type CalendarScope } from "@/lib/calendar-scope";
import { CalendarDayView } from "./calendar-day-view";
import { CalendarPersonalAssignment } from "./calendar-personal-assignment";
import { NavigationIcon } from "./navigation-icon";
import type { StaffingStatus } from "@/lib/mass-staffing";
import { parishDateKey, massTime } from "@/lib/parish-time";
import { calendarDays, monthLabel, shiftMonth } from "@/lib/calendar-month";
import { LoadingLink } from "./loading-link";
import { StaffingBadge } from "./staffing-badge";
import { liturgicalColour } from "@/lib/liturgical-colour";
import { MassLiturgicalDetails } from "./mass-liturgical-details";

export type CalendarMass = { id: string; name: string; startsAt: Date; published: boolean; liturgicalColor?: string | null; cottaStyle?: string | null; href?: string; ownRole?: string; householdRoles?: { name: string; role: string }[]; withdrawalUndo?: { id: string; role: string }; staffing: StaffingStatus };

export function RotaCalendar({ month, masses, monthHref, currentMonthHref, selectedDay, scope = "all", months, rotaStatus, signInToVolunteer = false }: {
  month: string; masses: CalendarMass[]; monthHref: (month: string) => string; currentMonthHref: string; selectedDay?: string; scope?: CalendarScope; months: string[]; rotaStatus?: ReactNode; signInToVolunteer?: boolean;
}) {
  const now = new Date();
  const today = parishDateKey(now);
  const byDate = new Map<string, CalendarMass[]>();
  const visibleMasses = filterCalendarMasses(masses, scope);
  for (const mass of [...visibleMasses].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.id.localeCompare(b.id))) {
    const day = parishDateKey(mass.startsAt);
    byDate.set(day, [...(byDate.get(day) ?? []), mass]);
  }
  const days = calendarDays(month);
  const hasMasses = days.some((day) => day.inMonth && byDate.has(day.key));
  const hasSundayMasses = days.some((day) => day.inMonth && day.date.getUTCDay() === 0 && byDate.has(day.key));
  const weekdayMasses = days.filter((day) => day.inMonth && day.date.getUTCDay() !== 0).flatMap((day) => byDate.get(day.key) ?? []);
  return <section className="rota-calendar" aria-label={`${monthLabel(month)} Mass calendar`}>
    <nav className="rota-calendar-toolbar" aria-label="Calendar month">
      <LoadingLink href={monthHref(shiftMonth(month, -1))} className="calendar-month-step" help="Show the previous calendar month"><span aria-hidden="true">←</span><span className="calendar-step-label">Previous</span></LoadingLink>
      <div className="calendar-month-heading"><div className="calendar-month-title"><CalendarMonthPicker month={month} options={months.map((value) => ({ month: value, href: monthHref(value) }))} />{rotaStatus}</div>{month !== today.slice(0, isoDateFormat.monthLength) && <LoadingLink href={currentMonthHref} className="calendar-current-month" pendingLabel="Returning…" help={`Go to ${monthLabel(today.slice(0, isoDateFormat.monthLength))}, the current parish month`}><NavigationIcon name="calendar" />Return To Current Month</LoadingLink>}</div>
      <LoadingLink href={monthHref(shiftMonth(month, 1))} className="calendar-month-step" help="Show the next calendar month"><span className="calendar-step-label">Next</span><span aria-hidden="true">→</span></LoadingLink>
    </nav>

    <CalendarContentTransition month={month}><CalendarDayView month={monthLabel(month)} scope={scope} hasMasses={hasMasses} hasSundayMasses={hasSundayMasses} hiddenAssignments={weekdayMasses.filter((mass) => mass.ownRole || mass.householdRoles?.length).length} hiddenUndos={weekdayMasses.filter((mass) => mass.withdrawalUndo && !mass.ownRole).length}>
    <div className="rota-calendar-grid">
      {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => <div className="rota-weekday" key={day}>{day}</div>)}
      {days.map((day) => {
        const services = byDate.get(day.key) ?? [];
        const servingToday = services.some((mass) => mass.ownRole || mass.householdRoles?.length);
        const dateLabel = new Intl.DateTimeFormat("en-CA", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(day.date);
        return <article key={day.key} data-weekday={day.date.getUTCDay()} aria-label={dateLabel} className={`rota-calendar-day${day.inMonth ? "" : " rota-outside-month"}${services.length ? "" : " rota-empty-day"}${day.key === today ? " rota-today" : ""}${servingToday ? " rota-serving-day" : ""}${day.key === selectedDay ? " rota-selected-day" : ""}`}>
          <h3 className="rota-day-heading"><time dateTime={day.key} aria-current={day.key === today ? "date" : undefined}><span className="rota-day-number">{day.date.getUTCDate()}</span><span className="rota-agenda-date">{dateLabel}</span></time>{day.key === today && <span className="rota-today-label">Today</span>}{servingToday && <span className="rota-serving-day-marker"><NavigationIcon name="availability" /><span className="visually-hidden">Your household is serving on this date</span></span>}</h3>
          <ul className="rota-day-masses">{services.map((mass) => {
            const colour = liturgicalColour(mass.liturgicalColor);
            const content = <><time className="rota-mass-time" dateTime={mass.startsAt.toISOString()}>{massTime(mass.startsAt)}</time><span className="rota-mass-name">{mass.name}</span><MassLiturgicalDetails colour={mass.liturgicalColor} cottaStyle={mass.cottaStyle} compact /></>;
            return <li key={mass.id} data-service-id={mass.id} data-liturgical-colour={colour?.key} className={mass.ownRole || mass.householdRoles?.length ? "rota-own-mass" : undefined}>{mass.href ? <LoadingLink href={mass.href} className="rota-mass" help={mass.ownRole ? `You’re serving as ${mass.ownRole}. View this Mass and its serving positions.` : "View this Mass and its serving positions"}>{content}</LoadingLink> : <div className="rota-mass">{content}</div>}<StaffingBadge startsAt={mass.startsAt} status={mass.staffing} serviceId={mass.id} signInRequired={signInToVolunteer} />{mass.householdRoles?.map((member, index) => <div key={index} className="rota-household-assignment"><NavigationIcon name="user" /><span>{member.name} · {member.role}</span></div>)}<CalendarPersonalAssignment serviceId={mass.id} canWithdraw={mass.published && mass.startsAt > now} ownRole={mass.ownRole} withdrawalUndo={mass.withdrawalUndo} /></li>;
          })}</ul>
        </article>;
      })}
    </div>
    </CalendarDayView></CalendarContentTransition>
    <div className="rota-calendar-key" role="note" aria-label="Calendar badge legend">
      <span><span className="calendar-key-dot calendar-key-error" aria-hidden="true" />Click on required servers missing badge to volunteer.</span>
      <span><span className="calendar-key-dot calendar-key-warning" aria-hidden="true" />Click on additional servers preferred badge to volunteer.</span>
    </div>
  </section>;
}
