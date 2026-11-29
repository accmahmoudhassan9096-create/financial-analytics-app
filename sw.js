/* Financial Analytics Service Worker - Network-first with offline cache fallback */
const CACHE_NAME = 'fa-app-cache-v4.3.3';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './styles.css?v=4.3.3',
  './premium.css?v=4.3.3',
  './core.js?v=4.3.3',
  './dashboard.js?v=4.3.3',
  './branches.js?v=4.3.3',
  './comparisons.js?v=4.3.3',
  './forecast.js?v=4.3.3',
  './contracts.js?v=4.3.3',
  './services.js?v=4.3.3',
  './data-io.js?v=4.3.3',
  './filters.js?v=4.3.3',
  './filters-modern.js?v=4.3.3',
  './trial-balance.js?v=4.3.3',
  './fleet.js?v=4.3.3',
  './executive-report.js?v=4.3.3',
  './reports-email.js?v=4.3.3',
  './excel-worker.js?v=4.3.3',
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
