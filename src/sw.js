const SHELL = 'entre-dias-v27';
const MEDIA = 'entre-dias-media-v1';
const ASSETS = [
  './index.html', './intelligence.js?v=27', './app.js?v=27', './media.js?v=27', './cloud.js?v=27', './config.js', './whisper-worker.js?v=27',
  './design.css?v=27', './manifest.webmanifest', './light-streak.svg', './name.webp',
  './wordmark.webp', './orchid-top.webp', './orchid-bottom.webp', './orchid-accent.webp',
  './favicon.svg', './favicon.ico', './icon-192.png', './icon-512.png', './media-assets.json'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL).then(cache => cache.addAll(ASSETS)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('entre-dias-') && ![SHELL, MEDIA].includes(key))
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (!url.href.startsWith(self.registration.scope)) return;
  const scopedPath = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (/^(models|vendor|ocr\/lang)\//.test(scopedPath)) {
    event.respondWith(caches.open(MEDIA).then(async cache => {
      const saved = await cache.match(request);
      if (saved) return saved;
      const response = await fetch(request);
      if (response.ok && response.status === 200) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    }));
  } else if (request.mode === 'navigate' && ['', 'index.html'].includes(scopedPath)) {
    event.respondWith(fetch(request).catch(() => caches.match('./index.html')));
  } else if (ASSETS.some(path => new URL(path, self.registration.scope).href === url.href)) {
    event.respondWith(caches.open(SHELL).then(async cache => (await cache.match(request)) || fetch(request)));
  }
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL('./?abrir=agenda', self.registration.scope).href;
  event.waitUntil((async () => {
    for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
      if (!client.url.startsWith(self.registration.scope)) continue;
      await client.focus();
      client.postMessage({ type: 'show-agenda' });
      return;
    }
    await self.clients.openWindow(url);
  })());
});
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch {}
  event.waitUntil(self.registration.showNotification('Entre Dias', {
    body: payload.body || 'Confira sua agenda de hoje.',
    icon: './icon-192.png',
    tag: payload.test ? 'teste-notificacao' : 'agenda-diaria'
  }));
});
