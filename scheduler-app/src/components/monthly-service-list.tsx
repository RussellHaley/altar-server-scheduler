"use client";

import { massSectionLabels } from "@/lib/ui-labels";
import { AccordionSummary } from "./accordion-summary";
import { Fragment, type ReactNode, type SyntheticEvent } from "react";
import { shortServiceDate } from "@/lib/service-date";
import { weeklyMassGroups } from "@/lib/weekly-mass-groups";

function revealInvalidAccordion(event: SyntheticEvent<HTMLElement>) {
  if (event.currentTarget instanceof HTMLDetailsElement) event.currentTarget.open = true;
}

export function MonthlyServiceList<T extends { date: string; time: string }>({ rows, renderRow, isDaily, rowKey, weekDisclosure }: {
  rows: T[]; renderRow: (row: T) => ReactNode; isDaily: (row: T) => boolean; rowKey: (row: T) => string; weekDisclosure: "all" | "featured";
}) {
  return <div className="month-service-list">{weeklyMassGroups(rows, isDaily).map((week) => {
    const wholeWeek = weekDisclosure === "all";
    const Week = wholeWeek ? "details" : "section";
    const collapsible = !wholeWeek && week.highlighted.length > 0;
    const Featured = collapsible ? "details" : "section";
    const dateRange = <>{shortServiceDate(week.start)}{week.start !== week.end && ` – ${shortServiceDate(week.end)}`}</>;
    return <Week className="service-week" key={week.monday} aria-label={`Week of ${shortServiceDate(week.start)}`} open={wholeWeek ? true : undefined} onInvalidCapture={revealInvalidAccordion}>
    {wholeWeek && <AccordionSummary className="service-week-heading">{dateRange}</AccordionSummary>}
    <Featured className="service-week-featured" open={collapsible ? true : undefined} onInvalidCapture={revealInvalidAccordion}>
    {!wholeWeek && (collapsible ? <AccordionSummary className="service-week-heading" detail={dateRange} detailClassName="service-week-date">{massSectionLabels.sundayAndHolyDay}</AccordionSummary> : <h3 className="service-week-heading">{dateRange}</h3>)}
    {week.highlighted.length > 0 && <section className="sunday-holy-day-section" aria-label={massSectionLabels.sundayAndHolyDay}>
      {wholeWeek && <h4 className="sunday-holy-day-heading">{massSectionLabels.sundayAndHolyDay}</h4>}
      {week.highlighted.map((group) => <div key={group.date} data-mass-date={group.date} className={`important-mass${group.sunday ? " sunday-mass" : ""}${group.feast ? " holy-day-mass" : ""}`}>
        <div className="mass-day-banner">
          <strong>{group.sunday ? "Sunday" : group.feast ? "Holy day" : "Extra Mass"} · {shortServiceDate(group.date)}</strong>
          {group.feast && <span>{group.feast.name} · {group.feast.obligation ? "Holy day of obligation" : "Solemnity"}</span>}
        </div>
        {group.services.map((row) => <Fragment key={rowKey(row)}>{renderRow(row)}</Fragment>)}
      </div>)}
    </section>}
    </Featured>
    {week.daily.length > 0 && <details className="daily-masses" onInvalidCapture={revealInvalidAccordion}>
      <AccordionSummary><span className="daily-masses-copy"><span>{massSectionLabels.daily}</span><span className="daily-masses-count">{week.daily.length} Mass{week.daily.length === 1 ? "" : "es"} · expand to edit</span></span></AccordionSummary>
      {week.daily.map((row) => <Fragment key={rowKey(row)}>{renderRow(row)}</Fragment>)}
    </details>}
  </Week>;
  })}</div>;
}
