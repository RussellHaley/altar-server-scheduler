"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { useActionState, useEffect, useRef, useState } from "react";
import { setMassUnavailability } from "@/app/actions";
import { MassUnavailabilityDialog } from "./mass-unavailability-dialog";
import { LoadingLink } from "./loading-link";

export function MassAvailabilityControl({ profileId, serviceId, massUnavailable, dateUnavailable, name }: {
  profileId: string; serviceId: string; massUnavailable: boolean; dateUnavailable: boolean; name?: string;
}) {
  const [state, action, pending] = useActionState(setMassUnavailability, { success: false, message: "" });
  const [choosingReplacement, setChoosingReplacement] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (state.success) button.current?.focus(); }, [state]);
  return <div className="mass-availability-control">
    {(massUnavailable || dateUnavailable) && <span className="mass-unavailable-status">Unavailable{dateUnavailable ? " · Whole Day" : ""}</span>}
    {!massUnavailable && !dateUnavailable && <button ref={button} type="button" className="quiet-button mass-availability-button" aria-haspopup="dialog" onClick={() => setChoosingReplacement(true)} data-tooltip="Choose an agreed replacement or mark only this Mass unavailable">{name ? `${name} Can’t Serve This Mass` : "I Can’t Serve This Mass"}</button>}
    {choosingReplacement && <MassUnavailabilityDialog profileId={profileId} serviceId={serviceId} name={name} onClose={() => { setChoosingReplacement(false); if (document.activeElement === document.body) button.current?.focus(); }} />}
    {massUnavailable && <form action={action}>
      <input type="hidden" name="profileId" value={profileId} /><input type="hidden" name="serviceId" value={serviceId} /><input type="hidden" name="unavailable" value="false" />
      <button ref={button} type="submit" className="quiet-button mass-availability-button" disabled={pending} aria-busy={pending} data-tooltip={dateUnavailable ? "Remove this Mass-only flag; the date block will still apply" : "Undo unavailability for this Mass only"}>{pending ? <><ButtonSpinner />Saving…</> : dateUnavailable ? "Undo Mass Flag" : "Undo"}</button>
    </form>}
    {dateUnavailable && <LoadingLink href="/account/settings#availability-settings" pendingLabel="Opening…" className="mass-manage-dates">Manage Dates</LoadingLink>}
    <span className="visually-hidden" role="status" aria-live="polite">{state.success ? state.message : ""}</span>
    {!state.success && state.message && <p className="form-error" role="alert">{state.message}</p>}
  </div>;
}
