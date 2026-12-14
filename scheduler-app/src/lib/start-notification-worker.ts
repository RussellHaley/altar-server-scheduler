import { queueDueReminders } from "./scheduled-reminders";
import { prisma } from "./prisma";
import { setTimeout as delay } from "node:timers/promises";
import { dispatchNotice } from "./notice-worker";
async function run() {
  let nextReminderScan = 0;
  for (;;) {
    try {
      if (Date.now() >= nextReminderScan && ["simulate", "live"].includes(process.env.SCHEDULER_DELIVERY_MODE ?? "")) {
        nextReminderScan = Date.now() + 60000;
        const now = new Date();
        await prisma.noticeSettings.upsert({ where: { id: "worker" }, create: { id: "worker", checkedAt: now }, update: { checkedAt: now } });
        await prisma.noticeDelivery.deleteMany({ where: { channel: "push", updatedAt: { lt: new Date(+now - 30 * 86400000) }, status: { notIn: ["queued", "sending"] } } });
        await queueDueReminders();
      }
      if (await dispatchNotice()) { await delay(1000); continue; }
    } catch { console.error("Scheduler notification worker could not process a delivery."); }
    await delay(15000);
  }
}
const runtime = globalThis as typeof globalThis & { schedulerNotificationWorker?: boolean };
export function startNotificationWorker() {
  if (runtime.schedulerNotificationWorker) return;
  runtime.schedulerNotificationWorker = true;
  void run();
}
