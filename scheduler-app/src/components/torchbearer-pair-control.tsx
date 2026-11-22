"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { standardTorchbearerCount, extendedTorchbearerCount } from "../../prisma/staffing-rules";
import { useActionState, useEffect, useId, useRef } from "react";
import { changeMassTorchbearers } from "@/app/actions";
import { DialogCloseButton } from "./dialog-close-button";
import { busyDialogProps } from "./dialog-behavior";
import { NavigationIcon } from "./navigation-icon";

export function TorchbearerPairControl({ serviceId, count, extraAssignments, editable }: {
  serviceId: string; count: number; extraAssignments: { id: string; name: string }[]; editable: boolean;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const remove = useRef<HTMLButtonElement>(null);
  const notice = useRef<HTMLParagraphElement>(null);
  const [state, action, pending] = useActionState(changeMassTorchbearers, { success: false, message: "" });
  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      dialog.current?.close();
      (count === extendedTorchbearerCount ? remove.current : add.current)?.focus();
    } else notice.current?.focus();
  }, [state, count]);
  if (count !== standardTorchbearerCount && count !== extendedTorchbearerCount) return <p className="field-help">Torchbearer positions need review. Configure a complete pair.</p>;
  return <div className="torchbearer-pair-control">
    {editable && (count === standardTorchbearerCount ? <form action={action}>
      <input type="hidden" name="serviceId" value={serviceId} /><input type="hidden" name="expectedCount" value={standardTorchbearerCount} /><input type="hidden" name="targetCount" value={extendedTorchbearerCount} /><input type="hidden" name="assignmentIds" value="[]" />
      <button ref={add} type="submit" className="quiet-button" disabled={pending} aria-busy={pending} data-tooltip="Add Torchbearers 3 and 4 to this Mass as a pair">{pending ? <><ButtonSpinner />Adding…</> : <><NavigationIcon name="plus" />Add Two Torchbearers</>}</button>
    </form> : <button ref={remove} type="button" className="quiet-button" disabled={pending} aria-haspopup="dialog" aria-controls={`${id}-dialog`} data-tooltip="Review removal of Torchbearers 3 and 4 together" onClick={() => dialog.current?.showModal()}><NavigationIcon name="minus" />Remove Extra Pair</button>)}
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog" aria-labelledby={`${id}-title`} {...busyDialogProps(pending)}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Remove Extra Torchbearer Pair?</h2><DialogCloseButton disabled={pending} onClick={() => dialog.current?.close()} /></div>
      <p>This removes Torchbearers 3 and 4 from this Mass.</p>
      {extraAssignments.length > 0 && <div><p>These assignments will also be removed:</p><ul>{extraAssignments.map((assignment) => <li key={assignment.id}>{assignment.name}</li>)}</ul></div>}
      <p>Torchbearers 1 and 2 and the other serving positions are kept.</p>
      {!state.success && state.message && <p ref={notice} tabIndex={-1} role="alert" className="form-error">{state.message}</p>}
      <form action={action}>
        <input type="hidden" name="serviceId" value={serviceId} /><input type="hidden" name="expectedCount" value={extendedTorchbearerCount} /><input type="hidden" name="targetCount" value={standardTorchbearerCount} /><input type="hidden" name="assignmentIds" value={JSON.stringify(extraAssignments.map((assignment) => assignment.id))} />
        <div className="dialog-actions"><button autoFocus type="button" className="quiet-button" disabled={pending} onClick={() => dialog.current?.close()}>Cancel</button><button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Removing…</> : "Remove Pair"}</button></div>
      </form>
    </dialog>
    {state.message && (state.success || count === standardTorchbearerCount) && <p ref={!state.success ? notice : undefined} tabIndex={state.success ? undefined : -1} className={state.success ? "field-help" : "form-error"} role={state.success ? "status" : "alert"}>{state.message}</p>}
  </div>;
}
