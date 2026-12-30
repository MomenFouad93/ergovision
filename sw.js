/* ErgoVision public demo. Release number = index.html EV_VERSION = version.json. */
const VERSION = "2.4.4";
const CACHE = "ergovision-share-v" + VERSION;
const PAGE = "./index.html";
const CORE = ["./suite-bar.js", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png"];
const ROOT = new URL("./", self.location).pathname;
const isOld = k => k !== CACHE && (k.startsWith("ergovision-share-") || k.startsWith("ergovision-v"));

/* Order on a first visit: the small files are saved and the worker is active within a second; the page itself (about 40 MB on
   the wire, videos inside) is saved afterwards, when the page asks for it ("save"). A visitor who leaves early is not stuck:
   the next visit goes through this worker and is saved while it is shown. */
self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE.map(u => new Request(u, { cache: "no-cache" })));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE), ks = (await caches.keys()).filter(isOld);
    // the page saved by the previous version stays available offline until the new one is here; it is checked against the server at every visit
    for (const k of ks.reverse()) if (!(await c.match(PAGE))) {
      const r = await (await caches.open(k)).match(PAGE);
      if (r) await c.put(PAGE, r).catch(() => {});
    }
    await Promise.all(ks.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
let saving = null;
/* rel = the address the visitor used ("" or "index.html"): the same address lets the browser reuse the copy it has just downloaded */
function savePage(rel) {
  if (!saving) saving = (async () => {
    const c = await caches.open(CACHE);
    if (await c.match(PAGE)) return;
    const res = await fetch(rel === "index.html" ? PAGE : "./", { cache: "no-cache" });
    if (res.ok) await c.put(PAGE, res);
  })().catch(() => {}).then(() => { saving = null; });
  return saving;
}
self.addEventListener("message", e => {
  if (e.data === "skip") self.skipWaiting();
  if (e.data && e.data.save !== undefined) e.waitUntil(savePage(e.data.save));
});

/* network first, asking the server "changed since my copy?" (ETag): unchanged = 304 and the saved copy is used, so the
   big page is only downloaded again when a new version is published. Offline, or no answer in 7 s = the saved copy.
   A new page is passed on while it downloads and saved at the same time. */
async function networkFirst(e, url, key) {
  const c = await caches.open(CACHE);
  const saved = await c.match(key, { ignoreSearch: true });
  const headers = {};
  if (saved) {
    const et = saved.headers.get("ETag"), lm = saved.headers.get("Last-Modified");
    if (et) headers["If-None-Match"] = et; else if (lm) headers["If-Modified-Since"] = lm;
  }
  try {
    const net = fetch(url, { cache: "no-store", headers, credentials: "same-origin" });
    net.catch(() => {});
    const res = saved ? await Promise.race([net, new Promise(r => setTimeout(r, 7000))]) : await net;
    if (!res || (res.status === 304 && saved)) return saved;
    if (res.ok) { try { e.waitUntil(c.put(key, res.clone()).catch(() => {})); } catch (err) { } return res; }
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
  if (req.mode === "navigate" || rel === "" || rel === "index.html") { e.respondWith(networkFirst(e, u.pathname, PAGE)); return; }
  if (/\.(js|css|json|html)$/.test(rel)) { e.respondWith(networkFirst(e, u.pathname, "./" + rel)); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return res;
  })));
});
