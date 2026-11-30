import type { ReactNode } from "react";

// Reference material opens separately so serving details and unsaved edits remain available.
export function ExternalResourceLink({ href, children, className, help, label }: { href: string; children: ReactNode; className?: string; help?: string; label?: string }) {
  return <a href={href} className={className} aria-label={label ? `${label} (opens in a new tab)` : undefined} target="_blank" rel="noopener noreferrer" data-tooltip={help ?? "Open resource in a new tab"}>{children}<span className="visually-hidden"> (opens in a new tab)</span></a>;
}
