// AP – auf den Home-Bildschirm legen und Einträge mitnehmen. Lädt erst, wenn es gebraucht wird (gast.js, heute.js, einstellungen.js).
// Auf dem iPhone haben Safari und die App auf dem Home-Bildschirm getrennte Speicher. Ohne Konto reisen die Einträge deshalb in einer Adresse mit:
// …/ap/#mit=<gepackte Sicherung>. Was hinter # steht, schickt kein Browser an einen Server. Gelesen wird sie wie eine Sicherungsdatei: erst geprüft, dann kommt nur dazu, was fehlt.
(function () {
  'use strict';
  var MAX = 4e6;   // so groß darf eine Mitnahme ausgepackt höchstens sein
  function neu(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function text64(b) { for (var s = '', i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function von64(t) { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; return Uint8Array.from(atob(t), function (c) { return c.charCodeAt(0); }); }
  function strom(bytes, Art) {   // liest Stück für Stück, damit eine böswillig gepackte Adresse nicht den Speicher füllt
    var r = new Blob([bytes]).stream().pipeThrough(new Art('deflate-raw')).getReader(), teile = [], n = 0;
    return r.read().then(function weiter(x) { if (x.done) { var a = new Uint8Array(n), o = 0; teile.forEach(function (t) { a.set(t, o); o += t.length; }); return a; } n += x.value.length; if (n > MAX) { r.cancel(); throw new Error('gross'); } teile.push(x.value); return r.read().then(weiter); });
  }
  function packen() {
    return apSicherung.packen().then(function (d) {
      var n = apName(); if (n) d.name = n;
      var roh = new TextEncoder().encode(JSON.stringify(d));
      return (window.CompressionStream ? strom(roh, CompressionStream).then(function (b) { return '1' + text64(b); }, function () { return '0' + text64(roh); }) : Promise.resolve('0' + text64(roh))).then(function (t) { return { adresse: location.origin + location.pathname + '#mit=' + t, umfang: d.umfang }; });
    });
  }
  // → { roh: Sicherung als Text, daten, umfang } oder ein Fehler mit verständlichem Text
  function auspacken(t) {
    var m = String(t || '').match(/#mit=([01])([A-Za-z0-9_-]+)/), kaputt = function () { var f = new Error('kaputt'); f.text = 'In der Adresse fehlt etwas. Kopier sie dort bitte noch einmal.'; throw f; };
    if (!m) { var f = new Error('nichts'); f.text = 'Da liegt nichts von AP. In Safari: Einstellungen, „Auf den Home‑Bildschirm“, „Kopieren“.'; return Promise.reject(f); }
    return new Promise(function (ja) { ja(m[1] === '1' ? strom(von64(m[2]), DecompressionStream) : von64(m[2])); }).then(function (b) { var roh = new TextDecoder().decode(b), p = apSicherungLogik.pruefen(roh); return p.fehler || !(p.daten.nurAufDiesemGeraet || {}).eintraege ? kaputt() : { roh: roh, daten: p.daten, umfang: p.daten.umfang }; }).catch(kaputt);
  }
  function was(u) {   // „2 Termine und 5 Einträge“
    var l = [[u.termine + u.serien, 'Termin', 'Termine'], [u.eintraege, 'Listeneintrag', 'Listeneinträge'], [u.gewohnheiten, 'Gewohnheit', 'Gewohnheiten']].filter(function (x) { return x[0]; }).map(function (x) { return x[0] + ' ' + (x[0] === 1 ? x[1] : x[2]); });
    return l.length > 1 ? l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1] : l[0] || '';
  }

  // ── Das Blatt ── Es zeigt genau die Schritte für dieses Gerät und keine anderen
  var blatt = null, handelt = 0;
  function schritt(titel, unter, extra) { var z = neu('li'), t = neu('div'); t.append(neu('b', null, titel)); if (typeof unter === 'string') t.append(neu('small', null, unter)); else if (unter) t.append(unter); z.append(t); if (extra) z.append(extra); return z; }
  function zeichen(name) { var s = neu('span', 'hm-zeichen'); s.append(ico(name)); s.setAttribute('aria-hidden', 'true'); return s; }
  function kopierKnopf(text) {
    var k = neu('button', 'pille', text), nr = ++handelt, fertig = packen(); k.type = 'button'; fertig.catch(function () {});   // schon beim Öffnen gepackt: Das iPhone lässt nur direkt im Tippen kopieren
    k.onclick = function () {
      haptik(); function gut() { k.textContent = 'Kopiert'; k.classList.add('an'); } function schlecht() { toast('Kopieren hat nicht geklappt. Versuch es nochmal.'); }
      try {
        if (window.ClipboardItem && navigator.clipboard.write) navigator.clipboard.write([new ClipboardItem({ 'text/plain': fertig.then(function (p) { return new Blob([p.adresse], { type: 'text/plain' }); }) })]).then(gut, function () { fertig.then(function (p) { return navigator.clipboard.writeText(p.adresse); }).then(gut, schlecht); });
        else fertig.then(function (p) { return navigator.clipboard.writeText(p.adresse); }).then(gut, schlecht);
      } catch (e) { schlecht(); }
    };
    return { e: k, umfang: fertig.then(function (p) { return nr === handelt ? p.umfang : null; }) };
  }
  function zeigen() {
    if (!blatt) { blatt = neu('div', 'blatt'); blatt.id = 'blattHeim'; blatt.hidden = true; blatt.setAttribute('role', 'dialog'); blatt.setAttribute('aria-modal', 'true'); blatt.setAttribute('aria-labelledby', 'heimTitel'); $('blattTermin').after(blatt); }
    var app = apGast.imApp(), safari = /Safari\//.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPT\//.test(navigator.userAgent), konto = apGast.stand() === 'konto', ziel = apGast.ios ? 'Safari' : 'deinen Browser';
    var kopf = neu('div', 'blattkopf'), h = neu('h2', null, app ? 'AP behalten' : 'AP auf den Home‑Bildschirm'), warum = neu('p', 'hm-warum'), l = neu('ol', 'flaeche hm-schritte'), klein = neu('p', 'hinweisleise'); h.id = 'heimTitel'; kopf.append(neu('div', 'griff'), h);
    function mit(k, vorher, nachher, ohneAlles) { var s = neu('small', null, vorher + nachher); k.umfang.then(function (u) { if (u) s.textContent = was(u) ? vorher.replace('deine Einträge', was(u)) + nachher : ohneAlles; }, function () {}); return s; }
    if (app) {
      var k = kopierKnopf('Kopieren'); warum.textContent = 'Du siehst AP gerade in ' + app + '. In ' + (apGast.ios ? 'Safari' : 'deinem Browser') + ' kannst du es behalten und dich anmelden.';
      l.append(schritt('Adresse kopieren', konto ? 'Dort meldest du dich einmal an.' : mit(k, 'Darin reisen deine Einträge mit.', '', 'Damit kommst du direkt zu AP.'), k.e), schritt('Öffne ' + ziel, 'Setz die Adresse oben in die Leiste ein.'));
    } else {
      warum.textContent = 'Dann öffnet sich AP wie jede andere App' + (konto || !safari ? '.' : ', und Safari räumt deine Einträge nicht weg, wenn du länger nicht da bist.');
      if (!konto) { var c = kopierKnopf('Kopieren'); l.append(schritt('Einträge kopieren', mit(c, 'Von selbst wandern sie nicht mit. So kommen deine Einträge mit.', '', 'Noch nichts da, was mitmuss. Du kannst das überspringen.'), c.e)); }
      l.append(schritt('Tipp auf Teilen', safari ? 'Unten in Safari. Siehst du es nicht, steckt es hinter den drei Punkten.' : 'In der Leiste oder im Menü deines Browsers.', zeichen('teilen')),
        schritt('Wähle „Zum Home‑Bildschirm“', 'Vielleicht musst du etwas nach unten rollen. Dann „Hinzufügen“.', zeichen('plus')),
        schritt('Öffne AP vom Home‑Bildschirm', konto ? 'Dort meldest du dich einmal an, dann ist alles da.' : 'Tipp dort auf „Einträge aus Safari einsetzen“.', null));
    }
    if (!konto) klein.textContent = 'In der Kopie stecken deine Einträge. Gib sie nicht weiter.';
    blatt.textContent = ''; blatt.append(kopf, warum, l, klein); blattAuf(blatt);
  }

  // ── Angekommen ── Auf der ersten Seite, noch bevor AP hier startet: Einträge, Schule, Aussehen und Name einsetzen. Verspricht den Satz, was wirklich dazukam
  function einsetzen(x) {
    return apSicherung.einsetzen(x.daten).then(function (u) {
      if (typeof x.daten.name === 'string' && !apName()) nameNehmen(x.daten.name, true);
      return was(u) ? 'Alles da: ' + was(u) : 'Hier war schon alles da.';
    });
  }
  window.apHeim = { zeigen: zeigen, packen: packen, auspacken: auspacken, einsetzen: einsetzen, was: was };
})();
