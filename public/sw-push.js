// Service Worker mínimo para Web Push (P10)
// Não interfere em PWA / não cacheia conteúdo.

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = { title: "Alerta", body: "Você tem um novo alerta crítico." };
  try {
    if (event.data) data = event.data.json();
  } catch (_) {
    if (event.data) data.body = event.data.text();
  }
  const options = {
    body: data.body || "",
    icon: data.icon || "/favicon.ico",
    badge: data.badge || "/favicon.ico",
    data: data.data || {},
    tag: data.tag || "alerta-critico",
    requireInteraction: data.priority === "critica",
  };
  event.waitUntil(self.registration.showNotification(data.title || "Alerta", options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      // Aba já aberta: foca e pede a navegação in-app (NavigationTracker),
      // respeitando a guarda de não salvos — sem recarregar o documento.
      for (const client of list) {
        if ("focus" in client) {
          return client.focus().catch(() => client).then((focused) => {
            (focused || client).postMessage({ type: "nav", url });
          });
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
