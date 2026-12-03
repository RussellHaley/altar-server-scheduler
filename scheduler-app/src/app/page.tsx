import { isoDateFormat } from "@/lib/calendar-date";
import { profileDisplayName } from "@/lib/household";
import type { CalendarScope } from "@/lib/calendar-scope";
import { CalendarScopeFilter } from "@/components/calendar-scope-filter";
import { householdCalendarRoles, ownCalendarRoles, ownCalendarUndos } from "@/lib/calendar-assignments";
import { RotaCalendar } from "@/components/rota-calendar";
import { calendarServices, calendarMonth, calendarMonthChoices } from "@/lib/calendar-month";
import { parishDateKey as localDateKey } from "@/lib/parish-time";
import { StaffingBadge } from "@/components/staffing-badge";
import { massStaffing } from "@/lib/mass-staffing";
import { staffingSelect } from "@/lib/staffing-query";
import { auth } from "@/auth";
import { logout } from "@/app/auth-actions";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

const parishTimeZone = "America/Vancouver";
function serviceHref(month: string, serviceId: string) {
  return `/?calendar=1&month=${month}&service=${encodeURIComponent(serviceId)}`;
}

export default async function Home({ searchParams }: { searchParams: Promise<{ rota?: string; month?: string; service?: string; calendar?: string; scope?: string }> }) {
  const session = await auth();
  const query = await searchParams;
  if (session?.user?.id && !session.user.isAdministrator && query.calendar !== "1" && !query.service && !query.rota && !query.month) redirect("/account");
  const rotas = await prisma.rota.findMany({
    where: { state: "PUBLISHED" },
    include: { services: { where: { cancelledAt: null }, orderBy: { startsAt: "asc" }, select: { id: true, name: true, startsAt: true, liturgicalColor: true, cottaStyle: true, template: { select: { key: true } }, slots: { select: staffingSelect } } } },
    orderBy: { startDate: "desc" },
  });
  const today = localDateKey(new Date());
  const month = calendarMonth(rotas, query.rota, query.month, today.slice(0, isoDateFormat.monthLength));
  const services = calendarServices(rotas);
  const selectedService = session?.user?.id && query.service
    ? await prisma.service.findFirst({
        where: { id: query.service, cancelledAt: null, rota: { state: "PUBLISHED" } },
        include: { template: { select: { key: true } }, slots: { orderBy: { requirement: { displayOrder: "asc" } }, include: { assignment: { include: { profile: true } }, requirement: { include: { role: true } } } } },
      })
    : null;

  const scope: CalendarScope = session?.user?.id && (query.scope === "household" || query.scope === "needs-servers") ? query.scope : "all";
  const scopeQuery = scope === "all" ? "" : `&scope=${scope}`;
  const calendarServiceIds = services.map((service) => service.id);
  const [ownRoles, ownUndos, householdRoles] = await Promise.all([ownCalendarRoles(session?.user?.id, calendarServiceIds), ownCalendarUndos(session?.user?.id, calendarServiceIds), householdCalendarRoles(session?.user?.id, calendarServiceIds)]);

  return <main className="shell calendar-shell parish-calendar-page">
    {(!session?.user?.id || !rotas.length) && <header className="topbar"><div><h1>Parish Rota</h1></div>{!session?.user?.id && <div className="home-menu"><a className="serving-button public-sign-in-link" href="/signin">Sign In</a></div>}</header>}
    {session && !session.user.id && <section className="card"><p>Your Google account is signed in but is not enrolled in the parish scheduler. Ask an administrator for an invitation to access assignments.</p><form action={logout}><button type="submit">Sign out</button></form></section>}

    {!rotas.length ? <section className="card public-rota-empty"><h2>No Published Rota Yet</h2><p>Sign in to see your serving schedule or manage parish rotas.</p></section> : <>
      <header className="rota-page-heading"><div>{session?.user?.id && <h1>Parish rota</h1>}</div>
        {session?.user?.id && <CalendarScopeFilter scope={scope} href={`/?calendar=1&month=${month}`} />}
      </header>
      <RotaCalendar signInToVolunteer={!session?.user?.id} months={calendarMonthChoices(rotas, month, today.slice(0, isoDateFormat.monthLength))} month={month} currentMonthHref={`/?calendar=1&month=${today.slice(0, isoDateFormat.monthLength)}${scopeQuery}`} scope={scope} monthHref={(value) => `/?calendar=1&month=${value}${scopeQuery}`} masses={services.map((service) => ({ ...service, published: true, ownRole: ownRoles.get(service.id), householdRoles: householdRoles.get(service.id), withdrawalUndo: ownUndos.get(service.id), staffing: massStaffing(service.template?.key, service.slots), href: session?.user?.id ? `${serviceHref(month, service.id)}${scopeQuery}#assignments` : undefined }))} />
      {selectedService && <section className="card" id="assignments"><h2>{selectedService.name}</h2><StaffingBadge startsAt={selectedService.startsAt} serviceId={selectedService.id} status={massStaffing(selectedService.template?.key, selectedService.slots)} /><p>{new Intl.DateTimeFormat("en-CA", { dateStyle: "full", timeStyle: "short", timeZone: parishTimeZone }).format(selectedService.startsAt)}</p><ul>{selectedService.slots.filter((slot) => slot.state !== "CANCELLED").map((slot) => <li key={slot.id}>{slot.requirement.role.abbreviation} {slot.slotNumber}: {slot.assignment ? profileDisplayName(slot.assignment.profile) : <em>Open</em>}</li>)}</ul></section>}
    </>}
  </main>;
}
