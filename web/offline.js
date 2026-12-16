/* global CACHE, FILES, self, caches */
// Install a whole build before replacing any older one. Only cache public files.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(
        FILES.map(
          (file) =>
            new Request(new URL(file, self.registration.scope), {
              // Let the browser reuse startup downloads and revalidate static files.
              cache: file.startsWith('_expo/') ? 'force-cache' : 'no-cache',
            }),
        ),
      ),
    ),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('sipp-web-') && name !== CACHE)
          await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const scope = self.registration.scope;
  if (req.method !== 'GET' || !req.url.startsWith(scope)) return;
  const path = req.url.slice(scope.length).split('?')[0];
  const route =
    req.mode === 'navigate' &&
    /^(garden|analytics|settings|widget-log)?\/?$/.test(path);
  if (!route && !FILES.includes(path)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(new URL(route ? 'index.html' : path, scope));
      if (!cached) return fetch(req);
      // Static hosts can redirect index.html to the directory URL. Navigation
      // requests reject a cached response carrying that redirect history.
      if (req.mode === 'navigate' && cached.redirected) {
        return new Response(cached.body, {
          status: cached.status,
          statusText: cached.statusText,
          headers: cached.headers,
        });
      }
      return cached;
    })(),
  );
});

self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Sipp', {
      body: 'Time for a sip of water',
      tag: 'sipp-reminder',
      icon: new URL('sipp-192.png', self.registration.scope).href,
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const scope = self.registration.scope;
      const pages = await self.clients.matchAll({ type: 'window' });
      const existing = pages.find((page) => page.url.startsWith(scope));
      if (existing) return existing.focus();
      return self.clients.openWindow(scope);
    })(),
  );
});
