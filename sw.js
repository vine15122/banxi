// ເປີດຈາກ cache ທັນທີ (ໃຊ້ offline ໄດ້) ແລ້ວດຶງລຸ້ນໃໝ່ໄວ້ໃຊ້ໃນການເປີດຄັ້ງຕໍ່ໄປ
const CACHE = 'banxi-v2';
const FILES = ['./', 'style.css', 'app.js', 'parser.js', 'manifest.webmanifest', 'fonts/lao.woff2', 'fonts/latin.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('banxi-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? self.registration.scope : e.request.url;
  const fresh = fetch(key, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.match(key).then(hit => hit || fresh));
});
