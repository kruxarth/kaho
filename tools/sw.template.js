// Kaho service worker: the board, pictures and voice work without internet.
const VERSION = '__VERSION__';
const SHELL = __SHELL__;
const RUNTIME = 'kaho-runtime';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== RUNTIME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const fresh = (req) => fetch(req).then((r) => {
  if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
  return r;
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // The demo video on the about page streams in ranges, which a cache can't hold.
  if (req.headers.has('range') || /\.(mp4|vtt)$/.test(url.pathname)) return;
  // Pages and the clip list: network first so updates arrive, cache when offline.
  if (req.mode === 'navigate' || url.pathname.endsWith('/assets/clips/index.json')) {
    e.respondWith(fresh(req).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./'))));
    return;
  }
  // Everything else: cache first, then network (and keep a copy).
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(RUNTIME).then((c) => c.put(req, copy)); }
      return r;
    })),
  );
});

// The app asks us to keep every clip of the chosen language for offline use.
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'warm') return;
  e.waitUntil((async () => {
    const c = await caches.open(RUNTIME);
    for (const u of e.data.urls) {
      if (await c.match(u)) continue;
      try { const r = await fetch(u); if (r.ok) await c.put(u, r); } catch { /* offline: try later */ }
    }
  })());
});
