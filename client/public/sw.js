const CACHE_NAME = 'teku-racing-shell-v2'
const appBase = new URL('./', self.registration.scope)
const appPath = (path) => new URL(path, appBase).pathname
const indexPath = appPath('index.html')
const assetPath = appPath('assets/')
const APP_SHELL = ['', 'index.html', 'manifest.webmanifest', 'favicon.svg', 'pwa-icon.svg'].map(appPath)

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith('teku-racing-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    )),
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (['/api', '/socket.io'].some((path) => url.pathname === path || url.pathname.startsWith(`${path}/`))) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone()
          void caches.open(CACHE_NAME).then((cache) => cache.put(indexPath, copy))
        }
        return response
      }).catch(async () => (await caches.match(indexPath)) || Response.error()),
    )
    return
  }

  if (!url.pathname.startsWith(assetPath) && !APP_SHELL.includes(url.pathname)) return
  event.respondWith(
    caches.match(request).then((cached) => {
      const update = fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone()
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
        }
        return response
      }).catch((error) => {
        if (cached) return cached
        throw error
      })
      return cached || update
    }),
  )
})
