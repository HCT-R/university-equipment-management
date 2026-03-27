var CACHE_NAME = 'equipment-v1';
var OFFLINE_URL = '/offline.html';

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll([OFFLINE_URL]);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE_NAME; })
            .map(function(k) { return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function(event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  if (request.url.indexOf('/api/') !== -1 || request.url.indexOf('/uploads/') !== -1) return;

  event.respondWith(
    fetch(request).catch(function() {
      if (request.mode === 'navigate') {
        return caches.match(OFFLINE_URL);
      }
      return caches.match(request);
    })
  );
});
