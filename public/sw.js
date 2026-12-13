const CACHE = 'our-trip-shell-v3'
const SHELL = ['/', '/favicon.svg', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png']

async function precacheShell() {
  const cache = await caches.open(CACHE)
  await cache.addAll(SHELL)
  try {
    const res = await fetch('/', { cache: 'no-cache' })
    if (!res.ok) return
    const html = await res.clone().text()
    await cache.put('/', res)
    const assets = [...html.matchAll(/["'](\/assets\/[^"']+\.(?:js|css|woff2))["']/g)]
      .map(match => match[1])
      .filter(path => !/report-pdf|html2canvas|purify|vietnamese|latin-ext/.test(path))
    if (assets.length) await cache.addAll([...new Set(assets)])
  } catch { /* Ignore optional asset precache errors on dev server. */ }
}

self.addEventListener('install', event => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('our-trip-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      if (response.ok && response.type === 'basic') caches.open(CACHE).then(cache => cache.put('/', response.clone()))
      return response
    }).catch(async () => (await caches.match('/')) || Response.error()))
    return
  }
  if (!url.pathname.startsWith('/assets/') && !SHELL.includes(url.pathname)) return
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok && response.type === 'basic') caches.open(CACHE).then(cache => cache.put(request, response.clone()))
    return response
  })))
})

self.addEventListener('push', event => {
  let data = {}
  try { data = event.data?.json() || {} } catch { /* Ignore malformed payload. */ }
  const url = typeof data.url === 'string' && /^\/#\/trips\/[a-f0-9-]+\/itinerary$/.test(data.url) ? data.url : '/#/trips'
  event.waitUntil(self.registration.showNotification(String(data.title || 'Pengingat Our Trip'), {
    body: String(data.body || 'Ada agenda perjalanan yang akan dimulai.'),
    icon: '/icons/icon-192.png', badge: '/icons/icon-192.png',
    tag: String(data.tag || 'agenda'), data: { url }
  }))
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/#/trips', self.location.origin).href
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
    const existing = clients.find(client => new URL(client.url).origin === self.location.origin)
    if (existing) { await existing.navigate(target); return existing.focus() }
    return self.clients.openWindow(target)
  }))
})
