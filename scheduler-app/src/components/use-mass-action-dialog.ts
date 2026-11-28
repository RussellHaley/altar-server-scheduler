"use client";

import { afterDialogExit } from "./dialog-behavior";
import { useCallback, useEffect, useRef, useState } from "react";

// Mass actions share loading, stale-request protection and focus restoration when a badge disappears after saving.
export function useMassActionDialog<T>(attribute: "data-volunteer-service" | "data-withdraw-service", loader: (serviceId: string) => Promise<T>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const fallback = useRef<HTMLElement | null>(null);
  const request = useRef(0);
  const [serviceId, setServiceId] = useState("");
  const [options, setOptions] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const load = useCallback(async (service: string) => {
    const token = ++request.current;
    setOptions(null); setError(""); setVersion((value) => value + 1);
    try { const data = await loader(service); if (token === request.current) setOptions(data); }
    catch { if (token === request.current) setError("The Mass details could not be loaded. Please try again."); }
  }, [loader]);
  useEffect(() => {
    function click(event: MouseEvent) {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>(`button[${attribute}]`) : null;
      if (!button) return;
      event.preventDefault(); trigger.current = button;
      fallback.current = button.closest("[data-service-id], .mass-shortage-entry")?.querySelector<HTMLElement>("a") ?? null;
      const service = button.getAttribute(attribute)!;
      setServiceId(service); dialog.current?.showModal(); void load(service);
    }
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, [attribute, load]);
  const close = useCallback(() => { if (!busy) dialog.current?.close(); }, [busy]);
  function onClose() {
    // A queued close event can arrive after the user has already reopened the dialog.
    if (dialog.current?.open) return;
    request.current++; afterDialogExit(dialog.current, () => setOptions(null));
    (trigger.current?.isConnected ? trigger.current : fallback.current)?.focus();
  }
  return { dialog, serviceId, options, error, busy, setBusy, version, load, close, onClose };
}
