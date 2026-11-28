"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GuildPageLoading } from "./guild-page-loading";

type BeginLoading = (label: string) => () => void;
const PageLoadingContext = createContext<BeginLoading | null>(null);

export function PageLoadingProvider({ children }: { children: ReactNode }) {
  const sources = useRef(new Set<symbol>());
  const frame = useRef<number | null>(null);
  const [label, setLabel] = useState<string | null>(null);
  const begin = useCallback<BeginLoading>((message) => {
    const source = Symbol();
    sources.current.add(source);
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    // Preserve the original message and emblem DOM during the handoff to a route fallback.
    setLabel((current) => current ?? message);
    return () => {
      sources.current.delete(source);
      if (sources.current.size || frame.current !== null) return;
      // Keep the overlay through the destination content's first painted frame.
      frame.current = requestAnimationFrame(() => {
        frame.current = requestAnimationFrame(() => {
          frame.current = null;
          if (!sources.current.size) setLabel(null);
        });
      });
    };
  }, []);
  useLayoutEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);
  return <PageLoadingContext.Provider value={begin}>{children}{label !== null && <GuildPageLoading label={label} overlay />}</PageLoadingContext.Provider>;
}

export function usePageLoading() {
  const begin = useContext(PageLoadingContext);
  if (!begin) throw new Error("Page loading feedback requires PageLoadingProvider.");
  return begin;
}
