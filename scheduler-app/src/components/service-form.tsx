"use client";

import type { MassDetailsDraft } from "./mass-page-editor";
import { Checkbox } from "./checkbox";

import { TextField } from "./text-field";

import { ButtonSpinner } from "@/components/button-spinner";

import { inputPlaceholders } from "@/lib/input-placeholders";

import { TimeField } from "./time-field";

import { inputLimits } from "@/lib/input-limits";

import { MassAppearanceFields } from "./mass-appearance-fields";
import { MassLiturgicalDetails } from "./mass-liturgical-details";
import { NavigationIcon } from "./navigation-icon";
import { StaffingBadge } from "./staffing-badge";
import { massStaffing } from "@/lib/mass-staffing";
import { useActionState, useEffect, useState } from "react";
import { extraMassDate, extraMassTime, extraMassTemplate } from "@/lib/holy-days";
import { createServiceFromTemplate, editService } from "@/app/actions";
import { ruleDefaults, type MonthlyConfiguration, weekdays } from "@/lib/monthly-schedule";
import { ServiceDateField, readableDate, readableTime } from "@/components/service-date-field";

export type TemplateChoice = { id: string; key: string | null; name: string };
export function ServiceForm({ rotaId, templates, initial, min, max, configuration, published = false, onSaved, onPendingChange, onCancel, onStage }: {
  rotaId: string; templates: TemplateChoice[]; min: string; max: string; configuration?: MonthlyConfiguration | null; published?: boolean; onSaved?: (serviceId: string) => void; onPendingChange?: (pending: boolean) => void; onCancel?: () => void; onStage?: (details: MassDetailsDraft) => void;
  initial: { location?: string; liturgicalColor?: string | null; cottaStyle?: string | null; id?: string; name: string; date: string; time: string; templateId: string; ruleId?: string; hasAssignments?: boolean };
}) {
  const [state, action, pending] = useActionState(initial.id ? editService : createServiceFromTemplate, { success: false, message: "" });
  useEffect(() => { if (state.success && "serviceId" in state && state.serviceId) onSaved?.(state.serviceId); }, [state, onSaved]);
  useEffect(() => { onPendingChange?.(pending); return () => onPendingChange?.(false); }, [pending, onPendingChange]);
  const [location, setLocation] = useState(initial.location ?? "");
  const [name, setName] = useState(initial.name), [date, setDate] = useState(initial.id ? initial.date : extraMassDate(min, max, initial.date)), [time, setTime] = useState(initial.time || (initial.id ? "" : extraMassTime)), [templateId, setTemplate] = useState(initial.templateId || (initial.id ? "" : templates.find((template) => template.key === extraMassTemplate)?.id ?? ""));
  const [colour, setColour] = useState(initial.liturgicalColor ?? ""), [cottaStyle, setCottaStyle] = useState(initial.cottaStyle ?? "");
  const initialPattern = configuration?.rules.find((rule) => rule.id === initial.ruleId);
  const initialWeekday = weekdays[new Date(`${initial.date}T00:00:00Z`).getUTCDay()];
  const [patternId, setPattern] = useState(initial.ruleId ?? ""), [customTime, setCustomTime] = useState(Boolean(initial.id)), [oneOff, setOneOff] = useState(Boolean(initial.id && initialPattern && !initialPattern.weekdays.includes(initialWeekday)));
  const pattern = configuration?.rules.find((rule) => rule.id === patternId);
  const selectedWeekday = /^\d{4}-\d{2}-\d{2}$/.test(date) ? weekdays[new Date(`${date}T00:00:00Z`).getUTCDay()] : undefined;
  const wrongWeekday = Boolean(pattern && selectedWeekday && !pattern.weekdays.includes(selectedWeekday));
  const defaults = pattern && selectedWeekday ? ruleDefaults(pattern, date) : null;
  const applyDefaults = (rule: NonNullable<typeof pattern>, chosenDate: string) => {
    const values = ruleDefaults(rule, chosenDate); if (values.time) setTime(values.time);
    const template = templates.find((candidate) => candidate.key === values.templateKey); if (template && !initial.hasAssignments) setTemplate(template.id);
  };
  return <form action={onStage ? undefined : action} className="service-editor-form" onSubmit={onStage ? (event) => {
    event.preventDefault();
    if (!wrongWeekday || oneOff) onStage({ name, date, time, templateId, location: location.trim() });
  } : undefined}>
    <input type="hidden" name="rotaId" value={rotaId} />{initial.id && <input type="hidden" name="serviceId" value={initial.id} />}
    <fieldset className="service-form-fields" disabled={pending}>
    {published && !onStage && <p className="service-form-notice">This rota is published. Saved changes will be visible immediately.</p>}
    {configuration && <TextField select label={"Usual Mass pattern"} value={patternId} onChange={(event) => { const rule = configuration.rules.find((candidate) => candidate.id === event.target.value); setPattern(event.target.value); setCustomTime(false); setOneOff(false); if (rule) { setName(rule.name); applyDefaults(rule, date); } }}><option value="">One-off / custom Mass</option>{configuration.rules.map((rule) => <option key={rule.id} value={rule.id}>{rule.name}</option>)}</TextField>}
    <div className="service-editor-fields"><TextField label="Mass name" name="name" placeholder={inputPlaceholders.massName} required maxLength={inputLimits.massName} value={name} onChange={(event) => setName(event.target.value)} />
      <TextField label="Mass location" name="location" maxLength={120} value={location} onChange={e => setLocation(e.target.value)} />
      <label>Mass form{initial.hasAssignments ? <><input type="hidden" name="templateId" value={templateId} /><select value={templateId} disabled><option value={templateId}>{templates.find((template) => template.id === templateId)?.name ?? "Existing form"}</option></select><span className="field-help">Clear assignments before changing the form.</span></> : <select name="templateId" required value={templateId} onChange={(event) => setTemplate(event.target.value)}><option value="">Choose a Mass form</option>{templates.filter((template) => !pattern?.templateChoices || (template.key && pattern.templateChoices.includes(template.key))).map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select>}</label>
      <ServiceDateField name="date" value={date} min={min} max={max} onChange={(value) => { setDate(value); if (pattern && !customTime && /^\d{4}-\d{2}-\d{2}$/.test(value)) applyDefaults(pattern, value); }} />
      <TimeField label="Mass time" name="time" required value={time} onValueChange={(time) => { setTime(time); setCustomTime(true); }} />
      {!onStage && <MassAppearanceFields colour={colour} cottaStyle={cottaStyle} onColourChange={setColour} onCottaChange={setCottaStyle} />}</div>
    {defaults?.explanation && <p className="field-help">{defaults.explanation} · {readableTime(defaults.time ?? "")}</p>}
    {customTime && pattern && <p className="field-help">Custom time retained. <button type="button" className="serving-text-button" onClick={() => { applyDefaults(pattern, date); setCustomTime(false); }}>Use usual time</button></p>}
    {wrongWeekday && <div className="service-form-notice"><p>This is {selectedWeekday && selectedWeekday[0].toUpperCase() + selectedWeekday.slice(1)}. The selected pattern is for {pattern?.weekdays.map((day) => day[0].toUpperCase() + day.slice(1)).join(", ")}.</p><label className="date-range-toggle"><Checkbox checked={oneOff} onChange={(event) => setOneOff(event.target.checked)} />Use this date as a one-off exception</label></div>}
    <p className="service-live-summary" aria-live="polite">{readableDate(date)} · <strong>{readableTime(time)}</strong> · {templates.find((template) => template.id === templateId)?.name ?? "Choose a Mass form"}{!initial.id && templateId && <StaffingBadge startsAt={{ date, time }} status={massStaffing(templates.find((template) => template.id === templateId)?.key, [])} />}</p>
    {!onStage && <MassLiturgicalDetails colour={colour} cottaStyle={cottaStyle} />}
    {initial.id && <p className="field-help">Date and time changes keep the existing positions and server assignments.</p>}
    </fieldset>
    {state.message && <p role={state.success ? "status" : "alert"} className={state.success ? "availability-saved" : "form-error"}>{state.message}{state.success && "serviceId" in state && state.serviceId ? <> <a href={`/admin/services/${state.serviceId}`}>Open Mass</a></> : null}</p>}
    <div className="dialog-actions service-form-actions">{onCancel && <button type="button" className="quiet-button" disabled={pending} onClick={onCancel}>Cancel</button>}<button type="submit" disabled={pending || !templates.length || (wrongWeekday && !oneOff)}>{pending ? <><ButtonSpinner />Saving…</> : onStage ? "Apply" : initial.id ? "Save changes" : <><NavigationIcon name="plus" />Add Mass</>}</button></div>
  </form>;
}
