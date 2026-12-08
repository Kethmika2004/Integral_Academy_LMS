self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : { title: "Integral Academy", body: "New academy update" };
  event.waitUntil(
    self.registration.showNotification(data.title || "Integral Academy", {
      body: data.body || "",
      data: { url: data.link || "/student" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url || "/student";
  event.waitUntil(self.clients.openWindow(target));
});
