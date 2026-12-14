import { cancellationPreview, cancellationSlots } from "@/lib/mass-cancellation";
import { utcDateKey } from "@/lib/calendar-date";
import { PageNotices } from "@/components/page-notices";
import { DeleteRotaButton } from "@/components/delete-rota-button";
import { staffingSelect } from "@/lib/staffing-query";
import { CalendarLink } from "@/components/calendar-link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { MonthServiceEditor } from "@/components/month-service-editor";
import { AddMassDialog } from "@/components/add-mass-dialog";
import { prisma } from "@/lib/prisma";
import { massDate, massTime, parishDateKey } from "@/lib/parish-time";
import { massDeletionCounts, massDeletionDetails, massDeletionSlotCounts } from "@/lib/mass-deletion";
import { serviceTimeValue } from "@/lib/zoned-time";
import { readMonthlyConfiguration } from "@/lib/monthly-schedule";
import { RotaPublicationControl } from "@/components/rota-publication-control";
import { canDeleteRota, canEditRota } from "@/lib/rota-state";
import { massStaffing } from "@/lib/mass-staffing";
import { Breadcrumbs } from "@/components/breadcrumbs";

export default async function RotaServicesPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ massDeleted?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.isAdministrator) return <main className="shell"><h1>Administrator access required</h1></main>;
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [rota, templates] = await Promise.all([
    prisma.rota.findUnique({ where: { id }, include: { services: { orderBy: { startsAt: "asc" }, include: {
      template: { select: { key: true } },
      _count: massDeletionCounts,
      slots: { select: { ...staffingSelect, ...cancellationSlots, _count: massDeletionSlotCounts,
        assignment: { select: { ...staffingSelect.assignment.select, ...cancellationSlots.assignment.select } },
      } },
    } } } }),
    prisma.serviceTemplate.findMany({ where: { isActive: true, requirements: { some: {} } }, orderBy: { name: "asc" } }),
  ]);
  if (!rota) notFound();
  const activeMasses = rota.services.filter((mass) => !mass.cancelledAt);
  const min = utcDateKey(rota.startDate), max = utcDateKey(rota.endDate);
  const today = parishDateKey(new Date());
  const noticeId = `rota-${rota.id}-notices`;
  const editable = canEditRota(rota.state);
  const configuration = readMonthlyConfiguration(rota.sourceMetadata);
  const patternChoices = (metadata: unknown) => {
    const ruleId = metadata && typeof metadata === "object" && "ruleId" in metadata ? metadata.ruleId : undefined;
    return configuration?.rules.find((rule) => rule.id === ruleId)?.templateChoices;
  };
  return <main className="shell monthly-page">
    <Breadcrumbs items={[{ label: "Rotas & Masses", href: "/admin/rota" }, { label: rota.name }]} />
    <header className="rota-service-heading">
      <div><h1><CalendarLink href={`/admin/calendar?rota=${rota.id}`} className="rota-title-calendar-link" help={`View ${rota.name} in the calendar`}>{rota.name}</CalendarLink></h1><div className="rota-heading-meta"><span>{activeMasses.length} Masses</span></div></div>
      <div className="rota-review-actions">
        {editable && <AddMassDialog noticeId={noticeId} today={today} templates={templates} rotas={[{ id: rota.id, name: rota.name, min, max, published: rota.state === "PUBLISHED", configuration }]} />}
        <RotaPublicationControl rotaId={rota.id} rotaName={rota.name} massCount={activeMasses.length} unfilled={activeMasses.reduce((total, service) => total + massStaffing(service.template?.key, service.slots).missing, 0)} publishedAt={rota.publishedAt?.toISOString() ?? ""} state={rota.state} />
      </div>
    </header>
    <PageNotices id={noticeId} />
    {query.massDeleted === "1" && <p className="availability-saved" role="status">Mass deleted.</p>}
    {configuration && <p><a href={`/admin/rota/${rota.id}/configuration`}>Download saved monthly configuration (JSON)</a></p>}
    <MonthServiceEditor rotaId={rota.id} templates={templates} min={min} max={max} published={rota.state === "PUBLISHED"} deleteAction={canDeleteRota(rota.state) ? <DeleteRotaButton rotaId={rota.id} rotaName={rota.name} massCount={rota.services.length} assignmentCount={rota.services.reduce((total, mass) => total + mass.slots.filter((slot) => slot.assignment).length, 0)} updatedAt={rota.updatedAt.toISOString()} published={rota.state === "PUBLISHED"} /> : undefined}
      initial={activeMasses.map((service) => ({
        id: service.id, name: service.name, date: parishDateKey(service.startsAt), time: serviceTimeValue(service.startsAt),
        templateId: service.templateId ?? "", liturgicalColor: service.liturgicalColor, cottaStyle: service.cottaStyle,
        staffingSlots: service.slots, hasAssignments: service.slots.some((slot) => slot.assignment), templateChoices: patternChoices(service.sourceMetadata),
        cancellation: cancellationPreview(service, rota.state),
        deletion: editable ? {
          ...massDeletionDetails({ ...service, rota }), serviceId: service.id, name: service.name,
          dateTime: `${massDate(service.startsAt)} · ${massTime(service.startsAt)}`,
        } : undefined,
      }))} />
  </main>;
}
