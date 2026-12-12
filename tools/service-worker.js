/* Pilar Sunda offline cache. Built by tools/vite-service-worker.ts into dist/sw.js; do not register in development. */
const PREFIX = 'pilar-sunda-'
const CACHE = PREFIX + '__CACHE_VERSION__'
/** App shell, hashed bundle files and the images the boot screen waits for. */
const PRECACHE = __PRECACHE__

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()))
})

function store(request, response) {
  if (response.ok && response.type === 'basic') {
    const copy = response.clone()
    void caches.open(CACHE).then(cache => cache.put(request, copy))
  }
  return response
}

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  if (request.mode === 'navigate') {
    // Network first so a new release is picked up; the cached shell keeps the game playable offline.
    event.respondWith(fetch(request).then(response => store(request, response))
      .catch(() => caches.match(request, { ignoreSearch: true }).then(hit => hit || caches.match('./'))))
    return
  }
  // Bundle files are content-hashed and assets only change with a release (new cache name): cache first.
  event.respondWith(caches.match(request).then(hit => hit || fetch(request).then(response => store(request, response))))
})
