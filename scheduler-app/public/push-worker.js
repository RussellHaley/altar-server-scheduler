self.addEventListener("push", (event) => {
  let message;
  try {
    message = event.data?.json();
  } catch {
    return;
  }
  if (message?.type !== "scheduler-test") return;

  event.waitUntil(self.registration.showNotification("SJHN Rota", {
    body: "This is a test notification from Scheduler.",
    icon: "/app-icons/192.png",
    tag: "scheduler-test",
  }));
});

self.addEventListener("notificationclick", (event) => {
  if (event.notification.tag !== "scheduler-test") return;
  event.notification.close();

  event.waitUntil((async () => {
    const destination = new URL("/signin", self.location.origin).href;
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const client = windows.find((window) => new URL(window.url).pathname === "/account");
    const opened = client ? await client.navigate(destination) : await self.clients.openWindow(destination);
    await opened?.focus();
  })());
});
