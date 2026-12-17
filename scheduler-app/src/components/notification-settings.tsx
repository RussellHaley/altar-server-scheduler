"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { connectNotificationDevice, removeNotificationDevice, sendTestNotification } from "@/app/account/settings/push-actions";
import { useSchedulerInstallation } from "@/components/scheduler-install";

interface Device {
  id: string;
  registered: string;
  current: boolean;
  needsReconnect: boolean;
}

function browserPushSupported() {
  return window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function decodeKey(key: string) {
  const encoded = key.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")), (char) => char.charCodeAt(0));
}

export function NotificationSettings({ publicKey, devices }: { publicKey: string; devices: Device[] }) {
  const { platform, installed } = useSchedulerInstallation();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [permission, setPermission] = useState<NotificationPermission | "unsupported" | null>(null);
  const [message, setMessage] = useState("");
  const current = devices.find((device) => device.current);
  const needsInstallation = platform === "apple-mobile" && !installed;

  useEffect(() => {
    const refreshPermission = () => setPermission(browserPushSupported() ? Notification.permission : "unsupported");
    refreshPermission();
    window.addEventListener("focus", refreshPermission);
    return () => window.removeEventListener("focus", refreshPermission);
  }, []);

  function enable() {
    setMessage("");
    const permissionRequest = Notification.permission === "granted" ? Promise.resolve("granted" as const) : Notification.requestPermission();
    startTransition(async () => {
      try {
        const decision = await permissionRequest;
        setPermission(decision);
        if (decision === "default") {
          setMessage("Choose Allow for Notifications in your browser’s site permissions, then try again.");
          return;
        }
        if (decision !== "granted") return;

        await navigator.serviceWorker.register("/push-worker.js", { updateViaCache: "none" });
        const registration = await navigator.serviceWorker.ready;
        const key = decodeKey(publicKey);
        let subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          const oldKey = new Uint8Array(subscription.options.applicationServerKey ?? new ArrayBuffer(0));
          if (oldKey.length !== key.length || oldKey.some((byte, index) => byte !== key[index])) {
            await subscription.unsubscribe();
            subscription = null;
          }
        }
        subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        const result = await connectNotificationDevice(subscription.toJSON());
        if (result === "connected") {
          setMessage("Notifications are enabled on this device.");
          router.refresh();
        } else if (result === "conflict") {
          await subscription.unsubscribe();
          setMessage("This browser had an older connection. Enable notifications again to reconnect.");
        } else {
          setMessage("This browser could not be connected. Check its notification settings and try again.");
        }
      } catch {
        setMessage("This browser could not enable notifications. Check your connection and notification settings.");
      }
    });
  }

  function test() {
    setMessage("");
    startTransition(async () => {
      try {
        const result = await sendTestNotification();
        const messages = {
          sent: "The push service accepted the test. Check this device for a Scheduler notification.",
          expired: "This connection expired. Enable notifications again to reconnect.",
          disconnected: "Enable notifications on this device before sending a test.",
          "rate-limited": "Wait one minute between test notifications.",
          failed: "The test could not be sent. Wait one minute and try again.",
          unavailable: "Test notifications are unavailable. Check that you are signed in.",
        };
        setMessage(messages[result]);
        if (result === "expired" || result === "disconnected") router.refresh();
      } catch {
        setMessage("The test could not be sent. Please try again.");
      }
    });
  }

  function remove(device: Device) {
    setMessage("");
    startTransition(async () => {
      try {
        if (!await removeNotificationDevice(device.id)) {
          setMessage("Sign in again to remove this device.");
          return;
        }
        if (device.current && "serviceWorker" in navigator) {
          const registration = await navigator.serviceWorker.getRegistration("/");
          const subscription = await registration?.pushManager.getSubscription();
          await subscription?.unsubscribe();
        }
        setMessage("Device disconnected.");
      } catch {
        setMessage("Check the device list before trying again.");
      } finally {
        router.refresh();
      }
    });
  }

  return <section className="card" aria-labelledby="notification-settings-heading">
    <h2 id="notification-settings-heading">Notifications</h2>
    <p className="field-help">Enable notifications separately on each device. A test goes only to this device and includes no household details.</p>
    <p className="field-help"><a href="/help#notifications">Help with browser notifications</a></p>
    {needsInstallation ? <p>On iPhone or iPad, <a href="/help#install-scheduler">add Scheduler to your Home Screen</a> and open it there to enable notifications.</p>
      : permission === "unsupported" ? <p>This browser does not support push notifications.</p>
      : permission === "denied" ? <p>Allow notifications for Scheduler in your browser or device settings, then return here.</p>
      : permission !== null && <p>{permission === "granted" && current && !current.needsReconnect
        ? <button type="button" disabled={pending} onClick={test}>Send Test Notification</button>
        : <button type="button" disabled={pending} onClick={enable}>Enable Notifications</button>}</p>}
    {devices.length > 0 && <ul className="plain-list" aria-label="Connected devices">{devices.map((device) => <li key={device.id}>
      <span><strong>{device.current ? "This device" : "Connected device"}</strong><small>Registered {device.registered}</small></span>
      <button type="button" className="quiet-button" disabled={pending} onClick={() => remove(device)} aria-label={`Remove ${device.current ? "this device" : `device registered ${device.registered}`}`}>Remove</button>
    </li>)}</ul>}
    <p role="status">{message || (pending ? "Working…" : "")}</p>
  </section>;
}
