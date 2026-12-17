"use server";
import { serviceInstant } from "@/lib/zoned-time";
import { auth } from "@/auth";
import { deliveryScope } from "@/lib/delivery-scope";
import { requestCover } from "@/lib/cover-requests";
import { prisma } from "@/lib/prisma";
import { cancellationTextPreview, queueReviewedTexts } from "@/lib/urgent-texts";
import { revalidatePath } from "next/cache";
export async function previewTexts(id: string) {
  if (!(await auth())?.user?.isAdministrator) return null;
  return cancellationTextPreview(prisma, id);
}
export async function sendReviewed(form: FormData) {
  const user = (await auth())?.user;
  if (!user?.isAdministrator) return;
  const eventId = String(form.get("event"));
  await prisma.$transaction(async tx => {
    await queueReviewedTexts(tx, eventId, String(form.get("revision")));
    await tx.auditEvent.create({ data: { actorId: user.id, entityType: "ScheduleNotice", entityId: eventId, action: "approve-sms", summary: "Approved urgent texts after reviewing recipients" } });
  });
  revalidatePath("/admin/notices");
}
export async function recordCall(form: FormData) {
  const user = (await auth())?.user;
  if (!user?.isAdministrator) return;
  await prisma.householdNotice.update({ where: { id: String(form.get("notice")) },
    data: { callerId: user.id, ...(form.get("op") === "confirmed" ? { confirmedAt: new Date() } : {}) } });
  revalidatePath("/admin/notices");
}

export async function requestSlotCover(form: FormData) {
  const user = (await auth())?.user;
  if (!user?.isAdministrator) return;
  await prisma.$transaction(tx => requestCover(tx, String(form.get("slot")), user.id));
  revalidatePath("/admin/notices");
}

export async function controlSending(form: FormData) {
  const user = (await auth())?.user;
  if (!user?.isAdministrator) return;
  const op = String(form.get("op"));
  if (op === "discard") await prisma.noticeDelivery.updateMany({ where: { status: "queued", notice: { event: {
    OR: [{ startsAt: { lte: new Date() } }, { withdrawnAt: { not: null } }] } } }, data: { status: "expired" } });
  else if (deliveryScope() !== "offline" && (op === "pause" || op === "resume")) await prisma.noticeSettings.upsert({ where: { id: "worker" }, create: { id: "worker", paused: op === "pause" }, update: { paused: op === "pause" } });
  else return;
  await prisma.auditEvent.create({ data: { actorId: user.id, entityType: "NoticeSettings", entityId: "worker", action: op, summary: "Updated schedule delivery controls" } });
  revalidatePath("/admin/notices");
}

export async function releaseHeld(form: FormData) {
  const user = (await auth())?.user;
  if (!user?.isAdministrator) return;
  const eventId = String(form.get("event"));
  const reason = String(form.get("reason") ?? "").trim();
  if (!reason || reason.length > 300) return;
  await prisma.$transaction(async tx => {
    const result = await tx.noticeDelivery.updateMany({ where: { status: "held", notice: { eventId, event: { withdrawnAt: null, startsAt: { gt: new Date() } } } }, data: { status: "queued" } });
    if (result.count) await tx.auditEvent.create({ data: { actorId: user.id, entityType: "ScheduleNotice", entityId: eventId, action: "release-held", summary: reason } });
  });
  revalidatePath("/admin/notices");
}

export async function previewMassChangeTexts(id: string, date: string, time: string, location: string) {
  if (!(await auth())?.user?.isAdministrator || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || location.length > 120) return null;
  return cancellationTextPreview(prisma, id, { startsAt: serviceInstant(date, time), location: location.trim() || null });
}
