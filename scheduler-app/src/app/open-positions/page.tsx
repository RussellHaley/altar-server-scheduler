import type { Metadata } from "next";
import { auth } from "@/auth";
import { LoadingLink } from "@/components/loading-link";
import { getHouseholdAccount } from "@/lib/household";
import { assignmentUnavailable } from "@/lib/mass-availability";
import { massDate, massTime, parishDateKey, parishTimeKey, parishWeek } from "@/lib/parish-time";
import { serviceInstant } from "@/lib/zoned-time";
import { prisma } from "@/lib/prisma";
import { clergyRoles } from "../../../prisma/staffing-rules";

export const metadata: Metadata = { title: "Open positions · Guild of Saint Stephen" };

type Range = "week" | "two-weeks" | "month";
type View = "eligible" | "all";

function rangeBounds(range: Range, now: Date) {
  const today = parishDateKey(now);
  if (range === "week") return { start: parishWeek(now).start, end: parishWeek(now).end };
  if (range === "two-weeks") {
    const end = new Date(`${today}T00:00:00Z`);
    end.setUTCDate(end.getUTCDate() + 13);
    return { start: today, end: parishDateKey(end) };
  }
  const [year, month] = today.split("-").map(Number);
  const end = new Date(Date.UTC(year, month, 0));
  return { start: today, end: parishDateKey(end) };
}

function nextDate(date: string) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return parishDateKey(value);
}

const ranges: { id: Range; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "two-weeks", label: "Next two weeks" },
  { id: "month", label: "This month" },
];

export default async function OpenPositionsPage({ searchParams }: { searchParams: Promise<{ range?: string; view?: string }> }) {
  const session = await auth();
  if (!session?.user?.id || session.user.childProfileId) return <main className="shell"><h1>Open Positions</h1><p>Sign in with an adult parish account to browse open serving positions.</p><p><a href="/">Go to sign-in</a></p></main>;
  const account = await getHouseholdAccount(session.user.id);
  if (!account) return <main className="shell"><h1>Open Positions</h1><p>Your sign-in is not linked to a parish account.</p></main>;

  const query = await searchParams;
  const range: Range = ranges.some(({ id }) => id === query.range) ? query.range as Range : "week";
  const view: View = query.view === "all" ? "all" : "eligible";
  const now = new Date();
  const bounds = rangeBounds(range, now);
  const startsAt = { gte: now, lt: serviceInstant(nextDate(bounds.end), "00:00") };
  const masses = await prisma.service.findMany({
    where: { startsAt, cancelledAt: null, rota: { state: "PUBLISHED" } },
    include: { slots: {
      where: { state: "OPEN", assignment: null, requirement: { role: { isActive: true, abbreviation: { notIn: [...clergyRoles] } } } },
      include: { requirement: { include: { role: true } } },
      orderBy: [{ requirement: { displayOrder: "asc" } }, { slotNumber: "asc" }],
    } },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
  });
  const profile = account.adultProfile;
  const conflicts = profile && masses.length ? await prisma.assignment.findMany({
    where: { profileId: profile.id, slot: { state: "ASSIGNED", service: { startsAt, cancelledAt: null, rota: { state: "PUBLISHED" } } } },
    select: { slot: { select: { serviceId: true, service: { select: { startsAt: true } } } } },
  }) : [];
  const conflictingTimes = new Set(conflicts.map(({ slot }) => +slot.service.startsAt));

  const rows = masses.flatMap((mass) => mass.slots.map((slot) => {
    const qualified = Boolean(profile?.status === "ACTIVE" && profile.qualifications.some((qualification) => qualification.roleId === slot.requirement.roleId));
    const available = profile ? !assignmentUnavailable({ ...profile, serviceUnavailabilities: profile.serviceUnavailabilities.filter((entry) => entry.serviceId === mass.id) }, mass.id, mass.startsAt) : false;
    const noConflict = !conflictingTimes.has(+mass.startsAt);
    const dayOfWeek = new Date(`${parishDateKey(mass.startsAt)}T00:00:00Z`).getUTCDay();
    const preference = profile?.weekdayPreferences.find((entry) => entry.dayOfWeek === dayOfWeek);
    const [hour, minute] = parishTimeKey(mass.startsAt).split(":").map(Number);
    const minutes = hour * 60 + minute;
    const preferred = Boolean(preference && (preference.preferredFromMinutes === null || minutes >= preference.preferredFromMinutes) &&
      (preference.preferredUntilMinutes === null || minutes <= preference.preferredUntilMinutes));
    return { mass, slot, eligible: qualified && available && noConflict, preferred };
  })).filter((row) => view === "all" || row.eligible)
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || Number(b.preferred) - Number(a.preferred) ||
      +a.mass.startsAt - +b.mass.startsAt || a.slot.requirement.displayOrder - b.slot.requirement.displayOrder || a.slot.slotNumber - b.slot.slotNumber);

  const profileName = profile ? `${profile.firstName} ${profile.lastName}` : "your server profile";
  return <main className="shell open-positions-page">
    <p><LoadingLink href="/account" pendingLabel="Opening My Schedule…">← My Schedule</LoadingLink></p>
    <header className="page-heading-actions"><h1>Open Positions</h1></header>
    <p>Browse unfilled positions on published Masses. You can volunteer for positions you are qualified and available to serve.</p>
    <nav className="open-position-filters" aria-label="Date range">
      {ranges.map(({ id, label }) => <LoadingLink key={id} href={`/open-positions?${new URLSearchParams({ range: id, view })}`} ariaCurrent={range === id ? "true" : undefined}>{label}</LoadingLink>)}
    </nav>
    <nav className="open-position-filters" aria-label="Positions to show">
      <LoadingLink href={`/open-positions?${new URLSearchParams({ range, view: "eligible" })}`} ariaCurrent={view === "eligible" ? "true" : undefined}>I’m eligible</LoadingLink>
      <LoadingLink href={`/open-positions?${new URLSearchParams({ range, view: "all" })}`} ariaCurrent={view === "all" ? "true" : undefined}>All open positions</LoadingLink>
    </nav>
    {view === "eligible" && !profile && <p className="service-form-notice">Link a server profile to {profileName} to see positions matched to your qualifications.</p>}
    {view === "eligible" && profile && <p className="field-help">Showing positions matched to {profileName}’s qualifications, availability, and current assignments. Preferred weekday times appear first; they do not limit this list.</p>}
    {rows.length ? <ol className="open-position-list">{rows.map(({ mass, slot, eligible }) => <li key={slot.id} className="open-position-item">
      <div><h2>{mass.name}</h2><p><time dateTime={mass.startsAt.toISOString()}>{massDate(mass.startsAt)} · {massTime(mass.startsAt)}</time></p>{mass.location && <p>{mass.location}</p>}<p>{slot.requirement.role.name}{slot.slotNumber > 1 ? ` · Position ${slot.slotNumber}` : ""}</p></div>
      <div className="open-position-status">{eligible ? <span>Eligible</span> : view === "all" ? <span>Not eligible</span> : null}<LoadingLink className="quiet-button" href={`/volunteer/${mass.id}`} pendingLabel="Opening Mass…">{eligible ? "View & Volunteer" : "View Mass"}</LoadingLink></div>
    </li>)}</ol> : <section className="card"><h2>No positions found</h2><p>{view === "eligible" ? profile ? "There are no open positions matching your qualifications and availability in this date range." : "Link your server profile to see positions you may be able to fill." : "There are no open server positions on published Masses in this date range."}</p></section>}
  </main>;
}
