const CACHE_NAME = 'kompres-foto-v3';
const FILES = ['./kompres.html','./manifest-kompres.json','./icon-kompres-192.png','./icon-kompres-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.map(k => { if(k !== CACHE_NAME && k.startsWith('kompres-')) return caches.delete(k); })))); self.clients.claim(); });
self.addEventListener('fetch', e => { if(!e.request.url.startsWith('http')) return; e.respondWith(caches.match(e.request).then(cached => cached || fetch(e.request))); });
