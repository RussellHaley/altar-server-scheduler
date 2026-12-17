import { HouseholdNotices } from "@/components/household-notices";
import { utcDateKey } from "@/lib/calendar-date";
import { TrashButton } from "@/components/trash-button";
import { AccordionSummary } from "@/components/accordion-summary";
import { UnlinkedServerProfile } from "@/components/unlinked-server-profile";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { logout } from "@/app/auth-actions";
import { deleteAvailabilityOverride } from "@/app/actions";
import { MarkUnavailable } from "@/components/mark-unavailable";
import { ServingMass } from "@/components/serving-mass";
import { LoadingLink } from "@/components/loading-link";
import { getHouseholdAccount, getUpcomingAssignments, profileDisplayName } from "@/lib/household";
import { massDate, massTime, availabilityDate, parishDateKey } from "@/lib/parish-time";
import { splitServingSchedule } from "@/lib/serving-schedule";

export const metadata: Metadata = { title: "My serving schedule · Guild of Saint Stephen" };

export default async function AccountPage() {
  const session = await auth();
  if (session?.user?.childProfileId) {
    const assignments = await getUpcomingAssignments([session.user.childProfileId]);
    return <main className="shell"><h1>My serving schedule</h1>
      {assignments.length ? <ul className="plain-list">{assignments.map(a => <li key={a.id}>{massDate(a.slot.service.startsAt)} at {massTime(a.slot.service.startsAt)} · {a.slot.service.name} · {a.slot.requirement.role.name}</li>)}</ul> : <p>No upcoming assignments.</p>}
      <form action={logout}><button>Sign Out</button></form></main>;
  }
  if (!session?.user?.id) return <main className="shell"><h1>Sign in to see your serving schedule</h1><p><a href="/">Go to sign-in</a></p></main>;
  const account = await getHouseholdAccount(session.user.id);
  if (!account) return <main className="shell"><h1>Enrollment required</h1><p>Your sign-in is not linked to a parish account.</p><form action={logout}><button type="submit">Sign out</button></form></main>;

  const profiles = [account.adultProfile, ...account.managedMinors].filter((profile) => profile !== null);
  if (profiles.length === 0) return <main className="shell serving-home"><header className="dashboard-heading"><h1>My serving schedule</h1></header><HouseholdNotices accountId={account.id} /><UnlinkedServerProfile accountId={account.id} email={account.email} administrator={session.user.isAdministrator} /></main>;
  const assignments = profiles.length ? await getUpcomingAssignments(profiles.map((profile) => profile.id)) : [];
  const now = new Date();
  const today = parishDateKey(now);
  const schedule = splitServingSchedule(assignments, now);
  const ownProfileId = account.adultProfile?.id;
  const showNames = profiles.length > 1 || !ownProfileId;
  const choices = profiles.map((profile) => ({ id: profile.id, name: profileDisplayName(profile) }));
  const overrides = profiles.flatMap((profile) => profile.availabilityOverrides
    .filter((override) => !override.isAvailable && utcDateKey(override.endsAt) >= today)
    .map((override) => ({ ...override, profileName: profileDisplayName(profile) })))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const emptyWeekMessage = assignments.length === 0
    ? ownProfileId ? "You are not currently scheduled to serve." : "No one in your household is currently scheduled to serve."
    : ownProfileId ? "You have no upcoming assignments this week." : "No upcoming household assignments this week.";
  const massProps = { profiles, ownProfileId, showNames };
  const groups = [
    { id: "this-week", title: "This week", masses: schedule.thisWeek, detail: `${schedule.week.label} · Monday–Sunday`, empty: emptyWeekMessage, open: true },
    { id: "next-week", title: "Next week", masses: schedule.nextWeek, detail: `${schedule.nextWeekRange.label} · Monday–Sunday`, empty: "No upcoming assignments next week.", open: true },
    { id: "later", title: "Later assignments", masses: schedule.later, detail: `${schedule.later.length} ${schedule.later.length === 1 ? "Mass" : "Masses"}`, empty: "No later assignments have been published.", open: false },
  ];

  return <main className="shell serving-home">
    <header className="dashboard-heading" id="availability"><h1>My serving schedule</h1><div className="dashboard-actions"><LoadingLink className="serving-button" href="/open-positions" pendingLabel="Opening Open Positions…">Open Positions</LoadingLink><MarkUnavailable profiles={choices} initialDate={today} /></div></header>
    <HouseholdNotices accountId={account.id} />
    <div className={`serving-layout${overrides.length ? "" : " serving-layout-no-availability"}`}>
      <div className="serving-schedule">{groups.map((group) => <details key={group.id} open={group.open} className="schedule-group" aria-labelledby={`${group.id}-heading`}>
        <AccordionSummary className="schedule-section-heading" detail={group.detail}><h2 id={`${group.id}-heading`}>{group.title}</h2></AccordionSummary>
        {group.masses.length === 0 ? <div className="schedule-empty"><p>{group.empty}</p></div> : <>
          {ownProfileId && group.id !== "later" && !group.masses.some((mass) => mass.assignments.some((assignment) => assignment.profileId === ownProfileId)) && <p className="own-week-status">You have no upcoming assignments {group.id === "this-week" ? "this" : "next"} week. Your household’s assignments are below.</p>}
          <ol className="serving-services">{group.masses.map((mass) => <li key={mass.service.id}><ServingMass assignments={mass.assignments} {...massProps} /></li>)}</ol>
        </>}
      </details>)}</div>
      {overrides.length > 0 && <aside className="serving-sidebar" aria-label="Availability">
        <section className="serving-panel"><h2>Unavailable dates</h2><p className="field-help">Applies to all Masses on these dates.</p><ul className="unavailable-list">{overrides.map((override) => <li key={override.id}><div>{showNames && <strong>{override.profileName}</strong>}<span>{availabilityDate(override.startsAt)}{override.endsAt.getTime() !== override.startsAt.getTime() ? ` – ${availabilityDate(override.endsAt)}` : ""}</span>{override.reason && <small>{override.reason}</small>}</div>{override.createdById === account.id && <form action={deleteAvailabilityOverride}><input type="hidden" name="overrideId" value={override.id} /><TrashButton type="submit" label={`Remove unavailability${showNames ? ` for ${override.profileName}` : ""}: ${availabilityDate(override.startsAt)}${override.endsAt.getTime() !== override.startsAt.getTime() ? ` – ${availabilityDate(override.endsAt)}` : ""}`} help="Remove this whole-day unavailability block. Mass-only withdrawals are managed separately." /></form>}</li>)}</ul></section>
      </aside>}
    </div>
  </main>;
}
