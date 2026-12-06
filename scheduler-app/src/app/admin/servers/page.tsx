import { AddServerDialog } from "@/components/add-server-dialog";
import { accountName } from "@/lib/account-name";
import { lastServedDates } from "@/lib/server-history";
import { parishShortDate, parishDateKey } from "@/lib/parish-time";
import { ServerList } from "@/components/server-list";
import { qualificationColumnLabel, roleLabel } from "@/lib/role-label";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export default async function ServerAdminPage({ searchParams }: { searchParams: Promise<{ role?: string; service?: string }> }) {
  const session = await auth();
  if (!session?.user?.isAdministrator) return <main className="shell"><h1>Administrator access required</h1></main>;
  const now = new Date();
  const [profiles, userAccounts, roles, lastServed] = await Promise.all([
    prisma.serverProfile.findMany({
      include: { qualifications: { include: { role: true } } },
      orderBy: [{ status: "asc" }, { lastName: "asc" }, { firstName: "asc" }],
    }),
    prisma.userAccount.findMany({ include: { adultProfile: true }, orderBy: { displayName: "asc" } }),
    prisma.role.findMany({ where: { abbreviation: { not: "CE" }, OR: [{ isActive: true }, { qualifications: { some: {} } }] }, orderBy: [{ displayOrder: "asc" }, { name: "asc" }] }),
    lastServedDates(prisma, now),
  ]);
  const trailingRoles = ["DE", "SD"];
  const tableRoles = [...roles.filter((role) => !trailingRoles.includes(role.abbreviation)), ...trailingRoles.flatMap((abbreviation) => roles.filter((role) => role.abbreviation === abbreviation))];
  const context = await searchParams;
  const role = context.role ? await prisma.role.findUnique({ where: { id: context.role } }) : null;
  const service = context.service ? await prisma.service.findUnique({ where: { id: context.service }, select: { id: true, name: true } }) : null;
  return <main className="shell">
    <header className="page-heading-actions"><h1>Server Administration</h1><AddServerDialog today={parishDateKey(new Date())} accounts={userAccounts.map((account) => ({ id: account.id, name: accountName(account), email: account.email, linked: Boolean(account.adultProfile) }))} /></header>
    {service && <p><a href={`/admin/services/${service.id}`}>← Return to {service.name}</a></p>}
    {role && <section className="service-form-notice"><h2>{roleLabel(role)} qualifications</h2><p>Choose an active server below, then grant the {roleLabel(role)} qualification if their training has been approved.</p></section>}
    <ServerList title={role ? "Choose a server" : "Server Qualifications"} highlightedRoleId={role?.id} roles={tableRoles.map((item) => ({ id: item.id, name: roleLabel(item), columnLabel: qualificationColumnLabel(item), abbreviation: item.abbreviation }))} profiles={profiles.map((profile) => ({ id: profile.id, name: `${profile.firstName} ${profile.lastName}`, kind: profile.kind === "MINOR" ? "Minor" : "Adult", status: profile.status, qualificationIds: profile.qualifications.map((qualification) => qualification.roleId), lastServed: lastServed.has(profile.id) ? parishDateKey(lastServed.get(profile.id)!) : null, lastServedLabel: lastServed.has(profile.id) ? parishShortDate(lastServed.get(profile.id)!) : "None recorded", href: `/admin/servers/${profile.id}${role ? `?role=${encodeURIComponent(role.id)}${service ? `&service=${encodeURIComponent(service.id)}` : ""}#qualifications` : ""}` }))} />


  </main>;
}
