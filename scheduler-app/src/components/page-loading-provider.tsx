"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GuildPageLoading } from "./guild-page-loading";

type BeginLoading = (label: string, href?: string) => () => void;
const PageLoadingContext = createContext<BeginLoading | null>(null);

export function PageLoadingProvider({ children }: { children: ReactNode }) {
  const sources = useRef(new Set<symbol>());
  const frame = useRef<number | null>(null);
  const [loading, setLoading] = useState<{ label: string; href?: string } | null>(null);
  const [showRecovery, setShowRecovery] = useState(false);
  const isLoading = loading !== null;
  useEffect(() => {
    setShowRecovery(false);
    if (!isLoading) return;
    const timeout = window.setTimeout(() => setShowRecovery(true), 8000);
    return () => window.clearTimeout(timeout);
  }, [isLoading]);
  const begin = useCallback<BeginLoading>((message, href) => {
    const source = Symbol();
    sources.current.add(source);
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    // Preserve the original message and emblem DOM during the handoff to a route fallback.
    setLoading(current => current ? (href && href !== current.href ? { ...current, href } : current) : { label: message, href });
    return () => {
      sources.current.delete(source);
      if (sources.current.size || frame.current !== null) return;
      // Keep the overlay through the destination content's first painted frame.
      frame.current = requestAnimationFrame(() => {
        frame.current = requestAnimationFrame(() => {
          frame.current = null;
          if (!sources.current.size) setLoading(null);
        });
      });
    };
  }, []);
  useLayoutEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);
  return <PageLoadingContext.Provider value={begin}>{children}{loading && <GuildPageLoading label={loading.label} overlay onReload={showRecovery ? () => {
    if (loading.href) window.location.assign(loading.href);
    else window.location.reload();
  } : undefined} />}</PageLoadingContext.Provider>;
}

export function usePageLoading() {
  const begin = useContext(PageLoadingContext);
  if (!begin) throw new Error("Page loading feedback requires PageLoadingProvider.");
  return begin;
}
