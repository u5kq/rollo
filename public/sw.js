const CACHE_NAME = 'rollo-shell-v2'
const APP_SHELL = ['./', './index.html', './manifest.webmanifest', './icons/rollo.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('rollo-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key)))),
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return

  event.respondWith(
    fetch(request).then((response) => {
      if (response.ok && request.destination !== 'document') {
        const copy = response.clone()
        void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
      }
      return response
    }).catch(async () => {
      const cached = await caches.match(request)
      if (cached) return cached
      // Never return index.html for a missing JavaScript/CSS/image asset.
      if (request.mode === 'navigate') {
        return (await caches.match('./index.html')) || Response.error()
      }
      return Response.error()
    }),
  )
})
