// AP – startet sofort aus dem Speicher. Eine neue Version kommt ganz oder gar nicht: Alle Dateien werden zusammen geholt und zusammen getauscht.
// Hier liegt nur die App selbst. Termine und Listen merkt sich die Seite im Gerät (localStorage),
// der Geheimcode wird nie hier gespeichert. Bei neuer Version: VERSION erhöhen.
var VERSION = 'ap-43';
var LESEN = 'ap-lesen-1';   // Leseprogramm für Bilder (texterkennung/): groß und fast immer gleich. Es kommt erst beim ersten Bild und bleibt bei neuen Versionen liegen. Bei neuem Leseprogramm: Zahl erhöhen
var DATEIEN = ['./', 'index.html', 'design.css', 'bewegung.js', 'griff.js', 'willkommen.js', 'vorfuehrung.js', 'mitnehmen.js', 'gesten.js', 'design.js', 'icon.svg', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'badge-96.png', 'support.js', 'extras.js', 'listen.js', 'termin.js', 'parser.js', 'eingabe.js', 'gespraech.js', 'bescheid.js', 'zuhoeren.js', 'bezug.js', 'verstehen.js', 'symbole.js', 'regale.js', 'geteilt.js', 'sprache.js', 'schule.js', 'suche.js', 'sicherheit.js', 'sicherung.js', 'gast.js', 'gast-motor.js', 'konto.js', 'konto-daten.js', 'abgleich.js', 'supabase-netz.js', 'passwort.js', 'freunde.js', 'tagesplan.js', 'push.js', 'ziele.js', 'system.css', 'glas.js', 'glas.css', 'glas-app.css', 'heute.js', 'planer.js', 'merken.js', 'planen.js', 'vorbereiten.js', 'auftrag.js', 'lernplan.js', 'mitdenken.js', 'sortieren.js', 'briefing.js', 'kopf.js', 'wochenplan.js', 'woche.js', 'begleiter.js', 'mitteilungen.js', 'probe.js', 'gedaechtnis.js', 'lernen.js', 'lesen.js', 'bild.js', 'uebernehmen.js', 'einstellungen.js'];

var GETEILT = 'ap-geteilt';   // „Teilen an AP“: liegt hier, bis die Seite es abholt, und wird dann gelöscht

self.addEventListener('install', function (e) {
  // Frisch vom Server: nicht aus dem Browser-Zwischenspeicher, und durch ?v=… auch nicht aus einem, der unterwegs noch die alte Fassung hat
  e.waitUntil(Promise.all(DATEIEN.map(function (d) {
    return fetch(new Request(d + '?v=' + VERSION, { cache: 'reload' })).then(function (r) { if (!r.ok || r.redirected) throw new Error(d); return r; });
  })).then(function (l) {
    return caches.open(VERSION).then(function (c) { return Promise.all(l.map(function (r, i) { return c.put(DATEIEN[i], r); })); });
  }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (namen) {
    return Promise.all(namen.filter(function (n) { return n !== VERSION && n !== LESEN && n !== GETEILT; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

var FEST = {}; DATEIEN.forEach(function (d) { FEST[new URL(d, location.href).href] = true; });
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.origin === location.origin && /\/teilen$/.test(url.pathname)) { e.respondWith(annehmen(e.request)); return; }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;  // Google-Anfragen nie anfassen
  var schluessel = url.origin + url.pathname;   // ohne ?v=…: sonst bekommt jeder Kurzbefehl einen eigenen Eintrag, der veraltet und trotzdem gewinnt
  if (/\/texterkennung\/[^/]+$/.test(url.pathname)) { e.respondWith(caches.open(LESEN).then(function (c) { return c.match(schluessel).then(function (da) { return da || fetch(e.request).then(function (r) { if (r.ok && !r.redirected) c.put(schluessel, r.clone()); return r; }); }); })); return; }
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(schluessel).then(function (gespeichert) {
      if (gespeichert && FEST[schluessel]) return gespeichert;   // gehört zu dieser Version. Einzeln getauscht passten alte und neue Dateien nicht zusammen
      // Alles andere (zum Beispiel die Anleitung): im Hintergrund die neueste Fassung holen und für das nächste Öffnen ablegen
      var netz = fetch(new Request(e.request.url, { cache: 'no-cache' })).then(function (antwort) {
        if (antwort.ok && !antwort.redirected) c.put(schluessel, antwort.clone());   // umgeleitete Antwort darf keine Navigation bedienen
        return antwort;
      });
      if (gespeichert) { e.waitUntil(netz.catch(function () {})); return gespeichert; }   // sofort anzeigen
      return netz.catch(function () { return e.request.mode === 'navigate' ? c.match('index.html') : Response.error(); });
    });
  }));
});

// Teilen-Menü (Android und PC): Text oder Bild kommt als Formular an. Es verlässt das Gerät nicht, und eingetragen wird erst, was man in AP bestätigt
function annehmen(anfrage) {
  return anfrage.formData().then(function (f) {
    var bild = f.get('bild'), text = ['title', 'text', 'url'].map(function (k) { return String(f.get(k) || '').trim(); }).filter(function (t, i, l) { return t && l.indexOf(t) === i; }).join('\n').slice(0, 12000);
    return caches.open(GETEILT).then(function (c) { return Promise.all([c.put('text', new Response(text)), bild && bild.size && /^image\//.test(bild.type) ? c.put('bild', new Response(bild, { headers: { 'Content-Type': bild.type } })) : c.delete('bild')]); });
  }).then(function () { return Response.redirect('./?geteilt=1', 303); }, function () { return Response.redirect('./', 303); });
}

// ── Mitteilungen (push.js schaltet sie ein, google/Push.gs verschickt sie) ──
// iOS entzieht die Erlaubnis, wenn ein Push nichts anzeigt. Darum immer eine Mitteilung, auch bei kaputtem Inhalt.
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data.json() || {}; } catch (x) {}
  var titel = String(d.titel || 'Erinnerung'), text = d.start ? wann(d) : String(d.text || 'Tippe hier, um AP zu öffnen.');
  if (d.tag === 'ap-test') { titel = 'Mitteilungen sind an'; text = 'So meldet sich AP bei dir.'; }
  // Karte und Absenderzeile zeichnet das Gerät. Das iPhone nimmt immer das Symbol vom Homebildschirm, icon und badge gelten für die anderen.
  var o = karte(text, d.tag); o.data = { t: d.a ? d.t : '', z: /^(tag|woche|ziele)$/.test(d.ziel) ? d.ziel : '' };
  if (d.a) { o.data.a = String(d.a); o.renotify = true; o.actions = knoepfe(d); }   // Nachfrage mit Knöpfen, wo das Gerät welche zeigt. Sonst öffnet ein Tipp die Frage in AP
  e.waitUntil(self.registration.showNotification(titel, o).then(function () {
    if (!d.q) return;   // eigener Push-Dienst: melden, dass die Mitteilung wirklich da war, und einem offenen AP sagen, dass es nicht nochmal erinnern muss
    return Promise.all([fetch(d.q, { method: 'POST', mode: 'no-cors' }).catch(function () {}), self.clients.matchAll({ type: 'window' }).then(function (l) { l.forEach(function (c) { c.postMessage({ ap: 'erinnert', termin: d.t, start: d.start }); }); })]);
  }));
});
function karte(text, tag) { return { body: text, tag: String(tag || 'ap'), icon: 'icon-192.png', badge: 'badge-96.png', lang: 'de' }; }
function knoepfe(d) {
  var l = d.art === 'frist' ? [['frage', 'Zeit freihalten'], ['spaeter', 'Später']] : [['erledigt', 'Erledigt'], ['spaeter', 'Später'], ['frage', 'Neu planen']];
  return l.filter(function (x) { return x[0] !== 'erledigt' || !d.wdh; }).map(function (x) { return { action: x[0], title: x[1] }; });   // Wiederkehrendes hakt AP selbst ab, damit der nächste Termin stimmt
}
// Den Text schreibt das Gerät selbst: in seiner Zeitzone und danach, wann die Mitteilung wirklich ankommt
function wann(d) {
  var s = new Date(d.start), n = new Date(), min = Math.round((s - n) / 60000), uhr = ('0' + s.getHours()).slice(-2) + ':' + ('0' + s.getMinutes()).slice(-2) + ' Uhr';
  var tage = Math.round((new Date(s.getFullYear(), s.getMonth(), s.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
  var tag = tage === 0 ? 'Heute' : tage === 1 ? 'Morgen' : tage === -1 ? 'Gestern' : ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][s.getDay()] + ', ' + s.getDate() + '.' + (s.getMonth() + 1) + '.';
  if (isNaN(min)) return 'Tippe hier, um AP zu öffnen.';
  if (d.ganz) return tag + ', den ganzen Tag';
  if (min < -1) return (tage ? tag + ' um ' : 'Um ') + uhr + '. Diese Mitteilung kam zu spät an.';
  return min < 2 ? 'Jetzt, ' + uhr : min < 60 ? 'In ' + min + ' Minuten, um ' + uhr : tag + ' um ' + uhr;
}
self.addEventListener('notificationclick', function (e) {
  var d = e.notification.data || {}; e.notification.close();
  e.waitUntil(d.a && /^(erledigt|spaeter)$/.test(e.action) ? antworten(d, e.action) : oeffne(d.t, d.z));
});
// aufgabe: die Frage dazu. ziel: das Briefing, die Woche oder die Gewohnheiten (mitteilungen.js)
function oeffne(aufgabe, ziel) {
  return self.clients.matchAll({ type: 'window' }).then(function (f) {
    if (!f.length) return self.clients.openWindow(aufgabe ? './#frage=' + encodeURIComponent(aufgabe) : ziel ? './#' + ziel : './');
    return Promise.resolve(f[0].focus()).then(function (c) { if (aufgabe) (c || f[0]).postMessage({ ap: 'frage', id: aufgabe }); else if (ziel) (c || f[0]).postMessage({ ap: 'ziel', ziel: ziel }); });
  });
}
// „Erledigt“ oder „Später“ direkt auf der Mitteilung. Klappt es nicht, sagt AP das, statt so zu tun
function antworten(d, tat) {
  var i = d.a.indexOf('#');
  return fetch(d.a.slice(0, i), { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: d.a.slice(i + 1) + '.' + tat }).then(function (r) { if (!r.ok) throw new Error('nein'); return r.json(); }).then(function (r) {
    if (r.tat === 'oeffnen') return oeffne(d.t);
    return self.clients.matchAll({ type: 'window' }).then(function (l) { l.forEach(function (c) { c.postMessage({ ap: 'abgleich' }); }); });
  }).catch(function () { var o = karte('Dafür brauche ich kurz Internet. Tippe hier, dann machst du es in AP.', 'ap-frage'); o.data = { t: d.t }; return self.registration.showNotification('Noch nicht gespeichert', o); });
}
