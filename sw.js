// Laser-Messliste – Service Worker (v1.2): Seite offline verfuegbar.
// Die Seite selbst kommt zuerst aus dem Netz (hoechstens 3 s warten), damit neue Fassungen sofort ankommen;
// ohne Netz aus dem Speicher. Symbole und Manifest: Speicher zuerst.
const CACHE = 'laser-messliste-v1-2';
const DATEIEN = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
async function netzZuerst(req) {
  const c = await caches.open(CACHE);
  try {
    const r = await Promise.race([fetch(req.url, { cache: 'no-store' }), new Promise((_, nein) => setTimeout(() => nein(new Error('Frist')), 3000))]);
    if (!r || !r.ok) throw new Error('HTTP');
    c.put(req, r.clone());
    return r;
  } catch (e) {
    return (await c.match(req)) || (await c.match('./index.html')) || Response.error();
  }
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('/index.html')) { e.respondWith(netzZuerst(e.request)); return; }
  e.respondWith(caches.match(e.request).then(treffer => {
    const netz = fetch(e.request).then(r => { if (r && r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); } return r; }).catch(() => treffer);
    return treffer || netz;
  }));
});
