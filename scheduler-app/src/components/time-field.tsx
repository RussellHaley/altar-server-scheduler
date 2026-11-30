"use client";

import { TextField } from "./text-field";

import { useEffect, useId, useRef, useState, type ComponentProps, type KeyboardEvent } from "react";
import { hoursPerHalfDay, minutesPerHour } from "@/lib/time-units";
import { formatTimeInput, parseTimeInput, timeFromParts, timeInputError, timePartDigits, timePickerParts, timeWithinRange, type TimePeriod } from "@/lib/time-input";
import { inputPlaceholders } from "@/lib/input-placeholders";
import { DialogCloseButton } from "./dialog-close-button";
import { NavigationIcon } from "./navigation-icon";

type Props = Omit<ComponentProps<"input">, "autoComplete" | "type" | "className" | "ref" | "value" | "defaultValue" | "onChange" | "step" | "min" | "max"> & {
  label: string; className?: string; value?: string; defaultValue?: string; min?: string; max?: string; onValueChange?: (value: string) => void;
};

// One text-entry and touch-picker implementation preserves canonical HH:mm form values everywhere.
// The custom picker supplies time choices; browser form-history suggestions can contain unrelated dates.
export function TimeField({ label, className = "", id: providedId, name, value, defaultValue = "", min, max, onValueChange, onBlur, disabled, readOnly, required, ...props }: Props) {
  const generatedId = useId(), input = useRef<HTMLInputElement>(null), dialog = useRef<HTMLDialogElement>(null), picker = useRef<HTMLButtonElement>(null), hourInput = useRef<HTMLInputElement>(null), minuteInput = useRef<HTMLInputElement>(null);
  const id = providedId ?? generatedId;
  const [localValue, setLocalValue] = useState(defaultValue);
  const current = value ?? localValue;
  const [draft, setDraft] = useState<{ source: string; text: string } | null>(null);
  // Discard superseded text so revisiting an earlier value cannot restore an old invalid draft.
  useEffect(() => { setDraft(previous => previous && previous.source !== current ? null : previous); }, [current]);
  const [parts, setParts] = useState(() => timePickerParts(current));
  const [error, setError] = useState("");
  function commit(next: string) { if (next === current) return; if (value === undefined) setLocalValue(next); onValueChange?.(next); }
  function openPicker() {
    setParts(timePickerParts(current)); setError(""); dialog.current?.showModal();
    requestAnimationFrame(() => { hourInput.current?.focus(); hourInput.current?.select(); });
  }
  function applyTime() {
    if (!/^\d{1,2}$/.test(parts.hour) || Number(parts.hour) < 1 || Number(parts.hour) > hoursPerHalfDay) { setError(`Enter an hour from 1 to ${hoursPerHalfDay}.`); hourInput.current?.focus(); return; }
    if (!/^\d{1,2}$/.test(parts.minute) || Number(parts.minute) >= minutesPerHour) { setError(`Enter minutes from 00 to ${minutesPerHour - 1}.`); minuteInput.current?.focus(); return; }
    const next = timeFromParts(parts.hour, parts.minute, parts.period)!;
    if (!timeWithinRange(next, min, max)) { setError("Choose a time within the allowed range."); hourInput.current?.focus(); return; }
    commit(next); setDraft(null); input.current?.setCustomValidity(""); dialog.current?.close();
  }
  function pickerKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "Enter" && event.target instanceof HTMLInputElement) { event.preventDefault(); applyTime(); }
  }
  function periodKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const period: TimePeriod = event.key === "ArrowLeft" ? "AM" : "PM";
    setParts((current) => ({ ...current, period })); setError("");
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-period="${period}"]`)?.focus();
  }
  const shown = draft?.source === current ? draft.text : formatTimeInput(current);
  // Preset/range changes must clear stale validity as well as replacing the displayed value.
  useEffect(() => { input.current?.setCustomValidity(timeInputError(shown, required, min, max)); }, [shown, required, min, max]);
  return <TextField label={label} fieldClassName={`time-field ${className}`.trim()} entryClassName="time-field-entry" adornment={<button ref={picker} type="button" className="quiet-button quiet-button-navy time-picker-button" disabled={disabled || readOnly} aria-label={`Choose ${label.toLowerCase()}`} aria-haspopup="dialog" aria-controls={`${id}-picker`} data-tooltip="Choose a time." onClick={openPicker}><NavigationIcon name="clock" /></button>} {...props} autoComplete="off" autoCapitalize="off" spellCheck={false} ref={input} id={id} type="text" value={shown} placeholder={inputPlaceholders.time} disabled={disabled} readOnly={readOnly} required={required} onChange={(event) => {
        const text = event.target.value, message = timeInputError(text, required, min, max), parsed = message ? null : parseTimeInput(text);
        event.target.setCustomValidity(message);
        setDraft({ source: parsed ?? (!text.trim() ? "" : current), text });
        if (parsed) commit(parsed); else if (!text.trim()) commit("");
      }} onBlur={(event) => {
        const message = timeInputError(event.target.value, required, min, max); event.target.setCustomValidity(message);
        if (!message) { commit(parseTimeInput(event.target.value) ?? ""); setDraft(null); }
        onBlur?.(event);
      }}>
    {name && <input type="hidden" name={name} value={current} form={props.form} disabled={disabled} />}
    <dialog ref={dialog} id={`${id}-picker`} className="app-dialog time-picker-dialog" aria-labelledby={`${id}-title`} onKeyDown={pickerKeyDown} onClose={() => { if (!dialog.current?.open) picker.current?.focus(); }}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Choose Time</h2><DialogCloseButton label="Close Time Picker" onClick={() => dialog.current?.close()} /></div>
      <div className="time-picker-parts">
        <TextField label="Hour" ref={hourInput} id={`${id}-hour`} type="text" inputMode="numeric" maxLength={timePartDigits} placeholder="HH" autoComplete="off" value={parts.hour} aria-invalid={Boolean(error) || undefined} aria-describedby={error ? `${id}-error` : undefined} onChange={(event) => { setParts({ ...parts, hour: event.target.value }); setError(""); }} />
        <span className="time-picker-colon" aria-hidden="true">:</span>
        <TextField label="Minute" ref={minuteInput} id={`${id}-minute`} type="text" inputMode="numeric" maxLength={timePartDigits} placeholder="MM" autoComplete="off" value={parts.minute} aria-invalid={Boolean(error) || undefined} aria-describedby={error ? `${id}-error` : undefined} onChange={(event) => { setParts({ ...parts, minute: event.target.value }); setError(""); }} />
      </div>
      <div className="time-picker-period"><span id={`${id}-period`}>AM or PM</span><div className="time-period-options" role="group" aria-labelledby={`${id}-period`} onKeyDown={periodKeyDown}>{(["AM", "PM"] as const).map((period) => <button key={period} type="button" className="quiet-button quiet-button-navy" data-period={period} aria-pressed={parts.period === period} onClick={() => { setParts({ ...parts, period }); setError(""); }}>{period}</button>)}</div></div>
      {error && <p id={`${id}-error`} className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="quiet-button" onClick={() => dialog.current?.close()}>Cancel</button><button type="button" onClick={applyTime}>Set Time</button></div>
    </dialog>
  </TextField>;
}
