// Service worker (R-10, FR-027): caches the app's own emitted files and serves them cache-first.
// Filled at build time by the plugin in vite.config.ts; same origin only, nothing else is fetched.
const CACHE = 'app-__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then((c) =>
      c.match(event.request, { ignoreSearch: true }).then((hit) => hit
        || (event.request.mode === 'navigate' ? c.match('./index.html') : undefined)
        || fetch(event.request)),
    ),
  );
});
