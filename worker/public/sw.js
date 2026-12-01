/* Remote POS service worker — makes the catalog visible with no signal. */
const CACHE = "rpos-v3";
const CORE = [
  "index.html",
  "product.html",
  "vendor.html",
  "setup.html",
  "qr-sheet.html",
  "manifest.webmanifest",
  "https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return; // never cache checkout/cash POSTs

  const url = new URL(req.url);

  // products.json: network-first so prices stay fresh, fall back to cache offline.
  if (url.pathname.endsWith("products.json")) {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put("products.json", copy));
        return res;
      }).catch(() => caches.match("products.json"))
    );
    return;
  }

  // Everything else: cache-first, then network (and cache images as seen).
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && (req.destination === "image" || url.href.includes("cdnjs"))) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => hit))
  );
});
