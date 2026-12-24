// Shows the new-order alert (worker/alerts.js) and opens the order list.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("셀업랩스 주문 알림", {
      body: "관리 화면에서 새 주문을 확인해 주세요.",
      icon: "/admin/icon-192.png",
    }),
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
