"use client";

import { createContext, useActionState, useCallback, useContext, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { extendedTorchbearerCount } from "../../prisma/staffing-rules";
import { previewMassChangeTexts } from "@/app/admin/notices/actions";
import { saveMassPage } from "@/app/actions";
import { cottaStyleOption } from "@/lib/mass-appearance-options";
import { liturgicalColour } from "@/lib/liturgical-colour";
import { MassAppearanceFields } from "./mass-appearance-fields";
import { PendingButtonContent } from "./pending-button-content";
import { useSaveFeedback } from "./save-feedback";
import { submitControlledForm } from "./controlled-form";
import { DialogCloseButton } from "./dialog-close-button";
import { afterDialogExit, busyDialogProps } from "./dialog-behavior";
import { LoadingLink } from "./loading-link";

type MassNavigation = { href: string; help: string };

export type MassDetailsDraft = { location: string; name: string; date: string; time: string; templateId: string };
type AssignmentDraft = { slotId: string; profileId: string | null; expectedProfileId: string | null; movedFrom?: string };
export type PairDraft = { expectedCount: string; targetCount: string; extraAssignments: { id: string; profileId: string }[]; removedSlots: string[] };
type EditorState = {
  editable: boolean;
  pending: boolean;
  dirty: boolean;
  details: MassDetailsDraft;
  stageDetails: (details: MassDetailsDraft) => void;
  pair?: PairDraft;
  stagePair: (pair?: PairDraft) => void;
  profileAt: (slotId: string) => string | null;
  stageAssignment: (slotId: string, profileId: string | null) => void;
};

const EditorContext = createContext<EditorState | null>(null);

export function useMassPageEditor() {
  const editor = useContext(EditorContext);
  if (!editor) throw new Error("Mass editor controls require a MassPageEditor.");
  return editor;
}

export function MassPageEditor({ serviceId, editable, initialDetails, liturgicalColor, cottaStyle, savedProfiles, heading, children, previous, next }: {
  serviceId: string;
  editable: boolean;
  initialDetails: MassDetailsDraft;
  liturgicalColor: string | null;
  cottaStyle: string | null;
  savedProfiles: Record<string, string>;
  children: ReactNode;
  heading: ReactNode;
  previous?: MassNavigation;
  next?: MassNavigation;
}) {
  const router = useRouter();
  const initialColour = liturgicalColour(liturgicalColor)?.key ?? "";
  const initialCotta = cottaStyleOption(cottaStyle)?.value ?? "";
  const [colour, setColour] = useState<string>();
  const [cotta, setCotta] = useState<string>();
  const [details, setDetails] = useState<MassDetailsDraft>();
  const [texts, setTexts] = useState<Awaited<ReturnType<typeof previewMassChangeTexts>>>(null);
  const [smsRevision, setSmsRevision] = useState<string>();
  useEffect(() => {
    let current = true;
    setSmsRevision(undefined);
    setTexts(null);
    if (details) void previewMassChangeTexts(serviceId, details.date, details.time, details.location).then(result => {
      if (current) setTexts(result);
    }).catch(() => {});
    return () => { current = false; };
  }, [details, serviceId]);

  const [pair, setPair] = useState<PairDraft>();
  const [assignments, setAssignments] = useState<Record<string, AssignmentDraft>>({});
  const [state, action, pending] = useActionState(saveMassPage, { success: false, message: "" });
  const [discardedResult, setDiscardedResult] = useState<typeof state>();
  const [pendingNavigation, setPendingNavigation] = useState<string>();
  const footer = useSaveFeedback<HTMLFormElement>(state);
  const footerControls = useRef<HTMLDivElement>(null);
  const discardDialog = useRef<HTMLDialogElement>(null);
  const discardId = useId();

  const clearDrafts = useCallback(() => {
    setAssignments({});
    setPair(undefined);
    setDetails(undefined);
    setColour(undefined);
    setCotta(undefined);
  }, []);

  useEffect(() => {
    if (state.success) clearDrafts();
  }, [state, clearDrafts]);

  useEffect(() => {
    const bar = footer.current;
    if (!bar) return;
    const root = document.documentElement;
    const property = "--mass-save-bar-height";
    const measure = () => root.style.setProperty(property, `${bar.offsetHeight}px`);
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(bar, { box: "border-box" });
    return () => {
      observer.disconnect();
      root.style.removeProperty(property);
    };
  }, [editable, footer]);

  const appearance = colour !== undefined || cotta !== undefined
    ? { liturgicalColor: colour ?? initialColour, cottaStyle: cotta ?? initialCotta }
    : undefined;
  const activeAssignments = Object.values(assignments).filter(({ slotId }) =>
    (!slotId.startsWith("new-torchbearer-") || pair?.targetCount === String(extendedTorchbearerCount)) &&
    !pair?.removedSlots.includes(slotId)
  );
  const dirty = Boolean(details || pair || appearance || activeAssignments.length);

  useEffect(() => {
    if (!dirty || pending) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, pending]);

  function profileAt(slotId: string, drafts = assignments) {
    return drafts[slotId] ? drafts[slotId].profileId : savedProfiles[slotId] ?? null;
  }

  function writeAssignment(drafts: Record<string, AssignmentDraft>, slotId: string, profileId: string | null, movedFrom?: string) {
    const expectedProfileId = drafts[slotId] ? drafts[slotId].expectedProfileId : savedProfiles[slotId] ?? null;
    if (expectedProfileId === profileId) delete drafts[slotId];
    else drafts[slotId] = { slotId, profileId, expectedProfileId, movedFrom };
  }

  function stageAssignment(slotId: string, profileId: string | null) {
    setAssignments((current) => {
      const next = { ...current };
      const source = profileId ? Object.keys({ ...savedProfiles, ...current })
        .find((id) => id !== slotId && profileAt(id, current) === profileId) : undefined;
      if (source) writeAssignment(next, source, null);
      const movedFrom = source?.startsWith("new-torchbearer-") ? current[source].movedFrom : source;
      writeAssignment(next, slotId, profileId, movedFrom);
      return next;
    });
  }

  function stagePair(nextPair?: PairDraft) {
    if (!nextPair && pair?.targetCount === String(extendedTorchbearerCount)) {
      setAssignments((current) => {
        const next = { ...current };
        for (const { slotId, profileId, movedFrom } of Object.values(current)) {
          if (!slotId.startsWith("new-torchbearer-")) continue;
          // Undoing an unsaved pair addition puts a moved server back if their old position is still vacant.
          if (profileId && movedFrom && !profileAt(movedFrom, next)) writeAssignment(next, movedFrom, profileId);
          delete next[slotId];
        }
        return next;
      });
    }
    setPair(nextPair);
  }

  function discardChanges() {
    const dialog = discardDialog.current;
    if (pending || !dialog?.open) return;
    dialog.close();
    const destination = pendingNavigation;
    setPendingNavigation(undefined);
    clearDrafts();
    setDiscardedResult(state);
    afterDialogExit(dialog, () => footerControls.current?.focus({ preventScroll: true }));
    if (destination) router.push(destination);
  }

  function handleNavigation(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (!dirty || pending) return;
    event.preventDefault();
    setPendingNavigation(href);
    discardDialog.current?.showModal();
  }

  const result = discardedResult === state ? undefined : state;

  return <EditorContext.Provider value={{
    editable, pending, dirty, details: details ?? initialDetails,
    stageDetails: (next) => setDetails(Object.keys(initialDetails).every((key) => {
      const field = key as keyof MassDetailsDraft;
      return next[field] === initialDetails[field];
    }) ? undefined : next),
    pair, stagePair,
    profileAt,
    stageAssignment,
  }}>
    <div className="mass-overview">
      {heading}
      <section className="card mass-liturgical-editor" aria-labelledby="mass-liturgical-title">
        <h2 id="mass-liturgical-title">Liturgical details</h2>
        <div className="form">
          <fieldset className="form-fields-two" disabled={pending || !editable}>
            <MassAppearanceFields colour={colour ?? initialColour} cottaStyle={cotta ?? initialCotta}
              onColourChange={(value) => setColour(value === initialColour ? undefined : value)}
              onCottaChange={(value) => setCotta(value === initialCotta ? undefined : value)} />
          </fieldset>
        </div>
      </section>
    </div>
    {children}
    {editable && <form ref={footer} className="month-save-bar mass-save-bar" method="post" onSubmit={(event) => submitControlledForm(event, action, !dirty || pending)}>
      <div className="mass-save-inner">
        <input type="hidden" name="changes" value={JSON.stringify({
          serviceId, details, pair, appearance, smsRevision,
          assignments: activeAssignments.map(({ slotId, profileId, expectedProfileId }) => ({ slotId, profileId, expectedProfileId })),
        })} />
        <div ref={footerControls} tabIndex={-1} role="group" aria-label="Mass changes" className="mass-save-controls">
          <div className="mass-save-status">
            {result?.message && (!result.success || !dirty) && <p className={result.success ? undefined : "form-error"} role={result.success ? "status" : "alert"}>{result.message}</p>}
            {dirty && <p>Unsaved changes</p>}
            {dirty && texts?.qualifies && <div><p>{texts.body}</p><p>{texts.count} recipients · {texts.segments} estimated segments</p>
              {texts.calls.length > 0 && <p>Needs a call: {texts.calls.join(", ")}</p>}
              {texts.count > 0 && <label><input type="checkbox" checked={smsRevision === texts.revision} onChange={e => setSmsRevision(e.target.checked ? texts.revision : undefined)} />Send urgent text</label>}</div>}
          </div>
          <p className="visually-hidden" role="status">{!dirty && discardedResult === state ? "Changes discarded." : ""}</p>
          <div className="mass-save-actions">
            {(previous || next) && <nav className="mass-save-navigation" aria-label="Mass navigation">
              {previous && <LoadingLink href={previous.href} pendingLabel="Opening…" help={previous.help} onClick={(event) => handleNavigation(event, previous.href)}>← Previous Mass</LoadingLink>}
              {next && <LoadingLink href={next.href} pendingLabel="Opening…" help={next.help} onClick={(event) => handleNavigation(event, next.href)}>Next Mass →</LoadingLink>}
            </nav>}
            <button type="button" className="quiet-button quiet-button-navy" disabled={!dirty || pending}
              aria-haspopup="dialog" aria-controls={discardId} onClick={() => discardDialog.current?.showModal()}>Discard Changes</button>
            <button type="submit" disabled={!dirty || pending} aria-busy={pending}><PendingButtonContent pending={pending} pendingLabel="Saving…">Save</PendingButtonContent></button>
          </div>
        </div>
      </div>
    </form>}
    {editable && <dialog ref={discardDialog} id={discardId} className="app-dialog"
      aria-labelledby={`${discardId}-title`} aria-describedby={`${discardId}-description`} {...busyDialogProps(pending)}>
      <div className="dialog-heading">
        <h2 id={`${discardId}-title`}>Discard Unsaved Changes?</h2>
        <DialogCloseButton disabled={pending} onClick={() => discardDialog.current?.close()} />
      </div>
      <p id={`${discardId}-description`}>This will restore the last saved assignments and Mass details.</p>
      <div className="dialog-actions">
        <button type="button" className="quiet-button" autoFocus disabled={pending} onClick={() => discardDialog.current?.close()}>Keep Editing</button>
        <button type="button" disabled={pending} onClick={discardChanges}>Discard Changes</button>
      </div>
    </dialog>}
  </EditorContext.Provider>;

}
