// AP – lässt die App auch bei schlechtem Netz sofort starten.
// Gespeichert wird nur die App selbst, keine Termine und kein Geheimcode.
var VERSION = 'ap-8';
var DATEIEN = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'extras.js', 'listen.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(DATEIEN); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (namen) {
    return Promise.all(namen.filter(function (n) { return n !== VERSION; }).map(function (n) { return caches.delete(n); }));
  }));
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;  // Google-Anfragen nie anfassen
  // Erst Netz (damit Updates ankommen), sonst gespeicherte Version
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(function (antwort) {   // nie alte Kopie aus dem Zwischenspeicher
      var kopie = antwort.clone();
      caches.open(VERSION).then(function (c) { c.put(e.request, kopie); });
      return antwort;
    }).catch(function () {
      return caches.match(e.request).then(function (r) { return r || caches.match('index.html'); });
    })
  );
});
