import { randomUUID } from "node:crypto";
import { accountInvitationCode, redeemAccountInvitation } from "@/lib/account-invitation";
import { createDeviceSession, redeemGrant, revokeDevices } from "@/lib/device-access";
import { googleSignInConfigured, localInvitationLoginEnabled, trialSignInEnabled } from "@/lib/sign-in-configuration";
import { hashEnrollmentToken, isInvitationUsable } from "@/lib/enrollment";
import { accountName, accountNameMissing } from "@/lib/account-name";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { developmentLoginEmails } from "@/lib/development-login";
import { validTrialCredentials } from "@/lib/trial-credentials";
import { cookies } from "next/headers";
import { disconnectPushBrowser, pushBrowserTokenHash, pushDeviceCookie, pushDeviceId } from "@/lib/push-devices";

async function currentPushDevice() {
  const token = pushDeviceId((await cookies()).get(pushDeviceCookie)?.value);
  return token ? pushBrowserTokenHash(token) : undefined;
}

const adminEmails = new Set(
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
);

async function ensureDomainAccount(user: { id?: string; email?: string | null; name?: string | null }) {
  if (!user.email) return;
  const email = user.email.toLowerCase();
  const authUserId = user.id && !user.id.startsWith("dev-") ? user.id : undefined;
  const account = await prisma.userAccount.findUnique({ where: { email } });
  if (account) {
    await prisma.userAccount.update({
      where: { id: account.id },
      data: {
        displayName: accountNameMissing(account.displayName, email) && user.name ? user.name : account.displayName,
        ...(authUserId ? { authUserId } : {}),

      },
    });
    return;
  }

  if (!adminEmails.has(email)) return;
  if (await prisma.auditEvent.count({ where: { action: "contact", entityType: "UserAccount",
    metadata: { path: ["retiredEmailHash"], equals: hashEnrollmentToken(email) } } })) return;

  await prisma.userAccount.upsert({
    where: { email },
    update: {},
    create: {
      email,
      displayName: user.name || email,
      authUserId,
      isAdministrator: true,
    },
  });
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  pages: { signIn: "/signin", error: "/signin" },
  providers: [
    Credentials({
      id: "device-access", name: "Parish sign-in code",
      credentials: { token: {}, claim: {} },
      async authorize(input) {
        const token = String(input.token ?? "");
        const browserHash = await currentPushDevice();
        const access = accountInvitationCode.test(token)
          ? await redeemAccountInvitation(token, browserHash)
          : await redeemGrant(token, String(input.claim ?? ""), browserHash);
        if (!access) return null;
        return { id: access.device.id, deviceSessionId: access.device.id,
          email: access.device.childProfileId ? null : access.account.email,
          name: access.device.childProfileId ? "Serving schedule" : access.account.displayName };
      },
    }),
    ...(googleSignInConfigured() ? [Google] : []),
    ...(trialSignInEnabled() ? [Credentials({
      id: "trial-login",
      name: "Trial sign-in",
      credentials: { email: { type: "email" }, passcode: { type: "password" } },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        if (!await validTrialCredentials(email, credentials?.passcode)) return null;
        if (adminEmails.has(email)) return { id: `dev-${email}`, email, name: "Trial administrator" };
        const account = await prisma.userAccount.findUnique({
          where: { email },
          include: { adultProfile: true, authUser: { select: { name: true } } },
        });
        return account ? { id: `dev-${email}`, email, name: accountName(account) } : null;
      },
    })] : []),
    Credentials({
      id: "dev-login",
      name: "Development login",
      credentials: { email: { label: "Email", type: "email" }, invitationToken: { label: "Invitation", type: "text" } },
      async authorize(credentials) {
        const email = String(credentials?.email || process.env.AUTH_DEV_EMAIL || "").trim().toLowerCase();
        if (!email) return null;
        const invitationToken = String(credentials?.invitationToken ?? "");
        const invitation = localInvitationLoginEnabled() && invitationToken && invitationToken.length <= 256
          ? await prisma.enrollmentInvitation.findUnique({ where: { tokenHash: hashEnrollmentToken(invitationToken) }, include: { targetProfile: true } }) : null;
        const validInvitation = !!invitation && !invitation.displayName && invitation.email.toLowerCase() === email && isInvitationUsable(invitation);
        const account = await prisma.userAccount.findUnique({ where: { email }, include: { adultProfile: true, authUser: { select: { name: true } } } });
        const localAccount = localInvitationLoginEnabled() && !!account;
        if (!developmentLoginEmails().includes(email) && !validInvitation && !localAccount) return null;
        if (!account && !adminEmails.has(email) && !validInvitation) return null;
        return { id: `dev-${email}`, email, name: account ? accountName(account) : invitation?.targetProfile ? `${invitation.targetProfile.firstName} ${invitation.targetProfile.lastName}` : email };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "device-access") {
        const device = await currentPushDevice();
        if (device) await disconnectPushBrowser(device, user.email ?? undefined);
        return true;
      }
      if (user.email && await prisma.userAccount.count({ where: { email: user.email.toLowerCase(), disabledAt: { not: null } } })) return false;
      await ensureDomainAccount(user);
      const device = await currentPushDevice();
      if (device && user.email) await disconnectPushBrowser(device, user.email);
      return true;
    },
    async jwt({ token, user, account }) {
      if (account) token.localSignIn = account.provider === "dev-login";
      if (user && account) {
        token.deviceSessionId = user.deviceSessionId ?? randomUUID();
        if (!user.deviceSessionId && user.email) {
          const owner = await prisma.userAccount.findUnique({ where: { email: user.email.toLowerCase() } });
          if (owner?.disabledAt) return null;
          if (owner) {
            const browserHash = await currentPushDevice();
            const id = token.deviceSessionId;
            await prisma.$transaction(tx => createDeviceSession(tx, owner.id, browserHash, id));
          } else token.pendingEnrollment = true;
        }
      }
      if (!token.deviceSessionId) return null;
      const device = await prisma.deviceSession.findUnique({ where: { id: token.deviceSessionId }, include: { account: true } });
      if (!device && token.pendingEnrollment && token.email && !await prisma.userAccount.count({ where: { email: token.email.toLowerCase() } })) return token;
      if (!device || device.expiresAt <= new Date() || device.account.disabledAt) return null;
      token.pendingEnrollment = false;
      token.childProfileId = device.childProfileId ?? undefined;
      token.domainAccountId = device.childProfileId ? undefined : device.accountId;
      token.isAdministrator = !device.childProfileId && device.account.isAdministrator;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.deviceSessionId = token.deviceSessionId;
        session.user.childProfileId = token.childProfileId;
        session.user.id = String(token.domainAccountId ?? "");
        session.user.isAdministrator = Boolean(token.isAdministrator);
        session.user.localSignIn = token.localSignIn === true;
      }
      return session;
    },
  },
  events: {
    async signOut(message) {
      if ("token" in message && message.token?.deviceSessionId) {
        const id = message.token.deviceSessionId;
        const device = await prisma.deviceSession.findUnique({ where: { id } });
        if (device) await prisma.$transaction(tx => revokeDevices(tx, device.accountId, id));
      }
    },
  },
});
