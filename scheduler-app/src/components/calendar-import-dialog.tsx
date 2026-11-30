"use client";

import { TextField } from "./text-field";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { importCalendarFile } from "@/app/actions";
import { calendarUploadLimits } from "@/lib/calendar-upload-limits";
import { busyDialogProps } from "./dialog-behavior";
import { ButtonSpinner } from "./button-spinner";
import { DialogCloseButton } from "./dialog-close-button";
import { LoadingLink } from "./loading-link";
import { NavigationIcon } from "./navigation-icon";
import { ReloadPageButton } from "./reload-page-button";

const slowCheckNoticeMs = 15_000;

type ImportResult = Awaited<ReturnType<typeof importCalendarFile>>;

export function CalendarImportDialog() {
  const id = useId(), dialog = useRef<HTMLDialogElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [result, setResult] = useState<ImportResult | null>(null), [selected, setSelected] = useState(false);
  const [busy, startTransition] = useTransition();
  const [slowCheck, setSlowCheck] = useState(false);
  const checking = busy && !result?.success;
  useEffect(() => {
    setSlowCheck(false);
    if (!checking) return;
    const timer = window.setTimeout(() => setSlowCheck(true), slowCheckNoticeMs);
    return () => window.clearTimeout(timer);
  }, [checking]);
  // Retain the native file selection between review and confirmation; form actions would reset it.
  function submit(formData: FormData) {
    formData.set("intent", result?.success ? "import" : "preview");
    if (result?.success) formData.set("fingerprint", result.fingerprint);
    startTransition(async () => {
      try { setResult(await importCalendarFile(formData)); }
      catch { setResult({ success: false, completed: false, message: "The calendar could not be uploaded. Please try again.", fingerprint: "", massCount: 0, months: [] }); }
    });
  }
  return <>
    <button ref={trigger} type="button" className="quiet-button rota-tool-button" aria-haspopup="dialog" aria-controls={`${id}-dialog`} onClick={() => { form.current?.reset(); setResult(null); setSelected(false); dialog.current?.showModal(); }}><NavigationIcon name="upload" />Import Calendar</button>
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog calendar-import-dialog" aria-labelledby={`${id}-title`} {...busyDialogProps(busy)} onClose={() => trigger.current?.focus()}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>{result?.completed ? "Calendar Imported" : "Import Parish Calendar"}</h2><DialogCloseButton label="Close Import Calendar" disabled={busy} onClick={() => dialog.current?.close()} /></div>
      <p>{result?.completed ? `${result.massCount} Masses imported into ${result.months.length} unpublished ${result.months.length === 1 ? "rota" : "rotas"}.` : "Choose a calendar JSON file. Each month becomes its own unpublished rota."}</p>
      <form ref={form} onSubmit={(event) => { event.preventDefault(); submit(new FormData(event.currentTarget)); }} className="form">
        {!result?.completed && <TextField label={"Calendar File"} details={<><span id={`${id}-file-help`} className="field-help">JSON · Up to {calendarUploadLimits.sizeLabel}</span></>} type="file" name="calendar" accept=".json,application/json" required disabled={busy} aria-describedby={`${id}-file-help`} onChange={(event) => { setResult(null); setSelected(Boolean(event.target.files?.length)); }} />}
        {result?.success && <section aria-label="Monthly rotas" aria-live="polite">
          {!result.completed && <p><strong>{result.massCount} Masses · {result.months.length} monthly {result.months.length === 1 ? "rota" : "rotas"}</strong></p>}
          <ul className="calendar-import-months">{result.months.map((month) => <li key={month.name}>
            <span>{result.completed && month.id ? <LoadingLink href={`/admin/rota/${month.id}`} pendingLabel="Opening Rota…" onClick={() => dialog.current?.close()}>{month.name}</LoadingLink> : <strong>{month.name}</strong>}<span className="field-help">{month.massCount} {month.massCount === 1 ? "Mass" : "Masses"}</span></span>
            <span>{result.completed ? "Unpublished" : month.reimport ? "Replace Unassigned Import" : "New Rota"}</span>
          </li>)}</ul>
        </section>}
        {slowCheck && checking && <div className="calendar-import-recovery"><p role="status">This check is taking longer than expected. Reload the page and try again. Checking a file does not save calendar changes.</p><ReloadPageButton className="quiet-button" /></div>}
        {result?.message && <p className="form-error" role="alert">{result.message}</p>}
        {!result?.completed && <p className="field-help">Published rotas and assigned imported Masses cannot be replaced. All months are checked before any changes are saved.</p>}
        <div className="dialog-actions"><button type="button" className="quiet-button" disabled={busy} onClick={() => dialog.current?.close()}>{result?.completed ? "Close" : "Cancel"}</button>{!result?.completed && <button type="submit" disabled={busy || !selected} aria-busy={busy}>{busy ? <><ButtonSpinner />{result?.success ? "Importing…" : "Checking…"}</> : result?.success ? `Import ${result.months.length === 1 ? "Rota" : "Rotas"}` : "Review Calendar"}</button>}</div>
      </form>
    </dialog>
  </>;
}
