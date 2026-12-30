// NagarSetu Service Worker — caches app shell & seed directory for fast, offline-friendly PWA support

const CACHE_NAME = 'nagarsetu-shell-v2';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/favicon.svg',
  './data/seed-authorities.json',
  './js/app.js',
  './js/api.js',
  './js/categories.js',
  './js/map.js',
  './js/ui.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept Overpass / Nominatim / India Post / tile APIs with stale-cache first
  const isExternalApi =
    url.origin !== self.location.origin &&
    (url.hostname.includes('overpass') ||
      url.hostname.includes('nominatim') ||
      url.hostname.includes('postalpincode') ||
      url.hostname.includes('cartocdn') ||
      url.hostname.includes('tile.openstreetmap'));

  if (isExternalApi) return;

  // Same-origin app shell: network-first with cache fallback so updates show quickly while staying offline-safe
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && url.origin === self.location.origin) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
  );
});
