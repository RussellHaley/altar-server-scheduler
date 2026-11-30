"use client";

import { TextField } from "./text-field";

import { inputPlaceholders } from "@/lib/input-placeholders";

import { TimeField } from "./time-field";

import { inputLimits } from "@/lib/input-limits";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { MassAppearanceFields } from "./mass-appearance-fields";
import { extraMassTime, extraMassTemplate } from "@/lib/holy-days";
import { plannedMassSchema, type PlannedMass } from "@/lib/monthly-schedule";
import { busyDialogProps, afterDialogExit } from "./dialog-behavior";
import { DialogCloseButton } from "./dialog-close-button";
import { ServiceDateField } from "./service-date-field";
import type { TemplateChoice } from "./service-form";

export type ExtraMassValues = Pick<PlannedMass, "date" | "time" | "name" | "templateKey" | "liturgicalColor" | "cottaStyle">;
const extraMassSchema = plannedMassSchema.pick({ date: true, time: true, name: true, templateKey: true, liturgicalColor: true, cottaStyle: true });

export function ExtraMassDialog({ min, max, initialDate, monthName, templates, onAdd, onClose }: {
  min: string; max: string; initialDate: string; monthName: string; templates: TemplateChoice[];
  onAdd: (mass: ExtraMassValues) => void; onClose: () => void;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const added = useRef<ExtraMassValues | null>(null);
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(extraMassTime);
  const [templateKey, setTemplateKey] = useState(templates.find((template) => template.key === extraMassTemplate)?.key ?? templates.find((template) => template.key)?.key ?? "");
  const [name, setName] = useState("Additional Mass");
  const [colour, setColour] = useState(""), [cottaStyle, setCottaStyle] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    element?.querySelector<HTMLInputElement>("input:not([type=hidden])")?.focus();
    return () => { if (element?.open) element.close(); };
  }, []);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = extraMassSchema.safeParse({ date, time, templateKey, name, liturgicalColor: colour, cottaStyle });
    if (!parsed.success || date < min || date > max || !templates.some((template) => template.key === templateKey)) {
      setError("Check the date, time, Mass form and name, then try again.");
      return;
    }
    added.current = parsed.data;
    dialog.current?.close();
  }
  return <dialog ref={dialog} className="app-dialog extra-mass-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} {...busyDialogProps(false)} onClose={(event) => { if (event.target === event.currentTarget) afterDialogExit(event.currentTarget, () => { const mass = added.current; added.current = null; if (mass) onAdd(mass); else onClose(); }); }}>
    <div className="dialog-heading"><h2 id={`${id}-title`}>Add an Extra Mass</h2><DialogCloseButton label="Close Add Extra Mass" onClick={() => dialog.current?.close()} /></div>
    <p id={`${id}-description`}>Choose where this Mass belongs in {monthName}. It will be saved with the month.</p>
    <form className="form" onSubmit={submit}>
      <fieldset className="form-fields-two">
        <ServiceDateField value={date} onChange={setDate} min={min} max={max} />
        <TimeField label="Mass Time" required value={time} onValueChange={(time) => setTime(time)} />
        <TextField select label={"Mass Form"} fieldClassName="field-full" required value={templateKey} onChange={(event) => setTemplateKey(event.target.value)}><option value="" disabled>Choose a Mass form</option>{templates.filter((template) => template.key).map((template) => <option key={template.id} value={template.key!}>{template.name}</option>)}</TextField>
        <TextField label="Mass Name" fieldClassName="field-full" placeholder={inputPlaceholders.massName} required maxLength={inputLimits.massName} value={name} onChange={(event) => { setName(event.target.value); event.target.setCustomValidity(event.target.value.trim() ? "" : "Enter a Mass name."); }} />
        <MassAppearanceFields colour={colour} cottaStyle={cottaStyle} onColourChange={setColour} onCottaChange={setCottaStyle} />
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="quiet-button" onClick={() => dialog.current?.close()}>Cancel</button><button type="submit">Add to Preview</button></div>
    </form>
  </dialog>;
}
