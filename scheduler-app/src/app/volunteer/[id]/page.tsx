import { liturgicalColour } from "@/lib/liturgical-colour";
import { MassLiturgicalDetails } from "@/components/mass-liturgical-details";
import { ownCalendarRoles, ownCalendarUndos } from "@/lib/calendar-assignments";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { volunteerOptions } from "@/lib/volunteering";
import { volunteerSignInHref } from "@/lib/sign-in-destination";
import { VolunteerPageForm } from "@/components/volunteer-page-form";

export default async function VolunteerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect(volunteerSignInHref(id));
  const options = await volunteerOptions(prisma, session.user.id, id);
  const details = options.massDetails;
  const [ownRoles, ownUndos] = await Promise.all([ownCalendarRoles(session.user.id, details ? [id] : []), ownCalendarUndos(session.user.id, details ? [id] : [])]);
  return <main className="shell volunteer-page">
    <header className="dashboard-heading"><h1>Volunteer for Mass</h1></header>
    <section className="card">
      {options.when && <div className="volunteer-page-mass mass-colour-summary" data-liturgical-colour={liturgicalColour(details?.liturgicalColor)?.key}>
        <h2>{options.name}</h2><p>{options.when}</p>
        <MassLiturgicalDetails colour={details?.liturgicalColor} cottaStyle={details?.cottaStyle} />
        {details?.liturgicalTitle && !options.name.includes(details.liturgicalTitle) && <p>Feast: {details.liturgicalTitle}</p>}
        {details?.liturgicalRank && <p className="field-help">Rank: {details.liturgicalRank}</p>}
      </div>}
      {details && <section className="volunteer-current-servers" aria-labelledby="current-servers-title">
        <h2 id="current-servers-title">Currently assigned</h2>
        {details.servers.length ? <ul className="volunteer-server-list">{details.servers.map((server) => <li key={server.id}><strong>{server.role}</strong><span>{server.name}</span></li>)}</ul> : <p>No servers are assigned yet.</p>}
      </section>}
      <VolunteerPageForm serviceId={id} options={options} ownRole={ownRoles.get(id)} withdrawalUndo={ownUndos.get(id)} />
    </section>
  </main>;
}
