// AP – startet sofort aus dem Speicher und holt Updates im Hintergrund (stale-while-revalidate).
// Hier liegt nur die App selbst. Termine und Listen merkt sich die Seite im Gerät (localStorage),
// der Geheimcode wird nie hier gespeichert. Bei neuer Version: VERSION erhöhen.
var VERSION = 'ap-38';
var DATEIEN = ['./', 'index.html', 'design.css', 'bewegung.js', 'griff.js', 'willkommen.js', 'design.js', 'icon.svg', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'badge-96.png', 'support.js', 'extras.js', 'listen.js', 'termin.js', 'parser.js', 'eingabe.js', 'gespraech.js', 'verstehen.js', 'symbole.js', 'regale.js', 'geteilt.js', 'sprache.js', 'schule.js', 'suche.js', 'sicherheit.js', 'sicherung.js', 'gast.js', 'gast-motor.js', 'konto.js', 'konto-daten.js', 'abgleich.js', 'supabase-netz.js', 'passwort.js', 'freunde.js', 'tagesplan.js', 'push.js', 'ziele.js', 'system.css', 'glas.js', 'glas.css', 'glas-app.css', 'heute.js', 'einstellungen.js'];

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

// ── Mitteilungen (push.js schaltet sie ein, google/Push.gs verschickt sie) ──
// iOS entzieht die Erlaubnis, wenn ein Push nichts anzeigt. Darum immer eine Mitteilung, auch bei kaputtem Inhalt.
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data.json() || {}; } catch (x) {}
  var titel = String(d.titel || 'Erinnerung'), text = String(d.text || 'Tippe hier, um AP zu öffnen.');
  if (d.tag === 'ap-test') { titel = 'Mitteilungen sind an'; text = 'So meldet sich AP bei deinen Terminen.'; }
  // Karte und Absenderzeile zeichnet das Gerät. Das iPhone nimmt immer das Symbol vom Homebildschirm, icon und badge gelten für die anderen.
  e.waitUntil(self.registration.showNotification(titel, { body: text, tag: String(d.tag || 'ap'), icon: 'icon-192.png', badge: 'badge-96.png', lang: 'de' }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (f) {
    return f.length ? f[0].focus() : self.clients.openWindow('./');
  }));
});
