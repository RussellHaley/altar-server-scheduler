import type { ReactNode } from "react";
import { ButtonSpinner } from "./button-spinner";

// Reserve the larger label before a request so pending feedback cannot move adjacent controls.
export function PendingButtonContent({ pending, pendingLabel, children }: { pending: boolean; pendingLabel: string; children: ReactNode }) {
  return <span className="pending-button-content">
    <span className="pending-button-size" aria-hidden="true"><ButtonSpinner />{pendingLabel}</span>
    <span>{pending ? <><ButtonSpinner />{pendingLabel}</> : children}</span>
  </span>;
}
