/* Service worker Acco : notifications push + ouverture de l'app. */
const CACHE = "acco-v2";
const PRECACHE = ["/offline.html", "/icons/icon-192.png", "/brand/acco-wordmark-600.png"];
// En développement (localhost), ce service worker se désinstalle lui-même, vide ses caches et recharge les pages :
// sinon il servait d'anciens fichiers JS/CSS « cache d'abord » et masquait les modifications en cours.
const DEV = self.location.hostname === "localhost" || self.location.hostname === "127.0.0.1";

self.addEventListener("install", (e) => { if (!DEV) e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE))); self.skipWaiting(); });
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => DEV || k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(async () => { if (!DEV) return; await self.registration.unregister(); const cs = await self.clients.matchAll({ type: "window" }); cs.forEach((c) => c.navigate(c.url)); }),
));

// Navigation : réseau d'abord, page hors-ligne en secours. Statique : cache d'abord.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (DEV || req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
    return;
  }
  if (url.pathname.startsWith("/icons/") || url.pathname.startsWith("/brand/") || url.pathname.startsWith("/_next/static/")) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })));
  }
});

self.addEventListener("push", (event) => {
  let data = { title: "Acco", body: "", url: "/" };
  try { data = { ...data, ...event.data.json() }; } catch { data.body = event.data ? event.data.text() : ""; }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-72.png",
      tag: data.tag,
      data: { url: data.url },
      renotify: true,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) { c.navigate(url); return c.focus(); }
      }
      return self.clients.openWindow(url);
    }),
  );
});
