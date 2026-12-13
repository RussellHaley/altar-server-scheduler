import assert from "node:assert/strict";
import { createECDH, randomBytes, randomUUID } from "node:crypto";
import { generateVAPIDKeys, type sendNotification, WebPushError } from "web-push";
import { prisma } from "../src/lib/prisma";
import { disconnectPushBrowser, disconnectPushDevice, pushBrowserTokenHash, registerPushDevice, sendTestPush, webPushConfig } from "../src/lib/push-devices";

const url = new URL(process.env.DATABASE_URL ?? "");
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"), "Use a disposable local database ending in _test");

async function main() {
  const keypair = generateVAPIDKeys();
  process.env.SCHEDULER_WEB_PUSH_ENABLED = "false";
  Object.assign(process.env, {
    SCHEDULER_PUSH_PUBLIC_KEY: keypair.publicKey,
    SCHEDULER_PUSH_PRIVATE_KEY: keypair.privateKey,
    SCHEDULER_PUSH_SUBJECT: "mailto:parish@example.test",
  });
  assert.equal(webPushConfig(), null);
  process.env.SCHEDULER_WEB_PUSH_ENABLED = "true";
  const config = webPushConfig();
  assert.ok(config);

  const a = await prisma.userAccount.create({ data: { email: "push-a@example.test", displayName: "Adult A" } });
  const b = await prisma.userAccount.create({ data: { email: "push-b@example.test", displayName: "Adult B" } });
  const first = pushBrowserTokenHash(randomUUID());
  const second = pushBrowserTokenHash(randomUUID());
  const key = createECDH("prime256v1");
  key.generateKeys();
  const keys = { p256dh: key.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") };
  const subscription = { endpoint: "https://fcm.googleapis.com/fcm/send/fixture-a", keys };
  const secondSubscription = { endpoint: "https://web.push.apple.com/fixture-b", keys };

  assert.equal(await registerPushDevice(a.id, first, { ...subscription, endpoint: "https://fcm.googleapis.com.example.test/fixture" }, config.publicKey), "invalid");
  assert.equal(await registerPushDevice(a.id, first, { ...subscription, endpoint: "http://127.0.0.1/private" }, config.publicKey), "invalid");
  assert.equal(await registerPushDevice(a.id, first, { ...subscription, keys: { ...keys, auth: "bad" } }, config.publicKey), "invalid");
  assert.equal(await registerPushDevice(a.id, first, subscription, config.publicKey), "connected");
  assert.equal(await registerPushDevice(a.id, first, subscription, config.publicKey), "connected");
  assert.equal(await registerPushDevice(b.id, first, subscription, config.publicKey), "conflict");
  assert.equal(await registerPushDevice(b.id, second, subscription, config.publicKey), "conflict");
  assert.equal(await registerPushDevice(a.id, second, secondSubscription, config.publicKey), "connected");

  const sent: string[] = [];
  const deliver: typeof sendNotification = async (device, payload, options) => {
    assert.deepEqual(JSON.parse(String(payload)), { type: "scheduler-test" });
    assert.equal(options?.TTL, 60);
    sent.push(device.endpoint);
    return { statusCode: 201, body: "", headers: {} };
  };
  const current = await prisma.pushDevice.findUniqueOrThrow({ where: { browserTokenHash: first } });
  assert.notEqual(current.id, current.browserTokenHash);
  assert.equal(await sendTestPush(a.id, current.id, config, deliver), "disconnected");
  await disconnectPushDevice(current.id, b.id);
  assert.equal(await sendTestPush(b.id, first, config, deliver), "disconnected");
  assert.deepEqual((await Promise.all([
    sendTestPush(a.id, first, config, deliver),
    sendTestPush(a.id, first, config, deliver),
  ])).sort(), ["rate-limited", "sent"]);
  assert.deepEqual(sent, [subscription.endpoint]);
  assert.equal(await sendTestPush(a.id, second, config, deliver), "rate-limited");

  await prisma.userAccount.update({ where: { id: a.id }, data: { lastPushTestAt: null } });
  assert.equal(await sendTestPush(a.id, first, config, async () => {
    throw new WebPushError("Gone", 410, {}, "", subscription.endpoint);
  }), "expired");
  assert.equal(await sendTestPush(a.id, first, config, deliver), "disconnected");
  assert.equal(await registerPushDevice(a.id, first, subscription, config.publicKey), "connected");
  await disconnectPushBrowser(first, a.email);
  assert.equal(await prisma.pushDevice.count({ where: { browserTokenHash: first } }), 1);
  await disconnectPushBrowser(first, b.email);
  assert.equal(await prisma.pushDevice.count({ where: { browserTokenHash: first } }), 0);
  await disconnectPushBrowser(second);
  assert.equal(await prisma.pushDevice.count({ where: { accountId: a.id } }), 0);

  console.log("PASS notification opt-in, current-browser targeting, account isolation, rate limiting, expiry and disconnect.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
