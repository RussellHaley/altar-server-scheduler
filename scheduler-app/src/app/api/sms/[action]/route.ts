import { prisma } from "@/lib/prisma";
import { validTwilioSignature } from "@/lib/urgent-texts";

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (!["status", "inbound"].includes(action)) return new Response(null, { status: 404 });
  const url = new URL(req.url);
  const data = new URLSearchParams(await req.text());
  if (!validTwilioSignature(url.pathname + url.search, data, req.headers.get("x-twilio-signature") ?? "") ||
      data.get("AccountSid") !== process.env.TWILIO_ACCOUNT_SID) return new Response(null, { status: 403 });
  if (action === "inbound") {
    if (data.get("OptOutType") === "STOP" || data.get("Body")?.trim().toUpperCase() === "STOP") {
      const number = data.get("From") ?? "";
      await prisma.$transaction([
        prisma.userAccount.updateMany({ where: { smsNumber: number }, data: { smsConsentAt: null, smsVerificationAt: null, smsWithdrawnAt: new Date() } }),
        prisma.noticeDelivery.updateMany({ where: { channel: "sms", destination: number, status: "queued" }, data: { status: "skipped" } }),
      ]);
    }
    return new Response("<Response/>", { headers: { "Content-Type": "text/xml" } });
  }
  const state = data.get("MessageStatus");
  const status = state === "delivered" ? "delivered" : ["failed", "undelivered"].includes(state ?? "") ? "failed" : undefined;
  const id = url.searchParams.get("delivery");
  const sid = data.get("MessageSid");
  if (status && id && sid) await prisma.noticeDelivery.updateMany({ where: { id, channel: "sms", destination: data.get("To") ?? "",
    OR: [{ providerId: sid }, { providerId: null }], status: { in: ["sending", "accepted", "unknown"] } }, data: { status, providerId: sid } });
  return new Response(null, { status: 204 });
}
