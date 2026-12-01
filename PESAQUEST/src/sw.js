/* global buildVersion, buildFiles */
const scope = self.registration.scope
const cachePrefix = `pesaquest:${scope}:`
const cacheName = cachePrefix + buildVersion
const shell = new URL('index.html', scope).href
const assets = new Set(buildFiles.map((file) => new URL(file, scope).href))

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) =>
    cache.addAll([...assets].map((url) => new Request(url, { cache: 'reload' }))),
  ))
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names
      .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
      .map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  if (request.mode === 'navigate') {
    const url = new URL(request.url)
    url.hash = ''
    if (url.href !== scope && url.href !== shell) return
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(cacheName)
      return (await cache.match(shell)) ?? Response.error()
    }))
  } else if (assets.has(request.url)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName)
      return (await cache.match(request)) ?? fetch(request)
    })())
  }
})
