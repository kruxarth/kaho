// Kaho service worker: the board, pictures and voice work without internet.
const VERSION = 'kaho-4f82aed18b';
const SHELL = [
 "./",
 "index.html",
 "manifest.webmanifest",
 "styles/app.css",
 "styles/fonts.css",
 "src/app.js",
 "src/grammar.js",
 "src/scan.js",
 "src/scene.js",
 "src/speech.js",
 "src/vocab.js",
 "assets/fonts/Baloo2-500-devanagari.woff2",
 "assets/fonts/Baloo2-500-latin.woff2",
 "assets/fonts/Mukta-400-devanagari.woff2",
 "assets/fonts/Mukta-400-latin.woff2",
 "assets/fonts/Mukta-500-devanagari.woff2",
 "assets/fonts/Mukta-500-latin.woff2",
 "assets/fonts/Mukta-600-devanagari.woff2",
 "assets/fonts/Mukta-600-latin.woff2",
 "assets/fonts/Mukta-700-devanagari.woff2",
 "assets/fonts/Mukta-700-latin.woff2",
 "assets/picto/10144.webp",
 "assets/picto/10267.webp",
 "assets/picto/11299.webp",
 "assets/picto/11461.webp",
 "assets/picto/11603.webp",
 "assets/picto/11708.webp",
 "assets/picto/16813.webp",
 "assets/picto/17038.webp",
 "assets/picto/2243.webp",
 "assets/picto/2244.webp",
 "assets/picto/2248.webp",
 "assets/picto/2261.webp",
 "assets/picto/2262.webp",
 "assets/picto/2264.webp",
 "assets/picto/2269.webp",
 "assets/picto/2276.webp",
 "assets/picto/2277.webp",
 "assets/picto/2281.webp",
 "assets/picto/2288.webp",
 "assets/picto/2294.webp",
 "assets/picto/2300.webp",
 "assets/picto/2304.webp",
 "assets/picto/2314.webp",
 "assets/picto/2317.webp",
 "assets/picto/2334.webp",
 "assets/picto/2339.webp",
 "assets/picto/2349.webp",
 "assets/picto/2350.webp",
 "assets/picto/2356.webp",
 "assets/picto/2362.webp",
 "assets/picto/2367.webp",
 "assets/picto/2369.webp",
 "assets/picto/2372.webp",
 "assets/picto/2374.webp",
 "assets/picto/2406.webp",
 "assets/picto/2418.webp",
 "assets/picto/2422.webp",
 "assets/picto/2423.webp",
 "assets/picto/2430.webp",
 "assets/picto/2432.webp",
 "assets/picto/2439.webp",
 "assets/picto/2445.webp",
 "assets/picto/2448.webp",
 "assets/picto/2450.webp",
 "assets/picto/2457.webp",
 "assets/picto/2458.webp",
 "assets/picto/2462.webp",
 "assets/picto/2474.webp",
 "assets/picto/2475.webp",
 "assets/picto/2480.webp",
 "assets/picto/2483.webp",
 "assets/picto/2497.webp",
 "assets/picto/2500.webp",
 "assets/picto/2517.webp",
 "assets/picto/2527.webp",
 "assets/picto/2530.webp",
 "assets/picto/25498.webp",
 "assets/picto/2571.webp",
 "assets/picto/2582.webp",
 "assets/picto/2586.webp",
 "assets/picto/2603.webp",
 "assets/picto/2606.webp",
 "assets/picto/2609.webp",
 "assets/picto/2619.webp",
 "assets/picto/2673.webp",
 "assets/picto/26865.webp",
 "assets/picto/2694.webp",
 "assets/picto/2746.webp",
 "assets/picto/2782.webp",
 "assets/picto/2786.webp",
 "assets/picto/2806.webp",
 "assets/picto/2828.webp",
 "assets/picto/28429.webp",
 "assets/picto/2859.webp",
 "assets/picto/28643.webp",
 "assets/picto/2871.webp",
 "assets/picto/2928.webp",
 "assets/picto/3129.webp",
 "assets/picto/3155.webp",
 "assets/picto/3245.webp",
 "assets/picto/3257.webp",
 "assets/picto/3308.webp",
 "assets/picto/3332.webp",
 "assets/picto/36469.webp",
 "assets/picto/36473.webp",
 "assets/picto/37163.webp",
 "assets/picto/39387.webp",
 "assets/picto/39483.webp",
 "assets/picto/4550.webp",
 "assets/picto/4570.webp",
 "assets/picto/4610.webp",
 "assets/picto/4636.webp",
 "assets/picto/4945.webp",
 "assets/picto/4962.webp",
 "assets/picto/4963.webp",
 "assets/picto/5441.webp",
 "assets/picto/5508.webp",
 "assets/picto/5525.webp",
 "assets/picto/5561.webp",
 "assets/picto/5583.webp",
 "assets/picto/5896.webp",
 "assets/picto/6009.webp",
 "assets/picto/6058.webp",
 "assets/picto/6156.webp",
 "assets/picto/6573.webp",
 "assets/picto/6923.webp",
 "assets/picto/7158.webp",
 "assets/picto/7180.webp",
 "assets/picto/8088.webp",
 "assets/picto/8109.webp",
 "assets/picto/8128.webp",
 "assets/picto/8289.webp",
 "assets/picto/8312.webp",
 "assets/picto/8486.webp",
 "assets/picto/8666.webp",
 "assets/picto/8706.webp",
 "assets/picto/map.json",
 "assets/clips/index.json",
 "assets/icon.svg",
 "assets/icon-192.png"
];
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
