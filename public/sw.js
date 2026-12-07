// Service worker mínimo: cache-first para assets estáticos, network-first para APIs externas.
// v2: la v1 cacheaba respuestas de APIs externas (con la clave de Finnhub en la URL).
// Subir el nombre purga las caches viejas en el activate.
const CACHE = 'mi-dia-a-dia-v2'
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

  // APIs de precios: red primero, sin cachear la respuesta. El TTL y la cache real viven en
  // lib/prices.ts (IndexedDB), y la URL de Finnhub lleva la clave en el query: guardarla en
  // Cache Storage la dejaría legible para cualquier script del origen.
  if (url.origin !== self.location.origin) {
    event.respondWith(fetch(request))
    return
  }

  // Navegación: red primero para no servir HTML viejo, cache si no hay red.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(request).then((r) => r || caches.match('/'))))
    return
  }

  event.respondWith(caches.match(request).then((hit) => hit || fetch(request)))
})
