/* 離線核心：安裝時抓齊所有檔案，之後一律先用快取。沒有任何對外請求。 */
const VERSION = '21cd8863b4d3';
const FILES = ["./apple-touch-icon.png","./assets/index-CLUa9Slz.js","./assets/index-DviRpaAn.css","./assets/kanaLines-0hiO9wwK.js","./assets/moreWords-B72FIJyx.js","./assets/strokes-CYLJy0W7.js","./icon-192.png","./icon-512.png","./index.html","./licenses.txt","./manifest.webmanifest"];
const CACHE = 'app-' + VERSION;
self.addEventListener('install', (e) => {
  // 任何一個檔案失敗，整個安裝就失敗，舊版繼續服務，不會出現半套離線
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('app-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
  if (e.data === 'check') e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const missing = [];
    for (const f of FILES) if (!(await c.match(f))) missing.push(f);
    e.ports[0].postMessage({ version: VERSION, total: FILES.length, missing });
  })());
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // 只有首頁網址才回傳 index.html；直接開啟檔案（例如 .shortcut）時不可用首頁頂替
  const home = new URL('./', self.registration.scope).pathname;
  if (e.request.mode === 'navigate' && u.pathname !== home && u.pathname !== home + 'index.html') return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (e.request.mode === 'navigate') return (await c.match('./index.html')) || fetch(e.request);
    return (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request);
  })());
});
