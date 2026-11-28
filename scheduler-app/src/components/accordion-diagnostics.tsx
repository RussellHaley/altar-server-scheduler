"use client";

import { useEffect } from "react";

// Development-only, opt-in diagnostics: append ?debugAccordions=1 to the page URL.
export function AccordionDiagnostics() {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("debugAccordions") !== "1") return;
    const cleanups = new Set<() => void>();
    const click = (event: MouseEvent) => {
      const summary = (event.target as Element).closest<HTMLElement>("summary.accordion-summary");
      const icon = summary?.querySelector<HTMLElement>(".accordion-indicator");
      const details = summary?.parentElement as HTMLDetailsElement | undefined;
      if (!summary || !icon || !details) return;
      const start = performance.now();
      const frames: { ms: number; angle: number; connected: boolean }[] = [];
      const events: { event: string; ms: number; elapsed: number }[] = [];
      const style = getComputedStyle(icon);
      const context = { label: summary.textContent?.trim(), route: window.location.pathname, opening: !details.open, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches, duration: style.transitionDuration, easing: style.transitionTimingFunction };
      console.info("[Guild accordion] click", context);
      const record = (transition: TransitionEvent) => { if (transition.target === icon) events.push({ event: transition.type, ms: Math.round(performance.now() - start), elapsed: transition.elapsedTime }); };
      const names = ["transitionrun", "transitionstart", "transitionend", "transitioncancel"] as const;
      names.forEach((name) => icon.addEventListener(name, record));
      let frame = 0;
      const cleanup = () => { cancelAnimationFrame(frame); names.forEach((name) => icon.removeEventListener(name, record)); cleanups.delete(cleanup); };
      cleanups.add(cleanup);
      const sample = () => {
        const matrix = new DOMMatrixReadOnly(getComputedStyle(icon).transform);
        frames.push({ ms: Math.round(performance.now() - start), angle: Math.round(Math.atan2(matrix.b, matrix.a) * 180 / Math.PI * 10) / 10, connected: icon.isConnected });
        if (performance.now() - start < 450) frame = requestAnimationFrame(sample);
        else {
          cleanup();
          console.groupCollapsed(`[Guild accordion] ${context.opening ? "Open" : "Close"}: ${context.label}`);
          console.info(context); console.table(events); console.table(frames); console.groupEnd();
          window.dispatchEvent(new CustomEvent("guild:accordion-diagnostics", { detail: { ...context, events, frames } }));
        }
      };
      frame = requestAnimationFrame(sample);
    };
    document.addEventListener("click", click, true);
    console.info("[Guild accordion] diagnostics enabled", { reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches });
    return () => { document.removeEventListener("click", click, true); cleanups.forEach((cleanup) => cleanup()); };
  }, []);
  return null;
}
