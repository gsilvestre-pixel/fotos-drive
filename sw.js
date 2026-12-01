// Service worker de Quick:
//  1) guarda la app en el celular para que abra SIN internet
//  2) recibe fotos desde "Compartir" de Android (también sin internet)
const CACHE = 'quick-app-v2';
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k !== 'compartido') await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);

  // Fotos compartidas desde Android
  if (req.method === 'POST' && url.pathname.endsWith('/compartir')) {
    event.respondWith((async () => {
      const form = await req.formData();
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
    return;
  }

  // Archivos de la app: intenta internet (máx. 4 s) y si no hay, usa la copia guardada
  if (req.method === 'GET' && url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await Promise.race([
          fetch(req),
          new Promise((_, ko) => setTimeout(() => ko(new Error('lento')), 4000))
        ]);
        if (res.ok) cache.put(req.mode === 'navigate' ? './' : req, res.clone());
        return res;
      } catch (e) {
        const copia = (await cache.match(req, { ignoreSearch: true })) ||
                      (req.mode === 'navigate' ? await cache.match('./') : null);
        if (copia) return copia;
        throw e;
      }
    })());
  }
});
