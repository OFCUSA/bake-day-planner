// Offline support for PANARTE Bake Day Planner.
// Bump VERSION whenever you upload a new index.html so phones pick up the change.
const VERSION = "bdp-v3";
const SHELL = ["./", "index.html", "manifest.webmanifest", "logo.png", "icon-192.png", "icon-512.png", "recipes.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isPage = req.mode === "navigate";
  const isRecipes = sameOrigin && url.pathname.endsWith("/recipes.json");

  // Page and recipes: try the network first so updates show up, fall back to the cache offline.
  if (isPage || isRecipes) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(isPage ? "index.html" : req, copy));
          return res;
        })
        .catch(() => caches.match(isPage ? "index.html" : req))
    );
    return;
  }

  // Everything else (icons, fonts): cache first.
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === "opaque") {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
