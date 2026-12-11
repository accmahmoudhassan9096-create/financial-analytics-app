/* Financial Analytics Service Worker - Network-first with offline cache fallback */
const CACHE_NAME = 'fa-app-cache-v4.7.7';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './tokens.css?v=4.6.4',
  './styles.css?v=4.6.4',
  './premium.css?v=4.6.4',
  './core.js?v=4.7.7',
  './dashboard.js?v=4.7.5',
  './period-comparison.js?v=1',
  './branches.js?v=4.3.5',
  './comparisons.js?v=4.3.5',
  './forecast.js?v=4.3.5',
  './contracts.js?v=4.3.5',
  './services.js?v=4.7.5',
  './data-io.js?v=4.7.7',
  './filters.js?v=4.7.7',
  './filters-modern.js?v=4.3.5',
  './trial-balance.js?v=4.3.5',
  './fleet.js?v=4.4.1',
  './executive-report.js?v=4.3.5',
  './reports-email.js?v=4.3.5',
  './excel-worker.js?v=4.3.5',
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
      Promise.all(keys.filter((k) => k.startsWith('fa-app-cache-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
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
