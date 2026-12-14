self.addEventListener("activate", (event) => event.waitUntil(queueBadgeWork(updateBadge)));

const testTag = "scheduler-test";
let badgeWork = Promise.resolve();

function queueBadgeWork(work) {
  const result = badgeWork.then(work);
  badgeWork = result.catch(() => {});
  return result;
}

async function updateBadge() {
  if (typeof self.navigator.setAppBadge !== "function") return;

  try {
    const unread = await self.registration.getNotifications();
    let count = unread.length;
    try {
      const response = await fetch("/api/notices/unread", { credentials: "same-origin", cache: "no-store" });
      if (response.ok) {
        const value = await response.json();
        if (Number.isSafeInteger(value.count)) count = value.count + unread.filter(n => n.tag === testTag).length;
      }
    } catch { /* Keep the visible notification count when offline. */ }
    await self.navigator.setAppBadge(count);
  } catch {
    // Notification delivery still works if the browser refuses icon badges.
  }
}

self.addEventListener("push", (event) => {
  let message;
  try {
    message = event.data?.json();
  } catch {
    return;
  }
  const cancellation = message?.type === "scheduler-notice" && typeof message.noticeId === "string";
  if (!cancellation && message?.type !== "scheduler-test") return;

  event.waitUntil(queueBadgeWork(async () => {
    await self.registration.showNotification("SJHN Rota", {
      body: cancellation ? message.body : "This is a test notification from Scheduler.",
      icon: "/app-icons/192.png",
      tag: cancellation ? "notice-" + message.noticeId : testTag,
    });
    await updateBadge();
  }));
});

self.addEventListener("notificationclose", (event) => {
  if (event.notification.tag === testTag || event.notification.tag.startsWith("notice-")) event.waitUntil(queueBadgeWork(updateBadge));
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "refresh-notice-count") {
    event.waitUntil(queueBadgeWork(updateBadge));
    return;
  }
  if (event.data?.type !== "clear-scheduler-notifications") return;
  event.waitUntil(queueBadgeWork(async () => {
    const unread = await self.registration.getNotifications();
    unread.forEach((notice) => notice.close());
    await updateBadge();
  }));
});

self.addEventListener("notificationclick", (event) => {
  if (event.notification.tag !== testTag && !event.notification.tag.startsWith("notice-")) return;
  event.notification.close();

  event.waitUntil((async () => {
    await queueBadgeWork(updateBadge);
    const noticeId = event.notification.tag.slice(7);
    const path = event.notification.tag.startsWith("notice-") && /^[A-Za-z0-9_-]{1,128}$/.test(noticeId) ? "/account/notices/" + noticeId : "/signin";
    const destination = new URL(path, self.location.origin).href;
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const client = windows.find((window) => new URL(window.url).pathname === "/account");
    const opened = client ? await client.navigate(destination) : await self.clients.openWindow(destination);
    await opened?.focus();
  })());
});
