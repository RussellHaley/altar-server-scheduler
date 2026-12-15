"use server";

import { accountInvitationCode } from "@/lib/account-invitation";
import { AuthError } from "next-auth";
import { hashEnrollmentToken } from "@/lib/enrollment";
import { revalidatePath } from "next/cache";
import { checkAdminPassword } from "@/lib/admin-password";
import QRCode from "qrcode";
import { auth, signIn, signOut } from "@/auth";
import { approvePairing, claimPairing, issueGrant, revokeDevices } from "@/lib/device-access";
import { emailEnabled, sendParishEmail } from "@/lib/parish-email";
import { prisma } from "@/lib/prisma";

export type AccessResult = { message: string; qr?: string; code?: string; claim?: string; id?: string };
const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const unavailable = { message: "This request is unavailable or expired." };

export async function createAccess(_: AccessResult, form: FormData): Promise<AccessResult> {
  const user = (await auth())?.user;
  const intent = field(form, "intent");
  const origin = process.env.AUTH_URL;
  if (!origin) return { message: "The scheduler address must be configured first." };
  const byEmail = ["recover", "verify", "invite-email", "child-email"].includes(intent);
  const generic = { message: "If the address is eligible, check your email for a sign-in code." };
  let owner = user?.id;
  if (intent === "recover") {
    if (!emailEnabled()) return { message: "Email delivery is currently unavailable. Contact the parish." };
    const address = field(form, "email").toLowerCase();
    owner = (await prisma.userAccount.findFirst({ where: { email: address, verifiedEmail: address, disabledAt: null }, select: { id: true } }))?.id;
  } else if (["invite-email", "invite-qr"].includes(intent) && user?.isAdministrator) owner = field(form, "accountId");
  else if (!user?.id || !user.deviceSessionId || !["verify", "pair", "child", "child-email"].includes(intent)) return unavailable;
  if (!owner) return intent === "recover" ? generic : unavailable;
  if (byEmail && !emailEnabled()) return { message: "Email delivery is paused." };
  const child = intent.startsWith("child");
  if (intent === "child-email" && !await prisma.userAccount.count({ where: { id: owner, verifiedEmail: user!.email!, email: user!.email! } })) return unavailable;
  if (intent.startsWith("invite-") && await prisma.userAccount.count({ where: { id: owner, isAdministrator: true } }) &&
      !await checkAdminPassword(user!.id, form.get("password"))) return { message: "Confirm your administrator password to issue access to an administrator account." };
  const purpose = intent === "recover" ? "email" : intent === "invite-qr" ? "invite" : intent === "invite-email" ? "invited-email" :
    intent === "verify" ? "verify" : child ? "child" : "pair";
  const grant = await issueGrant(owner, purpose, intent === "recover" || intent.startsWith("invite-") ? undefined : user?.deviceSessionId,
    child ? field(form, "profileId") : undefined);
  if (!grant) return intent === "recover" ? generic : unavailable;
  if (intent === "invite-qr" || intent === "invite-email") await prisma.auditEvent.create({ data: { actorId: user!.id, entityType: "UserAccount",
    entityId: owner, action: "issue-sign-in", summary: intent === "invite-qr" ? "Issued an in-person sign-in code" : "Issued an email sign-in invitation" } });
  const url = new URL("/access", origin);
  url.hash = grant.secret;
  if (byEmail) {
    try {
      const sent = await sendParishEmail(grant.email, "Your SJHN Scheduler access", `Open ${url.href} or enter this code in Scheduler: ${grant.secret}. It expires in 15 minutes.`, grant.id);
      if (!sent.ok) throw new Error();
    } catch {
      await prisma.signInGrant.deleteMany({ where: { id: grant.id } });
      return intent === "recover" ? generic : { message: "The email could not be sent." };
    }
    return { ...generic, id: child ? grant.id : undefined };
  }
  return { message: "Scan on the new device or enter this code within 15 minutes.", qr: await QRCode.toDataURL(url.href), code: grant.secret, id: grant.id };
}

export async function useAccess(_: AccessResult, form: FormData): Promise<AccessResult> {
  const token = field(form, "token");
  const claim = field(form, "claim");
  if (!claim) {
    const pending = await claimPairing(token);
    if (pending) return { claim: pending.secret, message: "Enter this number on the approving device, then continue here.", code: pending.code };
  }
  try { await signIn("device-access", { token, claim, redirectTo: "/account" }); }
  catch (error) {
    if (error instanceof AuthError) return { message: claim ? "Approval is still required, or the request expired." : unavailable.message, claim, code: field(form, "displayCode") };
    throw error;
  }
  return unavailable;
}

export async function approveAccess(_: AccessResult, form: FormData): Promise<AccessResult> {
  const user = (await auth())?.user;
  if (!user?.id || !user.deviceSessionId) return unavailable;
  const ok = await approvePairing(user.deviceSessionId, field(form, "grant"), field(form, "code"));
  return { message: ok ? "Device approved. Continue on the new device." : "Check the number or create a new request." };
}

export async function endAccess(form: FormData) {
  const user = (await auth())?.user;
  if (!user?.id) return;
  const id = field(form, "device");
  const child = field(form, "profileId");
  if (!id && !child && field(form, "scope") !== "all") return;
  await prisma.$transaction(tx => revokeDevices(tx, user.id, id || undefined, child || undefined));
  if (id === user.deviceSessionId || (!id && !child)) await signOut({ redirectTo: "/signin" });
  revalidatePath("/account/settings");
}

export async function identifyAccess(token: string) {
  if (accountInvitationCode.test(token)) {
    const invitation = await prisma.enrollmentInvitation.findFirst({ where: {
      tokenHash: hashEnrollmentToken(token), expiresAt: { gt: new Date() }, usedAt: null, cancelledAt: null, encryptedToken: { not: null },
    }, select: { displayName: true } });
    return invitation?.displayName ?? null;
  }
  if (!/^[A-Za-z0-9_-]{27}$/.test(token)) return null;
  const grant = await prisma.signInGrant.findFirst({ where: { tokenHash: hashEnrollmentToken(token), expiresAt: { gt: new Date() }, account: { disabledAt: null } },
    select: { childProfileId: true, accountId: true, account: { select: { displayName: true } } } });
  if (!grant) return null;
  if (!grant.childProfileId) return grant.account.displayName;
  return (await prisma.serverProfile.findFirst({ where: { id: grant.childProfileId, managerId: grant.accountId, kind: "MINOR", status: "ACTIVE" }, select: { firstName: true } }))?.firstName ?? null;
}
