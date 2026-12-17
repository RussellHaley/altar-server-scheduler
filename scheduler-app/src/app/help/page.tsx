import type { Metadata } from "next";
import { ExternalResourceLink } from "@/components/external-resource-link";
import { NavigationIcon } from "@/components/navigation-icon";
import { serverResources } from "@/lib/server-resources";
import { SchedulerInstallHelp } from "@/components/scheduler-install";

export const metadata: Metadata = { title: "Help · Guild of Saint Stephen" };

export default function HelpPage() {
  const appVersion = process.env.APP_VERSION || "Development";
  const revision = process.env.APP_REVISION;
  return <main className="shell help-page">
    <header className="topbar"><h1>Help</h1></header>
    <SchedulerInstallHelp />
    <section className="card" id="notifications" aria-labelledby="help-notifications-heading">
      <h2 id="help-notifications-heading">Notifications</h2>
      <p>Open <strong>Household &amp; Settings</strong>, choose <strong>Enable Notifications</strong>, and select <strong>Allow</strong> when your browser asks. Once the device is connected, choose <strong>Send Test Notification</strong>.</p>
      <p><strong>Brave on Windows.</strong> Enter <code>brave://settings/privacy</code> in the address bar, turn on <strong>Use Google services for push messaging</strong>, and restart Brave. Return to Scheduler and enable notifications.</p>
      <p><strong>Microsoft Edge on Windows.</strong> If the permission prompt does not appear, open the site information icon beside the address bar, choose <strong>Site settings</strong>, and set <strong>Notifications</strong> to <strong>Allow</strong>. Reload Scheduler and enable notifications again.</p>
    </section>
    <section className="card" aria-labelledby="server-resources-heading">
      <h2 id="server-resources-heading">Altar server resources</h2>
      <p className="field-help">Parish guides and reference materials. Links open in a new tab.</p>
      <ul className="help-resources">{Object.entries(serverResources).map(([key, resource]) => <li key={key}>
        <ExternalResourceLink href={resource.href} className="help-resource-link" help={`Open ${resource.title} in a new tab`}>
          <span><strong>{resource.title}</strong><span className="help-resource-description">{resource.description}</span><span className="field-help">{resource.format}</span></span>
          <NavigationIcon name="external" />
        </ExternalResourceLink>
      </li>)}</ul>
    </section>
    <section className="card" id="device-access"><h2>Sign in on another device</h2>
      <p>Open the parish invitation and confirm the account name. In Household &amp; Settings, choose Add a Device and scan its QR on the new device. Enter the number shown there on the approving device. If you are signed out everywhere, request a code at your verified email or contact the parish.</p>
      <p>Guardians can give a child access to their own serving schedule and remove that access. Sign out a lost device in Household &amp; Settings. If it can still read your email, contact the parish for account recovery.</p>
    </section>
    <section className="card"><h2>Schedule changes and urgent texts</h2>
      <p>Open My Schedule to read household notices. Household &amp; Settings lets you choose email, serving reminders, cover requests and device notifications. A guardian receives notices for children they manage.</p>
      <p>When the parish enables urgent texts, verify your mobile number and confirm consent. Turn texts off in Settings or reply STOP. Contact the parish directly for urgent help.</p>
    </section>
    <section className="card help-version" aria-labelledby="help-about-heading">
      <h2 id="help-about-heading">About</h2>
      <p>Version <code>{appVersion}</code></p>
      {revision && <p>Commit <code>{revision}</code></p>}
    </section>
  </main>;
}
