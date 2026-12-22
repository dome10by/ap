// AP 2.0 – Startkarte „Horizont“: nächster Termin und offene Punkte auf einen Blick.
// Liest nur, was die App schon im Gerät gespeichert hat: keine zusätzliche Anfrage, sofort da.
(function () {
  'use strict';
  var heute = document.getElementById('heute'), nav = document.querySelector('nav');
  if (!heute || !nav) return;

  function neu(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function oeffne(ansicht) { var b = nav.querySelector('button[data-v="' + ansicht + '"]'); if (b) b.click(); }

  var karte = neu('div'); karte.id = 'horizont';
  var haupt = neu('button', 'hz-haupt'); haupt.type = 'button';
  var datum = neu('span', 'hz-datum'), titel = neu('span', 'hz-titel'), wann = neu('span', 'hz-wann');
  haupt.append(datum, titel, wann);
  haupt.onclick = function () { oeffne('kal'); };
  var reihe = neu('div', 'hz-reihe');
  var felder = [['kal', 'Termine'], ['einkauf', 'Einkauf'], ['todo', 'To-dos']].map(function (p) {
    var b = neu('button', 'hz-feld'); b.type = 'button';
    var zahl = neu('b', null, '0');
    b.append(zahl, neu('span', null, p[1]));
    b.onclick = function () { oeffne(p[0]); };
    reihe.appendChild(b);
    return { ansicht: p[0], name: p[1], zahl: zahl, knopf: b };
  });
  // Der Bogen ist dein Tag von 5 bis 24 Uhr: Sonne = jetzt, Punkte = Termine. Nachts steht der Mond in der Mitte.
  var himmel = neu('span', 'hz-himmel'), sonne = neu('i', 'hz-sonne'), punkte = neu('span'); himmel.setAttribute('aria-hidden', 'true');
  himmel.append(punkte, sonne); haupt.appendChild(himmel);
  function aufBogen(e, anteil) {   // Bogen aus design.css: Ellipse mit 80 % Breite und 300 px Höhe
    var x = 20 + anteil * 60, d = (x - 50) / 80;
    e.style.left = x + '%'; e.style.top = (300 * (1 - Math.sqrt(1 - d * d))).toFixed(1) + 'px';
  }
  function tagAnteil(d) { return Math.max(0, Math.min(1, (d.getHours() + d.getMinutes() / 60 - 5) / 19)); }

  // Die nächsten 7 Tage: Punkte in den Farben der Termine, Tipp öffnet den Tag
  var woche = neu('div'); woche.id = 'wochenleiste'; woche.setAttribute('role', 'group'); woche.setAttribute('aria-label', 'Die nächsten 7 Tage');
  function wocheZeichnen(tag0, heutige) {
    var namen = Object.keys(MONATS_CACHE), alle = true, i;
    function geladen(d) {   // Termine aus dem Monat, der diesen Tag enthält (ein geladener Monat umfasst 42 Tage)
      for (var i = 0; i < namen.length; i++) { var a = new Date(namen[i] + 'T00:00'); if (a <= d && plusTage(a, 42) > d) return MONATS_CACHE[namen[i]]; }
      return null;
    }
    var tage = [], bild = '';
    for (i = 0; i < 7; i++) {
      var d = plusTage(tag0, i), m = geladen(d), l = (i === 0 && heutige) ? heutige : (m || []).filter(function (t) { return amTag(t, d); });
      if (!m) alle = false; tage.push({ d: d, l: l, da: !!m }); bild += tagSchluessel(d) + ':' + l.map(function (t) { return katFarbe(t); }).join(',') + '|';
    }
    bild += alle; if (woche.dataset.bild === bild) return; woche.dataset.bild = bild;
    woche.textContent = '';
    tage.forEach(function (t, n) {
      var b = neu('button', n ? '' : 'heute'), p = neu('span', 'wl-punkte'); b.type = 'button';
      t.l.slice(0, 3).forEach(function (x) { var i = neu('i'); i.style.background = katFarbe(x) || 'var(--akzent)'; p.appendChild(i); });
      b.append(neu('span', null, TAGE[t.d.getDay()]), neu('b', null, String(t.d.getDate())), p);
      b.setAttribute('aria-label', tagName(t.d) + (t.da || !n ? ', ' + (t.l.length ? t.l.length + (t.l.length === 1 ? ' Termin' : ' Termine') : 'nichts eingetragen') : ''));
      b.onclick = function () { haptik(); gewaehlt = t.d; monat = new Date(t.d.getFullYear(), t.d.getMonth(), 1); oeffne('kal'); kalUmschalten('monat'); };
      woche.appendChild(b);
    });
  }
  karte.append(haupt, reihe);
  heute.parentNode.insertBefore(karte, heute); heute.parentNode.insertBefore(woche, heute);

  function termine() {
    try { var c = JSON.parse(localStorage.getItem('ap_c_heute') || 'null'); return c && c.termine ? c.termine : []; } catch (e) { return []; }
  }
  function badge(ansicht) {
    var z = nav.querySelector('button[data-v="' + ansicht + '"] .zahl');
    return z && !z.hidden ? parseInt(z.textContent, 10) || 0 : 0;
  }
  function uhrzeit(d) { return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
  function abstand(ms) {
    var min = Math.max(1, Math.round(ms / 60000));
    if (min < 60) return 'in ' + min + ' Min.';
    var std = Math.floor(min / 60), rest = min % 60;
    return 'in ' + std + ' Std.' + (rest ? ' ' + rest + ' Min.' : '');
  }
  function setze(e, text) { if (e.textContent !== text) e.textContent = text; }
  function wechsle(e, text) { apBew.text(e, text); }

  function zeichne() {
    var jetzt = new Date();
    var tag0 = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
    var tag1 = new Date(tag0); tag1.setDate(tag1.getDate() + 1);
    var tag2 = new Date(tag1); tag2.setDate(tag2.getDate() + 1);
    var alle = termine().map(function (t) { return { titel: t.titel, ganz: t.ganz, start: new Date(t.start), ende: new Date(t.ende || t.start) }; });
    var heutige = alle.filter(function (t) { return t.start < tag1 && (t.ende > tag0 || t.start >= tag0); });
    var naechster = alle.filter(function (t) { return !t.ganz && t.ende > jetzt && t.start < tag2; })
      .sort(function (a, b) { return a.start - b.start; })[0];

    setze(datum, jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }));
    if (naechster) {
      wechsle(titel, naechster.titel);
      setze(wann, naechster.start <= jetzt ? 'Läuft gerade bis ' + uhrzeit(naechster.ende)
        : naechster.start < tag1 ? uhrzeit(naechster.start) + ' Uhr · ' + abstand(naechster.start - jetzt)
        : 'Morgen um ' + uhrzeit(naechster.start) + ' Uhr');
    } else if (heutige.length) {
      wechsle(titel, heutige[0].titel); setze(wann, 'Heute');
    } else if (localStorage.getItem('ap_c_heute') === null) {
      setze(titel, 'Dein Tag'); setze(wann, 'Termine werden geladen …');
    } else {
      wechsle(titel, 'Alles ruhig');
      setze(wann, 'Kein Termin in Sicht. Schreib mir, was ansteht.');
    }
    var st = jetzt.getHours(), phase = st < 5 || st >= 22 ? 'nacht' : st < 9 ? 'morgen' : st < 17 ? 'tag' : 'abend';
    if (karte.dataset.zeit !== phase) karte.dataset.zeit = phase;
    aufBogen(sonne, phase === 'nacht' ? .5 : tagAnteil(jetzt));
    punkte.textContent = '';
    var letzter = -1;   // gleichzeitige Termine liegen nebeneinander statt übereinander
    heutige.filter(function (t) { return !t.ganz && t.start >= tag0; }).sort(function (a, b) { return a.start - b.start; }).slice(0, 8).forEach(function (t) { var i = neu('i', 'hz-punkt' + (t.ende < jetzt ? ' vorbei' : '')); letzter = Math.max(tagAnteil(t.start), letzter + .055); aufBogen(i, Math.min(1, letzter)); punkte.appendChild(i); });
    wocheZeichnen(tag0, localStorage.getItem('ap_c_heute') === null ? null : termine().filter(function (t) { return amTag(t, tag0); }));
    felder.forEach(function (f) {
      var n = f.ansicht === 'kal' ? heutige.length : badge(f.ansicht);
      apBew.zahl(f.zahl, n);
      f.knopf.setAttribute('aria-label', n + ' ' + (f.ansicht === 'kal' ? 'Termine heute' : f.name + ' offen'));
    });
  }

  // Die Karte neigt sich ein wenig zum Zeiger oder Finger. Höchstens 3 Grad, danach zurück in die Ruhelage.
  function neige(x, y) { karte.style.transform = x === null ? '' : 'perspective(900px) rotateX(' + (-y * 3).toFixed(2) + 'deg) rotateY(' + (x * 3).toFixed(2) + 'deg)'; }
  var neigt = 0;
  function zeiger(e) {
    if (apBew.ruhig()) return;
    var r = karte.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1;
    cancelAnimationFrame(neigt); neigt = requestAnimationFrame(function () { neige(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))); });
  }
  function gerade() { cancelAnimationFrame(neigt); neige(null); }
  karte.addEventListener('pointerdown', zeiger, { passive: true });
  karte.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') zeiger(e); }, { passive: true });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { karte.addEventListener(n, function (e) { if (n !== 'pointerup' || e.pointerType !== 'mouse') gerade(); }, { passive: true }); });

  var geplant = false;
  function bald() { if (geplant) return; geplant = true; requestAnimationFrame(function () { geplant = false; zeichne(); }); }
  var waechter = new MutationObserver(bald);
  waechter.observe(document.getElementById('heuteKarten'), { childList: true });
  waechter.observe(nav, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) zeichne(); });
  document.addEventListener('ap-monate', bald);
  setInterval(function () { if (!document.hidden && karte.offsetParent) zeichne(); }, 30000);   // nur, wenn die Karte zu sehen ist
  nav.addEventListener('click', bald);
  zeichne();

  // ── Listen: Fortschritt im Kopf (zählt nur, was schon auf dem Schirm steht) ──
  function fortschritt(kopf) {
    var box = kopf.parentNode, stand = neu('div', 'hz-stand'), text = neu('span'), spur = neu('i'), balken = neu('i');
    spur.appendChild(balken); stand.append(text, spur); kopf.appendChild(stand);
    function zaehle() {
      var alle = box.querySelectorAll('.eintrag:not(.platz):not(.weg)').length, fertig = box.querySelectorAll('.eintrag.erledigt:not(.weg)').length;
      setze(text, !alle ? 'Noch nichts drauf' : fertig === alle ? 'Alles erledigt ✓' : (alle - fertig) + ' offen · ' + fertig + ' erledigt');
      balken.style.transform = 'scaleX(' + (alle ? fertig / alle : 0) + ')';
    }
    var gleich = false;
    new MutationObserver(function (m) {   // viele Änderungen auf einmal: einmal zählen
      if (gleich || !m.some(function (x) { return !stand.contains(x.target); })) return;
      gleich = true; requestAnimationFrame(function () { gleich = false; zaehle(); });
    }).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    zaehle();
  }
  document.querySelectorAll('.listenkopf').forEach(fortschritt);
})();
