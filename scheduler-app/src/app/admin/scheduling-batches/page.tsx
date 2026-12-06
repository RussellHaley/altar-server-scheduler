import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { LoadingLink } from "@/components/loading-link";
import { mcpConfiguration } from "@/lib/mcp/auth";
import { massDate, massTime } from "@/lib/parish-time";
import { prisma } from "@/lib/prisma";

const titles: Record<string, string> = {
  servers: "Server roster changes", ordo: "Ordo calendar import", rota: "Rota assignment import",
  fill: "Proposed serving assignments", assignment: "Assignment changes", absence: "Temporary unavailability",
  deactivate: "Server deactivation", mass: "Mass changes", publish: "Publish rota",
};

function previewCounts(preview: unknown) {
  if (!preview || typeof preview !== "object" || Array.isArray(preview)) return { changes: 0, issues: 0 };
  const value = preview as { changes?: unknown; issues?: unknown };
  return { changes: Array.isArray(value.changes) ? value.changes.length : 0, issues: Array.isArray(value.issues) ? value.issues.length : 0 };
}

export default async function SchedulingApprovalsPage() {
  const session = await auth();
  const configuration = mcpConfiguration();
  if (!configuration || !session?.user?.id || !session.user.isAdministrator) notFound();
  const batches = await prisma.schedulingBatch.findMany({
    where: { actorId: session.user.id, environment: configuration.environment, rejectedAt: null, appliedAt: null, expiresAt: { gt: new Date() } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, operation: true, createdAt: true, expiresAt: true, approvedAt: true, preview: true },
  });
  return <main className="shell">
    <header className="dashboard-heading"><h1>Scheduling approvals</h1><p>Review changes prepared through the scheduling assistant.</p></header>
    {batches.length === 0 ? <section className="serving-panel admin-approval-empty"><h2>Nothing to review</h2><p>There are no active scheduling approvals.</p></section> :
      <ul className="admin-approval-list">{batches.map((batch) => {
        const counts = previewCounts(batch.preview);
        const status = counts.issues ? "Review required" : batch.approvedAt ? "Approved · ready to apply" : "Awaiting approval";
        return <li className="serving-panel admin-approval-item" key={batch.id}>
          <div className="admin-approval-item-heading">
            <div><h2>{titles[batch.operation] ?? "Scheduling changes"}</h2><p>{status}</p></div>
            <LoadingLink href={`/admin/scheduling-batches/${encodeURIComponent(batch.id)}`} className="quiet-button" pendingLabel="Opening review…">Open review</LoadingLink>
          </div>
          <p>{counts.changes} proposed change{counts.changes === 1 ? "" : "s"}{counts.issues ? ` · ${counts.issues} issue${counts.issues === 1 ? "" : "s"}` : ""}</p>
          <p className="field-help">Created <time dateTime={batch.createdAt.toISOString()}>{massDate(batch.createdAt)} at {massTime(batch.createdAt)}</time> · Expires <time dateTime={batch.expiresAt.toISOString()}>{massDate(batch.expiresAt)} at {massTime(batch.expiresAt)}</time></p>
        </li>;
      })}</ul>}
  </main>;
}
