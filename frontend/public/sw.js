// Service worker de AgroControl: la app abre aunque no haya señal (pantallas y archivos guardados).
// Los datos (/api) siempre van a la red: no se guardan acá para no mostrar información vieja como si fuera nueva.
const CACHE = 'agrocontrol-v2';
const BASE = ['/', '/index.html', '/manifest.json', '/favicon.svg', '/icono-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // Pantallas: primero la red (versión nueva), si no hay señal la última guardada
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => {
      const copia = r.clone();
      caches.open(CACHE).then((c) => c.put('/index.html', copia));
      return r;
    }).catch(() => caches.match('/index.html')));
    return;
  }
  // Archivos con hash (/assets/...): no cambian nunca, se sirven guardados
  if (url.pathname.startsWith('/assets/') || BASE.includes(url.pathname)) {
    e.respondWith(caches.match(e.request).then((guardado) => guardado || fetch(e.request).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
      return r;
    })));
  }
});

// Avisos (Web Push): labor asignada, incidencia grave, pago que vence, mantenimiento, resumen del lunes
self.addEventListener('push', (e) => {
  let datos = { titulo: 'AgroControl', cuerpo: '', url: '/' };
  try { datos = { ...datos, ...e.data.json() }; } catch { /* aviso sin datos */ }
  e.waitUntil(self.registration.showNotification(datos.titulo, {
    body: datos.cuerpo, icon: '/icono-192.png', badge: '/icono-192.png', data: { url: datos.url }, lang: 'es',
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
    const abierta = ventanas.find((v) => new URL(v.url).origin === self.location.origin);
    if (abierta) { abierta.navigate(url); return abierta.focus(); }
    return self.clients.openWindow(url);
  }));
});
