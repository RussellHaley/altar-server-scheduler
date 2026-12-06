"use client";

import { useId } from "react";
import { TextField } from "./text-field";
import { LoadingLink } from "./loading-link";
import { NavigationIcon } from "./navigation-icon";
import { useMassPageEditor } from "./mass-page-editor";

export type MassPosition = {
  slotId: string;
  positionName: string;
  assignedProfileId?: string;
  assignedProfileName?: string;
  assignedUnavailable?: boolean;
  qualificationsHref: string;
  servers: { id: string; name: string; unavailable: boolean }[];
};

export function PositionAssignmentField({ position, positions, onVacancyFilled }: {
  position: MassPosition;
  positions: MassPosition[];
  onVacancyFilled?: () => void;
}) {
  const { slotId, positionName, assignedProfileId, assignedProfileName, assignedUnavailable, qualificationsHref, servers } = position;
  const { editable, pending, profileAt, stageAssignment } = useMassPageEditor();
  const statusId = useId();
  const selected = profileAt(slotId) ?? "";
  const vacant = !selected;
  const currentServer = servers.find((server) => server.id === selected);
  const unavailable = currentServer?.unavailable || Boolean(selected && selected === assignedProfileId && assignedUnavailable);
  const ineligible = Boolean(selected && !currentServer);
  const unavailableReason = unavailable ? "Unavailable" : ineligible ? "No longer eligible" : undefined;
  const name = currentServer?.name ?? assignedProfileName;
  const vacancyLabel = vacant ? <span className="mass-vacancy-label" id={statusId}>Vacant</span> : undefined;
  const choices = servers.map((server) => ({
    ...server,
    otherPosition: positions.find((candidate) => candidate.slotId !== slotId && profileAt(candidate.slotId) === server.id),
  }));
  const currentChoice = choices.find((server) => server.id === selected);
  const available = choices.filter((server) => server.id !== selected && !server.unavailable);
  const free = available.filter((server) => !server.otherPosition);
  const assigned = available.filter((server) => server.otherPosition);
  const unavailableChoices = choices.filter((server) => server.id !== selected && server.unavailable);
  return <div className="mass-position" id={`position-${slotId}`} role="listitem"
    data-vacant={vacant || undefined} data-needs-attention={Boolean(unavailableReason) || undefined}>
    <div className="mass-position-field">
      {editable ? <TextField select label={positionName} labelAction={vacancyLabel} value={selected} disabled={pending}
        aria-describedby={vacant || unavailableReason ? statusId : undefined} data-tooltip={name}
        onChange={(event) => {
          const profileId = event.currentTarget.value || null;
          stageAssignment(slotId, profileId);
          if (vacant && profileId) onVacancyFilled?.();
        }}>
        <option value="">Unassigned</option>
        {ineligible && <option value={selected} disabled>{name}</option>}
        {currentChoice && <option value={currentChoice.id} disabled={unavailable}>{currentChoice.name}</option>}
        {free.map((server) => <option key={server.id} value={server.id}>{server.name}</option>)}
        {assigned.map((server) => <option key={server.id} value={server.id}>
          {server.name} — Move from {server.otherPosition?.positionName}
        </option>)}
        {unavailableChoices.map((server) => <option key={server.id} value={server.id} disabled>
          {server.name} — Unavailable{server.otherPosition ? ` (${server.otherPosition.positionName})` : ""}
        </option>)}
      </TextField> : <div className="mass-position-readonly">
        <div className="field-label-with-help"><strong>{positionName}</strong>{vacancyLabel}</div>
        {selected && <div>{name}</div>}
      </div>}
      {selected && <LoadingLink href={`/admin/servers/${selected}`} className="assignment-profile-link" keepContentWhilePending pendingLabel="Opening Profile…">
        <NavigationIcon name="user" /><span className="visually-hidden">View {name}’s profile</span>
      </LoadingLink>}
    </div>
    {unavailableReason && <p className="assignment-availability-warning" id={statusId}>{unavailableReason}</p>}
    {editable && servers.length === 0 && <LoadingLink href={qualificationsHref} pendingLabel="Opening Qualifications…">Review Qualifications →</LoadingLink>}
  </div>;
}
