// 試作版のサービスワーカー：画面のファイルを端末に保存しておく。
// 開くときはまず最新を取りに行き（2秒まで待つ）、間に合わないときや電波がないときは保存した画面を出す。
// データ（予定など）はここでは保存しない。
const CACHE = 'next-beta-v2';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './manifest.json']))); });
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k.startsWith('next-beta')).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  const key = req.mode === 'navigate' ? './' : req;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const net = fetch(req, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(key, r.clone()); return r; });
    const hit = await c.match(key, { ignoreSearch: true });
    if (!hit) return net;
    e.waitUntil(net.catch(() => {}));
    const late = new Promise((ok) => setTimeout(() => ok(hit), 2000));
    return Promise.race([net.catch(() => hit), late]);
  }));
});
