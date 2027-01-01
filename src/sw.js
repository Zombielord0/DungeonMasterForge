/* Realms Unbound service worker: lets the app install and open without a connection.
   Pages and scripts are fetched fresh when online (so updates show at once) and fall back to the saved copy offline.
   The code and the built-in rules data (/assets/*) have a fingerprint in each file name, so a saved copy is always right and is used without asking the server.
   Sign-in, the campaign API and other sites are never cached. */
const CACHE = "dmforge-v7"; /* v7: retire cached Forge crest and keep the empty-state wordmark offline */
const ASSETS = []; // filled in by tools/build.mjs
const STANDALONE = ["/player.html", "/credits.html", "/discover.html", "/advertise.html", "/privacy.html", "/advertise-thanks.html"];
const CORE = ["/", ...STANDALONE, "/manifest.webmanifest", "/icons/ru-app-192.png", "/icons/ru-app-512.png", "/icons/ru-apple-180.png", "/icons/ru-maskable-512.png", ...ASSETS];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname === "/forge-version.json") return; // always ask the deploy, including while an older build is open
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/.netlify/")) return;
  if (url.pathname.startsWith("/monster-art/") || url.pathname.startsWith("/item-art/")) return; // the painted monster and item pictures: the browser's own cache, not this one
  if (url.pathname.startsWith("/icons/") || url.pathname.startsWith("/assets/")) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy))); } return res; })));
    return;
  }
  // The app is one page, saved as "/"; standalone pages each keep their own.
  // Netlify also serves them without ".html", so /discover is the same page as /discover.html.
  const page = STANDALONE.find(s => s === url.pathname || s === url.pathname + ".html");
  if (req.mode === "navigate" && !page && url.pathname !== "/" && url.pathname !== "/index.html") return; // e.g. /ads.txt: never saved over the app
  const key = req.mode !== "navigate" ? req : page || "/";
  const network = req.mode === "navigate" ? fetch(req, { cache: "reload" }) : fetch(req);
  e.respondWith(network.then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
    return res;
  }).catch(() => caches.match(key).then(hit => hit || Response.error())));
});
