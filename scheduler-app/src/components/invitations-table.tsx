"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { AdminTable, AnimatedTableBody } from "./admin-table";
import { busyDialogProps } from "./dialog-behavior";

import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { cancelEnrollmentInvitation, deleteEnrollmentInvitation, showEnrollmentInvitation } from "@/app/actions";
import { CopyLink } from "./copy-link";
import { DialogCloseButton } from "./dialog-close-button";
import { TrashButton } from "./trash-button";
import { ListSearchHeader } from "./list-search-header";
import { LoadingLink } from "./loading-link";
import { filterList } from "@/lib/list-search";

type InvitationRow = { id: string; email: string; name: string; creatorId: string; creatorName: string; status: string; createdAt: string; createdLabel: string; expiresAt: string; expiresLabel: string; usable: boolean; shareable: boolean; reissuable: boolean; needsName: boolean };
export function InvitationsTable({ invitations }: { invitations: InvitationRow[] }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const matches = filterList(invitations, query, (invitation) => [invitation.name, invitation.email, invitation.creatorName, invitation.status, invitation.createdLabel, invitation.expiresLabel].join(" "));
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<InvitationRow | null>(null);
  const [notice, setNotice] = useState({ success: true, message: "" });
  const [deletion, deleteAction, deleting] = useActionState(deleteEnrollmentInvitation, { success: false, message: "" });
  const [cancellation, cancelAction, cancelling] = useActionState(cancelEnrollmentInvitation, { success: false, message: "" });
  const shareDialog = useRef<HTMLDialogElement>(null);
  const [sharing, setSharing] = useState<InvitationRow | null>(null);
  const [shareResult, setShareResult] = useState<Awaited<ReturnType<typeof showEnrollmentInvitation>>>();
  const [loadingShare, startShare] = useTransition();
  const busy = deleting || cancelling || loadingShare;
  function requestLink(invitation: InvitationRow, operation: "show" | "reissue", data = new FormData()) {
    data.set("invitationId", invitation.id);
    data.set("operation", operation);
    startShare(async () => {
      try {
        setShareResult(await showEnrollmentInvitation({ success: false, message: "" }, data));
      } catch {
        setShareResult({ success: false, message: "The invitation could not be opened. Try again." });
      }
    });
  }
  function openShare(invitation: InvitationRow) {
    setSharing(invitation);
    setShareResult(undefined);
    shareDialog.current?.showModal();
    if (invitation.shareable) requestLink(invitation, "show");
  }
  useEffect(() => { if (deletion.message) { setNotice(deletion); if (deletion.success) { dialog.current?.close(); setSelected(null); document.getElementById(`${id}-title`)?.focus(); } } }, [deletion, id]);
  useEffect(() => { if (cancellation.message) setNotice(cancellation); }, [cancellation]);
  return <section className="card invitations-section" aria-labelledby={`${id}-title`}>
    <ListSearchHeader id={id} title="Invitations" countPlacement="beside" noun="invitations" query={query} onQueryChange={setQuery} matched={matches.length} total={invitations.length} placeholder="Name, email, creator or status" />
    {notice.message && <p role={notice.success ? "status" : "alert"} className={notice.success ? "invitation-feedback" : "form-error"}>{notice.message}</p>}
    <div id={`${id}-results`}><AdminTable label="Invitations" caption="Invited people, status, creation and expiry dates, creators and actions. Newest invitations first." className="invitations-table">
      <thead><tr><th scope="col">Invited Person</th><th scope="col">Status</th><th scope="col">Created</th><th scope="col">Expires</th><th scope="col">Created By</th><th scope="col" className="invitation-actions-cell">Actions</th></tr></thead>
      <AnimatedTableBody>{matches.map((invitation) => <tr key={invitation.id} data-invitation-id={invitation.id}>
        <th scope="row" className="admin-table-name invitation-person"><strong>{invitation.name}</strong>{invitation.name !== invitation.email && <span className="admin-table-muted admin-table-email">{invitation.email}</span>}</th>
        <td><span className="admin-table-status" data-status={invitation.status.toLowerCase()}>{invitation.status === "Pending" ? "Pending sign-in" : invitation.status}</span></td>
        <td className="admin-table-date"><time dateTime={invitation.createdAt}>{invitation.createdLabel}</time></td>
        <td className="admin-table-date"><time dateTime={invitation.expiresAt}>{invitation.expiresLabel}</time></td>
        <td><LoadingLink className="admin-table-name-link" href={`/admin/accounts/${invitation.creatorId}`} pendingLabel="Opening Account…">{invitation.creatorName}</LoadingLink></td>
        <td className="invitation-actions-cell"><div className="invitation-row-actions">
          {(invitation.shareable || invitation.reissuable) && <button type="button" className="quiet-button" disabled={busy}
            onClick={() => openShare(invitation)}>{invitation.shareable ? "Link and QR Code" : "Reissue Invitation"}</button>}
          {invitation.usable && <form action={cancelAction}><input type="hidden" name="invitationId" value={invitation.id} /><button type="submit" className="quiet-button" disabled={busy} data-tooltip="Disable this invitation link while keeping its record.">{cancelling ? "Cancelling…" : "Cancel Invitation"}</button></form>}
          <TrashButton className="invitation-delete-button" label={`Delete invitation for ${invitation.email}`} help="Review and confirm deletion of this invitation." disabled={busy} onClick={() => { setSelected(invitation); dialog.current?.showModal(); }} />
        </div></td>
      </tr>)}{!matches.length && <tr><td colSpan={6} className="list-search-empty">{invitations.length ? <>No invitations match “{query.trim()}”. Try a name, email, creator or status.</> : "No invitations have been created."}</td></tr>}</AnimatedTableBody>
    </AdminTable></div>
    <dialog ref={shareDialog} className="app-dialog" aria-labelledby={`${id}-share-title`} {...busyDialogProps(loadingShare)}
      onClose={() => { setSharing(null); setShareResult(undefined); }}>
      <div className="dialog-heading"><h2 id={`${id}-share-title`}>Enrollment invitation</h2>
        <DialogCloseButton label="Close enrollment invitation" disabled={loadingShare} onClick={() => shareDialog.current?.close()} /></div>
      {sharing && <p>{sharing.email}</p>}
      {loadingShare && <p role="status">Loading invitation…</p>}
      {shareResult?.message && <p role={shareResult.success ? "status" : "alert"}>{shareResult.message}</p>}
      {shareResult?.url && shareResult.qr && <><CopyLink path={shareResult.url} label="Enrollment link" />
        <img src={shareResult.qr} width={240} height={240} alt="QR code for the enrollment link" /></>}
      {sharing?.reissuable && !shareResult?.success && <form className="form" action={data => requestLink(sharing, "reissue", data)}>
        <p>Reissuing creates a new link and QR code. The previous link stops working.</p>
        {sharing.needsName && <label>Adult’s Name<input name="displayName" required maxLength={120} /></label>}
        <button type="submit" disabled={loadingShare}>Reissue Invitation</button>
      </form>}
    </dialog>
    <dialog ref={dialog} className="app-dialog invitation-delete-dialog" aria-labelledby={`${id}-delete-title`} {...busyDialogProps(deleting)}>
      <form action={deleteAction}>
        <input type="hidden" name="invitationId" value={selected?.id ?? ""} />
        <div className="dialog-heading"><h2 id={`${id}-delete-title`}>Delete Invitation?</h2><DialogCloseButton label="Close Delete Invitation" disabled={deleting} onClick={() => dialog.current?.close()} /></div>
        <p>Delete the invitation for <strong>{selected?.email}</strong>?</p>
        <p>It will be permanently removed and its link will stop working. Existing accounts and server profiles will be kept.</p>
        {!deletion.success && deletion.message && <p className="form-error" role="alert">{deletion.message}</p>}
        <div className="dialog-actions"><button type="button" className="quiet-button" disabled={deleting} onClick={() => dialog.current?.close()}>Cancel</button><button type="submit" disabled={deleting || !selected} aria-busy={deleting}>{deleting ? <><ButtonSpinner />Deleting…</> : "Delete Invitation"}</button></div>
      </form>
    </dialog>
  </section>;
}
