/* 離線核心：安裝時抓齊所有檔案，之後一律先用快取。沒有任何對外請求。 */
const VERSION = '71559c95fd4b';
const FILES = ["./apple-touch-icon.png","./assets/index-CwRhAQyM.js","./assets/index-xiZjLcqV.css","./assets/kanaLines-0hiO9wwK.js","./assets/moreWords-D-VzTpFR.js","./assets/strokes-CYLJy0W7.js","./icon-192.png","./icon-512.png","./index.html","./licenses.txt","./manifest.webmanifest","./voice/00175de827d4.bin","./voice/02bfe6499033.bin","./voice/162901ea7239.bin","./voice/1c067842cbbf.bin","./voice/1f5659d72370.bin","./voice/26400a568d97.bin","./voice/26e15a955480.bin","./voice/2fac389a3374.bin","./voice/33a78e90bb5e.bin","./voice/35326ea4610c.bin","./voice/3a5589229a54.bin","./voice/472f16f510ac.bin","./voice/4e215d047905.bin","./voice/6711ec96222a.bin","./voice/67c44ea753e6.bin","./voice/67d7e109bb0f.bin","./voice/694bf23abd85.bin","./voice/697fb51d6a67.bin","./voice/7111f199c216.bin","./voice/7195ed289571.bin","./voice/73bd76e1c2ea.bin","./voice/8133c9ab010b.bin","./voice/87883e7911d0.bin","./voice/8be6c3206e32.bin","./voice/921d5458e577.bin","./voice/94ba4f8a413a.bin","./voice/9c28e54bf866.bin","./voice/bd7118c86aeb.bin","./voice/c9e7d1be4eff.bin","./voice/d172f5617ea1.bin","./voice/d5d31e006e06.bin","./voice/d685584999ce.bin","./voice/d83d26d3367c.bin","./voice/dd70ebac6ad8.bin","./voice/ebd9478cfbcc.bin","./voice/f26bdb95377a.bin","./voice/index.json"];
const CACHE = 'app-' + VERSION;
/* 錄音檔名就是內容的雜湊，放在獨立的快取：更新版本時不必重新下載 */
const VOICE = 'voice', isVoice = (f) => /\/voice\/[0-9a-f]+\.bin$/.test(f);
const CORE = FILES.filter((f) => !isVoice(f)), SOUNDS = FILES.filter(isVoice);
/* 伺服器若回 Vary: Origin，同一個檔案會因為請求標頭不同而比對不到 */
const ANY = { ignoreSearch: true, ignoreVary: true };
self.addEventListener('install', (e) => {
  // 任何一個檔案失敗，整個安裝就失敗，舊版繼續服務，不會出現半套離線
  // 錄音（約 20 MB）不在這裡抓，才不會擋住更新：開啟 App 後由頁面在背景下載（src/ui/voice.ts）
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('app-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
  e.waitUntil(caches.open(VOICE).then(async (c) => { const keep = new Set(SOUNDS.map((f) => new URL(f, self.registration.scope).href)); for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r); }));
});
self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
  if (e.data === 'check') e.waitUntil((async () => {
    const missing = [];
    const c = await caches.open(CACHE);
    for (const f of CORE) if (!(await c.match(f, ANY))) missing.push(f);
    e.ports[0].postMessage({ version: VERSION, total: CORE.length, missing });
  })());
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // 只有首頁網址才回傳 index.html；直接開啟檔案（例如 .shortcut）時不可用首頁頂替
  const home = new URL('./', self.registration.scope).pathname;
  if (e.request.mode === 'navigate' && u.pathname !== home && u.pathname !== home + 'index.html') return;
  e.respondWith((async () => {
    if (isVoice(u.pathname)) { const v = await caches.open(VOICE), hit = await v.match(e.request, ANY); if (hit) return hit; const r = await fetch(e.request); if (r.ok) await v.put(e.request, r.clone()); return r; }
    const c = await caches.open(CACHE);
    if (e.request.mode === 'navigate') return (await c.match('./index.html', ANY)) || fetch(e.request);
    return (await c.match(e.request, ANY)) || fetch(e.request);
  })());
});
