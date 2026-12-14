"use client";

import { useId, useRef, useState, useTransition } from "react";
import { previewTexts } from "@/app/admin/notices/actions";
import { cancelMass } from "@/app/actions";
import type { CancellationPreview } from "@/lib/mass-cancellation";
import { busyDialogProps } from "./dialog-behavior";
import { DialogCloseButton } from "./dialog-close-button";
import { ButtonSpinner } from "./button-spinner";

export function CancelMassButton({ preview, disabled }: {
  preview: CancellationPreview;
  disabled?: boolean;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  // Keep the confirmation tied to the saved details the administrator opened.
  const [review, setReview] = useState(preview);
  const [texts, setTexts] = useState<Awaited<ReturnType<typeof previewTexts>>>(null);
  const [sendTexts, setSendTexts] = useState(false);
  const generation = useRef(0);
  const close = () => dialog.current?.close();
  const trigger = {
    "aria-haspopup": "dialog" as const,
    "aria-controls": id,
    disabled: disabled || pending,
    onClick: () => { setReview(preview); setError(""); setTexts(null); setSendTexts(false); dialog.current?.showModal();
      const request = ++generation.current;
      if (preview.published) void previewTexts(preview.id).then(result => { if (generation.current === request) setTexts(result); }).catch(() => {}); },
  };
  const help = "Review who is affected before cancelling this Mass.";
  function confirm() {
    startTransition(async () => {
      const result = await cancelMass({ id: review.id, revision: review.revision, confirmation: "cancel", smsRevision: sendTexts ? texts?.revision : undefined });
      if (result.success) close();
      else setError(result.message);
    });
  }
  return <>
    <button {...trigger} type="button" className="quiet-button" data-tooltip={help}
      aria-label={`Cancel Mass: ${preview.name}, ${preview.when}`}>Cancel Mass</button>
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
          ? <p><strong>Assigned:</strong> {review.assignees.join(", ")}. {review.published ? "Scheduler will queue notices for linked households. Confirm urgent changes by direct contact." : "Contact them directly if needed."}</p>
          : <p>No one is assigned.</p>}
        {texts?.qualifies && <div>{texts.count > 0 && <label><input type="checkbox" checked={sendTexts} onChange={e => setSendTexts(e.target.checked)} />Send urgent text</label>}
          <p>{texts.body}</p><p>{texts.count} recipients · {texts.segments} estimated segments</p>
          {texts.calls.length > 0 && <p>Needs a call: {texts.calls.join(", ")}</p>}</div>}
        <p>Only this Mass will be cancelled. Saved assignments stay in the history. Unsaved changes to this Mass will be lost.</p>
      </div>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="dialog-actions">
        <button type="button" autoFocus className="quiet-button" disabled={pending} onClick={close}>Keep Mass</button>
        <button type="button" disabled={pending} aria-busy={pending} onClick={confirm}>{pending ? <><ButtonSpinner />Cancelling…</> : sendTexts ? "Cancel Mass and Send Texts" : "Cancel Mass"}</button>
      </div>
    </dialog>
  </>;
}
