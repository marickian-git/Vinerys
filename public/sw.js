// Service worker-ul aplicației (PWA, 6.1): notificări push + citire offline.
// Reguli (decizia D16):
// - /api nu se cachează niciodată;
// - asset-urile statice versionate: cache-first;
// - paginile aplicației: rețea întâi; fără rețea, ultima versiune văzută (altfel pagina /offline);
// - paginile păstrate sunt private: clientul cere ștergerea lor la deconectare și când se schimbă contul ('clear-private').
const STATIC_CACHE = 'vinerys-static-v3';
const PAGES_CACHE = 'vinerys-pages-v1';
const SHARE_CACHE = 'vinerys-share';
const BASE_PATH = new URL(self.registration.scope).pathname.replace(/\/$/, '');
const withBase = (path) => `${BASE_PATH}${path}`;
const OFFLINE_URL = withBase('/offline');
const PRECACHE = [OFFLINE_URL, withBase('/icons/icon-192.png'), withBase('/icons/icon-512.png')];

const isStatic = (url) => url.pathname.startsWith(withBase('/_next/static/')) || url.pathname.startsWith(withBase('/icons/'));
const isApi = (url) => url.pathname.startsWith(withBase('/api/'));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => ![STATIC_CACHE, PAGES_CACHE, SHARE_CACHE].includes(key)).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  // Copia se face imediat: după ce pagina citește răspunsul, clone() nu mai e posibil
  if (response.ok) {
    const copy = response.clone();
    caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
  }
  return response;
}

async function networkFirstPage(request) {
  try {
    const response = await fetch(request);
    // Doar paginile reale ale aplicației (nu redirect spre autentificare, nu erori)
    if (response.ok && !response.redirected) {
      const copy = response.clone();
      caches.open(PAGES_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
    }
    return response;
  } catch {
    return (await caches.match(request, { cacheName: PAGES_CACHE, ignoreSearch: false })) || caches.match(OFFLINE_URL);
  }
}

// Share Target (6.1): poza trimisă din galerie se păstrează o clipă în cache, iar /share o preia și o șterge
async function receiveShare(request) {
  const form = await request.formData();
  const file = form.get('image');
  if (file && typeof file !== 'string') {
    const cache = await caches.open(SHARE_CACHE);
    await cache.put(withBase('/shared-image'), new Response(file, { headers: { 'Content-Type': file.type || 'image/jpeg' } }));
  }
  return Response.redirect(withBase('/share'), 303);
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.pathname === withBase('/share-target')) return event.respondWith(receiveShare(event.request));
  if (event.request.method !== 'GET') return;
  if (url.origin !== self.location.origin || isApi(url)) return;
  if (isStatic(url)) return event.respondWith(cacheFirst(event.request));
  if (event.request.mode === 'navigate') return event.respondWith(networkFirstPage(event.request));
  // Restul (RSC, media): fără interceptare
});

self.addEventListener('message', (event) => {
  const { type, urls } = event.data ?? {};
  // Asset-urile încărcate înainte ca service worker-ul să controleze pagina, ca pagina să meargă și offline
  if (type === 'cache-static' && Array.isArray(urls)) {
    event.waitUntil(caches.open(STATIC_CACHE).then((cache) => Promise.all(
      urls.filter((href) => isStatic(new URL(href))).map((href) => cache.match(href).then((hit) => hit || cache.add(href).catch(() => {}))),
    )));
  }
  // Pagina curentă, deja încărcată fără service worker
  if (type === 'cache-page' && Array.isArray(urls)) {
    event.waitUntil(caches.open(PAGES_CACHE).then((cache) => Promise.all(urls.map((href) => cache.add(href).catch(() => {})))));
  }
  if (type === 'clear-private') event.waitUntil(Promise.all([caches.delete(PAGES_CACHE), caches.delete(SHARE_CACHE)]));
});

// ── Notificări push (CELLAR-007) ──

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data?.text() }; }
  event.waitUntil(self.registration.showNotification(data.title || 'Vinerys', {
    body: data.body || '',
    icon: withBase('/icons/icon-192.png'),
    badge: withBase('/icons/icon-192.png'),
    data: { url: data.url || withBase('/') },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    const open = windows.find((w) => w.url === url);
    return open ? open.focus() : self.clients.openWindow(url);
  }));
});
