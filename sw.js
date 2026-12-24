// Application disponible hors connexion. Changer VERSION à chaque mise à jour.
const VERSION = 'depenses-36', F = ['./', 'index.html', 'style.css', 'app.js', 'noyau.js', 'xlsx.js', 'demo.js', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('depenses-') && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// ignoreSearch : un texte partagé vers l'application est servi depuis le cache, il ne part pas sur le réseau.
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
