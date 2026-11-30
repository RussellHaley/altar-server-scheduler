"use client";

import { TextField } from "./text-field";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { calendarMonths, calendarYearRange, isoDateFormat } from "@/lib/calendar-date";
import { monthLabel } from "@/lib/calendar-month";
import { DialogCloseButton } from "./dialog-close-button";
import { NavigationIcon } from "./navigation-icon";

const gridColumns = 3;
const abbreviatedMonthLength = 3;

export function MonthPicker({ value, onChange, choices, minimumYear = calendarYearRange.minimum, maximumYear = calendarYearRange.maximum, disabled = false, label = "Choose month", appearance = "field" }: {
  value: string; onChange: (month: string) => void; choices?: string[]; minimumYear?: number; maximumYear?: number; disabled?: boolean; label?: string; appearance?: "field" | "heading";
}) {
  const id = useId(), dialog = useRef<HTMLDialogElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const [yearText, setYearText] = useState(value.slice(0, isoDateFormat.yearDigits));
  const years = choices ? [...new Set([...choices, value].map((month) => Number(month.slice(0, isoDateFormat.yearDigits))))].sort((a, b) => a - b) : null;
  const firstYear = Math.max(minimumYear, years?.[0] ?? minimumYear), lastYear = Math.min(maximumYear, years?.at(-1) ?? maximumYear);
  const year = Number(yearText);
  const validYear = yearText.length === isoDateFormat.yearDigits && year >= firstYear && year <= lastYear;
  const workingYear = validYear ? year : Number(value.slice(0, isoDateFormat.yearDigits));
  const previousYear = years ? years.filter((item) => item < workingYear).at(-1) : workingYear > firstYear ? workingYear - 1 : undefined;
  const nextYear = years ? years.find((item) => item > workingYear) : workingYear < lastYear ? workingYear + 1 : undefined;
  const setYear = (next: number) => setYearText(String(next).padStart(isoDateFormat.yearDigits, "0"));
  function focusMonth() { (dialog.current?.querySelector<HTMLButtonElement>('button[data-month][aria-pressed="true"]:not(:disabled)') ?? dialog.current?.querySelector<HTMLButtonElement>('button[data-month]:not(:disabled)'))?.focus(); }
  function moveMonth(event: KeyboardEvent<HTMLDivElement>) {
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -gridColumns, ArrowDown: gridColumns };
    const offset = offsets[event.key];
    if (offset === undefined || !(event.target instanceof HTMLButtonElement)) return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-month]")];
    let index = buttons.indexOf(event.target) + offset;
    while (index >= 0 && index < buttons.length && buttons[index].disabled) index += offset;
    if (index >= 0 && index < buttons.length) { event.preventDefault(); buttons[index].focus(); }
  }
  const selectedNumber = Number(value.slice(isoDateFormat.monthStart));
  return <div className="month-picker" data-appearance={appearance}>
    <button ref={trigger} type="button" className="month-picker-trigger quiet-button" disabled={disabled} aria-label={`${label}: ${monthLabel(value)}`} aria-haspopup="dialog" aria-controls={`${id}-dialog`} data-tooltip="Choose a month and year." onClick={() => { setYearText(value.slice(0, isoDateFormat.yearDigits)); dialog.current?.showModal(); requestAnimationFrame(focusMonth); }}>
      {appearance === "field" && <NavigationIcon name="calendar" />}<span className="month-picker-value"><span className="month-label-full">{monthLabel(value)}</span><span className="month-label-short">{calendarMonths[selectedNumber - 1].slice(0, abbreviatedMonthLength)} {value.slice(0, isoDateFormat.yearDigits)}</span></span><NavigationIcon name="chevron" />
    </button>
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog month-picker-dialog" aria-labelledby={`${id}-title`} onClose={() => { if (!dialog.current?.open) trigger.current?.focus(); }}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Choose Month</h2><DialogCloseButton label="Close Month Picker" onClick={() => dialog.current?.close()} /></div>
      <div className="month-picker-year">
        <button type="button" className="quiet-button quiet-button-navy month-picker-year-step date-calendar-prev" aria-label="Previous year" disabled={previousYear === undefined} onClick={() => { if (previousYear !== undefined) setYear(previousYear); }}><NavigationIcon name="chevron" /></button>
        <TextField label="Year" id={`${id}-year`} type="text" inputMode="numeric" value={yearText} maxLength={isoDateFormat.yearDigits} placeholder="YYYY" autoComplete="off" aria-invalid={!validYear || undefined} aria-describedby={!validYear ? `${id}-error` : undefined} onChange={(event) => setYearText(event.target.value.replace(/\D/g, ""))} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); focusMonth(); } }} />
        <button type="button" className="quiet-button quiet-button-navy month-picker-year-step date-calendar-next" aria-label="Next year" disabled={nextYear === undefined} onClick={() => { if (nextYear !== undefined) setYear(nextYear); }}><NavigationIcon name="chevron" /></button>
      </div>
      {!validYear && <p id={`${id}-error`} className="form-error" role="status">Enter a year from {firstYear} to {lastYear}.</p>}
      <div className="month-picker-months" role="group" aria-label="Months" style={{ gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` }} onKeyDown={moveMonth}>
        {calendarMonths.map((name, index) => {
          const month = `${yearText}-${String(index + 1).padStart(isoDateFormat.monthDayDigits, "0")}`;
          const available = validYear && (!choices || choices.includes(month) || month === value);
          return <button key={name} type="button" data-month={month} disabled={!available} aria-label={`${name} ${yearText}`} aria-pressed={month === value} onClick={() => { dialog.current?.close(); if (month !== value) onChange(month); }}><span className="month-label-full">{name}</span><span className="month-label-short">{name.slice(0, abbreviatedMonthLength)}</span></button>;
        })}
      </div>
    </dialog>
  </div>;
}
