import { writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
export function emailEnabled() {
  if (process.env.SCHEDULER_DELIVERY_MODE === "simulate") return isAbsolute(process.env.SCHEDULER_TEST_MAILBOX ?? "");
  return process.env.SCHEDULER_DELIVERY_MODE === "live" && Boolean(process.env.SCHEDULER_EMAIL_FROM && process.env.RESEND_API_KEY);
}

export async function sendParishEmail(to: string, subject: string, text: string, key: string) {
  if (!emailEnabled()) throw new Error("Email delivery is paused.");
  if (process.env.SCHEDULER_DELIVERY_MODE === "simulate") {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(key)) throw new Error("Invalid rehearsal message ID.");
    await writeFile(join(process.env.SCHEDULER_TEST_MAILBOX!, key + ".json"), JSON.stringify({ to, subject, text }), { mode: 0o600, flag: "wx" });
    return new Response(null, { status: 202 });
  }
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({ from: process.env.SCHEDULER_EMAIL_FROM, to: [to], subject, text }),
    signal: AbortSignal.timeout(8000),
  });
}
