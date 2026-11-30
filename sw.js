// Service worker: recibe fotos desde "Compartir" de Android.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.pathname.endsWith('/compartir')) {
    event.respondWith((async () => {
      const form = await event.request.formData();
      const files = form.getAll('fotos');
      const cache = await caches.open('compartido');
      for (const k of await cache.keys()) await cache.delete(k);
      let i = 0;
      for (const f of files) {
        await cache.put(new Request('compartido/' + Date.now() + '_' + (i++)),
          new Response(f, { headers: { 'Content-Type': f.type || 'image/jpeg' } }));
      }
      return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
    })());
  }
});
