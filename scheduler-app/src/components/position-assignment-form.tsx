"use client";

import { TextField } from "./text-field";

import { PendingButtonContent } from "./pending-button-content";

import { useSaveFeedback } from "./save-feedback";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { assignProfile, clearAssignment } from "@/app/actions";
import { LoadingLink } from "./loading-link";
import { NavigationIcon } from "./navigation-icon";
import { submitControlledForm } from "./controlled-form";

type ServerChoice = { id: string; name: string; unavailable?: boolean; assignedPosition?: { slotId: string; name: string } };
export function PositionAssignmentForm({ slotId, positionName, assignedProfileId, assignedProfileName, servers, qualificationsHref, assignedUnavailable = false, clergy = false }: {
  slotId: string; positionName: string; assignedProfileId?: string; assignedProfileName?: string; servers: ServerChoice[]; qualificationsHref: string; assignedUnavailable?: boolean; clergy?: boolean;
}) {
  const [state, action, pending] = useActionState(assignProfile, { success: false, message: "" });
  const [cleared, clearAction, clearing] = useActionState(clearAssignment, { success: false, message: "" });
  const field = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState({ success: false, message: "" });
  useEffect(() => { if (state.message) { setNotice(state); if (state.success) field.current?.querySelector<HTMLElement>("select, a")?.focus(); } }, [state]);
  useEffect(() => { if (cleared.message) { setNotice(cleared); if (cleared.success) field.current?.querySelector<HTMLElement>("select, a")?.focus(); } }, [cleared]);
  const saving = pending || clearing;
  const id = useId();
  const [selected, setSelected] = useState(assignedProfileId ?? "");
  const available = servers.some((server) => !server.assignedPosition && !server.unavailable);
  const busy = servers.filter((server) => server.assignedPosition);
  // Refreshing other positions changes availability, but must not discard this row's unsaved choice.
  useEffect(() => { setSelected(assignedProfileId ?? ""); }, [assignedProfileId]);
  const currentEligible = servers.some((server) => server.id === assignedProfileId);
  const selectedServer = servers.find((server) => server.id === selected);
  const changed = selected !== (assignedProfileId ?? "");
  const canSave = !saving && changed && !!selectedServer && !selectedServer.assignedPosition && !selectedServer.unavailable;
  const saveHelp = pending ? "Saving this assignment…" : clearing ? "Wait for the current assignment to be removed." : !changed ? assignedProfileId ? "Choose a different server to enable Save." : "Choose a server to enable Assign." : canSave ? "Save this server assignment." : "Choose an available, qualified server.";
  const feedback = useSaveFeedback<HTMLDivElement>(notice);
  return <div ref={feedback} className="position-assignment-control">
    <div ref={field} className="assignment-field">
      {available ? <form id={`${id}-form`} method="post" onSubmit={(event) => submitControlledForm(event, action, saving)} className="assignment-select-form">
        <input type="hidden" name="slotId" value={slotId} />
        <TextField select label={<><span className="visually-hidden">{clergy ? "Person" : "Server"} for {positionName}</span></>} hideLabel name="profileId" aria-label={`Choose ${clergy ? "person" : "server"} for ${positionName}`} aria-describedby={`${id}-message`} value={selected} onChange={(event) => { setSelected(event.target.value); setNotice({ success: false, message: "" }); }} disabled={saving} required>
          <option value="">Choose {clergy ? "a qualified person" : "a server"}</option>
          {assignedProfileId && !currentEligible && <option value={assignedProfileId} disabled>{assignedProfileName} — no longer eligible</option>}
          {servers.map((server) => <option key={server.id} value={server.id} disabled={Boolean(server.assignedPosition) || server.unavailable}>{server.name}{server.assignedPosition ? ` — already ${server.assignedPosition.name}` : ""}{server.unavailable ? " — unavailable" : ""}</option>)}
        </TextField>
      </form> : <div className="assignment-empty">
        {assignedProfileId && <a href={`/admin/servers/${assignedProfileId}`}>{assignedProfileName}</a>}
        <p>{servers.length ? `Qualified ${clergy ? "clergy" : "servers"} are unavailable or already assigned.` : clergy ? "No qualified clergy available." : "No qualified servers available."}</p>
        {!servers.length && <LoadingLink href={qualificationsHref} pendingLabel="Opening Qualifications…">Review Qualifications →</LoadingLink>}
        {busy.length > 0 && <ul className="assignment-busy-list">{busy.map((server) => <li key={server.id}><a href={`#position-${server.assignedPosition!.slotId}`} data-tooltip="Go to the current position; unassign there before moving this person">{server.name} — {server.assignedPosition!.name} →</a></li>)}</ul>}
      </div>}
      {assignedUnavailable && <p className="assignment-availability-warning">Unavailable — choose a replacement.</p>}
      {assignedProfileId && !currentEligible && available && <p className="field-help">The current assignee is no longer eligible. Choose a replacement.</p>}
    </div>
    <div className="assignment-actions">
      {available && <button type="submit" form={`${id}-form`} disabled={!canSave} aria-busy={pending} data-tooltip={saveHelp}><PendingButtonContent pending={pending} pendingLabel="Saving…">{assignedProfileId ? "Save" : "Assign"}</PendingButtonContent></button>}
      {assignedProfileId && <>
        <LoadingLink href={`/admin/servers/${assignedProfileId}`} className="assignment-profile-link" keepContentWhilePending pendingLabel="Opening Profile…" help={`Open ${assignedProfileName ?? "the assigned person"}’s server profile`}><NavigationIcon name="user" /><span className="visually-hidden">View Profile</span></LoadingLink>
        <form method="post" onSubmit={(event) => submitControlledForm(event, clearAction, saving)} className="unassign-position-form"><input type="hidden" name="slotId" value={slotId} /><button type="submit" className="quiet-button" disabled={saving} aria-busy={clearing} data-tooltip={`Remove the assignment for ${positionName}; keep the server profile`}><PendingButtonContent pending={clearing} pendingLabel="Removing…">Unassign</PendingButtonContent></button></form>
      </>}
    </div>
    <p id={`${id}-message`} className={notice.success ? "assignment-saved" : "form-error"} role={notice.success ? "status" : "alert"}>{notice.message}</p>
  </div>;
}

