const CACHE_NAME = 'csr-plastic-pwa-v3'

// HTML ve navigasyon isteklerinde ağ öncelikli: dağıtılan yeni sürüm önbellekte eskisine takılmaz.
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return

  const path = new URL(request.url).pathname
  if (path.startsWith('/assets/') && /\.(js|css|woff2|png|webp|svg)$/.test(path)) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache=>{
      const hit=await cache.match(request);if(hit)return hit
      const response=await fetch(request)
      if(response.ok && response.type==='basic' && !/no-store/i.test(response.headers.get('Cache-Control')||'')) await cache.put(request,response.clone()).catch(()=>{})
      return response
    }));return
  }
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then((response) => {
        const copy = response.clone()
        if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(()=>{})
        return response
      }).catch(() => caches.match(request).then((cached) => cached || caches.match('/')))
    )
  }
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("csr-plastic-pwa-") && key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  )
})

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('push', event => {
 let data = {}; try { data = event.data?.json() || {} } catch {}
 event.waitUntil(self.registration.showNotification('CSR Plastic', {body: typeof data.body === 'string' && data.body.trim() ? data.body.slice(0, 240) : 'Yeni arıza bildiriminiz var. Ayrıntılar için uygulamayı açın.', icon:'/icon-192.png', badge:'/icon-192.png', tag: typeof data.tag === 'string' ? data.tag : 'csr-ariza'}))
})
self.addEventListener('notificationclick', event => {
 event.notification.close(); event.waitUntil((async()=>{const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});const client=list.find(c=>new URL(c.url).origin===self.location.origin);if(client)return client.focus();return self.clients.openWindow('/')})())
})
