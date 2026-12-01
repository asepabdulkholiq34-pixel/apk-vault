self.addEventListener('install', e => {
  e.waitUntil(caches.open('minigithub-v1').then(c => c.addAll(['./','./mini-github.html','./manifest.json','./icon-192.png','./icon-512.png'])))
});
self.addEventListener('fetch', e => {
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)))
});
