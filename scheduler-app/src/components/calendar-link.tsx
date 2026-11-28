import type { ReactNode } from "react";
import { LoadingLink } from "./loading-link";

export function CalendarLink({ href, children, className, help }: { href: string; children: ReactNode; className?: string; help?: string }) {
  return <LoadingLink href={href} className={className} help={help} pendingLabel="Loading calendar…">{children}</LoadingLink>;
}
