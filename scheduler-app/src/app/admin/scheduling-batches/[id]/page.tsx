import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { SchedulingBatchForm } from "@/components/scheduling-batch-form";
import { mcpConfiguration } from "@/lib/mcp/auth";
import { getReview, BatchError } from "@/lib/mcp/batches";
import { prisma } from "@/lib/prisma";
import type { Issue, Row } from "@/lib/mcp/plan-types";

const titles: Record<string, string> = {
  servers: "Server roster changes", ordo: "Ordo calendar import", rota: "Rota assignment import",
  fill: "Proposed serving assignments", assignment: "Assignment changes", absence: "Temporary unavailability",
  deactivate: "Server deactivation", mass: "Mass changes", publish: "Publish rota",
};
const fields: Record<string, string> = {
  rowId: "Source row", previous: "Current server", next: "Proposed server", affected: "Affected servers",
  time: "Time", newDate: "New date", newTime: "New time", closesUndo: "Undo records closed",
  servingPositions: "Assignments", affectedMasses: "Affected Masses", roleCode: "Role code",
};
const privateColumns = /(^id$|Id$|^startsAt$|^rowId$)/;

function ReviewRows({ title, rows }: { title: string; rows: Row[] }) {
  if (!rows.length) return null;
  return <section className="serving-panel">
    <h2>{title}</h2>
    <ul className="unavailable-list">
      {rows.map((row, index) => <li key={index}>
        <dl>
          {Object.entries(row).filter(([key, value]) => (key === "rowId" || !privateColumns.test(key)) && value !== null && value !== "" && value !== false)
            .map(([key, value]) => <div key={key}><dt>{fields[key] ?? key.charAt(0).toUpperCase() + key.slice(1)}</dt>
              <dd>{typeof value === "boolean" ? "Yes" : String(value)}</dd></div>)}
        </dl>
      </li>)}
    </ul>
  </section>;
}

function ReviewIssues({ title, issues }: { title: string; issues: Issue[] }) {
  if (!issues.length) return null;
  return <section className="serving-panel"><h2>{title}</h2>
    <ul>{issues.map((entry, index) => <li key={index}>{entry.rowId && <small>{entry.rowId} · </small>}{entry.message}</li>)}</ul>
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
  return <main className="shell">
    <header className="dashboard-heading"><h1>{titles[batch.operation] ?? "Scheduling batch"}</h1><p>{status}</p></header>
    {reviewError && <p className="form-error" role="alert">{reviewError}</p>}
    <ReviewIssues title="Issues to resolve" issues={batch.issues} />
    <ReviewIssues title="Warnings" issues={batch.warnings} />
    <ReviewRows title="Changes" rows={batch.changes} />
    <ReviewRows title="Already up to date" rows={batch.unchanged} />
    {(batch.canApply || batch.canReject || batch.incomplete.length > 0) && <section className="serving-panel">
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
