// Offline support: the app shell and map tiles come from cache when there is no signal.
const SHELL = "duck-shell-v3", TILES = "duck-tiles-v1";
const FILES = ["./", "index.html", "style.css", "config.js", "logic.js", "app.js", "v2.js", "v2.css", "insights.js", "data/agfc-surveys.js", "manifest.webmanifest", "icon-192.png", "icon-180.png",
  "vendor/leaflet.css", "vendor/leaflet.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // Weather is never served stale from here; the app keeps its own last copy.
  if (u.host.includes("open-meteo") || u.host.includes("weather.gov")) return;
  if (u.host === "server.arcgisonline.com") {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(e.request);
      const net = fetch(e.request).then(r => { if (r.ok || r.type === "opaque") c.put(e.request, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  // App files: network first so updates arrive, cache when offline.
  e.respondWith(fetch(e.request).then(r => { if (r.ok && (u.origin === location.origin || u.host.includes("cdnjs") || u.host.includes("fonts"))) caches.open(SHELL).then(c => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
