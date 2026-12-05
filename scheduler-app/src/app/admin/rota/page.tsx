import { utcDateKey } from "@/lib/calendar-date";
import { PageNotices } from "@/components/page-notices";
import { AccordionSummary } from "@/components/accordion-summary";
import { LoadingLink } from "@/components/loading-link";
import { CurrentRotaTable, RotaTable } from "@/components/rota-table";
import type { RotaListRow } from "@/lib/rota-list";
import { availabilityDate } from "@/lib/parish-time";
import { massStaffing } from "@/lib/mass-staffing";
import { CustomRotaDialog } from "@/components/custom-rota-dialog";
import { CalendarImportDialog } from "@/components/calendar-import-dialog";
import { canEditRota, rotaStateInfo } from "@/lib/rota-state";
import { NavigationIcon } from "@/components/navigation-icon";
import { staffingSelect } from "@/lib/staffing-query";
import { auth } from "@/auth";
import { loadStarterTemplates } from "@/app/actions";
import { prisma } from "@/lib/prisma";
import { AddMassDialog } from "@/components/add-mass-dialog";
import { parishDateKey } from "@/lib/parish-time";
import { readMonthlyConfiguration } from "@/lib/monthly-schedule";

export default async function RotaAdminPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  const session = await auth();
  if (!session?.user?.isAdministrator) return <main className="shell"><h1>Administrator access required</h1></main>;
  const [rotas, templates, templateCount] = await Promise.all([
    prisma.rota.findMany({ include: { services: { select: { cancelledAt: true, template: { select: { key: true } }, slots: { select: staffingSelect } } } }, orderBy: [{ startDate: "asc" }, { endDate: "asc" }, { id: "asc" }] }),
    prisma.serviceTemplate.findMany({ where: { isActive: true, requirements: { some: {} } }, orderBy: { name: "asc" } }),
    prisma.serviceTemplate.count(),
  ]);
  const now = new Date(), today = parishDateKey(now);
  const noticeId = "rota-admin-notices";
  const active = rotas.filter((rota) => canEditRota(rota.state));
  const upcoming = active.filter((rota) => utcDateKey(rota.endDate) >= today);
  const past = active.filter((rota) => utcDateKey(rota.endDate) < today).reverse();
  const closed = rotas.filter((rota) => !canEditRota(rota.state)).reverse();
  const longDate = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
  const tableRows = (items: typeof rotas): RotaListRow[] => items.map((rota) => {
    const activeMasses = rota.services.filter((mass) => !mass.cancelledAt);
    return {
      id: rota.id, name: rota.name, state: rota.state,
      startDate: utcDateKey(rota.startDate), endDate: utcDateKey(rota.endDate),
      dates: `${availabilityDate(rota.startDate)} – ${availabilityDate(rota.endDate)}`,
      searchText: [rota.name, rotaStateInfo(rota.state).label, rota.state === "PUBLISHED" ? "Published" : "Unpublished", longDate.format(rota.startDate), longDate.format(rota.endDate), utcDateKey(rota.startDate), utcDateKey(rota.endDate)].join(" "),
      massCount: activeMasses.length,
      deletionMassCount: rota.services.length,
      assignmentCount: rota.services.reduce((total, mass) => total + mass.slots.filter((slot) => slot.assignment).length, 0),
      unfilled: activeMasses.reduce((total, mass) => total + massStaffing(mass.template?.key, mass.slots).missing, 0),
      updatedAt: rota.updatedAt.toISOString(), publishedAt: rota.publishedAt?.toISOString() ?? "",
    };
  });
  return <main className="shell rota-admin-page">
    <header className="rota-admin-page-heading"><div><h1>Rotas &amp; Masses</h1></div>
      <div className="rota-page-actions" aria-label="Rota actions"><CalendarImportDialog /><CustomRotaDialog today={today} /><AddMassDialog noticeId={noticeId} today={today} templates={templates} rotas={active.map((rota) => ({ id: rota.id, name: rota.name, min: utcDateKey(rota.startDate), max: utcDateKey(rota.endDate), published: rota.state === "PUBLISHED", configuration: readMonthlyConfiguration(rota.sourceMetadata) }))} /><LoadingLink className="serving-button add-month-button" href="/admin/rota/new-month" pendingLabel="Opening month builder…"><NavigationIcon name="plus" />Add a New Month</LoadingLink></div>
    </header>
    <PageNotices id={noticeId} />
    {deleted === "1" && <p role="status" className="form-success">Rota deleted.</p>}
    {templates.length === 0 && <section className="card">
      <h2>{templateCount === 0 ? "Set up Mass forms" : "No Mass forms are available"}</h2><p>Each Mass form defines its serving positions.</p>
      {templateCount === 0 ? <><p>Load the Mass forms to begin. Your rotas and accounts will be kept.</p><form action={loadStarterTemplates}><button type="submit">Load Mass forms</button></form></> : <p>An active Mass form with serving positions is needed before adding Masses.</p>}
    </section>}
    <CurrentRotaTable rows={tableRows(upcoming)} emptyMessage={rotas.length ? "No current or upcoming rotas. Add a new month to begin planning." : "No rotas yet. Add a new month, or create a custom rota for a different date range."} />
    {past.length > 0 && <details className="rota-history"><AccordionSummary detail={<span>{past.length} rota{past.length === 1 ? "" : "s"}</span>}>Past Rotas</AccordionSummary><RotaTable rows={tableRows(past)} label="Past rotas" direction="descending" /></details>}
    {closed.length > 0 && <details className="rota-history"><AccordionSummary detail={<span>{closed.length} rota{closed.length === 1 ? "" : "s"}</span>}>Closed Rotas</AccordionSummary><p className="field-help">Archived, cancelled and replaced rotas are kept for reference.</p><RotaTable rows={tableRows(closed)} label="Closed rotas" direction="descending" /></details>}

  </main>;
}
