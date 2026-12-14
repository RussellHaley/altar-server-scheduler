import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import parsePhoneNumber from "libphonenumber-js";
import { massDate, massTime } from "./parish-time";

export const consentWording = "I agree to urgent SJHN parish texts about changes to assigned Masses. Reply STOP to opt out. Contact the parish directly for urgent help.";
export function mobileNumber(value: string) {
  const number = parsePhoneNumber(value, { defaultCountry: "CA", extract: false });
  return number?.isValid() ? number.number : undefined;
}
export function smsMode() {
  if (process.env.SCHEDULER_SMS_ENABLED !== "true") return "paused";
  if (process.env.SCHEDULER_DELIVERY_MODE === "simulate") return "simulate";
  if (process.env.SCHEDULER_DELIVERY_MODE === "live" && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_VERIFY_SERVICE && process.env.TWILIO_MESSAGING_SERVICE && process.env.AUTH_URL?.startsWith("https://")) return "live";
  return "paused";
}
export async function twilioPost(url: URL, params: Record<string, string>) {
  if (smsMode() !== "live") throw new Error("SMS paused.");
  const key = Buffer.from(process.env.TWILIO_ACCOUNT_SID + ":" + process.env.TWILIO_AUTH_TOKEN).toString("base64");
  return fetch(url, { method: "POST", headers: { Authorization: "Basic " + key }, body: new URLSearchParams(params), signal: AbortSignal.timeout(8000) });
}
export async function verifyMobile(number: string, code?: string) {
  if (smsMode() === "simulate") return code === undefined || code === "000000";
  const url = new URL("https://verify.twilio.com/v2/Services/" + process.env.TWILIO_VERIFY_SERVICE + "/" + (code ? "VerificationCheck" : "Verifications"));
  const response = await twilioPost(url, code ? { To: number, Code: code } : { To: number, Channel: "sms" });
  return response.ok && (!code || (await response.json()).status === "approved");
}
export function validTwilioSignature(path: string, params: URLSearchParams, signature: string) {
  if (!process.env.TWILIO_AUTH_TOKEN || !process.env.AUTH_URL || !process.env.TWILIO_ACCOUNT_SID) return false;
  const url = new URL(path, process.env.AUTH_URL).href;
  const input = [...new Set(params.keys())].sort().reduce((text, key) => text + params.getAll(key).sort().map(v => key + v).join(""), url);
  const expected = createHmac("sha1", process.env.TWILIO_AUTH_TOKEN!).update(input).digest();
  const actual = Buffer.from(signature, "base64");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
type Event = { location?: string | null; previousLocation?: string | null; kind: string; startsAt: Date; previousStart?: Date | null };
export function textDeadline(event: Event) { return new Date(Math.min(+event.startsAt, +(event.previousStart ?? event.startsAt))); }
export function textBody(event: Event) {
  const at = (date: Date) => massDate(date) + " at " + massTime(date);
  if (event.kind === "relocated") return `SJHN parish: Mass on ${at(event.startsAt)} has a location change. ${event.location ? "New location: " + event.location + "." : "Contact the parish for the location."} Reply STOP to opt out.`;
  if (event.kind === "rescheduled" && event.location !== event.previousLocation) return `SJHN parish: Mass on ${at(event.previousStart!)} moved to ${at(event.startsAt)}. Check Scheduler for the location. Reply STOP to opt out.`;
  return event.kind === "cancelled" ? `SJHN parish: Mass on ${at(event.startsAt)} is cancelled. Please do not travel. Reply STOP to opt out.` :
    `SJHN parish: Mass on ${at(event.previousStart!)} moved to ${at(event.startsAt)}. Reply STOP to opt out.`;
}
export function segments(text: string) {
  const gsm = /^[A-Za-z0-9 .,:'!?-]+$/.test(text);
  const units = text.length;
  return units <= (gsm ? 160 : 70) ? 1 : Math.ceil(units / (gsm ? 153 : 67));
}
type Recipient = { accountId: string; number: string | null; name: string };
export function textReview(event: Event, recipients: Recipient[]) {
  const body = textBody(event);
  const ordered = [...recipients].sort((a,b) => a.accountId.localeCompare(b.accountId));
  const numbers = new Set(ordered.flatMap(r => r.number ? [r.number] : []));
  const deadline = textDeadline(event);
  return { revision: createHash("sha256").update(JSON.stringify([body, ordered])).digest("hex"), body, count: numbers.size,
    segments: segments(body) * numbers.size, calls: ordered.filter(r => !r.number).map(r => r.name),
    qualifies: smsMode() !== "paused" && deadline > new Date() && +deadline <= Date.now() + 86400000 };
}
export async function priorEventReview(tx: Prisma.TransactionClient, id: string) {
  const event = await tx.scheduleNotice.findFirst({ where: { id, withdrawnAt: null, kind: { in: ["cancelled", "rescheduled", "relocated"] } },
    include: { recipients: { include: { account: true, deliveries: { where: { channel: "sms" } } } } } });
  if (!event) throw new Error("Change no longer available.");
  const recipients = event.recipients.map(r => ({ accountId: r.accountId, name: r.account.displayName, number:
    !r.withheldAt && !r.account.disabledAt && r.account.smsConsentAt && r.account.smsNumber === r.smsSnapshot ? r.smsSnapshot : null }));
  return { event, recipients, preview: textReview(event, recipients) };
}

export async function queueReviewedTexts(tx: Prisma.TransactionClient, eventId: string, revision: string) {
  await tx.$queryRaw`SELECT id FROM "ScheduleNotice" WHERE id = ${eventId} FOR UPDATE`;
  const { event, recipients, preview } = await priorEventReview(tx, eventId);
  if (!preview.qualifies || preview.revision !== revision) throw new Error("The change or SMS audience changed. Review it again.");
  if (event.recipients.some(r => r.deliveries.length)) return;
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(19548723)::text`;
  const limit = Number(process.env.SCHEDULER_SMS_DAILY_SEGMENTS ?? 0);
  const recent = await tx.noticeDelivery.findMany({ where: { channel: "sms", updatedAt: { gte: new Date(Date.now() - 86400000) } }, select: { notice: { select: { event: true } } } });
  const used = recent.reduce((n, d) => n + segments(textBody(d.notice.event)), 0);
  if (!Number.isSafeInteger(limit) || used + preview.segments > limit) throw new Error("Daily SMS segment limit reached. Use direct contact or cancel without texts.");
  const seen = new Set<string>();
  for (const recipient of [...event.recipients].sort((a,b) => a.accountId.localeCompare(b.accountId))) {
    const number = recipients.find(r => r.accountId === recipient.accountId)?.number;
    if (!number || seen.has(number)) continue;
    seen.add(number);
    await tx.noticeDelivery.createMany({ data: [{ channel: "sms", destination: number, noticeId: recipient.id }], skipDuplicates: true });
  }
}

export async function cancellationTextPreview(tx: Prisma.TransactionClient, id: string, change?: { startsAt: Date; location: string | null }) {
  const mass = await tx.service.findFirst({ where: { id, cancelledAt: null, rota: { state: "PUBLISHED" } },
    include: { slots: { include: { assignment: { include: { profile: { include: { account: true, manager: true } } } } } } } });
  if (!mass) return null;
  const accounts = new Map<string, Recipient>();
  const unlinked: string[] = [];
  for (const { assignment } of mass.slots) {
    if (!assignment) continue;
    const p = assignment.profile;
    const a = p.kind === "MINOR" ? p.manager : p.account;
    if (!a || a.disabledAt) unlinked.push(p.firstName + " " + p.lastName);
    else accounts.set(a.id, { accountId: a.id, name: a.displayName, number: a.smsConsentAt ? a.smsNumber : null });
  }
  if (change && +mass.startsAt === +change.startsAt && change.location === mass.location) return null;
  const event: Event = change ? { kind: +mass.startsAt !== +change.startsAt ? "rescheduled" : "relocated", startsAt: change.startsAt, location: change.location, previousLocation: mass.location, previousStart: mass.startsAt } : { kind: "cancelled", startsAt: mass.startsAt };
  const preview = textReview(event, [...accounts.values()]);
  return { ...preview, calls: [...preview.calls, ...unlinked] };
}

export async function submitUrgentText(deliveryId: string, destination: string, event: Event) {
  if (smsMode() === "simulate") return { status: "simulated" };
  if (smsMode() !== "live") return { status: "paused" };
  const ttl = Math.floor((+textDeadline(event) - Date.now()) / 1000);
  if (ttl < 5) return { status: "expired" };
  const callback = new URL("/api/sms/status", process.env.AUTH_URL);
  callback.searchParams.set("delivery", deliveryId);
  const response = await twilioPost(new URL("https://api.twilio.com/2010-04-01/Accounts/" + process.env.TWILIO_ACCOUNT_SID + "/Messages.json"), {
    To: destination, Body: textBody(event), MessagingServiceSid: process.env.TWILIO_MESSAGING_SERVICE!,
    StatusCallback: callback.href, ValidityPeriod: String(Math.min(3600, ttl)),
  });
  if (!response.ok) return { status: response.status === 429 ? "queued" : response.status >= 500 ? "unknown" : "failed" };
  const body = await response.json();
  return typeof body.sid === "string" ? { status: "accepted", providerId: body.sid } : { status: "unknown" };
}
