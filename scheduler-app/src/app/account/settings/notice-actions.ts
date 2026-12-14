"use server";
import { hashEnrollmentToken } from "@/lib/enrollment";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { consentWording, mobileNumber, smsMode, verifyMobile } from "@/lib/urgent-texts";
import { revalidatePath } from "next/cache";
export async function savePreferences(form: FormData) {
  const id = (await auth())?.user?.id;
  if (!id) return;
  await prisma.userAccount.update({ where: { id }, data: { emailNotices: form.has("email"), servingReminders: form.has("remind"), coverRequests: form.has("cover") } });
  revalidatePath("/account/settings");
}
export async function mobileConsent(_: { message: string }, form: FormData) {
  const id = (await auth())?.user?.id;
  if (!id) return { message: "Sign in to manage urgent texts." };
  const op = String(form.get("op"));
  if (op === "stop") {
    await prisma.$transaction(async tx => {
      const account = await tx.userAccount.findUniqueOrThrow({ where: { id } });
      await tx.userAccount.update({ where: { id }, data: { smsConsentAt: null, smsWithdrawnAt: new Date(), smsVerificationAt: null } });
      if (account.smsNumber) {
        await tx.noticeDelivery.updateMany({ where: { channel: "sms", destination: account.smsNumber, status: { in: ["queued", "held"] } }, data: { status: "skipped" } });
        await tx.auditEvent.create({ data: { actorId: id, entityType: "UserAccount", entityId: id, action: "withdraw-sms-consent", summary: "Withdrew urgent-text consent", metadata: { numberHash: hashEnrollmentToken(account.smsNumber) } } });
      }
    });
    revalidatePath("/account/settings");
    return { message: "Urgent texts turned off." };
  }
  const number = mobileNumber(String(form.get("number") ?? ""));
  if (!number || smsMode() === "paused" || !form.has("consent")) return { message: "Enter a mobile number and confirm consent. SMS must be enabled." };
  const now = new Date();
  try {
    if (op === "request") {
      const update = await prisma.userAccount.updateMany({ where: { id, OR: [{ smsVerificationAt: null }, { smsVerificationAt: { lt: new Date(+now - 60000) } }] },
        data: { smsNumber: number, smsConsentAt: null, smsWithdrawnAt: now, smsVerificationAt: now } });
      if (!update.count) return { message: "Wait a minute before requesting another code." };
      if (await verifyMobile(number)) return { message: smsMode() === "simulate" ? "Rehearsal code: 000000." : "Enter the code sent to your mobile." };
    } else if (op === "confirm") {
      const code = String(form.get("code") ?? "");
      const where = { id, smsNumber: number, smsVerificationAt: { gt: new Date(+now - 600000) } };
      if (/^\d{6}$/.test(code) && await prisma.userAccount.count({ where }) && await verifyMobile(number, code)) {
        const saved = await prisma.$transaction(async tx => {
          const updated = await tx.userAccount.updateMany({ where, data: { smsConsentAt: now, smsConsentText: consentWording, smsWithdrawnAt: null, smsVerificationAt: null } });
          if (updated.count) await tx.auditEvent.create({ data: { actorId: id, entityType: "UserAccount", entityId: id, action: "sms-consent", summary: consentWording, metadata: { numberHash: hashEnrollmentToken(number) } } });
          return updated;
        });
        if (saved.count) { revalidatePath("/account/settings"); return { message: "Urgent texts enabled." }; }
      }
    }
  } catch { return { message: "SMS verification is temporarily unavailable." }; }
  return { message: "Verification failed. Check the code or request a new one." };
}
