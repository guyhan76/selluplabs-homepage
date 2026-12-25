// Shows the new order or inquiry alert (worker/alerts.js) and opens the order list.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("push", (event) => {
  event.waitUntil(
    Promise.all([
      self.registration.showNotification("셀업랩스 새 소식", {
        body: "새 주문이나 문의가 들어왔습니다. 눌러서 확인해 주세요.",
        icon: "/admin/icon-192.png",
      }),
      // Tells an open admin page that the alert got this far (public/admin/alerts.js).
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((windows) => windows.forEach((w) => w.postMessage("alert-arrived"))),
    ]),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const open = windows.find((w) => new URL(w.url).pathname.startsWith("/admin"));
      if (!open) return self.clients.openWindow("/admin/");
      await open.navigate("/admin/").catch(() => {});
      return open.focus();
    }),
  );
});
