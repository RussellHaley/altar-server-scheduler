import { AdminAccessControls } from "@/components/admin-access-controls";
import { IssueAccess } from "@/components/device-access-forms";
import { invitationStatus } from "@/lib/enrollment-policy";
import { AccordionSummary } from "@/components/accordion-summary";
import { accountName, accountNameMissing } from "@/lib/account-name";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { AccountDetailsForm, AccountProfileLinkForm } from "@/components/account-details-forms";
import { AddServerDialog } from "@/components/add-server-dialog";
import { availabilityDate, parishDateKey } from "@/lib/parish-time";
import { prisma } from "@/lib/prisma";

const invitationHistoryLimit = 20;

export default async function AccountPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.isAdministrator) return <main className="shell"><h1>Administrator access required</h1></main>;
  const { id } = await params;
  const [user, adultProfiles] = await Promise.all([
    prisma.userAccount.findUnique({
      where: { id },
      include: {
        adultProfile: true,
        authUser: { select: { name: true } },
        managedMinors: { orderBy: [{ lastName: "asc" }, { firstName: "asc" }] },
      },
    }),
    prisma.serverProfile.findMany({
      where: { kind: "ADULT", OR: [{ accountId: null }, { accountId: id }] },
      include: { account: true },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
  ]);
  if (!user) notFound();
  const relevantInvitations = await prisma.enrollmentInvitation.findMany({
    where: { OR: [{ usedById: user.id }, { email: user.email }] },
    orderBy: { createdAt: "desc" },
    take: invitationHistoryLimit,
  });
  const name = accountName(user);
  return <main className="shell account-detail-page">
    <p><a href="/admin/accounts">← Accounts</a></p>
    <header className="account-detail-heading"><h1>{name}</h1>{name !== user.email && <p>{user.email}</p>}<span className="account-access-label">{user.isAdministrator ? "Administrator" : "Parish User"}</span></header>
    <div className="account-detail-layout">
      <section className="card" aria-labelledby="contact-access-title"><h2 id="contact-access-title">Contact &amp; Access</h2>
        <IssueAccess intent="invite-qr" accountId={user.id} privileged={user.isAdministrator} label="Issue Sign-In QR" /><IssueAccess intent="invite-email" accountId={user.id} privileged={user.isAdministrator} label="Email Sign-In Invitation" />
        <AccountDetailsForm account={{ id: user.id, name: accountNameMissing(name, user.email) ? "" : name, phonePrimary: user.phonePrimary ?? "", phoneSecondary: user.phoneSecondary ?? "", isAdministrator: user.isAdministrator }} />
      </section>
      <div className="account-detail-related">
        <section className="card" id="adult-server-profile" aria-labelledby="adult-profile-title"><h2 id="adult-profile-title">Serving Profile</h2>
          {user.adultProfile ? <><p className="account-linked-profile"><a href={`/admin/servers/${user.adultProfile.id}`}>{user.adultProfile.firstName} {user.adultProfile.lastName} →</a></p><p className="field-help">Linked. This account can view assignments and manage availability.</p><AccountProfileLinkForm accountId={user.id} profiles={[]} linkedProfileId={user.adultProfile.id} /></> : <>
            <p>Connect an existing server or create a profile for this adult.</p>
            {adultProfiles.length > 0 && <AccountProfileLinkForm accountId={user.id} profiles={adultProfiles.map((profile) => ({ id: profile.id, name: `${profile.firstName} ${profile.lastName}` }))} />}
            <div className="account-create-profile"><p className="field-help">{adultProfiles.length ? "Not listed? Add a new server." : "No unlinked adult server profiles are available."}</p><AddServerDialog initialAccountId={user.id} today={parishDateKey(new Date())} accounts={[{ id: user.id, name, email: user.email, linked: false }]} /><p className="field-help">This account will be selected automatically.</p></div>
          </>}
        </section>
        <section className="card" aria-labelledby="managed-children-title"><h2 id="managed-children-title">Children Managed</h2>{user.managedMinors.length === 0 ? <p className="field-help">No children linked.</p> : <ul className="plain-list">{user.managedMinors.map((profile) => <li key={profile.id}><a href={`/admin/servers/${profile.id}`}>{profile.firstName} {profile.lastName} →</a><span>{profile.status.toLowerCase()}</span></li>)}</ul>}</section>
      </div>
    </div>
    <AdminAccessControls id={user.id} self={user.id === session.user.id} admin={user.isAdministrator} disabled={Boolean(user.disabledAt)} />
    <details className="card account-history"><AccordionSummary>Account History{relevantInvitations.length > 0 ? ` · ${relevantInvitations.length} invitations` : ""}</AccordionSummary>
      <dl className="details"><dt>Created</dt><dd>{availabilityDate(user.createdAt)}</dd><dt>Updated</dt><dd>{availabilityDate(user.updatedAt)}</dd></dl>
      <h2>Invitations</h2>{relevantInvitations.length === 0 ? <p className="field-help">No invitations recorded.</p> : <ul className="plain-list">{relevantInvitations.map((invitation) => <li key={invitation.id}><span>{invitation.email}<small>{invitationStatus(invitation)} · expires {availabilityDate(invitation.expiresAt)}</small></span></li>)}</ul>}
    </details>
  </main>;
}
