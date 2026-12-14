import { sendNotification, WebPushError } from "web-push";

export function approvedPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    if (url.href !== value || url.protocol !== "https:" || url.username || url.password || url.port || url.hash || url.pathname === "/") return false;
    return url.hostname === "fcm.googleapis.com" || url.hostname.endsWith(".push.apple.com") ||
      url.hostname.endsWith(".push.services.mozilla.com") || url.hostname.endsWith(".notify.windows.com");
  } catch { return false; }
}

export async function deliverPush(device: { endpoint: string; p256dh: string; auth: string }, payload: object,
  expires: Date, vapidDetails: { subject: string; publicKey: string; privateKey: string }, transport = sendNotification) {
  const ttl = Math.min(3600, Math.floor((expires.getTime() - Date.now()) / 1000));
  if (!approvedPushEndpoint(device.endpoint)) return "skipped";
  if (ttl <= 0) return "expired";
  try {
    await transport({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
      JSON.stringify(payload), { vapidDetails, TTL: ttl, urgency: "normal", timeout: 8000 });
    return "accepted";
  } catch (error) {
    if (error instanceof WebPushError) {
      if (error.statusCode === 404 || error.statusCode === 410) return "gone";
      if (error.statusCode === 429) return "queued";
      if (error.statusCode >= 400 && error.statusCode < 500) return "failed";
    }
    return "unknown";
  }
}
