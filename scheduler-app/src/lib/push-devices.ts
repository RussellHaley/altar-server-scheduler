import { createECDH, createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { sendNotification, WebPushError } from "web-push";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const pushDeviceCookie = "scheduler-push-device";
const testIntervalMs = 60_000;
const base64url = /^[A-Za-z0-9_-]+$/u;

export function pushDeviceId(value?: string) {
  return typeof value === "string" && z.uuidv4().safeParse(value).success ? value : undefined;
}

export function pushBrowserTokenHash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function isEncodedKey(value: string, bytes: number) {
  return base64url.test(value) && Buffer.from(value, "base64url").length === bytes;
}

export function webPushConfig() {
  if (process.env.SCHEDULER_WEB_PUSH_ENABLED !== "true") return null;
  const publicKey = process.env.SCHEDULER_PUSH_PUBLIC_KEY?.trim();
  const privateKey = process.env.SCHEDULER_PUSH_PRIVATE_KEY?.trim();
  const subject = process.env.SCHEDULER_PUSH_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject || !isEncodedKey(publicKey, 65) || !isEncodedKey(privateKey, 32)) return null;
  if (!/^mailto:[^\s@]+@[^\s@.]+\.[^\s@]+$/iu.test(subject)) return null;
  try {
    const key = createECDH("prime256v1");
    key.setPrivateKey(Buffer.from(privateKey, "base64url"));
    if (key.getPublicKey().toString("base64url") !== publicKey) return null;
  } catch {
    return null;
  }
  return { publicKey, privateKey, subject };
}

function approvedPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    if (url.href !== value || url.protocol !== "https:" || url.username || url.password || url.port || url.hash || url.pathname === "/") return false;
    const host = url.hostname;
    return host === "fcm.googleapis.com" || host.endsWith(".push.apple.com") ||
      host.endsWith(".push.services.mozilla.com") || host.endsWith(".notify.windows.com");
  } catch {
    return false;
  }
}

const subscriptionSchema = z.object({
  endpoint: z.string().max(2048).refine(approvedPushEndpoint),
  keys: z.object({
    p256dh: z.string().max(87).refine((value) => isEncodedKey(value, 65) && Buffer.from(value, "base64url")[0] === 4),
    auth: z.string().max(22).refine((value) => isEncodedKey(value, 16)),
  }),
});

export async function registerPushDevice(accountId: string, browserTokenHash: string, value: unknown, publicKey: string) {
  const parsed = subscriptionSchema.safeParse(value);
  if (!parsed.success) return "invalid";
  const { endpoint, keys } = parsed.data;
  const device = { endpoint, p256dh: keys.p256dh, auth: keys.auth, publicKey };
  try {
    const updated = await prisma.pushDevice.updateMany({ where: { browserTokenHash, accountId }, data: device });
    if (!updated.count) await prisma.pushDevice.create({ data: { browserTokenHash, accountId, ...device } });
    return "connected";
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await prisma.pushDevice.findFirst({ where: { browserTokenHash, accountId, ...device }, select: { id: true } });
      return duplicate ? "connected" : "conflict";
    }
    throw error;
  }
}

export async function disconnectPushDevice(id: string, accountId: string) {
  await prisma.pushDevice.deleteMany({ where: { id, accountId } });
}

export async function disconnectPushBrowser(browserTokenHash: string, exceptEmail?: string) {
  const account = exceptEmail ? { email: { not: exceptEmail.trim().toLowerCase() } } : undefined;
  await prisma.pushDevice.deleteMany({ where: { browserTokenHash, account } });
}

export async function sendTestPush(
  accountId: string,
  browserTokenHash: string,
  config: NonNullable<ReturnType<typeof webPushConfig>>,
  deliver = sendNotification,
) {
  const device = await prisma.pushDevice.findUnique({ where: { browserTokenHash, accountId } });
  if (!device || device.publicKey !== config.publicKey || !approvedPushEndpoint(device.endpoint)) return "disconnected";

  const now = new Date();
  const allowed = await prisma.userAccount.updateMany({
    where: { id: accountId, OR: [{ lastPushTestAt: null }, { lastPushTestAt: { lte: new Date(now.getTime() - testIntervalMs) } }] },
    data: { lastPushTestAt: now },
  });
  if (!allowed.count) return "rate-limited";

  try {
    await deliver({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
      JSON.stringify({ type: "scheduler-test" }), { vapidDetails: config, TTL: 60, urgency: "normal", timeout: 8000 });
    return "sent";
  } catch (error) {
    if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
      await prisma.pushDevice.deleteMany({ where: { id: device.id, accountId, endpoint: device.endpoint, publicKey: device.publicKey } });
      return "expired";
    }
    return "failed";
  }
}
