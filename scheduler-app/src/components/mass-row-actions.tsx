import type { ReactNode } from "react";

export function MassRowActions({ children }: { children: ReactNode }) {
  return <div className="month-service-actions"><span className="month-service-action-label" aria-hidden="true">Actions</span>{children}</div>;
}
