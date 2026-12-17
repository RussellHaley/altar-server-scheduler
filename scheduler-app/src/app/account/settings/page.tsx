import { UrgentTextForm } from "@/components/urgent-text-form";
import { consentWording, smsMode } from "@/lib/urgent-texts";
import { savePreferences } from "./notice-actions";
import { DeviceSessions } from "@/components/device-sessions";
import { PhoneField } from "@/components/phone-field";
import { TextField } from "@/components/text-field";
import { inputLimits } from "@/lib/input-limits";
import { inputPlaceholders } from "@/lib/input-placeholders";
import { minutesPerHour } from "@/lib/time-units";
import { TimeField } from "@/components/time-field";
import { TrashButton } from "@/components/trash-button";
import { AccordionSummary } from "@/components/accordion-summary";
import { UnlinkedServerProfile } from "@/components/unlinked-server-profile";
import { auth } from "@/auth";
import { deleteAvailabilityOverride, updateAvailabilityRule, updateWeekdayPreference, updateOwnAccountContact } from "@/app/actions";
import { MarkUnavailable } from "@/components/mark-unavailable";
import { logout } from "@/app/auth-actions";
import { getHouseholdAccount, profileDisplayName as displayName } from "@/lib/household";
import { availabilityDate, parishDateKey } from "@/lib/parish-time";
import { cookies } from "next/headers";
import { NotificationSettings } from "@/components/notification-settings";
import { prisma } from "@/lib/prisma";
import { pushBrowserTokenHash, pushDeviceCookie, pushDeviceId, webPushConfig } from "@/lib/push-devices";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const registrationDate = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Vancouver" });

function timeValue(minutes: number | null | undefined) {
  if (minutes === null || minutes === undefined) return "";
  const hours = String(Math.floor(minutes / minutesPerHour)).padStart(2, "0");
  const mins = String(minutes % minutesPerHour).padStart(2, "0");
  return `${hours}:${mins}`;
}

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user?.id) return <main className="shell"><h1>Account access required</h1><p>Sign in with an enrolled account to view household assignments and availability.</p></main>;
  const account = await getHouseholdAccount(session.user.id);
  if (!account) return <main className="shell"><h1>Enrollment required</h1><p>Your sign-in is not linked to a parish account.</p><form action={logout}><button type="submit">Sign out</button></form></main>;
  const householdProfiles = [account.adultProfile, ...account.managedMinors].filter((profile) => profile !== null);
  const push = webPushConfig();
  const browserToken = push ? pushDeviceId((await cookies()).get(pushDeviceCookie)?.value) : undefined;
  const currentBrowserHash = browserToken ? pushBrowserTokenHash(browserToken) : undefined;
  const devices = push ? await prisma.pushDevice.findMany({
    where: { accountId: account.id },
    select: { id: true, browserTokenHash: true, publicKey: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  }) : [];
  return <main className="shell">
    <p><a href="/account">← My Schedule</a></p><header className="page-heading-actions"><h1>Household &amp; Settings</h1></header>
    <div className="grid">
      <section className="card"><h2>Contact</h2><dl className="details"><dt>Email</dt><dd>{account.email}</dd></dl>
        <form action={updateOwnAccountContact} className="form"><fieldset className="form-fields-two"><TextField label="Full Name" fieldClassName="field-full" name="displayName" placeholder={inputPlaceholders.fullName} defaultValue={account.displayName} maxLength={inputLimits.accountName} required /><PhoneField label="Primary phone" name="phonePrimary" defaultValue={account.phonePrimary ?? ""} /><PhoneField label="Secondary phone" name="phoneSecondary" defaultValue={account.phoneSecondary ?? ""} /></fieldset><button type="submit">Update contact</button></form>
      </section>
      <section className="card"><h2>Household profiles</h2>{householdProfiles.length === 0 ? <UnlinkedServerProfile embedded accountId={account.id} email={account.email} administrator={session.user.isAdministrator} /> : <ul className="plain-list">{householdProfiles.map((profile) => <li key={profile.id}><span><strong>{displayName(profile)}</strong><small>{profile.kind === "MINOR" ? "Child" : "Adult"} · {profile.status.toLowerCase()}</small></span></li>)}</ul>}</section>
    </div>

    <section className="card"><h2>Schedule notification preferences</h2><form className="form" action={savePreferences}>
      <label><input type="checkbox" name="email" defaultChecked={account.emailNotices} /> Email schedule changes</label>
      <label><input type="checkbox" name="remind" defaultChecked={account.servingReminders} /> Remind me before serving</label>
      <label><input type="checkbox" name="cover" defaultChecked={account.coverRequests} /> Receive requests for cover</label>
      <button>Save Preferences</button></form>
      {(smsMode() !== "paused" || Boolean(account.smsConsentAt)) && <UrgentTextForm wording={consentWording} enabled={Boolean(account.smsConsentAt)} />}
    </section>
    <DeviceSessions />
    {push && <NotificationSettings publicKey={push.publicKey} devices={devices.map((device) => ({
      id: device.id,
      registered: registrationDate.format(device.createdAt),
      current: device.browserTokenHash === currentBrowserHash,
      needsReconnect: device.publicKey !== push.publicKey,
    }))} />}

    {householdProfiles.length > 0 && <section className="card" id="availability-settings"><h2>Availability</h2><div className="availability-profiles">{householdProfiles.map((profile) => {
      const rulesByDay = new Map(profile.availabilityRules.map((rule) => [rule.dayOfWeek, rule]));
      const preferencesByDay = new Map(profile.weekdayPreferences.map((preference) => [preference.dayOfWeek, preference]));
      return <article className="availability-profile" key={profile.id}>
        <header className="section-heading-actions availability-profile-heading"><h3>{displayName(profile)}</h3><MarkUnavailable profiles={[{ id: profile.id, name: displayName(profile) }]} initialDate={parishDateKey(new Date())} label="Add Unavailable Dates" variant="secondary" /></header>
        <div>
          <section><h4>Date-Specific Availability</h4>{profile.availabilityOverrides.length === 0 ? <p>No date-specific changes.</p> : <ul className="plain-list">{profile.availabilityOverrides.map((override) => <li key={override.id}><span><strong>{override.isAvailable ? "Available" : "Unavailable"}</strong><small>{availabilityDate(override.startsAt)} to {availabilityDate(override.endsAt)}{override.reason ? ` · ${override.reason}` : ""}</small></span><form action={deleteAvailabilityOverride}><input type="hidden" name="overrideId" value={override.id} /><TrashButton type="submit" label={`Remove ${override.isAvailable ? "availability" : "unavailability"} for ${displayName(profile)}: ${availabilityDate(override.startsAt)}${override.endsAt.getTime() !== override.startsAt.getTime() ? ` – ${availabilityDate(override.endsAt)}` : ""}`} help="Remove this date-specific change. Usual weekly availability will apply." /></form></li>)}</ul>}</section>
        </div>
        <details className="weekly-availability"><AccordionSummary>Usual Weekly Availability</AccordionSummary><div className="availability-week">{weekdays.map((weekday, index) => {
          const dayOfWeek = (index + 1) % weekdays.length;
          const rule = rulesByDay.get(dayOfWeek);
          return <form action={updateAvailabilityRule} className="availability-day" key={weekday}>
            <input type="hidden" name="profileId" value={profile.id} />
            <input type="hidden" name="dayOfWeek" value={dayOfWeek} />
            <strong>{weekday}</strong>
            <TextField select label={"Status"} name="isAvailable" defaultValue={rule?.isAvailable === false ? "false" : "true"}><option value="true">Available</option><option value="false">Unavailable</option></TextField>
            <TimeField label="From" name="availableFrom" defaultValue={timeValue(rule?.availableFromMinutes)} />
            <TimeField label="Until" name="availableUntil" defaultValue={timeValue(rule?.availableUntilMinutes)} />
            <button type="submit">Save</button>
          </form>;
        })}</div></details>
        <details className="weekly-availability"><AccordionSummary>Preferred Weekday Serving Times</AccordionSummary><p className="field-help">Optional preferences help the scheduling assistant choose among qualified servers. They do not guarantee an assignment or block you from other times. Unavailable dates still take priority.</p><div className="availability-week">{weekdays.map((weekday, index) => {
          const dayOfWeek = (index + 1) % weekdays.length;
          const preference = preferencesByDay.get(dayOfWeek);
          return <form action={updateWeekdayPreference} className="availability-day" key={weekday}>
            <input type="hidden" name="profileId" value={profile.id} />
            <input type="hidden" name="dayOfWeek" value={dayOfWeek} />
            <strong>{weekday}</strong>
            <label><input type="checkbox" name="preferred" value="true" defaultChecked={Boolean(preference)} /> Usually available</label>
            <TimeField label="From (optional)" name="preferredFrom" defaultValue={timeValue(preference?.preferredFromMinutes)} />
            <TimeField label="Until (optional)" name="preferredUntil" defaultValue={timeValue(preference?.preferredUntilMinutes)} />
            <button type="submit">Save</button>
          </form>;
        })}</div></details>
      </article>;
    })}</div></section>}
  </main>;
}
