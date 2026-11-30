"use client";

import { TextField } from "./text-field";

import { utcDateKey, mondayWeekdayIndex, isoDateFormat } from "@/lib/calendar-date";
import { hoursPerHalfDay } from "@/lib/time-units";
import { useEffect, useId, useRef, useState } from "react";
import { DialogCloseButton } from "./dialog-close-button";
import { NavigationIcon } from "./navigation-icon";
import { shiftMonth, monthLabel as calendarMonthLabel } from "@/lib/calendar-month";
import { parishDateKey } from "@/lib/parish-time";
import { parseServiceDate, shortServiceDate, weekdayServiceDate } from "@/lib/service-date";

export function readableDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Enter a date as YYYY-MM-DD";
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || utcDateKey(date) !== value) return "Enter a valid date";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(date);
}

export function readableTime(value: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return "Choose a time";
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % hoursPerHalfDay || hoursPerHalfDay}:${String(minute).padStart(2, "0")} ${hour >= hoursPerHalfDay ? "pm" : "am"}`;
}

function dateInputError(text: string, min: string | undefined, max: string | undefined, rangeError: string) {
  const parsed = parseServiceDate(text);
  return !parsed ? "Enter a date such as 15 Nov 2026." : (min && parsed < min) || (max && parsed > max) ? rangeError : "";
}

export function ServiceDateField({ value, onChange, name, min, max, label = "Date", compact = false, weekday, describedBy, rangeError = "Choose a date within this rota." }: {
  value: string; onChange: (value: string) => void; name?: string; min?: string; max?: string; label?: string; compact?: boolean; weekday?: "long" | "short"; describedBy?: string; rangeError?: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState<{ source: string; text: string } | null>(null);
  // Discard superseded text so revisiting an earlier value cannot restore an old invalid draft.
  useEffect(() => { setDraft(previous => previous && previous.source !== value ? null : previous); }, [value]);
  const dateError = (text: string) => dateInputError(text, min, max, rangeError);
  const entry = useRef<HTMLInputElement>(null);
  const shown = draft?.source === value ? draft.text : weekday ? weekdayServiceDate(value, weekday) : shortServiceDate(value);
  // Parent date/range changes must update browser validity as well as the visible text.
  useEffect(() => { entry.current?.setCustomValidity(dateInputError(shown, min, max, rangeError)); }, [shown, min, max, rangeError]);
  const dialog = useRef<HTMLDialogElement>(null);
  const fallbackMonth = (min || max || parishDateKey(new Date())).slice(0, isoDateFormat.monthLength);
  const [month, setMonth] = useState((parseServiceDate(value) ? value : fallbackMonth).slice(0, isoDateFormat.monthLength));
  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : fallbackMonth;
  const [year, number] = validMonth.split("-").map(Number);
  const first = new Date(Date.UTC(year, number - 1, 1));
  const offset = mondayWeekdayIndex(first);
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const monthLabel = calendarMonthLabel(validMonth);
  const previousMonth = shiftMonth(validMonth, -1), nextMonth = shiftMonth(validMonth, 1);
  const canPrevious = !min || previousMonth >= min.slice(0, isoDateFormat.monthLength);
  const canNext = !max || nextMonth <= max.slice(0, isoDateFormat.monthLength);
  const hasMonthNavigation = canPrevious || canNext;
  return <TextField label={label} fieldClassName={`service-date-field${compact ? " service-date-compact" : ""}`} entryClassName="service-date-entry" adornment={<button type="button" className="date-calendar-button" aria-label={`Choose ${label.toLowerCase()} from calendar`} onClick={() => { if (parseServiceDate(value)) setMonth(value.slice(0, isoDateFormat.monthLength)); dialog.current?.showModal(); }}><NavigationIcon name="calendar" /></button>} ref={entry} id={id} autoComplete="off" autoCapitalize="off" spellCheck={false} value={shown} onChange={(event) => { const text = event.target.value, error = dateError(text); event.target.setCustomValidity(error); const parsed = error ? null : parseServiceDate(text); setDraft({ source: parsed ?? value, text }); if (parsed) onChange(parsed); }} onBlur={(event) => { if (!dateError(event.target.value)) { onChange(parseServiceDate(event.target.value)!); setDraft(null); } }} type="text" placeholder="15 Nov 2026" required aria-describedby={[weekday ? undefined : `${id}-readable`, describedBy].filter(Boolean).join(" ") || undefined} title={weekday === "short" ? weekdayServiceDate(value) : undefined} >
    {name && <input type="hidden" name={name} value={value} />}
    {!weekday && <span className="service-date-readable" id={`${id}-readable`}>{readableDate(value)}</span>}
    <dialog ref={dialog} className="app-dialog service-date-dialog" aria-labelledby={`${id}-calendar-title`}>
      <div className="dialog-heading"><h3>Choose Date</h3><DialogCloseButton label="Close Calendar" onClick={() => dialog.current?.close()} /></div>
      <div className={`date-calendar-heading${hasMonthNavigation ? "" : " date-calendar-heading-single"}`}>
        {hasMonthNavigation && <button type="button" className="quiet-button quiet-button-navy date-calendar-prev" aria-label="Previous month" disabled={!canPrevious} onClick={() => setMonth(previousMonth)}><NavigationIcon name="chevron" /></button>}
        <h3 id={`${id}-calendar-title`}>{monthLabel}</h3>
        {hasMonthNavigation && <button type="button" className="quiet-button quiet-button-navy date-calendar-next" aria-label="Next month" disabled={!canNext} onClick={() => setMonth(nextMonth)}><NavigationIcon name="chevron" /></button>}
      </div>
      {!hasMonthNavigation && min && max && <p className="date-calendar-range">Dates in this rota: {shortServiceDate(min)} – {shortServiceDate(max)}</p>}
      <div className="large-date-calendar">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span className="calendar-weekday" key={day}>{day}</span>)}{Array.from({ length: offset }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}{Array.from({ length: count }, (_, index) => {
        const day = index + 1;
        const date = `${validMonth}-${String(day).padStart(2, "0")}`;
        return <button key={date} type="button" aria-label={readableDate(date)} aria-pressed={value === date} disabled={Boolean((min && date < min) || (max && date > max))} onClick={() => { onChange(date); setDraft(null); const input = document.getElementById(id) as HTMLInputElement | null; input?.setCustomValidity(""); dialog.current?.close(); }}>{day}</button>;
      })}</div>
    </dialog>
  </TextField>;
}
