// Notifications only: nothing is cached, pages always come from the network.
self.addEventListener("push", (event) => {
  const { title, body, url, tag } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, {
    body, tag, renotify: true, icon: "/icons/icon-192.png", badge: "/icons/badge.png", data: { url },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window" });
    try {
      if (open) return await (await open.focus()).navigate(url);
    } catch {
      // Some browsers refuse to reuse the page: open a new one below.
    }
    return self.clients.openWindow(url);
  })());
});
