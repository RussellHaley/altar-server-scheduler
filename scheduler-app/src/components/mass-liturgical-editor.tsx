"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { useSaveFeedback } from "./save-feedback";

import { useActionState, useEffect, useId, useState, type FormEvent } from "react";
import { submitControlledForm } from "./controlled-form";
import { saveMassLiturgicalDetails } from "@/app/actions";
import { cottaStyleOption } from "@/lib/mass-appearance-options";
import { liturgicalColour } from "@/lib/liturgical-colour";
import { MassAppearanceFields } from "./mass-appearance-fields";

export function MassLiturgicalEditor({ serviceId, liturgicalColor, cottaStyle, editable, published }: {
  serviceId: string; liturgicalColor: string | null; cottaStyle: string | null; editable: boolean; published: boolean;
}) {
  const id = useId();
  const initialColour = liturgicalColour(liturgicalColor)?.key ?? "";
  const initialCotta = cottaStyleOption(cottaStyle)?.value ?? "";
  const [colour, setColour] = useState<string>(initialColour), [cotta, setCotta] = useState<string>(initialCotta);
  const [state, action, pending] = useActionState(saveMassLiturgicalDetails, { success: false, message: "" });
  // General Mass edits refresh these values too; navigation mounts a separate editor per Mass.
  useEffect(() => { setColour(initialColour); setCotta(initialCotta); }, [initialColour, initialCotta]);
  const dirty = colour !== initialColour || cotta !== initialCotta;
  function save(event: FormEvent<HTMLFormElement>) {
    submitControlledForm(event, action, pending || !dirty || !editable);
  }
  const feedback = useSaveFeedback<HTMLElement>(state);
  return <section ref={feedback} className="card mass-liturgical-editor" aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>Liturgical details</h2>
    <form method="post" onSubmit={save} className={`form${editable ? " mass-liturgical-editable" : ""}`} aria-busy={pending}>
      <input type="hidden" name="serviceId" value={serviceId} />
      <fieldset className="form-fields-two" disabled={pending || !editable}>
        <MassAppearanceFields colour={colour} cottaStyle={cotta} onColourChange={setColour} onCottaChange={setCotta} />
      </fieldset>
      {!editable ? <p className="field-help">This rota is closed. Liturgical details are read-only.</p> : <>
        {published && <p className="field-help">This rota is published. Saved changes appear immediately.</p>}
        {state.message && (!state.success || (!dirty && !pending)) && <p role={state.success ? "status" : "alert"} className={state.success ? "availability-saved" : "form-error"}>{state.message}</p>}
        <div className="dialog-actions"><button type="button" className="quiet-button" disabled={pending || !dirty} onClick={() => { setColour(initialColour); setCotta(initialCotta); }}>Reset</button><button type="submit" disabled={pending || !dirty} aria-busy={pending}>{pending ? <><ButtonSpinner />Saving…</> : "Save Liturgical Details"}</button></div>
      </>}
    </form>
  </section>;
}
