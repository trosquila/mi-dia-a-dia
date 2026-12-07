// Service worker mínimo: cache-first para assets estáticos, network-first para APIs externas.
const CACHE = 'mi-dia-a-dia-v1'
const PRECACHE = ['/', '/tasks', '/schedule', '/study', '/finance', '/notes', '/metrics', '/settings']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).catch(() => {}))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  // APIs de precios: red primero, cache como respaldo. El TTL real vive en lib/prices.ts.
  if (url.origin !== self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {})
          return res
        })
        .catch(() => caches.match(request))
    )
    return
  }

  // Navegación: red primero para no servir HTML viejo, cache si no hay red.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(request).then((r) => r || caches.match('/'))))
    return
  }

  event.respondWith(caches.match(request).then((hit) => hit || fetch(request)))
})
