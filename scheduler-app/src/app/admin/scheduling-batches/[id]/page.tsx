import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { AccordionSummary } from "@/components/accordion-summary";
import { SchedulingBatchForm } from "@/components/scheduling-batch-form";
import { mcpConfiguration } from "@/lib/mcp/auth";
import { getReview, BatchError } from "@/lib/mcp/batches";
import { prisma } from "@/lib/prisma";
import { massDate, massTime } from "@/lib/parish-time";
import { formatTimeInput } from "@/lib/time-input";
import type { Column, Issue, Row } from "@/lib/mcp/plan-types";
import styles from "./batch-review.module.css";

const titles: Record<string, string> = {
  servers: "Server roster changes", ordo: "Ordo calendar import", rota: "Rota assignment import",
  fill: "Proposed serving assignments", assignment: "Assignment changes", absence: "Temporary unavailability",
  deactivate: "Server deactivation", mass: "Mass changes", publish: "Publish rota",
};
const fields: Record<string, string> = {
  affected: "Affected servers", newDate: "New date", newTime: "New time",
  servingPositions: "Assignments", affectedMasses: "Affected Masses", roleCode: "Role code",
  rotaState: "Rota status", cottaStyle: "Cotta", form: "Mass form", templateKey: "Mass form",
};
const privateColumns = /(^id$|Id$|^startsAt$|^rowId$)/;
const calendarDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "UTC", weekday: "long", year: "numeric", month: "long", day: "numeric",
});
const dateColumns = new Set(["date", "newDate", "from", "to"]);
const timeColumns = new Set(["time", "newTime"]);
const headingColumns = new Set(["name", "mass", "action", "date", "time"]);

function displayValue(key: string, value: Column) {
  if (typeof value !== "string") return value === true ? "Yes" : String(value);
  if (dateColumns.has(key) && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(value);
    if (Number.isFinite(date.getTime())) return calendarDate.format(date);
  }
  if (timeColumns.has(key) && /^\d{2}:\d{2}$/.test(value)) return formatTimeInput(value);
  return value;
}

function massWhen(row: Row) {
  if (typeof row.startsAt === "string") {
    const startsAt = new Date(row.startsAt);
    if (Number.isFinite(startsAt.getTime())) return `${massDate(startsAt)} at ${massTime(startsAt)}`;
  }
  return [
    typeof row.date === "string" && displayValue("date", row.date),
    typeof row.time === "string" && displayValue("time", row.time),
  ].filter(Boolean).join(" at ");
}

function ReviewRowList({ rows, assignments, unchanged = false }: { rows: Row[]; assignments: boolean; unchanged?: boolean }) {
  if (assignments) {
    const masses = new Map<string | number, Row[]>();
    for (const [index, row] of rows.entries()) {
      const key = typeof row.massId === "string" ? row.massId : index;
      const mass = masses.get(key);
      if (mass) mass.push(row);
      else masses.set(key, [row]);
    }
    return <ul className={styles.rows}>
      {[...masses].sort(([, [a]], [, [b]]) => String(a.startsAt ?? a.date ?? "").localeCompare(String(b.startsAt ?? b.date ?? "")))
        .map(([key, [mass, ...more]]) => <li className={styles.row} key={key}>
        <h3>{mass.mass ?? "Mass"}</h3>
        <p className={styles.when}>{massWhen(mass)}</p>
        <ul className={styles.assignments}>
          {[mass, ...more].map((row, index) => <li key={typeof row.slotId === "string" ? row.slotId : index}>
            <strong>{row.role} {row.position}</strong>
            <span>{row.previous ?? "Unassigned"}{!unchanged && <> <span aria-label="changes to">→</span> {row.next ?? "Unassigned"}</>}</span>
            {!unchanged && typeof row.closesUndo === "number" && row.closesUndo > 0 && <small>Closes {row.closesUndo} withdrawal undo {row.closesUndo === 1 ? "record" : "records"}</small>}
          </li>)}
        </ul>
      </li>)}
    </ul>;
  }

  return <ul className={styles.rows}>
    {rows.map((row, index) => {
      const subject = row.mass ?? row.name;
      const when = massWhen(row);
      const values = Object.entries(row).filter(([key, value]) =>
        !privateColumns.test(key) && !headingColumns.has(key) && value !== null && value !== "" && value !== false);
      return <li className={styles.row} key={index}>
        <h3>{subject ?? row.action ?? "Change"}</h3>
        {when && <p className={styles.when}>{when}</p>}
        {subject && row.action && <p className={styles.when}>{row.action}</p>}
        {values.length > 0 && <dl className={styles.facts}>
          {values.map(([key, value]) => <div key={key}><dt>{fields[key] ?? key.charAt(0).toUpperCase() + key.slice(1)}</dt>
            <dd>{displayValue(key, value)}</dd></div>)}
        </dl>}
      </li>;
    })}
  </ul>;
}

function ReviewIssues({ id, title, issues }: { id: string; title: string; issues: Issue[] }) {
  if (!issues.length) return null;
  return <section id={id} className="serving-panel"><h2>{title}</h2>
    <ul className={styles.issues}>{issues.map((entry, index) => <li key={index}>
      {entry.message.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (date) => displayValue("date", date))}
      {entry.rowId && <details className={styles.reference}><summary>Technical reference</summary><code>{entry.rowId}</code></details>}
    </li>)}</ul>
  </section>;
}

const reviewErrors: Record<string, string> = {
  APPROVAL_REQUIRED: "Approve this batch before applying it.",
  STALE_PREVIEW: "The schedule or server records have changed. Create a fresh preview.",
  BLOCKED_PREVIEW: "Resolve the blocking issues before applying.",
  PREVIEW_EXPIRED: "This preview has expired. Create a fresh preview.",
  BATCH_APPLIED: "This batch has already been applied.",
  BATCH_REJECTED: "This batch was rejected and can no longer be applied.",
};

export default async function ReviewSchedulingBatch({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ issue?: string | string[] }>;
}) {
  const config = mcpConfiguration();
  const session = await auth();
  if (!config || !session?.user?.id || !session.user.isAdministrator) notFound();
  const { id } = await params;
  const { issue } = await searchParams;
  let reviewError: string | undefined;
  if (typeof issue === "string" && issue) {
    reviewError = Object.hasOwn(reviewErrors, issue) ? reviewErrors[issue] : "The scheduler could not complete this action. Try again.";
  }
  const batch = await getReview({ actorId: session.user.id, environment: config.environment }, id).catch((error) => {
    if (error instanceof BatchError && error.code === "BATCH_NOT_FOUND") notFound();
    throw error;
  });
  const guardians = batch.incomplete.some((row) => row.needsGuardian) ? await prisma.userAccount.findMany({
    select: { id: true, displayName: true }, orderBy: [{ displayName: "asc" }, { id: "asc" }],
  }) : [];
  const status = { PREVIEW: "Awaiting approval", BLOCKED: "Review required", APPROVED: "Approved and ready to apply",
    EXPIRED: "Expired. Create a fresh preview.", REJECTED: "Rejected · no changes applied", APPLIED: "Applied" }[batch.status];
  const hasActions = batch.canApply || batch.canReject || batch.incomplete.length > 0;
  const assignments = ["rota", "fill", "assignment"].includes(batch.operation);
  const changeLabel = batch.status === "APPLIED" ? "Applied changes" : "Proposed changes";
  return <main className={`shell ${styles.review}`}>
    <header className="dashboard-heading"><h1>{titles[batch.operation] ?? "Scheduling batch"}</h1><p>{status}</p></header>
    {reviewError && <p className="form-error" role="alert">{reviewError}</p>}
    <section className={`serving-panel ${styles.overview}`} aria-label="Batch totals">
      <dl className={styles.totals}>
        <div><dt>{changeLabel}</dt><dd>{batch.changes.length}</dd></div>
        <div><dt>Blocking issues</dt><dd>{batch.issues.length}</dd></div>
        <div><dt>Warnings</dt><dd>{batch.warnings.length}</dd></div>
        <div><dt>Already up to date</dt><dd>{batch.unchanged.length}</dd></div>
      </dl>
      <nav className={styles.shortcuts} aria-label="Batch review shortcuts">
        {batch.issues.length > 0 && <a href="#batch-issues">See issues</a>}
        {batch.warnings.length > 0 && <a href="#batch-warnings">See warnings</a>}
        {batch.changes.length > 0 && <a href="#batch-changes">See changes</a>}
        {hasActions && <a href="#batch-actions">Go to review actions</a>}
      </nav>
    </section>
    <ReviewIssues id="batch-issues" title="Issues to resolve" issues={batch.issues} />
    <ReviewIssues id="batch-warnings" title="Warnings" issues={batch.warnings} />
    {batch.changes.length > 0 && <section id="batch-changes" className="serving-panel">
      <h2>{changeLabel}</h2>
      <ReviewRowList rows={batch.changes} assignments={assignments} />
    </section>}
    {batch.unchanged.length > 0 && <details className={`schedule-group ${styles.unchanged}`}>
      <AccordionSummary className="schedule-section-heading" detail={batch.unchanged.length}>Already up to date</AccordionSummary>
      <ReviewRowList rows={batch.unchanged} assignments={assignments} unchanged />
    </details>}
    {hasActions && <section id="batch-actions" className="serving-panel" tabIndex={-1}>
      <h2>{batch.incomplete.length ? "Server details" : batch.canApply ? "Confirm changes" : "Close this batch"}</h2>
      <SchedulingBatchForm id={id} fingerprint={batch.fingerprint} status={batch.status} canApply={batch.canApply} canReject={batch.canReject}>
        {batch.incomplete.length > 0 && <div className="form-fields-two">
          {batch.incomplete.map((row) => <fieldset className="field-full" key={row.rowId}>
            <legend>{row.name}</legend>
            {row.needsDate && <label>Date of birth<input type="date" name={`date:${row.rowId}`} required /></label>}
            {row.needsGuardian && <label>Parent or guardian<select name={`guardian:${row.rowId}`} defaultValue="" required>
              <option value="">Choose an existing account</option>
              {guardians.map((account) => <option key={account.id} value={account.id}>{account.displayName}</option>)}
            </select></label>}
          </fieldset>)}
        </div>}
      </SchedulingBatchForm>
    </section>}
  </main>;
}
