// 離線快取：第一次開過之後，沒網路也能開（路線、賽事包都在本機；各場地圖看過一次就會快取）
const V = 'runnav-v12';
const FILES = ['./', 'index.html', 'races.js', 'prep.js', 'custom.js', 'changelog.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// 有網路就拿最新版，沒網路用快取；外部圖磚（OSM）不寫入 App 外殼快取
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
