"use client";

import { useEffect, useState } from "react";
import { PendingButtonContent } from "./pending-button-content";

const pendingLabel = "Reloading…";

export function ReloadPageButton({ className }: { className?: string }) {
  const [reloading, setReloading] = useState(false);
  useEffect(() => {
    if (!reloading) return;
    // Paint the pending feedback before starting a full document navigation.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => window.location.reload());
    });
    return () => cancelAnimationFrame(frame);
  }, [reloading]);

  return <>
    <button type="button" className={className} disabled={reloading} aria-busy={reloading} onClick={() => setReloading(true)}>
      <PendingButtonContent pending={reloading} pendingLabel={pendingLabel}>Reload Page</PendingButtonContent>
    </button>
    <span className="visually-hidden" role="status" aria-live="polite">{reloading ? pendingLabel : ""}</span>
  </>;
}
