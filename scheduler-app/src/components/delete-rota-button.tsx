"use client";

import { TextField } from "./text-field";

import { ButtonSpinner } from "@/components/button-spinner";

import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteRota } from "@/app/actions";
import { busyDialogProps } from "./dialog-behavior";
import { DialogCloseButton } from "./dialog-close-button";
import { NavigationIcon } from "./navigation-icon";
import { TrashButton } from "./trash-button";

type Props = { rotaId: string; rotaName: string; massCount: number; assignmentCount: number; updatedAt: string; published: boolean; iconOnly?: boolean };

export function DeleteRotaButton(props: Props) {
  const id = useId(), dialog = useRef<HTMLDialogElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const [version, setVersion] = useState(0), [busy, setBusy] = useState(false);
  const close = useCallback(() => dialog.current?.close(), []);
  const label = `Delete rota ${props.rotaName}`;
  const triggerProps = {
    ref: trigger,
    "aria-haspopup": "dialog" as const,
    "aria-controls": `${id}-dialog`,
    onClick: () => { setVersion((value) => value + 1); dialog.current?.showModal(); },
  };
  const help = "Permanently delete this rota and its Masses and assignments, after typed confirmation";
  return <>
    {props.iconOnly ? <TrashButton {...triggerProps} className="delete-rota-trigger delete-rota-icon" label={label} help={help} /> : <button type="button" {...triggerProps} className="quiet-button delete-rota-trigger" aria-label={label} data-tooltip={help}><NavigationIcon name="trash" /><span>Delete Rota</span></button>}
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog delete-rota-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} {...busyDialogProps(busy)} onClose={() => trigger.current?.focus()}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Delete {props.rotaName}?</h2><DialogCloseButton label="Close Delete Rota" disabled={busy} onClick={close} /></div>
      <div id={`${id}-description`}><p>This permanently deletes <strong>{props.massCount} Mass{props.massCount === 1 ? "" : "es"}</strong>, <strong>{props.assignmentCount} serving assignment{props.assignmentCount === 1 ? "" : "s"}</strong>, and their Mass-specific availability and withdrawal records.</p>{props.published && <p>This published rota will disappear from the parish calendar and serving schedules.</p>}<p>Accounts, server profiles, qualifications and whole-day availability are kept. This cannot be undone.</p></div>
      <DeleteRotaForm key={version} {...props} id={id} onBusy={setBusy} onClose={close} />
    </dialog>
  </>;
}

function DeleteRotaForm({ id, rotaId, updatedAt, massCount, assignmentCount, onBusy, onClose }: Props & { id: string; onBusy: (value: boolean) => void; onClose: () => void }) {
  const [state, action, pending] = useActionState(deleteRota, { success: false, message: "" });
  const [confirmation, setConfirmation] = useState("");
  const input = useRef<HTMLInputElement>(null), router = useRouter();
  useEffect(() => { onBusy(pending); return () => onBusy(false); }, [pending, onBusy]);
  useEffect(() => { if (state.message) { setConfirmation(""); input.current?.focus(); } }, [state]);
  return <form action={action} className="form">
    <input type="hidden" name="rotaId" value={rotaId} /><input type="hidden" name="updatedAt" value={updatedAt} /><input type="hidden" name="massCount" value={massCount} /><input type="hidden" name="assignmentCount" value={assignmentCount} />
    <TextField label={<span>Type <strong>delete</strong> to confirm</span>} ref={input} id={`${id}-confirmation`} name="confirmation" placeholder="delete" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} required pattern="delete" disabled={pending} />
    {state.message && <><p className="form-error" role="alert">{state.message}</p><button type="button" className="quiet-button" disabled={pending} onClick={() => { setConfirmation(""); router.refresh(); }}>Refresh Details</button></>}
    <div className="dialog-actions"><button autoFocus type="button" className="quiet-button" disabled={pending} onClick={onClose}>Cancel</button><button type="submit" disabled={pending || confirmation !== "delete"} aria-busy={pending}>{pending ? <><ButtonSpinner />Deleting…</> : "Delete"}</button></div>
  </form>;
}
