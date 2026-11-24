// Service worker mínimo: permite instalar la app y abrir la carcasa sin red.
// Nunca guarda datos de salud: las llamadas a /api siempre van a la red y no se cachean.
const V = 'mvx-v10', SHELL = ['/app', '/style.css', '/app.js', '/logo.jpg', '/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Avisos push: el mensaje no trae datos de salud; los detalles se ven al abrir la app.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* mensaje vacío */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Metavyx', { body: d.body || 'Abre Metavyx para ver los detalles.', icon: '/icon-192.png', badge: '/icon-192.png', tag: d.tag || 'metavyx', data: { url: d.url || '/app' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const u = (e.notification.data || {}).url || '/app';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { for (const w of cs) if ('focus' in w) return w.focus(); return clients.openWindow(u); }));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return; // API: siempre red
  e.respondWith(fetch(r).then(res => { if (res.ok && SHELL.includes(u.pathname)) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('/app') : Response.error()))));
});
