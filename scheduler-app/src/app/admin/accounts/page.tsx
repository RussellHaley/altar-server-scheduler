import { CreateParishAccount } from "@/components/create-parish-account";
import { invitationStatus, invitationValidityDays } from "@/lib/enrollment-policy";
import { CopyLink } from "@/components/copy-link";
import { InvitationsTable } from "@/components/invitations-table";
import { parishShortDate } from "@/lib/parish-time";
import { InfoPopover } from "@/components/info-popover";
import { AccountList } from "@/components/account-list";
import { accountName, accountNameMissing } from "@/lib/account-name";

import { auth } from "@/auth";
import { CreateInvitationDialog } from "@/components/create-invitation-dialog";
import { parishDateKey } from "@/lib/parish-time";
import { isInvitationUsable } from "@/lib/enrollment";
import { prisma } from "@/lib/prisma";

export default async function AccountAdminPage({ searchParams }: { searchParams: Promise<{ created?: string }> }) {
  const session = await auth();
  if (!session?.user?.isAdministrator) return <main className="shell accounts-page"><h1>Administrator access required</h1></main>;
  const params = await searchParams;
  const createdToken = params.created;
  const [users, invitations, profiles] = await Promise.all([
    prisma.userAccount.findMany({
      include: {
        adultProfile: true,
        authUser: { select: { name: true } },
        managedMinors: { orderBy: [{ lastName: "asc" }, { firstName: "asc" }] },
      },
      orderBy: { displayName: "asc" },
    }),
    prisma.enrollmentInvitation.findMany({
      include: { createdBy: { include: { adultProfile: true, authUser: { select: { name: true } } } }, targetProfile: true, usedBy: { include: { adultProfile: true, authUser: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.serverProfile.findMany({ where: { kind: "ADULT", accountId: null }, select: { id: true, firstName: true, lastName: true }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
  ]);
  const currentAccount = users.find((user) => user.id === session.user.id);
  const needsName = currentAccount && accountNameMissing(accountName(currentAccount), currentAccount.email);
  const now = new Date();
  return <main className="shell accounts-page">
    <header className="page-heading-actions"><div className="page-title-with-help"><h1>Accounts</h1><InfoPopover id="accounts-help" title="About Accounts" label="About Accounts"><p>Manage sign-in accounts, contact details, access and server profiles.</p><p>Invite an adult using their email address. Invitation links work only for that address and expire after {invitationValidityDays} days. Parents can manage children through their own account.</p></InfoPopover></div><CreateParishAccount profiles={profiles} /><CreateInvitationDialog profiles={profiles.map((profile) => ({ id: profile.id, name: `${profile.firstName} ${profile.lastName}` }))} today={parishDateKey(new Date())} needsName={Boolean(needsName)} completionKey={createdToken} /></header>
    {createdToken && <section className="card">
      <h2 id="created-invitation-title" tabIndex={-1}>Invitation link created</h2>
      <p>Copy this link and send it to the invited person.</p>
      <CopyLink key={createdToken} path={`/enroll/${encodeURIComponent(createdToken)}`} label="Enrollment link" />
    </section>}
    <AccountList accounts={users.map((user) => ({ id: user.id, name: accountName(user), email: user.email, isAdministrator: user.isAdministrator, serverName: user.adultProfile ? `${user.adultProfile.firstName} ${user.adultProfile.lastName}` : null, serverId: user.adultProfile?.id ?? null, minorCount: user.managedMinors.length }))} />
    <InvitationsTable invitations={invitations.map((invitation) => {
      const account = invitation.usedBy ?? users.find((user) => user.email.toLowerCase() === invitation.email.toLowerCase());
      return { id: invitation.id, email: invitation.email, name: account ? accountName(account) : invitation.targetProfile ? `${invitation.targetProfile.firstName} ${invitation.targetProfile.lastName}` : invitation.email, creatorId: invitation.createdBy.id, creatorName: accountName(invitation.createdBy), status: invitationStatus(invitation, now), createdAt: invitation.createdAt.toISOString(), createdLabel: parishShortDate(invitation.createdAt), expiresAt: invitation.expiresAt.toISOString(), expiresLabel: parishShortDate(invitation.expiresAt), usable: isInvitationUsable(invitation, now) };
    })} />
  </main>;
}
