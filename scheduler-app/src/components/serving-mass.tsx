import { serverResources } from "@/lib/server-resources";
import { ExternalResourceLink } from "./external-resource-link";
import { positionLabel } from "@/lib/role-label";
import { StaffingBadge } from "@/components/staffing-badge";
import { massStaffing } from "@/lib/mass-staffing";
import { MassAvailabilityControl } from "@/components/mass-availability-control";
import { massAvailability } from "@/lib/mass-availability";
import { profileDisplayName, type getUpcomingAssignments } from "@/lib/household";
import { massDate, massTime } from "@/lib/parish-time";
import { liturgicalColour } from "@/lib/liturgical-colour";
import { MassLiturgicalDetails } from "./mass-liturgical-details";

type Assignment = Awaited<ReturnType<typeof getUpcomingAssignments>>[number];
type Profile = { id: string; serviceUnavailabilities: { serviceId: string }[]; availabilityOverrides: { startsAt: Date; endsAt: Date; isAvailable: boolean }[] };

export function ServingMass({ assignments, profiles, ownProfileId, showNames }: {
  assignments: Assignment[];
  profiles: Profile[];
  ownProfileId?: string;
  showNames: boolean;
}) {
  const service = assignments[0].slot.service;
  return <article className="serving-mass" data-service-id={service.id}>
    <div className="serving-mass-content mass-colour-summary" data-liturgical-colour={liturgicalColour(service.liturgicalColor)?.key}>
    <p className="mass-day mass-assignment-date">{massDate(service.startsAt)}</p>
    <ul className="mass-roles">{assignments.map((assignment) => {
      const profile = profiles.find((candidate) => candidate.id === assignment.profileId);
      const availability = massAvailability(profile, service.id, service.startsAt);
      const isOwn = assignment.profileId === ownProfileId;
      return <li key={assignment.id} className="mass-role">
        <div className="mass-role-name">{showNames && <span>{profileDisplayName(assignment.profile)}{isOwn ? " · you" : ""}</span>}<strong>{assignment.slot.requirement.role.abbreviation === "TH" ? <ExternalResourceLink href={serverResources.thurifer.href} className="serving-role-resource" help="Open the thurifer guide in a new tab">{positionLabel(assignment.slot)}</ExternalResourceLink> : positionLabel(assignment.slot)}</strong></div>
        <MassAvailabilityControl profileId={assignment.profileId} serviceId={service.id} massUnavailable={availability.massUnavailable} dateUnavailable={availability.dateUnavailable} name={isOwn ? undefined : assignment.profile.firstName} />
        {availability.unavailable && <p className="serving-replacement-note">Still assigned for this Mass. Contact the scheduler to arrange a replacement.</p>}
      </li>;
    })}</ul>
    <header className="mass-summary"><div className="mass-summary-topline"><p className="mass-start"><span className="visually-hidden">Mass start time: </span><time dateTime={service.startsAt.toISOString()}>{massTime(service.startsAt)}</time></p><StaffingBadge startsAt={service.startsAt} serviceId={service.id} status={massStaffing(service.template?.key, service.slots)} /></div><p className="serving-muted mass-summary-title">{service.name}{service.location && <> · {service.location}</>}</p><MassLiturgicalDetails colour={service.liturgicalColor} cottaStyle={service.cottaStyle} /></header>
    </div>
  </article>;
}
