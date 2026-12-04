// Butaca service worker: abre rápido, funciona sin conexión y muestra avisos.
const V = 'butaca-v3';
const SHELL = ['./', './index.html', './manifest.json', './icon.svg', './icon-192.png', './icon-512.png', './firebase-config.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const isData = u => /site\.api\.espn\.com|raw\.githubusercontent\.com\/manuelcrende-cloud\/butaca\/data|datos\.butacadeportes\.com/.test(u);

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  // Página: red primero, si no hay conexión la última guardada
  if (req.mode === 'navigate') {
    // Si la red tarda más de 4 s (señal mala, wifi con filtro), abre la última versión guardada y la actualiza por detrás
    const net = fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put('./index.html', cp)); } return r; });
    const cached = () => caches.match('./index.html').then(r => r || caches.match('./'));
    e.respondWith(new Promise(res => {
      let done = false; const fin = r => { if (!done && r) { done = true; res(r); } };
      const t = setTimeout(() => cached().then(fin), 4000);
      net.then(r => { clearTimeout(t); fin(r); }).catch(() => { clearTimeout(t); cached().then(r => r ? fin(r) : fin(Response.error())); });
    }));
    return;
  }
  // Resultados: red primero, si falla lo último guardado
  if (isData(url)) {
    e.respondWith(fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(V + '-data').then(c => c.put(req, cp)); } return r; })
      .catch(() => caches.open(V + '-data').then(c => c.match(req)).then(r => r || Response.error())));
    return;
  }
  // Archivos propios: caché primero, actualizando en segundo plano
  if (new URL(url).origin === self.location.origin) {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put(req, cp)); } return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});

// Avisos (los manda la app; más adelante también llegarán por push)
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'Butaca', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Butaca', { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag, data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) { if ('focus' in w) { w.navigate && w.navigate(u); return w.focus(); } }
    return self.clients.openWindow(u);
  }));
});
