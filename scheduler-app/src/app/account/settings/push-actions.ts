"use server";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { disconnectPushDevice, pushBrowserTokenHash, pushDeviceCookie, pushDeviceId, registerPushDevice, sendTestPush, webPushConfig } from "@/lib/push-devices";

export async function connectNotificationDevice(subscription: unknown) {
  const user = (await auth())?.user;
  const accountId = user?.id;
  const config = webPushConfig();
  if (!accountId || !user?.deviceSessionId || !config) return "unavailable";

  const jar = await cookies();
  const id = pushDeviceId(jar.get(pushDeviceCookie)?.value) ?? randomUUID();
  const result = await registerPushDevice(accountId, pushBrowserTokenHash(id), subscription, config.publicKey, user.deviceSessionId);
  if (result === "connected") {
    jar.set(pushDeviceCookie, id, {
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && !process.env.AUTH_URL?.startsWith("http://"),
      maxAge: 365 * 24 * 60 * 60,
    });
  }
  return result;
}

export async function sendTestNotification() {
  const accountId = (await auth())?.user?.id;
  const config = webPushConfig();
  if (!accountId || !config) return "unavailable";

  const id = pushDeviceId((await cookies()).get(pushDeviceCookie)?.value);
  if (!id) return "disconnected";
  return sendTestPush(accountId, pushBrowserTokenHash(id), config);
}

export async function removeNotificationDevice(value: string) {
  const accountId = (await auth())?.user?.id;
  const id = pushDeviceId(value);
  if (!accountId || !id) return false;
  await disconnectPushDevice(id, accountId);
  return true;
}
