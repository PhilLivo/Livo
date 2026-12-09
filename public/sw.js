// Service Worker: immer zuerst das Netz (neueste Version), bei Ausfall die gespeicherte.
const CACHE = 'livo-cache'
const ASSETS = 'livo-assets'
/** Nur die neuesten Dateien behalten, damit der Speicher nicht wächst */
const aufraeumen = (c) => c.keys().then((keys) => { if (keys.length > 80) return Promise.all(keys.slice(0, keys.length - 80).map((k) => c.delete(k))) })
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(
  // alte Caches früherer Versionen aufräumen
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== ASSETS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()),
))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('version.json') || url.pathname.includes('/api/')) return
  // Dateien in /assets/ haben einen Fingerabdruck im Namen und ändern sich nie: sofort aus dem Speicher
  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.open(ASSETS).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok) { c.put(e.request, res.clone()); aufraeumen(c) }
      return res
    }))))
    return
  }
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)) }
        return res
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./'))),
  )
})

// ---------- Erinnerungen (Push) ----------
self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { body: e.data && e.data.text() } }
  const jobs = [self.registration.showNotification(d.title || 'Fristo', {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag || 'livo',
    data: { url: typeof d.url === 'string' && d.url.startsWith('/') ? d.url : '/' },
  })]
  // Zahl am App-Symbol
  if (typeof d.badge === 'number' && self.navigator.setAppBadge) {
    jobs.push((d.badge ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge()).catch(() => {}))
  }
  e.waitUntil(Promise.all(jobs))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const ziel = (e.notification.data && e.notification.data.url) || '/'
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => 'focus' in c)
    // Offene App: direkt zur passenden Seite springen. Sonst die App mit dem Ziel starten.
    if (open) { open.postMessage({ type: 'livo-oeffnen', url: ziel }); return open.focus() }
    return self.clients.openWindow('./?ziel=' + encodeURIComponent(ziel))
  }))
})
