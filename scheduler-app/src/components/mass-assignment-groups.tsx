"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Checkbox } from "./checkbox";
import { extendedTorchbearerCount, standardTorchbearerCount, torchbearerPairSize } from "../../prisma/staffing-rules";
import { AccordionSummary } from "./accordion-summary";
import { DialogCloseButton } from "./dialog-close-button";
import { busyDialogProps } from "./dialog-behavior";
import { PositionAssignmentField, type MassPosition } from "./position-assignment-form";
import { useMassPageEditor } from "./mass-page-editor";

export function MassAssignmentGroups({ team, torchbearers, additional, clergy, bishopDuties, additionalCount, clergyCount, heading, summary, notice }: {
  team: MassPosition[];
  torchbearers: (MassPosition & { slotNumber: number; assignmentId?: string })[];
  additional: MassPosition[];
  clergy: MassPosition[];
  bishopDuties: boolean;
  additionalCount: number;
  clergyCount: number;
  heading: ReactNode;
  summary: ReactNode;
  notice?: ReactNode;
}) {
  const editor = useMassPageEditor();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const filter = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [vacanciesOnly, setVacanciesOnly] = useState(false);
  const count = torchbearers.length;
  const firstTorchbearer = torchbearers[0];
  const extras = torchbearers.filter(({ slotNumber }) => slotNumber > standardTorchbearerCount);
  const hidden = editor.pair?.removedSlots ?? [];
  const torchPositions = [...torchbearers.filter(({ slotId }) => !hidden.includes(slotId))];
  if (firstTorchbearer && editor.pair?.targetCount === String(extendedTorchbearerCount)) {
    for (let offset = 1; offset <= torchbearerPairSize; offset++) {
      const slotNumber = standardTorchbearerCount + offset;
      torchPositions.push({
        slotNumber,
        slotId: `new-torchbearer-${slotNumber}`,
        positionName: `Torchbearer ${slotNumber}`,
        qualificationsHref: firstTorchbearer.qualificationsHref,
        servers: firstTorchbearer.servers,
      });
    }
  }
  const positions = [...team, ...torchPositions, ...additional, ...clergy];
  const vacancies = positions.filter(({ slotId }) => !editor.profileAt(slotId));
  const vacantIds = new Set(vacancies.map(({ slotId }) => slotId));
  const visible = <T extends MassPosition,>(items: T[]) => vacanciesOnly ? items.filter(({ slotId }) => vacantIds.has(slotId)) : items;
  const visibleTeam = visible(team);
  const visibleTorchbearers = visible(torchPositions);
  const visibleAdditional = visible(additional);
  const visibleClergy = visible(clergy);
  function focusAfterFillingVacancy() {
    requestAnimationFrame(() => {
      const next = Array.from(results.current?.querySelectorAll<HTMLSelectElement>("select:not(:disabled)") ?? [])
        .find((select) => select.getClientRects().length > 0);
      (next ?? filter.current)?.focus();
    });
  }
  const renderGroup = (items: MassPosition[], label: string) =>
    <div className="mass-position-grid" role="list" aria-label={label}>
      {items.map((position) => <PositionAssignmentField key={position.slotId} position={position} positions={positions}
        onVacancyFilled={vacanciesOnly ? focusAfterFillingVacancy : undefined} />)}
    </div>;

  function stagePair(targetCount: number) {
    editor.stagePair({
      expectedCount: String(count), targetCount: String(targetCount),
      removedSlots: targetCount === standardTorchbearerCount ? extras.map(({ slotId }) => slotId) : [],
      extraAssignments: extras.flatMap(({ assignmentId, assignedProfileId }) =>
        assignmentId && assignedProfileId ? [{ id: assignmentId, profileId: assignedProfileId }] : []),
    });
  }

  return <>
    <header className="mass-section-heading">
      {heading}
      <div className="mass-roster-tools">
        {positions.length > 0 && <label className="mass-vacancy-filter">
          <Checkbox ref={filter} checked={vacanciesOnly} aria-controls={`${id}-positions`}
            onChange={(event) => setVacanciesOnly(event.currentTarget.checked)} />
          Show vacancies only
        </label>}
        {summary}
      </div>
    </header>
    {notice}
    <div ref={results} id={`${id}-positions`}>
      <p role="status" className={vacanciesOnly && vacancies.length === 0 ? "mass-vacancy-empty" : "visually-hidden"}>
        {vacanciesOnly && (vacancies.length === 0 ? "No vacant positions." : `${vacancies.length} vacant position${vacancies.length === 1 ? "" : "s"} shown.`)}
      </p>
      {visibleTeam.length > 0 && renderGroup(visibleTeam, "Main serving team")}
      <div className="mass-special-duties">
        {visibleTorchbearers.length > 0 && <section className="mass-position-group mass-torchbearer-group" aria-labelledby={`${id}-torchbearers`}>
          <header className="torchbearer-pair-heading">
            <h3 id={`${id}-torchbearers`}>Torchbearers</h3>
            {editor.editable && (editor.pair
              ? <button type="button" className="quiet-button" disabled={editor.pending} onClick={() => editor.stagePair()}>Undo Pair Change</button>
              : count === standardTorchbearerCount
                ? <button type="button" className="quiet-button" disabled={editor.pending} onClick={() => stagePair(extendedTorchbearerCount)}>Add Two Torchbearers</button>
                : count === extendedTorchbearerCount
                  ? <button type="button" className="quiet-button" disabled={editor.pending} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>Remove Extra Pair</button>
                  : <p className="field-help">Torchbearer positions need review.</p>)}
          </header>
          {renderGroup(visibleTorchbearers, "Torchbearer positions")}
          <dialog ref={dialog} className="app-dialog" aria-labelledby={`${id}-remove-title`} {...busyDialogProps(editor.pending)}>
            <div className="dialog-heading"><h2 id={`${id}-remove-title`}>Remove Extra Torchbearer Pair?</h2>
              <DialogCloseButton disabled={editor.pending} onClick={() => dialog.current?.close()} />
            </div>
            <p>Saving this change removes Torchbearers 3 and 4 and clears their assignments.</p>
            {extras.some(({ assignedProfileName }) => assignedProfileName) && <ul>
              {extras.flatMap(({ slotId, positionName, assignedProfileName }) =>
                assignedProfileName ? [<li key={slotId}>{positionName} · {assignedProfileName}</li>] : [])}
            </ul>}
            <div className="dialog-actions">
              <button type="button" className="quiet-button" autoFocus onClick={() => dialog.current?.close()}>Cancel</button>
              <button type="button" onClick={() => { dialog.current?.close(); stagePair(standardTorchbearerCount); }}>Remove Pair</button>
            </div>
          </dialog>
        </section>}
        {visibleAdditional.length > 0 && <section className="mass-position-group mass-bishop-group" aria-labelledby={`${id}-additional`}>
          <header className="torchbearer-pair-heading"><h3 id={`${id}-additional`}>{bishopDuties ? "Bishop’s duties" : "Additional duties"}</h3>
            <span className="field-help">{additionalCount} of {additional.length} assigned</span>
          </header>
          {renderGroup(visibleAdditional, "Additional serving positions")}
        </section>}
      </div>
      {visibleClergy.length > 0 && <details className="mass-position-group clergy-positions" open>
        <AccordionSummary detail={<span className="field-help">{clergyCount} of {clergy.length} assigned</span>}>Clergy</AccordionSummary>
        {renderGroup(visibleClergy, "Clergy positions")}
      </details>}
    </div>
  </>;
}
