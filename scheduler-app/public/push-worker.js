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
    const unread = await self.registration.getNotifications({ tag: testTag });
    await self.navigator.setAppBadge(unread.length);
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
  if (message?.type !== "scheduler-test") return;

  event.waitUntil(queueBadgeWork(async () => {
    await self.registration.showNotification("SJHN Rota", {
      body: "This is a test notification from Scheduler.",
      icon: "/app-icons/192.png",
      tag: testTag,
    });
    await updateBadge();
  }));
});

self.addEventListener("notificationclose", (event) => {
  if (event.notification.tag === testTag) event.waitUntil(queueBadgeWork(updateBadge));
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "clear-scheduler-notifications") return;
  event.waitUntil(queueBadgeWork(async () => {
    const unread = await self.registration.getNotifications({ tag: testTag });
    unread.forEach((notice) => notice.close());
    await updateBadge();
  }));
});

self.addEventListener("notificationclick", (event) => {
  if (event.notification.tag !== testTag) return;
  event.notification.close();

  event.waitUntil((async () => {
    await queueBadgeWork(updateBadge);
    const destination = new URL("/signin", self.location.origin).href;
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const client = windows.find((window) => new URL(window.url).pathname === "/account");
    const opened = client ? await client.navigate(destination) : await self.clients.openWindow(destination);
    await opened?.focus();
  })());
});
