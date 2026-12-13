import type { Metadata } from "next";
import { ExternalResourceLink } from "@/components/external-resource-link";
import { NavigationIcon } from "@/components/navigation-icon";
import { serverResources } from "@/lib/server-resources";
import { SchedulerInstallHelp } from "@/components/scheduler-install";

export const metadata: Metadata = { title: "Help · Guild of Saint Stephen" };

export default function HelpPage() {
  const appVersion = process.env.APP_VERSION || "Development";
  return <main className="shell help-page">
    <header className="topbar"><h1>Help</h1></header>
    <SchedulerInstallHelp />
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
    <p className="help-version">Version {appVersion}</p>
  </main>;
}
