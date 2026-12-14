import { volunteerOptions } from "./volunteering";
import { quietForReminder } from "./reminder-policy";
import { runQueuedDelivery } from "../../packages/notification-queue";
import { deliveryScope } from "./delivery-scope";
import { smsMode, submitUrgentText } from "./urgent-texts";
import { noticeMessage } from "./schedule-notices";
import { approvedPushEndpoint, deliverPush } from "../../packages/notification-queue/web-push";
import { prisma } from "./prisma";
import { webPushConfig } from "./push-devices";
import { emailEnabled, sendParishEmail } from "./parish-email";

export async function dispatchNotice() {
  const mode = process.env.SCHEDULER_DELIVERY_MODE;
  if (mode !== "live" && mode !== "simulate") return false;
  if (deliveryScope() === "offline" || (await prisma.noticeSettings.findUnique({ where: { id: "worker" } }))?.paused) return false;
  const now = new Date();
  // A crash after submission leaves the provider outcome unknown. Never replay that submission.
  await prisma.noticeDelivery.updateMany({ where: { status: "sending", updatedAt: { lt: new Date(+now - 120000) } }, data: { status: "unknown" } });
  return runQueuedDelivery({
    next: () => prisma.noticeDelivery.findFirst({
    where: { status: "queued", ...(smsMode() === "paused" ? { channel: { not: "sms" } } : {}), notice: { event: { deliveryScope: deliveryScope(), ...(quietForReminder(now) ? { kind: { not: "reminder" } } : {}) } }, nextAttemptAt: { lte: now } }, orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }],
    include: { notice: { include: { event: true } } },
    }),
    claim: async candidate => Boolean((await prisma.noticeDelivery.updateMany({ where: { id: candidate.id, status: "queued" }, data: { status: "sending", attempts: { increment: 1 } } })).count),
    async deliver(candidate) {
      const { notice, destination, channel } = candidate;
      const account = await prisma.userAccount.findFirst({ where: { id: notice.accountId, disabledAt: null } });
      let status = "skipped";
      let providerId: string | undefined;
      try {
        const current = await prisma.scheduleNotice.findUniqueOrThrow({ where: { id: notice.event.id } });
        const reminderValid = current.kind !== "reminder" || (account?.servingReminders && current.serviceId && await prisma.assignment.count({ where: {
          profile: { OR: [{ kind: "ADULT", accountId: account.id }, { kind: "MINOR", managerId: account.id }] },
          slot: { serviceId: current.serviceId, state: "ASSIGNED", service: { cancelledAt: null, startsAt: current.startsAt, rota: { state: "PUBLISHED" } } },
        } }));
        const coverValid = current.kind !== "cover" || (account?.coverRequests && current.serviceId &&
          (await volunteerOptions(prisma, account.id, current.serviceId)).choices.some(slot => slot.id === current.eventKey.split("/")[1]));
        if (await prisma.householdNotice.count({ where: { id: notice.id, withheldAt: { not: null } } }) || current.withdrawnAt || !reminderValid || !coverValid || notice.event.startsAt <= new Date()) status = "expired";
        else if (account && channel === "sms" && account.smsConsentAt && destination === account.smsNumber && destination === notice.smsSnapshot) {
          const result = await submitUrgentText(candidate.id, destination, notice.event);
          status = result.status;
          providerId = result.providerId;
        }
        else if (account && channel === "email" && account.emailNotices && destination === account.email && destination === account.verifiedEmail) {
          if (mode === "simulate") status = "simulated";
          else if (emailEnabled()) {
            const result = await sendParishEmail(destination, "SJHN schedule change", noticeMessage[notice.event.kind] + " Open My Schedule for details.", candidate.id);
            status = result.ok ? "accepted" : result.status === 429 ? "queued" : "failed";
          } else status = "unconfigured";
        } else if (account && channel === "push") {
          const device = await prisma.pushDevice.findFirst({ where: { id: destination, accountId: account.id } });
          const active = device && await prisma.deviceSession.count({ where: { accountId: account.id, browserHash: device.browserTokenHash, childProfileId: null, expiresAt: { gt: new Date() } } });
          const config = webPushConfig();
          if (active && device && approvedPushEndpoint(device.endpoint)) {
            if (mode === "simulate") status = "simulated";
            else if (config && device.publicKey === config.publicKey) {
              status = await deliverPush(device, { type: "scheduler-notice", body: noticeMessage[notice.event.kind], noticeId: notice.id }, current.startsAt, config);
              if (status === "gone") {
                await prisma.pushDevice.deleteMany({ where: { id: device.id, accountId: account.id, endpoint: device.endpoint } });
                status = "expired";
              }
            } else status = "unconfigured";
          }
        }
      } catch { status = "unknown"; }
      return { status, providerId };
    },
    async finish(candidate, outcome, nextAttemptAt) {
      await prisma.noticeDelivery.updateMany({ where: { id: candidate.id, status: "sending" }, data: { ...outcome, nextAttemptAt } });
      console.info(JSON.stringify({ component: "notification-worker", event: candidate.notice.eventId, channel: candidate.channel, outcome: outcome.status }));
    },
  });
}
