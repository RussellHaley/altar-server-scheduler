"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";
import { confirmMassUnavailabilityAction, loadMassUnavailabilityOptions } from "@/app/actions";
import type { WithdrawalOptions } from "@/lib/assignment-withdrawal";
import { busyDialogProps, afterDialogExit } from "./dialog-behavior";
import { DialogCloseButton } from "./dialog-close-button";
import { ReplacementChoice } from "./replacement-choice";

export function MassUnavailabilityDialog({ profileId, serviceId, name, onClose }: {
  profileId: string; serviceId: string; name?: string; onClose: () => void;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [options, setOptions] = useState<WithdrawalOptions | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let active = true;
    setOptions(null); setError("");
    void loadMassUnavailabilityOptions(serviceId, profileId).then((result) => { if (active) setOptions(result); }).catch(() => { if (active) setError("The assignment could not be loaded. Please try again."); });
    return () => { active = false; };
  }, [serviceId, profileId, version]);
  const close = useCallback(() => dialog.current?.close(), []);
  return <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog" aria-labelledby={`${id}-title`} {...busyDialogProps(busy)} onClose={() => afterDialogExit(dialog.current, onClose)}>
    <div className="dialog-heading"><h2 id={`${id}-title`}>{name ? `${name} Can’t Serve This Mass` : "I Can’t Serve This Mass"}</h2><DialogCloseButton disabled={busy} onClick={close} /></div>
    {!options && !error && <p role="status">Loading assignment and replacements…</p>}
    {error && <><p role="alert" className="form-error">{error}</p><button type="button" className="quiet-button" onClick={() => setVersion((value) => value + 1)}>Try Again</button></>}
    {options?.assignmentId ? <><div className="volunteer-mass-context"><h3>{options.name}</h3><p>{options.when}</p><p>Serving role: <strong>{options.role}</strong></p></div><UnavailabilityForm key={version} profileId={profileId} serviceId={serviceId} options={options} onBusy={setBusy} onClose={close} onRefresh={() => setVersion((value) => value + 1)} /></> : options && <><p role="alert">{options.message}</p><div className="dialog-actions"><button type="button" onClick={close}>Close</button></div></>}
  </dialog>;
}

function UnavailabilityForm({ profileId, serviceId, options, onBusy, onClose, onRefresh }: {
  profileId: string; serviceId: string; options: WithdrawalOptions; onBusy: (value: boolean) => void; onClose: () => void; onRefresh: () => void;
}) {
  const [state, action, pending] = useActionState(confirmMassUnavailabilityAction, { success: false, message: "" });
  const [replacementId, setReplacementId] = useState("");
  const [agreed, setAgreed] = useState(false);
  useEffect(() => { onBusy(pending); return () => onBusy(false); }, [pending, onBusy]);
  useEffect(() => { if (state.success) onClose(); }, [state.success, onClose]);
  return <form action={action} className="form">
    <input type="hidden" name="profileId" value={profileId} /><input type="hidden" name="serviceId" value={serviceId} /><input type="hidden" name="assignmentId" value={options.assignmentId} />
    <ReplacementChoice replacements={options.replacements ?? []} replacementId={replacementId} agreed={agreed} pending={pending} onReplacementChange={setReplacementId} onAgreedChange={setAgreed} emptyNotice="You’ll stay assigned and be marked unavailable." noReplacementsNotice="No eligible replacements listed. You’ll stay assigned; contact the scheduler." />
    {state.message && !state.success && <><p className="form-error" role="alert">{state.message}</p><button type="button" className="quiet-button" disabled={pending} onClick={onRefresh}>Refresh Replacements</button></>}
    <div className="dialog-actions"><button autoFocus type="button" className="quiet-button" disabled={pending} onClick={onClose}>Cancel</button><button type="submit" disabled={pending || Boolean(replacementId && !agreed)} aria-busy={pending}>{pending ? <><ButtonSpinner />Saving…</> : replacementId ? "Confirm Replacement" : "Confirm Unavailability"}</button></div>
  </form>;
}
