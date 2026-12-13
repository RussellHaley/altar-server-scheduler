"use client";

import { useId, useRef, useState, useTransition } from "react";
import { cancelMass } from "@/app/actions";
import type { CancellationPreview } from "@/lib/mass-cancellation";
import { busyDialogProps } from "./dialog-behavior";
import { DialogCloseButton } from "./dialog-close-button";
import { TrashButton } from "./trash-button";
import { ButtonSpinner } from "./button-spinner";

export function CancelMassButton({ preview, iconOnly, disabled }: {
  preview: CancellationPreview;
  iconOnly?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  // Keep the confirmation tied to the saved details the administrator opened.
  const [review, setReview] = useState(preview);
  const close = () => dialog.current?.close();
  const trigger = {
    "aria-haspopup": "dialog" as const,
    "aria-controls": id,
    disabled: disabled || pending,
    onClick: () => { setReview(preview); setError(""); dialog.current?.showModal(); },
  };
  const help = "Review who is affected before cancelling this Mass.";
  function confirm() {
    startTransition(async () => {
      const result = await cancelMass({ id: review.id, revision: review.revision, confirmation: "cancel" });
      if (result.success) close();
      else setError(result.message);
    });
  }
  return <>
    {iconOnly
      ? <TrashButton {...trigger} label={`Cancel ${preview.name} on ${preview.when}`} help={help} />
      : <button {...trigger} type="button" className="quiet-button" data-tooltip={help}>Cancel Mass</button>}
    <dialog ref={dialog} id={id} className="app-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-warning`} {...busyDialogProps(pending)}>
      <div className="dialog-heading">
        <h2 id={`${id}-title`}>Cancel this Mass?</h2>
        <DialogCloseButton label="Close cancellation warning" disabled={pending} onClick={close} />
      </div>
      <div id={`${id}-warning`}>
        <p><strong>{review.name}</strong><br />{review.when}</p>
        <p>{review.published
          ? "This published Mass will immediately disappear from the parish calendar and serving schedules."
          : "This Mass will be removed from the unpublished rota."}</p>
        {review.assignees.length
          ? <p><strong>Assigned:</strong> {review.assignees.join(", ")}. Please notify them directly. No automatic message will be sent.</p>
          : <p>No one is assigned.</p>}
        <p>Only this Mass will be cancelled. Saved assignments stay in the history. Unsaved changes to this Mass will be lost.</p>
      </div>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="dialog-actions">
        <button type="button" autoFocus className="quiet-button" disabled={pending} onClick={close}>Keep Mass</button>
        <button type="button" disabled={pending} aria-busy={pending} onClick={confirm}>{pending ? <><ButtonSpinner />Cancelling…</> : "Cancel Mass"}</button>
      </div>
    </dialog>
  </>;
}
