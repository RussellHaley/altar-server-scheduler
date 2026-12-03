import { utcDateKey, isoDateFormat } from "@/lib/calendar-date";
import { AccordionSummary } from "@/components/accordion-summary";
import { TorchbearerPairControl } from "@/components/torchbearer-pair-control";
import { canEditRota } from "@/lib/rota-state";
import { assignmentUnavailable, massAvailabilityInclude } from "@/lib/mass-availability";
import { StaffingBadge } from "@/components/staffing-badge";
import { massStaffing } from "@/lib/mass-staffing";
import { CalendarLink } from "@/components/calendar-link";
import { positionLabel } from "@/lib/role-label";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { PositionAssignmentForm } from "@/components/position-assignment-form";
import { EditMassDialog } from "@/components/edit-mass-dialog";
import { LoadingLink } from "@/components/loading-link";
import { InfoPopover } from "@/components/info-popover";
import { massDate, massTime, parishDateKey } from "@/lib/parish-time";
import { clergyRoles } from "../../../../../prisma/staffing-rules";
import { readMonthlyConfiguration } from "@/lib/monthly-schedule";
import { serviceTimeValue } from "@/lib/zoned-time";
import { liturgicalColour } from "@/lib/liturgical-colour";
import { MassLiturgicalEditor } from "@/components/mass-liturgical-editor";
import { MassLiturgicalDetails } from "@/components/mass-liturgical-details";

function calendarHref(rotaId: string, day: string) {
  return `/admin/calendar?rota=${encodeURIComponent(rotaId)}&month=${day.slice(0, isoDateFormat.monthLength)}&day=${day}`;
}

export default async function ServicePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.isAdministrator) return <main className="shell"><h1>Administrator access required</h1></main>;
  const { id } = await params;
  const service = await prisma.service.findUnique({ where: { id }, include: { template: { select: { key: true } }, rota: true, slots: { include: { assignment: { include: { profile: { include: massAvailabilityInclude(id) } } }, requirement: { include: { role: true } } }, orderBy: [{ requirement: { displayOrder: "asc" } }, { slotNumber: "asc" }] } } });
  if (!service) notFound();
  if (service.cancelledAt) return <main className="shell"><h1>{service.name}</h1><p role="status">This Mass has been cancelled.</p><CalendarLink href={`/admin/calendar?rota=${service.rotaId}`}>← Rota Calendar</CalendarLink></main>;
  const [profiles, rotaServices, templates] = await Promise.all([
    prisma.serverProfile.findMany({ where: { status: "ACTIVE" }, include: { qualifications: true, ...massAvailabilityInclude(id), assignments: { where: { slot: { state: "ASSIGNED", service: {
      id: { not: id }, startsAt: service.startsAt, cancelledAt: null, rota: { state: { notIn: ["CANCELLED", "REPLACED"] } },
    } } }, select: { id: true } } }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
    prisma.service.findMany({ where: { rotaId: service.rotaId, cancelledAt: null }, select: { id: true, startsAt: true }, orderBy: [{ startsAt: "asc" }, { id: "asc" }] }),
    prisma.serviceTemplate.findMany({ where: { isActive: true, requirements: { some: {} } }, orderBy: { name: "asc" } }),
  ]);
  const currentDay = parishDateKey(service.startsAt);
  const massIndex = rotaServices.findIndex((candidate) => candidate.id === service.id);
  const previousMass = massIndex > 0 ? rotaServices[massIndex - 1] : undefined;
  const nextMass = massIndex >= 0 ? rotaServices[massIndex + 1] : undefined;
  const staffing = massStaffing(service.template?.key, service.slots);
  const serverSlots = service.slots.filter((slot) => slot.state !== "CANCELLED" && !clergyRoles.includes(slot.requirement.role.abbreviation));
  const clergySlots = service.slots.filter((slot) => slot.state !== "CANCELLED" && clergyRoles.includes(slot.requirement.role.abbreviation));
  const additionalSlots = serverSlots.filter((slot) => staffing.team.additionalRoles.includes(slot.requirement.role.abbreviation));
  const teamSlots = serverSlots.filter((slot) => !staffing.team.additionalRoles.includes(slot.requirement.role.abbreviation));
  const torchbearers = teamSlots.filter((slot) => slot.requirement.role.abbreviation === "TB");
  const otherServerSlots = teamSlots.filter((slot) => slot.requirement.role.abbreviation !== "TB");
  const unavailableAssigned = serverSlots.filter((slot) => slot.assignment && assignmentUnavailable(slot.assignment.profile, service.id, service.startsAt)).length;
  const assignedClergy = clergySlots.filter((slot) => slot.assignment).length;
  const renderPosition = (slot: typeof service.slots[number]) => {
    const role = slot.requirement.role;
    const qualified = role.isActive ? profiles.filter((profile) => profile.qualifications.some((qualification) => qualification.roleId === role.id)) : [];
    return <div className="slot-row mass-position-row" id={`position-${slot.id}`} key={slot.id} role="listitem">
      <div className="slot-role"><strong>{positionLabel(slot)}</strong></div>
      <PositionAssignmentForm slotId={slot.id} assignmentId={slot.assignment?.id} positionName={positionLabel(slot)} assignedProfileId={slot.assignment?.profileId} assignedUnavailable={slot.assignment ? assignmentUnavailable(slot.assignment.profile, service.id, service.startsAt) : false} assignedProfileName={slot.assignment ? `${slot.assignment.profile.firstName} ${slot.assignment.profile.lastName}` : undefined} clergy={clergyRoles.includes(role.abbreviation)} qualificationsHref={`/admin/servers?role=${encodeURIComponent(role.id)}&service=${encodeURIComponent(service.id)}#all-servers`} servers={qualified.map((profile) => {
        const other = service.slots.find((candidate) => candidate.id !== slot.id && candidate.assignment?.profileId === profile.id);
        return { unavailable: profile.assignments.length > 0 || assignmentUnavailable(profile, service.id, service.startsAt), id: profile.id, name: `${profile.firstName} ${profile.lastName}`, assignedPosition: other ? { slotId: other.id, name: positionLabel(other) } : undefined };
      })} />
    </div>;
  };
  return <main className="shell mass-admin-page">
    <div className="mass-page-navigation"><CalendarLink href={calendarHref(service.rotaId, currentDay)}>← Rota Calendar</CalendarLink>{(previousMass || nextMass) && <nav aria-label="Mass navigation">
      {previousMass && <LoadingLink href={`/admin/services/${previousMass.id}`} className="quiet-button mass-day-link" pendingLabel="Opening…" help={`Open the previous Mass: ${massDate(previousMass.startsAt)} at ${massTime(previousMass.startsAt)}`}>← Previous Mass</LoadingLink>}
      {nextMass && <LoadingLink href={`/admin/services/${nextMass.id}`} className="quiet-button mass-day-link" pendingLabel="Opening…" help={`Open the next Mass: ${massDate(nextMass.startsAt)} at ${massTime(nextMass.startsAt)}`}>Next Mass →</LoadingLink>}
    </nav>}</div>
    <header className="mass-admin-heading"><div className="mass-colour-summary" data-liturgical-colour={liturgicalColour(service.liturgicalColor)?.key}><p className="eyebrow">{service.rota.name}</p><h1>{service.name}</h1><p className="mass-admin-datetime"><time dateTime={service.startsAt.toISOString()}>{massDate(service.startsAt)} · <strong>{massTime(service.startsAt)}</strong></time></p><MassLiturgicalDetails colour={service.liturgicalColor} cottaStyle={service.cottaStyle} /></div>
      <EditMassDialog rotaId={service.rotaId} templates={templates} min={utcDateKey(service.rota.startDate)} max={utcDateKey(service.rota.endDate)} configuration={readMonthlyConfiguration(service.rota.sourceMetadata)} published={service.rota.state === "PUBLISHED"} initial={{ liturgicalColor: service.liturgicalColor, cottaStyle: service.cottaStyle, id: service.id, name: service.name, date: currentDay, time: serviceTimeValue(service.startsAt), templateId: service.templateId ?? "", hasAssignments: service.slots.some((slot) => slot.assignment), ruleId: service.sourceMetadata && typeof service.sourceMetadata === "object" && !Array.isArray(service.sourceMetadata) && typeof service.sourceMetadata.ruleId === "string" ? service.sourceMetadata.ruleId : undefined }} />
    </header>
    <MassLiturgicalEditor key={service.id} serviceId={service.id} liturgicalColor={service.liturgicalColor} cottaStyle={service.cottaStyle} editable={canEditRota(service.rota.state)} published={service.rota.state === "PUBLISHED"} />
    <section className="card mass-positions" aria-labelledby="altar-servers-title">
      <header className="mass-section-heading"><div className="page-title-with-help"><h2 id="altar-servers-title">Altar Servers</h2><InfoPopover title="Assigning Servers" label="About Assigning Servers"><p>Choose an active server qualified for the position, then select Assign. Each person can hold one position at this Mass.</p><p>To move someone, unassign their current position first. Use Review Qualifications when nobody is qualified.</p><p>The team count uses the same positions as the shortage badge. Bishop-specific duties and clergy have separate counts.</p></InfoPopover></div><div className="mass-team-summary"><p>{staffing.team.assigned} of {staffing.team.total} team positions assigned</p><StaffingBadge startsAt={service.startsAt} serviceId={service.id} status={staffing} /></div></header>
      {unavailableAssigned > 0 ? <p className="staffing-inline-note">{unavailableAssigned} assigned server{unavailableAssigned === 1 ? " is" : "s are"} unavailable. Choose a replacement for the highlighted position{unavailableAssigned === 1 ? "" : "s"}.</p> : staffing.severity === "warning" && <p className="staffing-inline-note">{staffing.detail}</p>}
      <div className="mass-position-columns" aria-hidden="true"><span>Position</span><span>Server</span><span>Actions</span></div>
      <div role="list" aria-label="Altar server positions">{otherServerSlots.map(renderPosition)}</div>
      {torchbearers.length > 0 && <section className="mass-torchbearers" aria-label="Torchbearer positions"><header className="torchbearer-pair-heading"><h3>Torchbearers <span className="field-help">{torchbearers.length} positions</span></h3><TorchbearerPairControl serviceId={service.id} count={torchbearers.length} editable={canEditRota(service.rota.state)} extraAssignments={torchbearers.filter((slot) => slot.slotNumber > 2 && slot.assignment).map((slot) => ({ id: slot.assignment!.id, name: `${positionLabel(slot)}: ${slot.assignment!.profile.firstName} ${slot.assignment!.profile.lastName}` }))} /></header><div role="list" aria-label="Torchbearer positions">{torchbearers.map(renderPosition)}</div></section>}
      {additionalSlots.length > 0 && <details className="mass-additional-positions" open={staffing.team.additionalAssigned > 0}>
        <AccordionSummary detail={<span className="field-help">{staffing.team.additionalAssigned} of {staffing.team.additionalTotal} assigned</span>}>{additionalSlots.every((slot) => slot.requirement.role.abbreviation === "VI") ? "Bishop-specific duties" : "Additional duties"}</AccordionSummary>
        <p className="field-help">These positions are separate from the team count and staffing badge.</p>
        <div role="list" aria-label="Additional serving positions">{additionalSlots.map(renderPosition)}</div>
      </details>}
      {serverSlots.length === 0 && <p>No altar-server positions are configured for this Mass.</p>}
    </section>
    {clergySlots.length > 0 && <details className="card clergy-positions" open={assignedClergy > 0}><AccordionSummary detail={<span className="field-help">{assignedClergy} of {clergySlots.length} assigned</span>}>Clergy</AccordionSummary><div role="list" aria-label="Clergy positions">{clergySlots.map(renderPosition)}</div></details>}
  </main>;
}
