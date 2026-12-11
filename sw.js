// サービスワーカー：画面のファイルを端末に保存して、開いた瞬間に出す。
// 裏で最新を取りに行き、中身が変わっていたら画面に知らせる（開いた直後なら画面がそのまま入れ替わる）。
// データ（予定など）はここでは保存しない。文字の形（Googleフォント）は端末に保存して、次から待たずに使う。
const CACHE = 'next-v3';
const FONTS = 'next-fonts';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './app.html', './manifest.json']))); });
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith('next-v')).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { // 文字の形：保存してあればそれを使う
    e.respondWith(caches.open(FONTS).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') c.put(req, r.clone()).catch(() => {});
      return r;
    }));
    return;
  }
  const base = new URL('./', self.registration.scope).pathname;
  if (url.origin !== location.origin || !url.pathname.startsWith(base) || url.pathname.startsWith(base + 'beta/')) return; // 試作版（beta/）は別扱い
  const nav = req.mode === 'navigate', key = nav ? (/app\.html$/.test(url.pathname) ? './app.html' : './') : req;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(req, { cache: 'no-cache' }).then(async (r) => {
      if (!r.ok) return r;
      if (nav && hit) {
        const [a, b] = await Promise.all([hit.clone().text(), r.clone().text()]);
        if (a !== b) { await c.put(key, r.clone()); (await self.clients.matchAll({ type: 'window' })).forEach((cl) => cl.postMessage('next-updated')); }
      } else await c.put(key, r.clone());
      return r;
    });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
