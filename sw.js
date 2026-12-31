// Only used when the game is opened from a web address: keeps a copy on the phone, so it also starts without internet.
const BOX = 'bechamel-rush';
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('message', e => e.waitUntil(caches.open(BOX).then(box => Promise.allSettled(e.data.map(async u => { if (!await box.match(u)) await box.add(u); })))));
addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || q.headers.has('range') || new URL(q.url).origin !== location.origin) return;
  e.respondWith((async () => {   // the newest version when there is internet, the kept one when there is not
    const box = await caches.open(BOX);
    try { const r = await fetch(q); if (r.ok) { const copy = r.clone(); e.waitUntil(box.put(q, copy).catch(() => {})); } return r; }
    catch (err) { const kept = await box.match(q, { ignoreSearch: true }); if (kept) return kept; throw err; }
  })());
});
