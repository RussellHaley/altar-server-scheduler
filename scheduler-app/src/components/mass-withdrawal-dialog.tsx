"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { loadWithdrawalOptions, withdrawFromMass } from "@/app/actions";
import type { WithdrawalOptions } from "@/lib/assignment-withdrawal";
import { DialogCloseButton } from "./dialog-close-button";
import { useMassActionDialog } from "./use-mass-action-dialog";
import { ReplacementChoice } from "./replacement-choice";
import { busyDialogProps } from "./dialog-behavior";

function WithdrawalForm({ serviceId, options, onBusy, onClose, onRefresh }: { serviceId: string; options: WithdrawalOptions; onBusy: (busy: boolean) => void; onClose: () => void; onRefresh: () => void }) {
  const [state, action, pending] = useActionState(withdrawFromMass, { success: false, message: "" });
  const notice = useRef<HTMLParagraphElement>(null);
  const [replacementId, setReplacementId] = useState("");
  const [agreed, setAgreed] = useState(false);
  useEffect(() => { onBusy(pending); return () => onBusy(false); }, [pending, onBusy]);
  useEffect(() => { if (state.message) notice.current?.focus(); }, [state]);
  return state.success ? <><p ref={notice} tabIndex={-1} role="status">{state.message}</p><div className="dialog-actions"><button type="button" onClick={onClose}>Done</button></div></> : <form action={action} className="form">
    <input type="hidden" name="serviceId" value={serviceId} /><input type="hidden" name="assignmentId" value={options.assignmentId} />
    <p>{options.message}</p>
    <ReplacementChoice replacements={options.replacements ?? []} replacementId={replacementId} agreed={agreed} pending={pending} onReplacementChange={setReplacementId} onAgreedChange={setAgreed} emptyNotice="The role will reopen. Undo stays on the calendar until the position is filled." />
    {state.message && <div><p ref={notice} tabIndex={-1} className="form-error" role="alert">{state.message}</p><button type="button" className="quiet-button" disabled={pending} onClick={onRefresh}>Refresh Replacements</button></div>}
    <div className="dialog-actions"><button autoFocus type="button" className="quiet-button" disabled={pending} onClick={onClose}>Cancel</button><button type="submit" disabled={pending || Boolean(replacementId && !agreed)} aria-busy={pending} data-tooltip={replacementId ? "Assign the replacement who has agreed and remove your own assignment" : "Remove your assignment and reopen this position"}>{pending ? <><ButtonSpinner />Removing…</> : replacementId ? "Confirm Replacement" : "Withdraw From Mass"}</button></div>
  </form>;
}

export function MassWithdrawalDialog() {
  const id = useId();
  const { dialog, serviceId, options, error, busy, setBusy, version, load, close, onClose } = useMassActionDialog("data-withdraw-service", loadWithdrawalOptions);
  return <dialog ref={dialog} id="mass-withdrawal-dialog" className="app-dialog" aria-labelledby={`${id}-title`} {...busyDialogProps(busy)} onClose={onClose}>
    <div className="dialog-heading"><h2 id={`${id}-title`}>Withdraw From Mass?</h2><DialogCloseButton disabled={busy} onClick={close} /></div>
    {!options && !error && <p role="status">Loading your assignment…</p>}
    {error && <div><p role="alert" className="form-error">{error}</p><button type="button" className="quiet-button" onClick={() => void load(serviceId)}>Try Again</button></div>}
    {options?.assignmentId ? <><div className="volunteer-mass-context"><h3>{options.name}</h3><p>{options.when}</p><p>Your role: <strong>{options.role}</strong></p></div><WithdrawalForm key={version} serviceId={serviceId} options={options} onBusy={setBusy} onClose={close} onRefresh={() => void load(serviceId)} /></> : options && <><p>{options.message}</p><div className="dialog-actions"><button type="button" className="quiet-button" onClick={close}>Close</button></div></>}
  </dialog>;
}
