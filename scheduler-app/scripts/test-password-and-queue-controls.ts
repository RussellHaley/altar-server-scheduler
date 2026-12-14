import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { checkAdminPassword, makeAdminHash } from "../src/lib/admin-password";
import { runQueuedDelivery } from "../packages/notification-queue";
import { deliverPush } from "../packages/notification-queue/web-push";
import { prisma } from "../src/lib/prisma";
import { quietForReminder } from "../src/lib/reminder-policy";

async function main() {
  assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"));
  const password = randomUUID();
  const a = await prisma.userAccount.create({ data: { email: randomUUID() + "@example.test", displayName: "Admin Test", isAdministrator: true, adminPasswordHash: await makeAdminHash(password) } });
  assert.ok(await checkAdminPassword(a.id, password));
  for (let n = 0; n < 5; n++) assert.equal(await checkAdminPassword(a.id, "incorrect"), false);
  assert.equal(await checkAdminPassword(a.id, password), false);
  await prisma.userAccount.update({ where: { id: a.id }, data: { passwordWindow: new Date(0) } });
  assert.ok(await checkAdminPassword(a.id, password));
  await prisma.userAccount.update({ where: { id: a.id }, data: { disabledAt: new Date() } });
  assert.equal(await checkAdminPassword(a.id, password), false);
  const device = { endpoint: "https://fcm.googleapis.com/fixture", p256dh: "fixture", auth: "fixture" };
  const config = { subject: "mailto:fixture@example.test", publicKey: "", privateKey: "" };
  assert.equal(await deliverPush(device, {}, new Date(0), config, async () => { throw new Error(); }), "expired");
  assert.equal(await deliverPush(device, {}, new Date(Date.now() + 60000), config, async () => { throw new Error("Uncertain provider outcome"); }), "unknown");
  let outcome = "";
  await runQueuedDelivery({ next: async () => ({ id: "fixture", attempts: 3 }), claim: async () => true,
    deliver: async () => ({ status: "queued" }), finish: async (_, value) => { outcome = value.status; } });
  assert.equal(outcome, "failed");
  process.env.SCHEDULER_QUIET_START = "22:00";
  process.env.SCHEDULER_QUIET_END = "07:00";
  assert.ok(quietForReminder(new Date("2026-03-08T10:00:00Z")));
  assert.equal(quietForReminder(new Date("2026-03-08T18:00:00Z")), false);
  console.log("Administrator password throttling, queue outcomes, expiry and local quiet hours passed.");
}
main().finally(() => prisma.$disconnect());
