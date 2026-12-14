import { requestSlotCover } from "@/app/admin/notices/actions";
import { cancellationPreview } from "@/lib/mass-cancellation";
import { CancelMassButton } from "@/components/cancel-mass-button";
import { utcDateKey } from "@/lib/calendar-date";
import { adminMassCalendarHref } from "@/lib/calendar-month";
import { massDeletionCounts, massDeletionDetails, massDeletionSlotCounts } from "@/lib/mass-deletion";
import { canEditRota } from "@/lib/rota-state";
import { massAvailability, massAvailabilityInclude } from "@/lib/mass-availability";
import { StaffingBadge } from "@/components/staffing-badge";
import { massStaffing } from "@/lib/mass-staffing";
import { CalendarLink } from "@/components/calendar-link";
import { positionLabel } from "@/lib/role-label";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { MassAssignmentGroups } from "@/components/mass-assignment-groups";
import { MassPageEditor } from "@/components/mass-page-editor";
import { EditMassDialog } from "@/components/edit-mass-dialog";
import { DeleteMassPageControl } from "@/components/delete-mass-control";
import { LoadingLink } from "@/components/loading-link";
import { InfoPopover } from "@/components/info-popover";
import { massDate, massTime, parishDateKey } from "@/lib/parish-time";
import { clergyRoles } from "../../../../../prisma/staffing-rules";
import { readMonthlyConfiguration } from "@/lib/monthly-schedule";
import { serviceTimeValue } from "@/lib/zoned-time";
import { liturgicalColour } from "@/lib/liturgical-colour";
import { MassLiturgicalDetails } from "@/components/mass-liturgical-details";
import { Breadcrumbs } from "@/components/breadcrumbs";

export default async function ServicePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.isAdministrator) return <main className="shell"><h1>Administrator access required</h1></main>;
  const { id } = await params;
  const service = await prisma.service.findUnique({ where: { id }, include: { template: { select: { key: true } }, rota: true,
    _count: massDeletionCounts,
    slots: { include: { _count: massDeletionSlotCounts, assignment: { include: { profile: { include: massAvailabilityInclude(id) } } }, requirement: { include: { role: true } } }, orderBy: [{ requirement: { displayOrder: "asc" } }, { slotNumber: "asc" }] },
  } });
  if (!service) notFound();
  if (service.cancelledAt) return <main className="shell">
    <h1>{service.name} · Cancelled</h1>
    <p>{massDate(service.startsAt)} at {massTime(service.startsAt)}</p>
    <p role="status">This Mass has been cancelled. Saved assignments are kept in the history.</p>
    <p><a href="/admin/notices">Review deliveries and personal contacts</a></p>
    <LoadingLink href={`/admin/rota/${service.rotaId}`} pendingLabel="Opening…">Return to {service.rota.name}</LoadingLink>
  </main>;
  const cancellation = cancellationPreview(service, service.rota.state);
  const [profiles, rotaServices, templates] = await Promise.all([
    prisma.serverProfile.findMany({ where: { status: "ACTIVE" }, include: { qualifications: true, ...massAvailabilityInclude(id) }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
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
  const unavailableAssigned = serverSlots.filter((slot) => slot.assignment && massAvailability(slot.assignment.profile, service.id, service.startsAt).unavailable).length;
  const assignedClergy = clergySlots.filter((slot) => slot.assignment).length;
  const describePosition = (slot: typeof service.slots[number]) => {
    const role = slot.requirement.role;
    return {
      slotId: slot.id,
      slotNumber: slot.slotNumber,
      positionName: positionLabel(slot),
      assignmentId: slot.assignment?.id,
      assignedProfileId: slot.assignment?.profileId,
      assignedProfileName: slot.assignment ? `${slot.assignment.profile.firstName} ${slot.assignment.profile.lastName}` : undefined,
      assignedUnavailable: slot.assignment ? massAvailability(slot.assignment.profile, service.id, service.startsAt).unavailable : false,
      qualificationsHref: `/admin/servers?role=${encodeURIComponent(role.id)}&service=${encodeURIComponent(service.id)}#all-servers`,
      servers: profiles.filter((profile) => profile.qualifications.some((qualification) => qualification.roleId === role.id)).map((profile) => ({
        id: profile.id,
        name: `${profile.firstName} ${profile.lastName}`,
        unavailable: massAvailability(profile, service.id, service.startsAt).unavailable,
      })),
    };
  };
  const initialDetails = { name: service.name, location: service.location ?? "", date: currentDay, time: serviceTimeValue(service.startsAt), templateId: service.templateId ?? "" };
  const savedProfiles = Object.fromEntries(service.slots.flatMap((slot) => slot.assignment ? [[slot.id, slot.assignment.profileId]] : []));
  return <main className="shell mass-admin-page">
    <Breadcrumbs items={[{ label: "Rotas & Masses", href: "/admin/rota" }, { label: service.rota.name, href: `/admin/rota/${service.rotaId}` }, { label: `${service.name} · Serving positions` }]} />
    <div className="mass-page-navigation"><CalendarLink href={adminMassCalendarHref(service.rotaId, currentDay)}>View Rota Calendar</CalendarLink>{(previousMass || nextMass) && <nav aria-label="Mass navigation">
      {previousMass && <LoadingLink href={`/admin/services/${previousMass.id}`} className="quiet-button mass-day-link" pendingLabel="Opening…" help={`Open the previous Mass: ${massDate(previousMass.startsAt)} at ${massTime(previousMass.startsAt)}`}>← Previous Mass</LoadingLink>}
      {nextMass && <LoadingLink href={`/admin/services/${nextMass.id}`} className="quiet-button mass-day-link" pendingLabel="Opening…" help={`Open the next Mass: ${massDate(nextMass.startsAt)} at ${massTime(nextMass.startsAt)}`}>Next Mass →</LoadingLink>}
    </nav>}</div>
    <MassPageEditor key={service.id} serviceId={service.id} editable={canEditRota(service.rota.state)}
      initialDetails={initialDetails}
      liturgicalColor={service.liturgicalColor} cottaStyle={service.cottaStyle} savedProfiles={savedProfiles}
      previous={previousMass ? { href: `/admin/services/${previousMass.id}`, help: `Open the previous Mass: ${massDate(previousMass.startsAt)} at ${massTime(previousMass.startsAt)}` } : undefined}
      next={nextMass ? { href: `/admin/services/${nextMass.id}`, help: `Open the next Mass: ${massDate(nextMass.startsAt)} at ${massTime(nextMass.startsAt)}` } : undefined} heading={
      <header className="mass-admin-heading">
        <div className="mass-colour-summary" data-liturgical-colour={liturgicalColour(service.liturgicalColor)?.key}>
          <p className="eyebrow">{service.rota.name}</p>
          <div className="mass-title-actions">
            <h1>{service.name}</h1>
            <div className="mass-heading-actions">
              <EditMassDialog rotaId={service.rotaId} templates={templates}
                min={utcDateKey(service.rota.startDate)} max={utcDateKey(service.rota.endDate)}
                configuration={readMonthlyConfiguration(service.rota.sourceMetadata)}
                initial={{
                  ...initialDetails,
                  id: service.id,
                  hasAssignments: service.slots.some((slot) => slot.assignment),
                  ruleId: service.sourceMetadata && typeof service.sourceMetadata === "object" && !Array.isArray(service.sourceMetadata)
                    && typeof service.sourceMetadata.ruleId === "string" ? service.sourceMetadata.ruleId : undefined,
                }} />
              {cancellation && <CancelMassButton preview={cancellation} />}
              <DeleteMassPageControl serviceId={service.id} name={service.name}
                dateTime={`${massDate(service.startsAt)} · ${massTime(service.startsAt)}`} {...massDeletionDetails(service)} />
            </div>
          </div>
          <p className="mass-admin-datetime">
            <time dateTime={service.startsAt.toISOString()}>{massDate(service.startsAt)} · <strong>{massTime(service.startsAt)}</strong></time>
          </p>
          <MassLiturgicalDetails colour={service.liturgicalColor} cottaStyle={service.cottaStyle} />
        </div>
      </header>}>
    <section className="card mass-positions" aria-labelledby="altar-servers-title">
      <MassAssignmentGroups team={otherServerSlots.map(describePosition)} torchbearers={torchbearers.map(describePosition)}
        additional={additionalSlots.map(describePosition)} clergy={clergySlots.map(describePosition)}
        bishopDuties={additionalSlots.every((slot) => slot.requirement.role.abbreviation === "VI")}
        additionalCount={staffing.team.additionalAssigned} clergyCount={assignedClergy}
        heading={<div key="assignment-heading" className="page-title-with-help"><h2 id="altar-servers-title">Altar Servers</h2>
          <InfoPopover title="Assigning Servers" label="About Assigning Servers">
            <p>Choose an available, qualified server for each position. A “Move from” option shows the server’s current role, which becomes vacant when you select them. Select Save to apply all your changes together.</p>
            <p>The team count and staffing badge reflect saved assignments. Bishop’s duties and clergy have separate counts.</p>
          </InfoPopover>
        </div>}
        summary={<div key="assignment-summary" className="mass-team-summary">
          <p>{staffing.team.assigned} of {staffing.team.total} team positions assigned</p>
          <StaffingBadge startsAt={service.startsAt} serviceId={service.id} status={staffing} />
        </div>}
        notice={<>
          {unavailableAssigned > 0 ? <p className="staffing-inline-note">{unavailableAssigned} assigned server{unavailableAssigned === 1 ? " is" : "s are"} unavailable.</p> : staffing.severity === "warning" && <p className="staffing-inline-note">{staffing.detail}</p>}
          {serverSlots.length === 0 && <p>No altar-server positions are configured for this Mass.</p>}
        </>} />
    </section>
    </MassPageEditor>
  {service.rota.state === "PUBLISHED" && service.startsAt > new Date() && <section className="card"><h2>Request cover</h2>
    {service.slots.filter(s => s.state === "OPEN" && !s.assignment && !clergyRoles.includes(s.requirement.role.abbreviation)).map(s =>
      <form key={s.id} action={requestSlotCover}><input type="hidden" name="slot" value={s.id} /><button>Request Cover for {s.requirement.role.name} {s.slotNumber}</button></form>)}</section>}
  </main>;
}
