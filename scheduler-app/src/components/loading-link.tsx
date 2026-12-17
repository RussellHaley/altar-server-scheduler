"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { NavigationLoadingFeedback } from "./navigation-loading-feedback";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps, ReactNode } from "react";

function LoadingLinkContent({ children, href, pendingLabel, keepContentWhilePending }: { children: ReactNode; href: string; pendingLabel: string; keepContentWhilePending: boolean }) {
  const { pending } = useLinkStatus();
  return <span className="loading-link-content" data-pending={pending}>
    {pending && keepContentWhilePending ? <>{children}<span className="visually-hidden" role="status"><NavigationLoadingFeedback label={pendingLabel} href={href} />{pendingLabel}</span></> : pending ? <span className="loading-link-pending" role="status" aria-live="polite"><NavigationLoadingFeedback label={pendingLabel} href={href} /><ButtonSpinner />{pendingLabel}</span> : children}
  </span>;
}

// Navigation retains native link behavior while exposing the route's pending state.
export function LoadingLink({ href, children, pendingLabel = "Loading…", help, ariaCurrent, keepContentWhilePending = false, ...props }: Omit<ComponentProps<typeof Link>, "href" | "children"> & {
  href: string; children: ReactNode; pendingLabel?: string; help?: string; ariaCurrent?: "true"; keepContentWhilePending?: boolean;
}) {
  return <Link {...props} href={href} aria-current={ariaCurrent ?? props["aria-current"]} data-tooltip={help}><LoadingLinkContent href={href} pendingLabel={pendingLabel} keepContentWhilePending={keepContentWhilePending}>{children}</LoadingLinkContent></Link>;
}
