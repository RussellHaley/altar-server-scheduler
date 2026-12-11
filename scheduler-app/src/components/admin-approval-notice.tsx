import { LoadingLink } from "@/components/loading-link";

export function AdminApprovalNotice({ count }: { count: number }) {
  const item = count === 1 ? "scheduling change" : "scheduling changes";
  return <aside className="admin-approval-notice" role="status">
    <p>{count} {item} {count === 1 ? "needs" : "need"} your review.</p>
    <LoadingLink href="/admin/scheduling-batches" pendingLabel="Opening approvals…">Review approvals</LoadingLink>
  </aside>;
}
