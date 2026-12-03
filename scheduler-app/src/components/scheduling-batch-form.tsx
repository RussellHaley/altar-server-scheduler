"use client";

import { useState, type ReactNode } from "react";
import { ButtonSpinner } from "./button-spinner";

export function SchedulingBatchForm({ id, fingerprint, status, canApply, children }: {
  id: string; fingerprint: string; status: string; canApply: boolean; children?: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  return <form method="post" action={`/admin/scheduling-batches/${encodeURIComponent(id)}/review`} className="form" onSubmit={(event) => {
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
  </form>;
}
