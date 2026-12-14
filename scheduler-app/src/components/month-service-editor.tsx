"use client";

import { CancelMassButton } from "./cancel-mass-button";
import type { CancellationPreview } from "@/lib/mass-cancellation";
import { TextField } from "./text-field";
import { FormFeedback } from "./form-feedback";
import { inputPlaceholders } from "@/lib/input-placeholders";

import { useSaveFeedback } from "./save-feedback";

import { TimeField } from "./time-field";

import { inputLimits } from "@/lib/input-limits";

import { MassRowActions } from "./mass-row-actions";
import { DeleteMassControl, type DeleteMassTarget } from "./delete-mass-control";
import { NavigationIcon } from "./navigation-icon";
import { LoadingLink } from "./loading-link";
import { StaffingBadge } from "./staffing-badge";
import { massStaffing, type StaffingSlot } from "@/lib/mass-staffing";
import { useActionState, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { liturgicalColour } from "@/lib/liturgical-colour";
import { MassLiturgicalDetails } from "./mass-liturgical-details";
import { MonthlyServiceList } from "./monthly-service-list";
import { saveMonthEdits } from "@/app/actions";
import { useShortDates } from "./use-short-dates";
import { ServiceDateField, readableDate } from "@/components/service-date-field";
import type { TemplateChoice } from "@/components/service-form";

type EditableService = { id: string; name: string; date: string; time: string; templateId: string; liturgicalColor?: string | null; cottaStyle?: string | null; staffingSlots: StaffingSlot[]; hasAssignments: boolean; templateChoices?: string[]; cancellation?: CancellationPreview; deletion?: DeleteMassTarget };
const editableFields = ["name", "date", "time", "templateId"] as const;
const differs = (row: EditableService, baseline: EditableService) => editableFields.some((key) => row[key] !== baseline[key]);
export function MonthServiceEditor({ rotaId, initial, templates, min, max, published, deleteAction }: { rotaId: string; initial: EditableService[]; templates: TemplateChoice[]; min: string; max: string; published: boolean; deleteAction?: ReactNode }) {
  const formId = useId();
  const shortDates = useShortDates();
  const [rows, setRows] = useState(initial);
  const previousInitial = useRef(initial);
  useEffect(() => {
    if (previousInitial.current === initial) return;
    const baseline = previousInitial.current;
    // Include newly added Masses without discarding edits still being made in other rows.
    setRows((current) => initial.map((saved) => {
      const local = current.find((row) => row.id === saved.id), previous = baseline.find((row) => row.id === saved.id);
      if (!local || !previous || !differs(local, previous)) return saved;
      return { ...saved, name: local.name, date: local.date, time: local.time, templateId: saved.hasAssignments ? saved.templateId : local.templateId };
    }));
    previousInitial.current = initial;
  }, [initial]);
  const [state, action, pending] = useActionState(saveMonthEdits, { success: false, message: "" });
  const changes = rows.filter((row) => { const original = initial.find((item) => item.id === row.id); return original && differs(row, original); });
  const update = (id: string, patch: Partial<EditableService>) => setRows(rows.map((row) => row.id === id ? { ...row, ...patch } : row));
  const feedback = useSaveFeedback<HTMLDivElement>(state);
  return <div ref={feedback} className="month-services-editor"><form id={formId} action={action} className="monthly-builder"><input type="hidden" name="rotaId" value={rotaId} /><input type="hidden" name="changes" value={JSON.stringify(changes.map(({ id, name, date, time, templateId }) => ({ id, name, date, time, templateId })))} />
    {!rows.length && <p>No Masses have been added yet.</p>}
    <MonthlyServiceList weekDisclosure="all" rows={rows} rowKey={(row) => row.id} isDaily={(row) => ["daily-mass", "low-mass"].includes(templates.find((template) => template.id === row.templateId)?.key ?? "")} renderRow={(row) => <article className="month-service-row mass-colour-summary" key={row.id} data-service-id={row.id} data-liturgical-colour={liturgicalColour(row.liturgicalColor)?.key}>
      <StaffingBadge startsAt={row} serviceId={row.id} status={massStaffing(templates.find((template) => template.id === row.templateId)?.key, row.staffingSlots)} />
      <div className="month-service-date-field"><ServiceDateField value={row.date} min={min} max={max} compact weekday={shortDates ? "short" : "long"} onChange={(date) => update(row.id, { date })} /><MassLiturgicalDetails colour={row.liturgicalColor} cottaStyle={row.cottaStyle} compact /></div>
      <TimeField label="Mass time" form={formId} required value={row.time} onValueChange={(time) => update(row.id, { time })} />
      <TextField select label={"Mass form"} details={<>{row.hasAssignments && <span className="field-help">Form locked while servers are assigned.</span>}</>} required value={row.templateId} disabled={row.hasAssignments} onChange={(event) => update(row.id, { templateId: event.target.value })}>{templates.filter((template) => !row.templateChoices || (template.key && row.templateChoices.includes(template.key))).map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</TextField>
      <div className="month-service-name-field"><TextField label="Mass name" fieldClassName="month-service-name-field" placeholder={inputPlaceholders.massName} required maxLength={inputLimits.massName} value={row.name} onChange={(event) => update(row.id, { name: event.target.value })} /></div>
      <MassRowActions><div className="month-service-action-buttons">
        <LoadingLink href={`/admin/services/${row.id}`} className="quiet-button quiet-button-navy service-positions-link" aria-label={`Serving positions for ${row.name}, ${readableDate(row.date)}`} pendingLabel="Opening Mass…" help="Manage the serving positions for this Mass."><NavigationIcon name="people" /><span>Serving Positions</span></LoadingLink>
        {row.cancellation && <CancelMassButton preview={row.cancellation} disabled={pending} />}
        {row.deletion && <DeleteMassControl {...row.deletion} returnTo="rota"
          blockedReason={pending ? "Wait for saving to finish." : changes.length ? "Save or revert the rota edits before deleting a Mass." : undefined} />}
      </div></MassRowActions>
    </article>} />
    <FormFeedback result={state} />
    </form>
    <div className="month-save-bar">{deleteAction}<div className="month-save-status"><p>{changes.length ? `${changes.length} changed Mass${changes.length === 1 ? "" : "es"}` : "No unsaved changes"}</p>{published && <p className="month-publication-notice"><strong>This rota is published.</strong> Saved changes will be visible immediately.</p>}</div><button form={formId} disabled={pending || !changes.length} type="submit">{pending ? "Saving…" : "Save changes"}</button></div>
  </div>;
}
