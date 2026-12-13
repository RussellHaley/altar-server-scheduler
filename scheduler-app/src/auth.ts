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
        ...(adminEmails.has(email) ? { isAdministrator: true } : {}),
      },
    });
    return;
  }

  if (!adminEmails.has(email)) return;

  await prisma.userAccount.upsert({
    where: { email },
    update: { isAdministrator: true },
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
        const validInvitation = !!invitation && invitation.email.toLowerCase() === email && isInvitationUsable(invitation);
        const account = await prisma.userAccount.findUnique({ where: { email }, include: { adultProfile: true, authUser: { select: { name: true } } } });
        const localAccount = localInvitationLoginEnabled() && !!account;
        if (!developmentLoginEmails().includes(email) && !validInvitation && !localAccount) return null;
        if (!account && !adminEmails.has(email) && !validInvitation) return null;
        return { id: `dev-${email}`, email, name: account ? accountName(account) : invitation?.targetProfile ? `${invitation.targetProfile.firstName} ${invitation.targetProfile.lastName}` : email };
      },
    }),
  ],
  callbacks: {
    async signIn({ user }) {
      await ensureDomainAccount(user);
      const device = await currentPushDevice();
      if (device && user.email) await disconnectPushBrowser(device, user.email);
      return true;
    },
    async jwt({ token, user, account }) {
      if (account) token.localSignIn = account.provider === "dev-login";
      const email = user?.email ?? token.email;
      if (email) {
        const account = await prisma.userAccount.findUnique({ where: { email: email.toLowerCase() } });
        token.domainAccountId = account?.id;
        token.isAdministrator = account?.isAdministrator ?? false;
      } else {
        token.domainAccountId = undefined;
        token.isAdministrator = false;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.domainAccountId ?? "");
        session.user.isAdministrator = Boolean(token.isAdministrator);
        session.user.localSignIn = token.localSignIn === true;
      }
      return session;
    },
  },
  events: {
    async signOut() {
      const device = await currentPushDevice();
      if (device) await disconnectPushBrowser(device);
    },
  },
});
