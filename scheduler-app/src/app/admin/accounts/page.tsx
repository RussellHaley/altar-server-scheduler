import { invitationStatus } from "@/lib/enrollment-policy";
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

export default async function AccountAdminPage() {
  const session = await auth();
  if (!session?.user?.isAdministrator) return <main className="shell accounts-page"><h1>Administrator access required</h1></main>;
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
    <header className="page-heading-actions"><div className="page-title-with-help"><h1>Accounts</h1><InfoPopover id="accounts-help" title="About Accounts" label="About Accounts"><p>Manage sign-in accounts, contact details, access and server profiles.</p><p>Create an invitation to share with the adult. The account appears after they accept. Parents can manage children through their own account.</p></InfoPopover></div><CreateInvitationDialog profiles={profiles.map((profile) => ({ id: profile.id, name: `${profile.firstName} ${profile.lastName}` }))} today={parishDateKey(new Date())} needsName={Boolean(needsName)} /></header>
    <AccountList accounts={users.map((user) => ({ id: user.id, name: accountName(user), email: user.email, isAdministrator: user.isAdministrator, serverName: user.adultProfile ? `${user.adultProfile.firstName} ${user.adultProfile.lastName}` : null, serverId: user.adultProfile?.id ?? null, minorCount: user.managedMinors.length }))} />
    <InvitationsTable invitations={invitations.map((invitation) => {
      const account = invitation.usedBy ?? users.find((user) => user.email.toLowerCase() === invitation.email.toLowerCase());
      return { id: invitation.id, email: invitation.email, name: invitation.displayName ?? (account ? accountName(account) : invitation.targetProfile ? `${invitation.targetProfile.firstName} ${invitation.targetProfile.lastName}` : invitation.email), creatorId: invitation.createdBy.id, creatorName: accountName(invitation.createdBy), status: invitationStatus(invitation, now), createdAt: invitation.createdAt.toISOString(), createdLabel: parishShortDate(invitation.createdAt), expiresAt: invitation.expiresAt.toISOString(), expiresLabel: parishShortDate(invitation.expiresAt), usable: isInvitationUsable(invitation, now), shareable: Boolean(invitation.encryptedToken) && isInvitationUsable(invitation, now),
        reissuable: !account && !invitation.usedAt && !invitation.cancelledAt && invitation.invitationType === "NEW_ADULT_ACCOUNT" &&
          (!invitation.encryptedToken || invitation.expiresAt <= now), needsName: !invitation.displayName };
    })} />
  </main>;
}
