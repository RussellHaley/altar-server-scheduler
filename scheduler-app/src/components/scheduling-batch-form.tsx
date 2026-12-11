"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ButtonSpinner } from "./button-spinner";
import { DialogCloseButton } from "./dialog-close-button";
import { busyDialogProps } from "./dialog-behavior";

export function SchedulingBatchForm({ id, fingerprint, status, canApply, canReject, children }: {
  id: string; fingerprint: string; status: string; canApply: boolean; canReject: boolean; children?: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const rejectDialog = useRef<HTMLDialogElement>(null);
  const rejectFormId = useId();
  return <div className="scheduling-batch-actions">
    <form method="post" action={`/admin/scheduling-batches/${encodeURIComponent(id)}/review`} className="form" onSubmit={(event) => {
      if (pending) event.preventDefault();
      else setPending(true);
    }}>
      <input type="hidden" name="fingerprint" value={fingerprint} />
      {children}
      <div className="form-actions">
        {pending && <span role="status"><ButtonSpinner /> Saving…</span>}
        {children ? <button name="intent" value="details" aria-disabled={pending}>Update Preview</button>
          : canApply && status === "APPROVED" ? <>
            <button className="quiet-button" name="intent" value="withdraw" aria-disabled={pending}>Withdraw Approval</button>
            <button name="intent" value="apply" aria-disabled={pending}>Apply Batch</button>
          </> : canApply && <button name="intent" value="approve" aria-disabled={pending}>Approve Batch</button>}
      </div>
    </form>
    {canReject && <>
      <form id={rejectFormId} method="post" action={`/admin/scheduling-batches/${encodeURIComponent(id)}/review`} className="scheduling-batch-reject-form" onSubmit={(event) => {
        if (pending) event.preventDefault();
        else setPending(true);
      }}>
        <input type="hidden" name="intent" value="reject" />
        <input type="hidden" name="fingerprint" value={fingerprint} />
        <button type="button" className="quiet-button" disabled={pending} onClick={() => rejectDialog.current?.showModal()}>Reject and cancel batch</button>
      </form>
      <dialog ref={rejectDialog} className="app-dialog" aria-labelledby={`${rejectFormId}-title`} {...busyDialogProps(pending)}>
        <div className="dialog-heading"><h2 id={`${rejectFormId}-title`}>Reject this scheduling batch?</h2>
          <DialogCloseButton disabled={pending} onClick={() => rejectDialog.current?.close()} />
        </div>
        <p>It will not change the schedule, and it cannot be approved or applied later. Create a new preview if you want to propose these changes again.</p>
        <div className="dialog-actions">
          <button type="button" className="quiet-button" autoFocus disabled={pending} onClick={() => rejectDialog.current?.close()}>Keep for review</button>
          <button type="submit" form={rejectFormId} disabled={pending}>{pending ? "Rejecting…" : "Reject batch"}</button>
        </div>
      </dialog>
    </>}
  </div>;
}
