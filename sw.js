// ປ່ຽນເລກນີ້ທຸກເທື່ອທີ່ແກ້ໄຟລ໌ໃດໜຶ່ງ
const V = 'banxi-1';
const LIB = 'banxi-lib-1';                                   // ຕົວອ່ານສະລິບ (ໃຫຍ່): ໂຫຼດເມື່ອໃຊ້ຄັ້ງທຳອິດ
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'db.js', 'parser.js', 'rules.js', 'slip.js', 'carry.js', 'report.js', 'manifest.webmanifest', 'lib/xlsx.mini.min.js',
  'fonts/lao-400.woff2', 'fonts/lao-600.woff2', 'fonts/lao-700.woff2', 'fonts/latin-400.woff2', 'fonts/latin-600.woff2', 'fonts/latin-700.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('banxi-') && ![V, LIB, 'banxi-share'].includes(n)).map(n => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('message', e => { if (e.data === 'update') skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname.endsWith('/share')) {   // Android: ແຊຣ໌ສະລິບເຂົ້າແອັບ
    e.respondWith((async () => { const f = await e.request.formData(), c = await caches.open('banxi-share'); let i = 0;
      for (const x of f.getAll('slips')) await c.put(`share-${i++}`, new Response(x, { headers: { 'content-type': x.type } }));
      return Response.redirect('./?share=1', 303); })());
    return;
  }
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const hit = await caches.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await caches.match('index.html'));
    if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok && u.pathname.includes('/lib/')) (await caches.open(LIB)).put(e.request, r.clone());
    return r;
  })());
});
