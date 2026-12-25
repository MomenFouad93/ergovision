/* ErgoVision public demo. Release number = index.html EV_VERSION = version.json. */
const VERSION = "2.4.3";
const CACHE = "ergovision-share-v" + VERSION;
const PAGE = "./index.html";
const CORE = ["./suite-bar.js", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png"];
const ROOT = new URL("./", self.location).pathname;

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // the page (about 65 MB, videos inside) is revalidated, so the copy the browser just downloaded is reused, not fetched twice
    await c.put(PAGE, await fetch(PAGE, { cache: "no-cache" }));
    await c.addAll(CORE.map(u => new Request(u, { cache: "no-cache" })));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE && (k.startsWith("ergovision-share-") || k.startsWith("ergovision-v"))).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "skip") self.skipWaiting(); });

/* network first, asking the server "changed since my copy?" (ETag): unchanged = 304 and the saved copy is used, so the
   big page is only downloaded again when a new version is published. Offline = the saved copy. */
async function networkFirst(url, key) {
  const c = await caches.open(CACHE);
  const saved = await c.match(key, { ignoreSearch: true });
  const headers = {};
  if (saved) {
    const et = saved.headers.get("ETag"), lm = saved.headers.get("Last-Modified");
    if (et) headers["If-None-Match"] = et; else if (lm) headers["If-Modified-Since"] = lm;
  }
  try {
    const res = await fetch(url, { cache: "no-store", headers, credentials: "same-origin" });
    if (res.status === 304 && saved) return saved;
    if (res.ok) { await c.put(key, res.clone()).catch(() => {}); return res; }
    return saved || res;
  } catch (err) {
    if (saved) return saved;
    throw err;
  }
}
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin !== location.origin || !u.pathname.startsWith(ROOT)) return;
  const rel = u.pathname.slice(ROOT.length);
  if (rel.includes("/")) return;                        // other folders have their own app and service worker
  if (rel === "version.json" || rel === "sw.js") return; // always straight from the network
  if (req.mode === "navigate" || rel === "" || rel === "index.html") { e.respondWith(networkFirst(u.pathname, PAGE)); return; }
  if (/\.(js|css|json|html)$/.test(rel)) { e.respondWith(networkFirst(u.pathname, "./" + rel)); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return res;
  })));
});
