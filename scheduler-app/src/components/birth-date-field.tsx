"use client";

import { useEffect, useId, useRef, useState } from "react";
import { isoDateFormat, calendarMonths } from "@/lib/calendar-date";
import { parseServiceDate } from "@/lib/service-date";

// Birth dates use direct year entry rather than a calendar that requires navigating through decades.
export function BirthDateField({ name = "dateOfBirth", max, error }: { name?: string; max: string; error?: string }) {
  const id = useId(), dayInput = useRef<HTMLInputElement>(null);
  const [parts, setParts] = useState({ day: "", month: "", year: "" });
  const [touched, setTouched] = useState(false);
  const complete = Boolean(parts.day && parts.month && parts.year.length === isoDateFormat.yearDigits);
  const date = complete && Number(parts.year) > 0 ? parseServiceDate(`${parts.year}-${parts.month}-${parts.day.padStart(isoDateFormat.monthDayDigits, "0")}`) : null;
  const dateError = complete ? !date ? "Enter a valid date of birth." : date > max ? "Choose today or an earlier date." : "" : "";
  const message = error || (touched ? dateError : "");
  useEffect(() => { dayInput.current?.setCustomValidity(dateError); }, [dateError]);
  function update(field: keyof typeof parts, value: string) { setParts((current) => ({ ...current, [field]: value })); }
  return <fieldset className="birth-date-field" data-date-of-birth onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setTouched(true); }} onInvalid={() => setTouched(true)} aria-describedby={message ? `${id}-error` : undefined}>
    <legend>Date Of Birth</legend>
    <input type="hidden" name={name} value={date && !dateError ? date : ""} />
    <div className="birth-date-controls">
      <div><label htmlFor={`${id}-day`}>Day</label><input ref={dayInput} id={`${id}-day`} name={`${name}Day`} type="text" inputMode="numeric" autoComplete="bday-day" placeholder="DD" pattern={`[0-9]{1,${isoDateFormat.monthDayDigits}}`} maxLength={isoDateFormat.monthDayDigits} required value={parts.day} onChange={(event) => update("day", event.target.value)} aria-invalid={Boolean(message)} aria-describedby={message ? `${id}-error` : undefined} /></div>
      <div><label htmlFor={`${id}-month`}>Month</label><select id={`${id}-month`} name={`${name}Month`} autoComplete="bday-month" required value={parts.month} onChange={(event) => update("month", event.target.value)} aria-invalid={Boolean(message)} aria-describedby={message ? `${id}-error` : undefined}><option value="">Month</option>{calendarMonths.map((month, index) => <option key={month} value={String(index + 1).padStart(isoDateFormat.monthDayDigits, "0")}>{month}</option>)}</select></div>
      <div><label htmlFor={`${id}-year`}>Year</label><input id={`${id}-year`} name={`${name}Year`} type="text" inputMode="numeric" autoComplete="bday-year" placeholder="YYYY" pattern={`[0-9]{${isoDateFormat.yearDigits}}`} maxLength={isoDateFormat.yearDigits} required value={parts.year} onChange={(event) => update("year", event.target.value)} aria-invalid={Boolean(message)} aria-describedby={message ? `${id}-error` : undefined} /></div>
    </div>
    {message && <p id={`${id}-error`} className="form-error">{message}</p>}
  </fieldset>;
}
