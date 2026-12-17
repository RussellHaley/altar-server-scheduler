"use client";

import { useActionState, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { deleteMass } from "@/app/actions";
import { DialogCloseButton } from "./dialog-close-button";
import { afterDialogExit, busyDialogProps } from "./dialog-behavior";
import { PendingButtonContent } from "./pending-button-content";
import { TextField } from "./text-field";
import { TrashButton } from "./trash-button";
import { useMassPageEditor } from "./mass-page-editor";
import type { massDeletionDetails } from "@/lib/mass-deletion";

export type DeleteMassTarget = ReturnType<typeof massDeletionDetails> & {
  serviceId: string;
  name: string;
  dateTime: string;
};

export function DeleteMassPageControl(target: DeleteMassTarget) {
  const { editable, dirty, pending } = useMassPageEditor();
  if (!editable) return null;
  return <DeleteMassControl {...target} blockedReason={pending ? "Wait for saving to finish." :
    dirty ? "Save or discard your edits before deleting this Mass." : undefined} />;
}

type DeletionRequest = DeleteMassTarget & { returnTo?: "rota" };
type Props = DeletionRequest & { blockedReason?: string };

export function DeleteMassControl({ blockedReason, ...target }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [confirmation, setConfirmation] = useState<{ target: DeletionRequest; version: number }>();

  return <>
    <TrashButton ref={trigger} label={`Delete ${target.name}, ${target.dateTime}`}
      help={blockedReason ?? "Open confirmation to permanently delete this Mass."}
      aria-description={blockedReason} aria-disabled={Boolean(blockedReason)}
      aria-haspopup="dialog" aria-controls={confirmation ? `${id}-dialog` : undefined}
      onClick={() => {
        if (!blockedReason) setConfirmation((previous) => ({ target, version: (previous?.version ?? 0) + 1 }));
      }} />
    {confirmation && createPortal(
      <DeleteMassConfirmation key={confirmation.version} id={id} target={confirmation.target}
        onClosed={() => trigger.current?.focus({ preventScroll: true })}
        onExited={() => setConfirmation((current) => current === confirmation ? undefined : current)} />,
      document.body,
    )}
  </>;
}

function DeleteMassConfirmation({ id, target, onClosed, onExited }: {
  id: string;
  target: DeletionRequest;
  onClosed: () => void;
  onExited: () => void;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const error = useRef<HTMLParagraphElement>(null);
  const [state, action, pending] = useActionState(deleteMass, { message: "" });
  const [confirmation, setConfirmation] = useState("");
  const { serviceId, name, dateTime, revision, published, assignmentCount, availabilityCount, withdrawalCount, typedConfirmation, returnTo } = target;
  const hasRelatedRecords = assignmentCount + availabilityCount + withdrawalCount > 0;
  const close = () => { if (!pending) dialog.current?.close(); };
  useLayoutEffect(() => {
    dialog.current?.showModal();
    cancel.current?.focus();
  }, []);
  useEffect(() => {
    if (state.message) {
      setConfirmation("");
      error.current?.focus();
    }
  }, [state]);

  return <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog delete-rota-dialog" aria-labelledby={`${id}-title`}
    aria-describedby={`${id}-description`} {...busyDialogProps(pending)} onClose={(event) => {
      if (event.currentTarget.open) return;
      onClosed();
      afterDialogExit(event.currentTarget, onExited);
    }}>
    <div className="dialog-heading">
      <h2 id={`${id}-title`}>Delete Mass?</h2>
      <DialogCloseButton label="Close Delete Mass" disabled={pending} onClick={close} />
    </div>
    <div id={`${id}-description`}>
      <p><strong>{name}</strong> · {dateTime}</p>
      <p>This permanently deletes the Mass{hasRelatedRecords ? " and the following records." : "."}
        {assignmentCount === 0 && " It has no serving assignments."}</p>
      {hasRelatedRecords && <ul>
        {assignmentCount > 0 && <li>{assignmentCount} serving assignment{assignmentCount === 1 ? "" : "s"}</li>}
        {availabilityCount > 0 && <li>{availabilityCount} Mass-specific availability record{availabilityCount === 1 ? "" : "s"}</li>}
        {withdrawalCount > 0 && <li>{withdrawalCount} withdrawal record{withdrawalCount === 1 ? "" : "s"}</li>}
      </ul>}
      {published && <p>The Mass will disappear from the parish calendar and serving schedules.{assignmentCount > 0 && " Households assigned to an upcoming Mass will receive a cancellation notice in Scheduler."}</p>}
    </div>
    {/* The portal separates the forms in the DOM; stop submit from bubbling through the rota editor in React. */}
    <form action={action} className="form" onSubmit={(event) => event.stopPropagation()}>
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="revision" value={revision} />
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
      {typedConfirmation ? <TextField label={<>Type <strong>delete</strong> to confirm</>} name="confirmation" placeholder="delete"
        value={confirmation} onChange={(event) => setConfirmation(event.currentTarget.value)}
        autoComplete="off" autoCapitalize="none" spellCheck={false} required pattern="delete" disabled={pending} />
        : <input type="hidden" name="confirmation" value="" />}
      {state.message && <>
        <p ref={error} tabIndex={-1} className="form-error" role="alert">{state.message}</p>
        <button type="button" className="quiet-button" onClick={() => { close(); router.refresh(); }} disabled={pending}>Refresh Details</button>
      </>}
      <div className="dialog-actions">
        <button ref={cancel} type="button" className="quiet-button" disabled={pending} onClick={close}>Cancel</button>
        <button type="submit" disabled={pending || (typedConfirmation && confirmation !== "delete")} aria-busy={pending}>
          <PendingButtonContent pending={pending} pendingLabel="Deleting…">Delete Mass</PendingButtonContent>
        </button>
      </div>
    </form>
  </dialog>;
}
