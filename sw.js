/* Endcap service worker: app shell offline, network first for pages so updates show up. */
const CACHE = 'endcap-v15';
const SHELL = ['./', './index.html', './app.html', './fees.js', './config.js', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './fonts.css', './fonts/inter-latin-400-normal.woff2', './fonts/inter-latin-500-normal.woff2', './fonts/inter-latin-600-normal.woff2', './fonts/inter-latin-700-normal.woff2', './fonts/barlow-condensed-latin-600-normal.woff2', './fonts/barlow-condensed-latin-700-normal.woff2', './fonts/barlow-condensed-latin-800-normal.woff2', './terms.html', './privacy.html', './fba-fee-calculator.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // The barcode reader (pinned versions) is saved after the first scan so scanning works with no signal.
  const scanner = url.hostname === 'cdn.jsdelivr.net' && /\/npm\/(barcode-detector|zxing-wasm)@\d/.test(url.pathname);
  if (url.origin !== location.origin && !scanner) return;
  // Pages and the two files that carry settings and fee rates always try the network first, so changes show up right away.
  const fresh = req.mode === 'navigate' || (url.origin === location.origin && /\/(config|fees)\.js$/.test(url.pathname));
  if (fresh) {
    e.respondWith(fetch(req.mode === 'navigate' ? req : new Request(req.url, { cache: 'no-cache' })).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; }).catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('./app.html') : undefined))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req);
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
