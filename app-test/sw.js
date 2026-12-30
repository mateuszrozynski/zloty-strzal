/* Service worker: strona i pliki apki z pamięci telefonu, gdy nie ma internetu.
   index.html i data.json: najpierw sieć (świeża wersja), pliki img/snd/icons: najpierw pamięć. */
const V = 'zs-v74';
const CORE = ['./', 'index.html', 'config.js', 'fb.js', 'firebase.bundle.js', 'ruch.js', 'ruch.css', 'szklo.js', 'szklo.css', 'monitor.css', 'img/tlo2.webp', 'img/orzech_g.webp', 'start.js', 'start.css', 'trening.js', 'zasady.js', 'trening.css', 'zdalna.js', 'uwaga.js', 'uwaga-zrzut.js', 'zdalna.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && /^zs-v\d/.test(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(snd|wyt)\//.test(u.pathname)) return; /* audio: Safari chce odpowiedzi 206, zostawiamy przeglądarce */
  const stat = /\/(img|icons)\//.test(u.pathname);
  if (stat) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)) } return res })));
  } else {
    e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)) } return res }).catch(() => caches.match(e.request)));
  }
});
