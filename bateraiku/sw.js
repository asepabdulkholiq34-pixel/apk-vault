const V='bateraiku-v3';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(['./','./index.html?v=3','./manifest.json'])));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.map(k => k!==V ? caches.delete(k) : null))));
});
self.addEventListener('fetch', e => {
  e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
});
