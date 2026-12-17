import { isoDateFormat } from "@/lib/calendar-date";
import { ownCalendarRoles, ownCalendarUndos } from "@/lib/calendar-assignments";
import { CalendarRotaStatus } from "@/components/calendar-rota-status";
import { RotaCalendar } from "@/components/rota-calendar";
import { calendarServices, calendarMonth, calendarMonthChoices, calendarMonthRotas } from "@/lib/calendar-month";
import { canEditRota } from "@/lib/rota-state";
import { parishDateKey as localDateKey } from "@/lib/parish-time";
import { massStaffing } from "@/lib/mass-staffing";
import { staffingSelect } from "@/lib/staffing-query";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export default async function AdminCalendarPage({ searchParams }: { searchParams: Promise<{ rota?: string; month?: string; day?: string; massDeleted?: string }> }) {
  const session = await auth();
  if (!session?.user?.isAdministrator) return <main className="shell"><h1>Administrator access required</h1><p>Sign in with an approved administrator account.</p></main>;

  const query = await searchParams;
  const rotas = await prisma.rota.findMany({
    include: {
      services: {
        where: { cancelledAt: null },
        orderBy: { startsAt: "asc" },
        include: { template: { select: { key: true } }, slots: { select: {
          ...staffingSelect,
          slotNumber: true,
          assignment: { select: { profileId: true, profile: { select: { firstName: true, lastName: true } } } },
        } } },
      },
    },
    orderBy: { startDate: "desc" },
  });
  const currentMonth = localDateKey(new Date()).slice(0, isoDateFormat.monthLength);
  const month = calendarMonth(rotas, query.rota, query.month, currentMonth);
  const activeRotas = rotas.filter((candidate) => canEditRota(candidate.state));

  const selectedDay = query.day && /^\d{4}-\d{2}-\d{2}$/.test(query.day) ? query.day : undefined;
  const services = calendarServices(activeRotas);
  const publishedRotaIds = new Set(activeRotas.filter((rota) => rota.state === "PUBLISHED").map((rota) => rota.id));
  const calendarRoster = (slots: typeof services[number]["slots"]) => {
    const counts = new Map<string, number>();
    for (const slot of slots) if (slot.state !== "CANCELLED") counts.set(slot.requirement.role.name, (counts.get(slot.requirement.role.name) ?? 0) + 1);
    const label = (slot: typeof slots[number]) => `${slot.requirement.role.name}${(counts.get(slot.requirement.role.name) ?? 0) > 1 ? ` ${slot.slotNumber}` : ""}`;
    return {
      assigned: slots.flatMap((slot) => slot.assignment ? [{ name: `${slot.assignment.profile.firstName} ${slot.assignment.profile.lastName}`, role: label(slot) }] : []),
      open: slots.filter((slot) => slot.state === "OPEN" && !slot.assignment).map(label),
    };
  };

  const calendarServiceIds = services.map((service) => service.id);
  const [ownRoles, ownUndos] = await Promise.all([ownCalendarRoles(session?.user?.id, calendarServiceIds), ownCalendarUndos(session?.user?.id, calendarServiceIds)]);

  return <main className="shell calendar-shell admin-calendar-page">
    <header className="rota-page-heading">
      <h1>Administration calendar</h1>
    </header>
    {query.massDeleted === "1" && <p className="availability-saved" role="status">Mass deleted.</p>}
    <RotaCalendar months={calendarMonthChoices(activeRotas, month, currentMonth)} rotaStatus={<CalendarRotaStatus rotas={calendarMonthRotas(activeRotas, month).map(({ id, name, state }) => ({ id, name, state }))} />} month={month} currentMonthHref={`/admin/calendar?month=${currentMonth}`} selectedDay={selectedDay} monthHref={(value) => `/admin/calendar?${new URLSearchParams({ month: value })}`} masses={services.map((service) => ({ ...service, published: publishedRotaIds.has(service.rotaId), ownRole: ownRoles.get(service.id), withdrawalUndo: ownUndos.get(service.id), staffing: massStaffing(service.template?.key, service.slots), roster: calendarRoster(service.slots), href: `/admin/services/${service.id}` }))} />
  </main>;
}
