const CACHE_NAME = 'relay-v3';
const CACHE_PREFIX = 'relay-';

const APP_SHELL = [
  './public/',
  './public/index.html',
  './src/main.js',
  './src/db.js',
  './src/eventBus.js',
  './src/router.js',
  './src/theme.js',
  './src/services/storageService.js',
  './src/services/matcherService.js',
  './src/services/qrService.js',
  './src/demoData.js',
  './src/pages/dashboard.js',
  './src/pages/resources.js',
  './src/pages/matching.js',
  './src/pages/qrExchange.js',
  './src/pages/announcements.js',
  './src/pages/incidents.js',
  './src/pages/pageHelpers.js',
'./src/components/nav.js',
'./src/components/statusBar.js',
'./src/components/toast.js',
'./src/components/modal.js',
'./src/components/chart.js',
  './public/manifest.json',
  './public/icons/icon-192.png',
  './public/icons/icon-512.png',
  './public/vendor/qrcode.min.js',
  './public/vendor/jsQR.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) =>
              name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME
            )
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;

      return fetch(request).then((networkResponse) => {
        if (!networkResponse || !networkResponse.ok) {
          return networkResponse;
        }

        const responseCopy = networkResponse.clone();

        event.waitUntil(
          caches.open(CACHE_NAME).then((cache) => {
            return cache.put(request, responseCopy);
          })
        );

        return networkResponse;
      }).catch(() => {
        if (request.mode === 'navigate') {
          return new Response(
            '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>RELAY Offline</title></head><body><h1>RELAY is offline</h1><p>This page is not available offline. Please reconnect and try again.</p></body></html>',
            {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            }
          );
        }

        return new Response('Offline: resource unavailable.', {
          status: 503,
          statusText: 'Service Unavailable'
        });
      });
    })
  );
});
