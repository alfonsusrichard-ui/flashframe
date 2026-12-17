/* FlashFrame service worker: lets the photobooth start and run without internet after one online visit. */
const V = "ff-v46", STATIC = V + "-static", PAGES = V + "-pages", DATA = V + "-data";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.add("/")).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("ff-") && !k.startsWith(V)) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(name)).put(req, res.clone());
  return res;
}
async function networkFirst(req, name) {
  try {
    const res = await fetch(req);
    if (res.ok) await (await caches.open(name)).put(req, res.clone());
    else if (res.status >= 500) { const hit = await caches.match(req); if (hit) return hit; }
    return res;
  } catch (err) {
    const hit = await caches.match(req);
    if (hit) return hit;
    throw err;
  }
}
async function staleWhileRevalidate(req, name) {
  const cache = await caches.open(name), hit = await cache.match(req);
  const net = fetch(req).then((res) => { if (res.ok || res.type === "opaque") cache.put(req, res.clone()); return res; }).catch(() => hit);
  return hit || net;
}
async function page(req) {
  const url = new URL(req.url);
  try {
    const res = await fetch(req);
    if (url.pathname === "/" && res.ok) (await caches.open(PAGES)).put("/", res.clone());
    return res;
  } catch (err) {
    if (url.pathname === "/") { const hit = await caches.match("/"); if (hit) return hit; }
    throw err;
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return; // uploads, payments and tracking always go to the network
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    const p = url.pathname;
    if (p.startsWith("/_next/static/")) return e.respondWith(cacheFirst(req, STATIC));
    if (req.mode === "navigate") return e.respondWith(page(req));
    if (/^\/api\/templates\/[^/]+\/image$/.test(p)) return e.respondWith(cacheFirst(req, DATA));
    if (p === "/api/settings" || p === "/api/templates" || p === "/api/qris" || p === "/api/instagram") return e.respondWith(networkFirst(req, DATA));
    if (p.startsWith("/icons/") || p === "/qris.png") return e.respondWith(staleWhileRevalidate(req, STATIC));
  } else if (url.hostname.endsWith(".public.blob.vercel-storage.com")) { e.respondWith(cacheFirst(req, DATA));
  } else if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(staleWhileRevalidate(req, STATIC));
  }
});
