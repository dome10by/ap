// AP – startet sofort aus dem Speicher und holt Updates im Hintergrund (stale-while-revalidate).
// Hier liegt nur die App selbst. Termine und Listen merkt sich die Seite im Gerät (localStorage),
// der Geheimcode wird nie hier gespeichert. Bei neuer Version: VERSION erhöhen.
var VERSION = 'ap-23';
var DATEIEN = ['./', 'index.html', 'design.css', 'design.js', 'icon.svg', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'support.js', 'extras.js', 'listen.js', 'termin.js', 'parser.js', 'eingabe.js', 'geteilt.js', 'sprache.js', 'schule.js', 'sicherheit.js', 'ziele.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    // frisch vom Server, nicht aus dem Browser-Zwischenspeicher
    return c.addAll(DATEIEN.map(function (d) { return new Request(d, { cache: 'reload' }); }));
  }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (namen) {
    return Promise.all(namen.filter(function (n) { return n !== VERSION; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;  // Google-Anfragen nie anfassen
  var schluessel = url.origin + url.pathname;   // ohne ?v=…: sonst bekommt jeder Kurzbefehl einen eigenen Eintrag, der veraltet und trotzdem gewinnt
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(schluessel).then(function (gespeichert) {
      // Im Hintergrund die neueste Fassung holen und für das nächste Öffnen ablegen
      var netz = fetch(new Request(e.request.url, { cache: 'no-cache' })).then(function (antwort) {
        if (antwort.ok && !antwort.redirected) c.put(schluessel, antwort.clone());   // umgeleitete Antwort darf keine Navigation bedienen
        return antwort;
      });
      if (gespeichert) { e.waitUntil(netz.catch(function () {})); return gespeichert; }   // sofort anzeigen
      return netz.catch(function () { return e.request.mode === 'navigate' ? c.match('index.html') : Response.error(); });
    });
  }));
});
