"use client";

import { useEffect, useState } from "react";
import { ButtonSpinner } from "./button-spinner";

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
      <span className="reload-page-button-content">
        <span className="reload-page-button-size" aria-hidden="true"><ButtonSpinner />{pendingLabel}</span>
        <span>{reloading ? <><ButtonSpinner />{pendingLabel}</> : "Reload Page"}</span>
      </span>
    </button>
    <span className="visually-hidden" role="status" aria-live="polite">{reloading ? pendingLabel : ""}</span>
  </>;
}
