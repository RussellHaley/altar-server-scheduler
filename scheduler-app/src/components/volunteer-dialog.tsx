"use client";

import { TextField } from "./text-field";

import { ButtonSpinner } from "@/components/button-spinner";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { loadVolunteerOptions, volunteerForMass } from "@/app/actions";
import type { VolunteerOptions } from "@/lib/volunteering";
import { DialogCloseButton } from "./dialog-close-button";
import { busyDialogProps } from "./dialog-behavior";
import { useMassActionDialog } from "./use-mass-action-dialog";
import { LoadingLink } from "./loading-link";
import { usePathname } from "next/navigation";

export function VolunteerForm({ serviceId, options, onBusy, onRetry, onClose }: { serviceId: string; options: VolunteerOptions; onBusy: (busy: boolean) => void; onRetry: () => void; onClose: () => void }) {
  const [state, action, pending] = useActionState(volunteerForMass, { success: false, message: "" });
  const result = useRef<HTMLParagraphElement>(null);
  const [slotId, setSlotId] = useState("");
  useEffect(() => { onBusy(pending); return () => onBusy(false); }, [pending, onBusy]);
  useEffect(() => { if (state.message) result.current?.focus(); }, [state]);
  return state.success ? <><p ref={result} tabIndex={-1} role="status" className="volunteer-confirmation">{state.message}</p><div className="dialog-actions"><button type="button" onClick={onClose}>Done</button></div></> : <form className="form" action={action}>
    <input type="hidden" name="serviceId" value={serviceId} />
    <p className="field-help">{options.message}</p>
    <TextField select label={"Serving Role"} name="slotId" required disabled={pending} value={slotId} onChange={(event) => setSlotId(event.target.value)}><option value="" disabled>Choose a role</option>{options.choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}</TextField>
    {state.message && <div><p ref={result} tabIndex={-1} className="form-error" role="alert">{state.message}</p><button type="button" className="quiet-button" disabled={pending} onClick={onRetry}>Refresh Roles</button></div>}
    <div className="dialog-actions"><button type="button" className="quiet-button" disabled={pending} onClick={onClose}>Cancel</button><button type="submit" disabled={pending || !slotId} aria-busy={pending}>{pending ? <><ButtonSpinner />Saving…</> : "Confirm Volunteer"}</button></div>
  </form>;
}

// A single dialog serves badges throughout the site, including badges rendered by server components.
export function VolunteerDialog() {
  const id = useId();
  const pathname = usePathname();
  const { dialog, serviceId, options, error, busy, setBusy, version, load, close, onClose } = useMassActionDialog("data-volunteer-service", loadVolunteerOptions);
  useEffect(() => { dialog.current?.close(); }, [pathname, dialog]);
  return <dialog ref={dialog} id="mass-volunteer-dialog" className="app-dialog volunteer-dialog" aria-labelledby={`${id}-title`} {...busyDialogProps(busy)} onClose={onClose}>
    <div className="dialog-heading"><h2 id={`${id}-title`}>Volunteer For Mass</h2><DialogCloseButton disabled={busy} onClick={close} /></div>
    {options?.when && <div className="volunteer-mass-context"><h3>{options.name}</h3><p>{options.when}</p></div>}
    {!options && !error && <p role="status"><ButtonSpinner /> Loading available roles…</p>}
    {error && <div><p className="form-error" role="alert">{error}</p><button type="button" className="quiet-button" onClick={() => void load(serviceId)}>Try Again</button></div>}
    {options && (options.choices.length ? <VolunteerForm key={version} serviceId={serviceId} options={options} onBusy={setBusy} onRetry={() => void load(serviceId)} onClose={close} /> : <div><p>{options.message}</p><div className="dialog-actions"><button type="button" className="quiet-button" onClick={close}>Close</button></div></div>)}
    {options && (options.message.includes("My Household") || options.message.includes("availability")) && <LoadingLink href="/account/settings#availability-settings" onNavigate={close}>Open My Household</LoadingLink>}
  </dialog>;
}
