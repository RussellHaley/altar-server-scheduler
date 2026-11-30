"use client";

import { FormFeedback } from "./form-feedback";
import { TextField } from "./text-field";

import { ButtonSpinner } from "@/components/button-spinner";

import { inputPlaceholders } from "@/lib/input-placeholders";

import { inputLimits } from "@/lib/input-limits";

import { busyDialogProps } from "./dialog-behavior";

import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";
import { createAvailabilityOverride } from "@/app/actions";
import { DialogCloseButton } from "./dialog-close-button";
import { NavigationIcon } from "./navigation-icon";
import { ServiceDateField } from "./service-date-field";

type ProfileChoice = { id: string; name: string };
type FormProps = { profiles: ProfileChoice[]; initialDate: string; assigned: boolean; onSaved: (message: string) => void; onPendingChange: (pending: boolean) => void; onCancel: () => void };

function UnavailableForm({ profiles, initialDate, assigned, onSaved, onPendingChange, onCancel }: FormProps) {
  const id = useId();
  const [state, action, pending] = useActionState(createAvailabilityOverride, { message: "", success: false });
  const [start, setStart] = useState(initialDate);
  const [end, setEnd] = useState(initialDate);
  const [profileId, setProfileId] = useState(profiles[0]?.id ?? "");
  const [note, setNote] = useState("");
  const error = useRef<HTMLParagraphElement>(null);
  useEffect(() => { onPendingChange(pending); return () => onPendingChange(false); }, [pending, onPendingChange]);
  useEffect(() => {
    if (state.success) onSaved(state.message);
    else if (state.message) error.current?.focus();
  }, [state, onSaved]);
  return <form action={action} className="form unavailable-form">
    <input type="hidden" name="isAvailable" value="false" />
    <fieldset className="form-fields-two" disabled={pending}>
      {profiles.length === 1 ? <input type="hidden" name="profileId" value={profileId} /> : <TextField select label={"Who Can’t Serve?"} fieldClassName="field-full" name="profileId" required value={profileId} onChange={(event) => setProfileId(event.target.value)}>{profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</TextField>}
      <ServiceDateField label="Start Date" name="startsAt" value={start} weekday="short" describedBy={`${id}-dates-help`} onChange={(next) => {
        if (end === start || next > end) setEnd(next);
        setStart(next);
      }} />
      <ServiceDateField label="End Date" name="endsAt" value={end} min={start} weekday="short" describedBy={`${id}-dates-help`} rangeError="Choose an end date on or after the start date." onChange={setEnd} />
      <p id={`${id}-dates-help`} className="field-help field-full">Use the same date for one day. Applies to all Masses on these dates.</p>
      <TextField multiline label="Note (Optional)" fieldClassName="field-full" name="reason" value={note} onChange={(event) => setNote(event.target.value)} maxLength={inputLimits.availabilityNote} rows={2} placeholder={inputPlaceholders.availabilityNote} />
    </fieldset>
    {assigned && <p className="unavailable-assignment-note">Your Mass assignment will stay in place. Contact the scheduler for a replacement.</p>}
    <FormFeedback result={state} errorOnly messageRef={error} tabIndex={-1} />
    <div className="dialog-actions"><button type="button" className="quiet-button" disabled={pending} onClick={onCancel}>Cancel</button><button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Saving…</> : "Save Unavailable Dates"}</button></div>
  </form>;
}

export function MarkUnavailable({ profiles, initialDate, label = "Mark Dates Unavailable", assigned = false, variant = "primary" }: {
  profiles: ProfileChoice[]; initialDate: string; label?: string; assigned?: boolean; variant?: "primary" | "secondary";
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const close = useCallback(() => { dialog.current?.close(); trigger.current?.focus(); }, []);
  const saved = useCallback((message: string) => { setNotice(message); close(); }, [close]);
  return <div className="unavailable-control">
    <button ref={trigger} type="button" className={`serving-button${variant === "secondary" || assigned ? " quiet-button" : ""} unavailable-trigger`} aria-haspopup="dialog" aria-controls={`${id}-dialog`} data-tooltip="Choose a day or date range when you can’t serve" onClick={() => {
      setNotice(""); setVersion((value) => value + 1); dialog.current?.showModal();
      requestAnimationFrame(() => dialog.current?.querySelector<HTMLElement>('select, .service-date-entry input')?.focus());
    }}><NavigationIcon name="calendar" />{label}</button>
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog unavailable-dialog" aria-labelledby={`${id}-title`} {...busyDialogProps(saving)}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Mark Dates Unavailable</h2><DialogCloseButton label="Close Unavailable Dates" disabled={saving} onClick={close} /></div>
      {profiles.length === 1 && <p className="unavailable-profile-name">{profiles[0].name}</p>}
      <UnavailableForm key={version} profiles={profiles} initialDate={initialDate} assigned={assigned} onSaved={saved} onPendingChange={setSaving} onCancel={close} />
    </dialog>
    <span className="visually-hidden" role="status" aria-live="polite">{notice}</span>
  </div>;
}
