"use client";

import { TextField } from "./text-field";
import { FormFeedback } from "./form-feedback";
import { MassRowActions } from "./mass-row-actions";
import { TrashButton } from "./trash-button";

import { ButtonSpinner } from "@/components/button-spinner";

import { inputPlaceholders } from "@/lib/input-placeholders";

import { TimeField } from "./time-field";

import { monthLabel } from "@/lib/calendar-month";

import { useShortDates } from "./use-short-dates";
import { MonthPicker } from "./month-picker";
import { monthlyLimits } from "@/lib/input-limits";
import { inputLimits } from "@/lib/input-limits";

import { AccordionSummary } from "@/components/accordion-summary";


import { LoadingLink } from "./loading-link";
import { findRotaForMonth, nextUnscheduledMonth } from "@/lib/rota-month-availability";
import { MassLiturgicalDetails } from "./mass-liturgical-details";
import { StaffingBadge } from "./staffing-badge";
import { massStaffing } from "@/lib/mass-staffing";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { MonthlyServiceList } from "./monthly-service-list";
import { ExtraMassDialog, type ExtraMassValues } from "./extra-mass-dialog";
import { useRouter } from "next/navigation";
import { addMonthlyRota } from "@/app/actions";
import { buildMonthPlan, configurationForMonth, configurationFromRows, monthBounds, monthlyConfigurationSchema, type MonthlyConfiguration, type PlannedMass } from "@/lib/monthly-schedule";
import { ServiceDateField, readableDate, readableTime } from "@/components/service-date-field";
import type { TemplateChoice } from "@/components/service-form";

export function MonthlyRotaBuilder({ initial, templates, existingRotas, today }: { initial: MonthlyConfiguration; templates: TemplateChoice[]; today: string; existingRotas: { id: string; name: string; startDate: string; endDate: string }[] }) {
  const router = useRouter();
  const shortDates = useShortDates();
  const [configuration, setConfiguration] = useState(initial);
  const [editedRows, setRows] = useState<PlannedMass[] | null>(null);
  const [fileError, setFileError] = useState("");
  const [removed, setRemoved] = useState<PlannedMass | null>(null);
  const [extraDate, setExtraDate] = useState<string | null>(null);
  const [addingExtra, setAddingExtra] = useState(false);
  const [state, action, pending] = useActionState(addMonthlyRota, { success: false, message: "" });
  const generated = useMemo(() => {
    try { return { services: buildMonthPlan(configuration).services, error: "" }; }
    catch (error) { return { services: [] as PlannedMass[], error: error instanceof Error ? error.message : "Check the usual times." }; }
  }, [configuration]);
  const rows = editedRows ?? generated.services;
  const existingRota = findRotaForMonth(configuration.month, existingRotas);
  const bounds = monthBounds(configuration.month);
  const monthName = monthLabel(configuration.month);
  const defaults = useRef<HTMLDetailsElement>(null);
  const extraTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (state.success && "rotaId" in state && state.rotaId) router.push(`/admin/rota/${state.rotaId}`); }, [state, router]);

  function updateConfiguration(next: MonthlyConfiguration) { setConfiguration(next); setRows(null); setRemoved(null); setFileError(""); setExtraDate(null); }
  function updateRow(key: string, patch: Partial<PlannedMass>) { setRows(rows.map((row) => row.key === key ? { ...row, ...patch, explanation: "Edited for this date" } : row)); }
  function addExtraMass(mass: ExtraMassValues) {
    const key = `extra:manual-${crypto.randomUUID()}`;
    setRows([...rows, { key, ...mass, explanation: "Additional Mass" }].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`)));
    setExtraDate(mass.date);
    setAddingExtra(false);
    setRemoved(null);
    requestAnimationFrame(() => {
      const row = document.querySelector(`[data-mass-key="${key}"]`);
      for (let container = row?.closest("details"); container; container = container.parentElement?.closest("details") ?? null) container.open = true;
      row?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      row?.querySelector<HTMLInputElement>("input:not([type=hidden])")?.focus({ preventScroll: true });
    });
  }
  function downloadConfiguration() {
    try {
      const value = configurationFromRows(configuration, rows);
      const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2) + "\n"], { type: "application/json" }));
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = `mass-times-${configuration.month}.json`; anchor.click(); URL.revokeObjectURL(url); setFileError("");
    } catch (error) { setFileError(error instanceof Error ? error.message : "Check the dates and times before downloading."); }
  }

  return <><form action={action} className="monthly-builder">
    <input type="hidden" name="configuration" value={JSON.stringify(configuration)} /><input type="hidden" name="services" value={JSON.stringify(rows)} />
    <section className="card month-setup"><div className="month-setup-heading"><div><h2>Month Setup</h2><p>Use your usual Mass times, then adjust individual dates below.</p></div><div className="month-setup-picker"><span>Month</span><MonthPicker value={configuration.month} minimumYear={monthlyLimits.minimumYear} label="Choose rota month" disabled={pending} onChange={(value) => updateConfiguration(configurationForMonth(configuration, value))} /></div></div>
      <details ref={defaults} open={Boolean(generated.error)} className="monthly-defaults"><AccordionSummary className="accordion-section-heading">Usual times and Mass forms</AccordionSummary><div className="month-setup-drawer"><p className="field-help">These usual times are reused for the next month. Changing them rebuilds this preview.</p>
        <div className="pattern-settings">{configuration.rules.map((rule, index) => <div className="pattern-setting" key={rule.id}><div className="pattern-description"><strong>{rule.name}</strong><p className="field-help">{rule.weekdays.map((day) => day[0].toUpperCase() + day.slice(1)).join(", ")}</p></div>
          <TimeField label="Usual time" value={rule.time ?? ""} onValueChange={(time) => updateConfiguration({ ...configuration, rules: configuration.rules.map((item, i) => i === index ? { ...item, time: time || null } : item) })} />
          <TextField select label={"Mass form"} value={rule.templateKey ?? ""} onChange={(event) => updateConfiguration({ ...configuration, rules: configuration.rules.map((item, i) => i === index ? { ...item, templateKey: event.target.value || null } : item) })}><option value="">Choose a Mass form</option>{templates.filter((template) => template.key && (!rule.templateChoices || rule.templateChoices.includes(template.key))).map((template) => <option key={template.id} value={template.key!}>{template.name}</option>)}</TextField>
          {rule.ordinalOverrides.map((override, overrideIndex) => <TimeField key={`${override.weekday}-${override.occurrence}`} className="ordinal-time" label={`${override.occurrence === 1 ? "First" : override.occurrence} ${override.weekday[0].toUpperCase() + override.weekday.slice(1)} of the month time`} value={override.time ?? ""} onValueChange={(time) => updateConfiguration({ ...configuration, rules: configuration.rules.map((item, i) => i === index ? { ...item, ordinalOverrides: item.ordinalOverrides.map((entry, j) => j === overrideIndex ? { ...entry, time: time || undefined } : entry) } : item) })} />)}
        </div>)}</div></div>
      </details>
      <details className="configuration-file-tools"><AccordionSummary className="accordion-section-heading">Configuration file</AccordionSummary><div className="month-setup-drawer"><p className="field-help">JSON files include the month, usual patterns, date exceptions and extra Masses. Date-specific exceptions are kept in their original month.</p><TextField label={"Load JSON configuration"} type="file" accept=".json,application/json" onChange={async (event) => {
        const file = event.target.files?.[0]; if (!file) return;
        try { if (file.size > 256 * 1024) throw new Error("Choose a configuration smaller than 256 KB."); const parsed = monthlyConfigurationSchema.parse(JSON.parse(await file.text())); updateConfiguration(parsed); if (defaults.current) defaults.current.open = false; }
        catch (error) { setFileError(error instanceof Error ? error.message : "Could not read this file."); }
      }} /><button type="button" className="quiet-button" disabled={Boolean(generated.error)} onClick={downloadConfiguration}>Download this month’s configuration</button></div></details>
    </section>
    {existingRota && <p className="service-form-notice" role="status">A rota already covers {monthName}. <LoadingLink href={`/admin/rota/${existingRota.id}`}>View Existing Rota</LoadingLink> <button type="button" className="quiet-button" disabled={pending} onClick={() => updateConfiguration(configurationForMonth(configuration, nextUnscheduledMonth(configuration.month, existingRotas)))}>Choose Next Unscheduled Month</button></p>}
    {generated.error ? <p className="service-form-notice" role="status">{generated.error} Open “Usual times and Mass forms” to finish setup.</p> : <>
      <div className="month-preview-heading"><h2>{rows.length} Masses</h2><span className="field-help">Date and time can be changed independently.</span></div>
      <MonthlyServiceList weekDisclosure="featured" rows={rows} rowKey={(row) => row.key} isDaily={(row) => Boolean(row.ruleId) && ["daily-mass", "low-mass"].includes(row.templateKey)} renderRow={(row) => {
        const pattern = configuration.rules.find((rule) => rule.id === row.ruleId);
        // Date/time values belong in their controls; do not repeat them or generated edit-status captions below.
        // Liturgical colour and cotta details remain useful supporting information.
        return <article className="month-service-row" data-mass-key={row.key} key={row.key} aria-label={`${row.name}, ${readableDate(row.date)}`}>
          <StaffingBadge startsAt={row} status={massStaffing(row.templateKey, [])} />
          <ServiceDateField compact weekday={shortDates ? "short" : "long"} value={row.date} min={bounds.start} max={bounds.end} onChange={(date) => { updateRow(row.key, { date }); }} />
          <TimeField label="Mass time" required value={row.time} onValueChange={(time) => updateRow(row.key, { time })} />
          <TextField select label={"Mass form"} required value={row.templateKey} onChange={(event) => updateRow(row.key, { templateKey: event.target.value })}>{templates.filter((template) => template.key && (!pattern?.templateChoices || pattern.templateChoices.includes(template.key))).map((template) => <option key={template.id} value={template.key!}>{template.name}</option>)}</TextField>
          <TextField label="Mass name" fieldClassName="month-service-name-field" placeholder={inputPlaceholders.massName} required maxLength={inputLimits.massName} value={row.name} onChange={(event) => updateRow(row.key, { name: event.target.value })}><MassLiturgicalDetails colour={row.liturgicalColor} cottaStyle={row.cottaStyle} compact /></TextField>
          <MassRowActions><TrashButton label={`Remove ${row.name} on ${row.date} at ${readableTime(row.time)}`} help="Remove this Mass from the preview. Undo is available until another removal." onClick={() => { setRemoved(row); setRows(rows.filter((candidate) => candidate.key !== row.key)); }} /></MassRowActions>
        </article>;
      }} />
    </>}
    {fileError && <p className="form-error" role="alert">{fileError}</p>}
    <FormFeedback result={state} />
    <div className="month-save-bar month-builder-footer">
      {removed && <div className="month-removal-feedback"><span role="status">{removed.name} removed.</span><button type="button" className="quiet-button" onClick={() => { setRows([...rows, removed].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))); setRemoved(null); }}>Undo Removal</button></div>}
      <div className="month-save-actions"><p className="month-save-count">{rows.length} Masses · will be saved as a draft</p><button ref={extraTrigger} type="button" className="quiet-button add-extra-mass" disabled={pending || Boolean(generated.error)} aria-haspopup="dialog" onClick={() => setAddingExtra(true)}>Add an extra Mass</button><button type="submit" aria-busy={pending} disabled={pending || Boolean(existingRota) || Boolean(generated.error) || !rows.length || !templates.length}>{pending ? <><ButtonSpinner />Adding month…</> : `Add ${monthName}`}</button></div>
    </div>
  </form>{addingExtra && <ExtraMassDialog min={bounds.start} max={bounds.end} initialDate={extraDate && extraDate >= bounds.start && extraDate <= bounds.end ? extraDate : today >= bounds.start && today <= bounds.end ? today : bounds.start} monthName={monthName} templates={templates} onAdd={addExtraMass} onClose={() => { setAddingExtra(false); if (document.activeElement === document.body) extraTrigger.current?.focus(); }} />}</>;
}
