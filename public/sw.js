/* Financial Analytics Service Worker - Network-first with offline cache fallback */
const CACHE_NAME = 'fa-app-cache-v5.1.0';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './styles.css?v=5.1.0',
  './premium.css?v=5.1.0',
  './core.js?v=5.1.0',
  './dashboard.js?v=5.1.0',
  './branches.js?v=5.1.0',
  './comparisons.js?v=5.1.0',
  './forecast.js?v=5.1.0',
  './contracts.js?v=5.1.0',
  './services.js?v=5.1.0',
  './data-io.js?v=5.1.0',
  './filters.js?v=5.1.0',
  './filters-modern.js?v=5.1.0',
  './trial-balance.js?v=5.1.0',
  './fleet.js?v=5.1.0',
  './executive-report.js?v=5.1.0',
  './reports-email.js?v=5.1.0',
  './excel-worker.js?v=5.1.0',
  './favicon.svg',
  './favicon-192.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
