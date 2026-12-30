const CACHE_NAME = "rwanda-ai-shell-v1";
const CACHE_PREFIX = "rwanda-ai-";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll([OFFLINE_URL])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.includes("supabase")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error()),
    );
  }
});

// Push delivery is handled by the browser only after a trusted push service
// sends a message to a subscription created by the application server.
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    const parsedPayload = event.data ? event.data.json() : {};
    payload =
      parsedPayload && typeof parsedPayload === "object" && !Array.isArray(parsedPayload)
        ? parsedPayload
        : {};
  } catch {
    payload = { body: event.data?.text() ?? "" };
  }

  const title =
    typeof payload.title === "string" && payload.title.trim()
      ? payload.title.slice(0, 120)
      : "Rwanda AI Sales Agency";
  const body = typeof payload.body === "string" ? payload.body.slice(0, 240) : "";
  const rawUrl = typeof payload.url === "string" ? payload.url : "/";
  let targetUrl = "/";
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin === self.location.origin) {
      targetUrl = parsed.pathname + parsed.search + parsed.hash;
    }
  } catch {
    targetUrl = "/";
  }

  const notificationOptions = {
    body,
    icon: "/icons/app-icon-192.svg",
    badge: "/icons/app-icon-192.svg",
    data: { url: targetUrl },
    renotify: false,
  };
  const notificationId =
    typeof payload.notificationId === "string"
      ? payload.notificationId
      : typeof payload.eventId === "string"
        ? payload.eventId
        : typeof payload.tag === "string"
          ? payload.tag
          : null;

  // Only use a tag when the sender supplies a stable event identity.
  // A shared fallback tag would cause unrelated messages to replace each other.
  if (notificationId?.trim()) {
    notificationOptions.tag = notificationId.trim().slice(0, 100);
  }

  event.waitUntil(self.registration.showNotification(title, notificationOptions));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl =
    typeof event.notification.data?.url === "string" ? event.notification.data.url : "/";
  let targetUrl = new URL("/", self.location.origin);
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin === self.location.origin) targetUrl = parsed;
  } catch {
    // Keep the safe same-origin home URL.
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find(
        (client) => new URL(client.url).origin === self.location.origin,
      );
      if (existing) {
        return existing
          .navigate(targetUrl.href)
          .then((navigatedClient) => (navigatedClient ?? existing).focus())
          .catch(() => existing.focus());
      }
      return self.clients.openWindow(targetUrl.href);
    }),
  );
});
