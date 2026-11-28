"use client";

import { TextField } from "./text-field";
import { FormFeedback } from "./form-feedback";
import { ButtonSpinner } from "@/components/button-spinner";

import { ServiceDateField } from "./service-date-field";
import { inputLimits } from "@/lib/input-limits";
import { inputPlaceholders } from "@/lib/input-placeholders";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { createCustomRota } from "@/app/actions";
import { busyDialogProps } from "./dialog-behavior";
import { DialogCloseButton } from "./dialog-close-button";
import { NavigationIcon } from "./navigation-icon";

export function CustomRotaDialog({ today }: { today: string }) {
  const id = useId(), dialog = useRef<HTMLDialogElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const [version, setVersion] = useState(0), [busy, setBusy] = useState(false);
  return <>
    <button ref={trigger} type="button" className="quiet-button rota-tool-button" aria-haspopup="dialog" aria-controls={`${id}-dialog`} onClick={() => { setVersion((value) => value + 1); dialog.current?.showModal(); }}><NavigationIcon name="plus" />Custom Rota</button>
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog" aria-labelledby={`${id}-title`} {...busyDialogProps(busy)} onClose={(event) => { if (event.target === event.currentTarget) trigger.current?.focus(); }}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Create Custom Rota</h2><DialogCloseButton label="Close Custom Rota" disabled={busy} onClick={() => dialog.current?.close()} /></div>
      <p>Create an empty draft for a custom date range. Add its Masses after creating it.</p>
      <CustomRotaForm key={version} today={today} onBusy={setBusy} onClose={() => dialog.current?.close()} />
    </dialog>
  </>;
}

function CustomRotaForm({ today, onBusy, onClose }: { today: string; onBusy: (busy: boolean) => void; onClose: () => void }) {
  const [state, action, pending] = useActionState(createCustomRota, { success: false, message: "" });
  const [name, setName] = useState(""), [start, setStart] = useState(today), [end, setEnd] = useState(today);
  useEffect(() => { onBusy(pending); return () => onBusy(false); }, [pending, onBusy]);
  return <form action={action} className="form">
    <fieldset className="form-fields-two" disabled={pending}>
      <TextField label="Rota Name" fieldClassName="field-full" autoFocus name="name" placeholder={inputPlaceholders.rotaName} maxLength={inputLimits.rotaName} required value={name} onChange={(event) => setName(event.target.value)} />
      <ServiceDateField label="Start Date" name="startDate" value={start} weekday="short" onChange={(date) => { if (end === start || date > end) setEnd(date); setStart(date); }} />
      <ServiceDateField label="End Date" name="endDate" value={end} min={start} weekday="short" rangeError="Choose an end date on or after the start date." onChange={setEnd} />
    </fieldset>
    <FormFeedback result={state} />
    <div className="dialog-actions"><button type="button" className="quiet-button" disabled={pending} onClick={onClose}>Cancel</button><button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Creating…</> : "Create Draft Rota"}</button></div>
  </form>;
}
