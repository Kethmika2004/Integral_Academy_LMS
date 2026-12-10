// Integral Academy Service Worker — neutral lock-screen push alerts.
// Never assumes private batch content is present in push payloads; clicking opens
// the target academy route where server-side batch membership is rechecked.

self.addEventListener("push", (event) => {
  const data = event.data
    ? event.data.json()
    : {
        title: "Integral Academy",
        body: "New batch announcement — open Integral Academy to read.",
        link: "/messages",
      };
  event.waitUntil(
    self.registration.showNotification(data.title || "Integral Academy", {
      body: data.body || "New batch announcement — open Integral Academy to read.",
      icon: "/icons/logo-192.png",
      badge: "/icons/logo-192.png",
      data: { url: data.link || data.url || "/messages" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url || "/messages";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) {
          client.navigate(target);
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
