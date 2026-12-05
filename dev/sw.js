// 봉쇄선 service worker (12/4 rewrite).
// Before: every build had its own cache and its install fetched all ~2000 pictures again, alongside the page fetching them too,
// so each update cost ~100 MB twice over. Now pictures and fonts live in one cache that outlasts builds (their file names never
// change meaning: a changed picture gets a new name), only the page shell is per build, and the pictures the cache lacks are
// filled in quietly after the game's loading screen is done (the page sends "fill").
// The page: network first (a new build shows at once when online), the cache when offline. Pictures and fonts: the cache first.
const VERSION = "588cb694fe1f";
const SHELL = "bsl-dev-shell-" + VERSION, ASSETS = "bsl-dev-assets";
const CORE = ["./", "index.html", "manifest.webmanifest", "asset_list.json", "fonts/fonts.css", "icons/icon-192.png", "icons/icon-512.png"];
const isAsset = (url) => url.pathname.includes("/a/") || url.pathname.includes("/fonts/");

self.addEventListener("install", (ev) => {
  ev.waitUntil((async () => { const c = await caches.open(SHELL); await c.addAll(CORE); await self.skipWaiting(); })());
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil((async () => {
    const A = await caches.open(ASSETS);
    for (const k of await caches.keys()) {
      if (k === SHELL || k === ASSETS || !k.startsWith("bsl-dev-")) continue;
      if (!k.startsWith("bsl-dev-shell-")) {   // a cache from the old scheme: keep its pictures and fonts, then let it go
        const old = await caches.open(k);
        for (const req of await old.keys()) { const u = new URL(req.url); if (!isAsset(u)) continue; const key = u.origin + u.pathname; if (!(await A.match(key))) { const r = await old.match(req); if (r) await A.put(key, r); } }
      }
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

// "fill": fetch the pictures the cache still lacks, two at a time, and drop ones no build lists any more
let filling = null;
self.addEventListener("message", (ev) => {
  if (!ev.data || !ev.data.fill || filling) return;
  filling = (async () => {
    try {
      const list = await (await fetch("precache.json", { cache: "no-store" })).json(), A = await caches.open(ASSETS), base = self.registration.scope;
      const want = new Set(list.map((u) => new URL(u, base).href));
      for (const req of await A.keys()) { const u = new URL(req.url); if (!want.has(u.origin + u.pathname)) await A.delete(req); }
      const have = new Set((await A.keys()).map((r) => { const u = new URL(r.url); return u.origin + u.pathname; }));
      const todo = [...want].filter((u) => !have.has(u)); let i = 0;
      const worker = async () => { while (i < todo.length) { const u = todo[i++]; for (let n = 0; n < 3; n++) { try { const r = await fetch(u); if (r.ok) { await A.put(u, r); break; } } catch (e) { } await new Promise((r) => setTimeout(r, 500 * (n + 1))); } } };
      await Promise.all([worker(), worker()]);
    } finally { filling = null; }
  })();
  ev.waitUntil(filling);
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes("/bgm/")) return;   // music streams with range requests: left to the browser's own cache
  if (req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html")) {
    ev.respondWith((async () => {
      try { const res = await fetch(req); const c = await caches.open(SHELL); c.put("index.html", res.clone()); return res; }
      catch (e) { return (await caches.match("index.html")) || Response.error(); }
    })());
    return;
  }
  if (isAsset(url)) {   // a picture (a/…?v=…) or a font: kept under its plain address
    ev.respondWith((async () => {
      const A = await caches.open(ASSETS), key = url.origin + url.pathname;
      const hit = await A.match(key); if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.type === "basic") A.put(key, res.clone());
      return res;
    })());
    return;
  }
  ev.respondWith((async () => { const hit = await caches.match(req); if (hit) return hit; const res = await fetch(req); if (res.ok) { const c = await caches.open(SHELL); c.put(req, res.clone()); } return res; })());
});
