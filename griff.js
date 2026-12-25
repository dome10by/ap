// AP – Griffe: wie sich alles anfühlt, was man anfasst.
//  1. Druck: Jeder Knopf gibt gleich tief nach, egal wie groß er ist. Wegschieben lässt los, Zurückschieben greift wieder.
//  2. Einmal ist einmal: Ein schneller zweiter Tipp trifft nichts, was erst durch den ersten unter den Finger geraten ist.
//  3. Umschalter: Die helle Pille hängt am Finger, dehnt sich unterwegs und färbt die Schrift genau an ihrer Kante um.
(function () {
  'use strict';
  var B = window.apBew; if (!B) return;
  function klemme(x, a, b) { return Math.max(a, Math.min(b, x)); }

  // ── Druck ──
  var ALLES = 'button, summary, a.einst-link, .g-kachel, .haken, label.schul-schalter, label.zschalter', SELBST = 'nav.leiste button, .gleit > button', ZEILE = '.einst-zeile, .hkarte, .tkarte, .wahl, .suchzeile, .los-zeile, .hm-auf, summary, label', RAND = 18, jetzt = null, hell = false;
  function feder(e) {   // je tiefer, desto mehr Licht fängt die Fläche (hell: Schatten). Echtes Glas bekommt sein Licht aus glas.css, ein Filter würde es matt machen
    if (e.apDruck) return e.apDruck; var c = getComputedStyle(e), glas = [c.backdropFilter, c.webkitBackdropFilter].some(function (x) { return x && x !== 'none'; }), t = 1 - tiefe(e.offsetWidth || 44);
    return e.apDruck = new B.Wert([[e, function (p) { var ruht = Math.abs(p - 1) < .0005, s = { scale: ruht ? '' : p.toFixed(4) }; if (!glas) s.filter = ruht ? '' : 'brightness(' + (1 + (hell ? -.045 : .13) * (1 - p) / t).toFixed(3) + ')'; return s; }]], 1, .001);
  }
  function an(j) { if (j.an) return; j.an = true; hell = document.documentElement.hasAttribute('data-hell'); j.e.classList.add('gedrueckt'); if (!j.zeile) feder(j.e).zu(j.tief, { art: B.ART.fest }); }
  function ab(j, art) { clearTimeout(j.uhr); if (!j.an) return; j.an = false; j.e.classList.remove('gedrueckt'); if (!j.zeile) feder(j.e).zu(1, { art: art }); }
  function rollt(e) { for (e = e.parentElement; e && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 4 && e.matches('.scroll, .blatt, [data-rollt]')) return true; return false; }
  function tiefe(b) { return klemme(1 - 5 / b, .9, .985); }   // der Rand wandert immer um etwa zweieinhalb Punkte nach innen
  document.addEventListener('pointerdown', function (e) {
    if (jetzt) ab(jetzt, B.ART.fest); jetzt = null; var g = e.isPrimary && e.button < 1 && e.target.closest && e.target.closest(ALLES); if (!g || g.disabled || g.matches(SELBST)) return;
    var r = g.getBoundingClientRect(), j = jetzt = { e: g, id: e.pointerId, r: r, zeile: g.matches(ZEILE), tief: tiefe(r.width), an: false, uhr: 0 };
    g.style.setProperty('--lx', (e.clientX - r.left).toFixed(0) + 'px'); g.style.setProperty('--ly', (e.clientY - r.top).toFixed(0) + 'px');
    if (e.pointerType === 'mouse' || !rollt(g)) an(j); else j.uhr = setTimeout(function () { an(j); }, 60);   // wer nur rollen will, soll nichts aufblitzen sehen
  }, { passive: true, capture: true });
  document.addEventListener('pointermove', function (e) {
    var j = jetzt; if (!j || e.pointerId !== j.id) return; var r = j.r, drin = e.clientX > r.left - RAND && e.clientX < r.right + RAND && e.clientY > r.top - RAND && e.clientY < r.bottom + RAND;
    if (drin === !j.weg) return; j.weg = !drin; if (drin) an(j); else ab(j, B.ART.weich);
  }, { passive: true, capture: true });
  addEventListener('pointerup', function (e) { var j = jetzt; if (!j || e.pointerId !== j.id) return; jetzt = null; if (!j.weg) an(j); ab(j, B.ART.lebhaft); }, true);   // auch ein ganz kurzer Tipp ist zu sehen
  addEventListener('pointercancel', function (e) { var j = jetzt; if (!j || e.pointerId !== j.id) return; jetzt = null; ab(j, B.ART.fest); }, true);
  document.addEventListener('click', function (e) {   // Enter und Leertaste fühlen sich genauso an
    if (e.detail || !e.isTrusted) return; var g = e.target.closest && e.target.closest(ALLES); if (g && !g.matches(SELBST) && !g.matches(ZEILE)) feder(g).zu(1, { von: tiefe(g.getBoundingClientRect().width), tempo: 0, art: B.ART.lebhaft });
  }, true);

  // ── Einmal ist einmal ── Doppelt getippt ist oft Gewohnheit. Beim zweiten Mal liegt aber schon etwas anderes da: das neue Blatt, sein Rand, die nachgerückte Zeile.
  // Trifft er dagegen denselben Knopf, zählt er wie immer (+1 Std, Blättern). Nur nicht bei Haken, Aufklappern und „Weiter“: Da würde er den ersten gleich zurücknehmen oder eine Seite überspringen.
  var zuletzt = null, schluck = false;
  function griffAn(e) { return e.closest && (e.closest(ALLES + ', a[href], input, textarea, select, [role="button"]') || e); }
  function nachhall(e, sicher) { var z = zuletzt, d = z && e.timeStamp - z.t, g; if (!z || !sicher && (d < 0 || d > 400) || Math.hypot(e.clientX - z.x, e.clientY - z.y) > 24) return false; g = griffAn(e.target); return g !== z.e || g.matches('.haken, .weiter, summary, [aria-expanded]'); }
  document.addEventListener('pointerdown', function (e) { if (e.isPrimary) schluck = e.pointerType !== 'mouse' && nachhall(e); }, { passive: true, capture: true });
  document.addEventListener('mousedown', function (e) { if (e.detail > 1 && nachhall(e, true)) schluck = true; }, true);   // Maus: Was ein Doppelklick ist, sagt das System. Zwei schnelle Klicks auf zwei Knöpfe nebeneinander sind keiner
  document.addEventListener('touchend', function (e) { if (schluck && e.cancelable && !e.touches.length) e.preventDefault(); }, { passive: false, capture: true });   // sonst springt auf dem iPhone die Tastatur auf
  document.addEventListener('mousedown', function (e) { if (schluck) e.preventDefault(); }, true);
  addEventListener('click', function (e) {
    if (!e.isTrusted || !e.detail) return; if (schluck) { schluck = false; e.preventDefault(); e.stopImmediatePropagation(); return; }
    var g = griffAn(e.target); zuletzt = g.matches && g.matches('input, textarea, select') ? null : { e: g, x: e.clientX, y: e.clientY, t: e.timeStamp };
  }, true);

  // ── Umschalter ── gerechnet wird in Feldern (0, 1, 2 …), verschoben in Prozent. So passt es bei jeder Breite ohne Messen
  // Die Pille wandert mit translate, nicht mit transform: Sonst vergrößert ihr scale beim Greifen auch den Weg, und sie rutscht neben ihr Feld
  function umschalter(r) {
    if (r.apWahl) return; var k = [].filter.call(r.children, function (x) { return x.tagName === 'BUTTON'; }), n = k.length; if (n < 2) return;
    var pille = document.createElement('span'), bild = document.createElement('span'), ziel = -1, z = null; r.apWahl = true;
    pille.className = 'wahl-pille'; bild.className = 'wahl-bild'; pille.setAttribute('aria-hidden', 'true'); pille.appendChild(bild); r.style.setProperty('--n', n); r.classList.add('gleit');
    k.forEach(function (x) { var t = document.createElement('span'); t.className = 'wahl-teil'; t.style.cssText = x.style.cssText; [].forEach.call(x.childNodes, function (c) { t.appendChild(c.cloneNode(true)); }); bild.appendChild(t); });
    var ort = new B.Wert([[pille, function (x) { return { translate: (x * 100).toFixed(2) + '% 0' }; }], [bild, function (x) { return { transform: 'translateX(' + (-x * 100 / n).toFixed(3) + '%)' }; }]], 0, .002);
    function gewaehlt() { for (var i = 0; i < n; i++) if (k[i].classList.contains('an')) return i; return -1; }
    function hin(i, tempo) {
      if (i < 0 || i === ziel && tempo == null) return; var erste = ziel < 0, von = ort.jetzt().x; ziel = i; if (erste) r.appendChild(pille); if (erste || !r.offsetWidth) { ort.setze(i); return; }
      ort.zu(i, { art: B.ART.weich, tempo: tempo, gerade: true }); var w = Math.min(.09, .035 + Math.abs(i - von) * .03); if (!B.ruhig() && Math.abs(i - von) > .3) pille.animate({ scale: ['1 1', (1 + w).toFixed(3) + ' ' + (1 - w * .8).toFixed(3), '1 1'] }, { duration: 340, easing: 'ease-in-out' });
    }
    new MutationObserver(function () { if (!z || !z.an) hin(gewaehlt()); }).observe(r, { attributes: true, attributeFilter: ['class'], subtree: true }); hin(gewaehlt());
    r.addEventListener('pointerdown', function (e) { var b = e.target.closest('button'); if (!e.isPrimary || e.button > 0 || !b || k.indexOf(b) !== ziel) return; z = { x: e.clientX, y: e.clientY, id: e.pointerId, t: new B.Tempo() }; z.t.merke(e.timeStamp, e.clientX); pille.classList.add('gehoben'); });
    r.addEventListener('pointermove', function (e) {
      if (!z || e.pointerId !== z.id) return; var dx = e.clientX - z.x; z.t.merke(e.timeStamp, e.clientX);
      if (!z.an) { if (Math.abs(dx) < 5) return; if (Math.abs(e.clientY - z.y) > Math.abs(dx)) return los(e, true); z.an = true; z.x = e.clientX; z.von = ort.halt().x; z.b = pille.getBoundingClientRect().width; try { r.setPointerCapture(z.id); } catch (_) {} return; }
      ort.setze(B.gummi(z.von + dx / z.b - (n - 1) / 2, (n - 1) / 2, .06) + (n - 1) / 2);
    });
    function los(e, still) {
      if (!z || e.pointerId !== z.id) return; var w = z; z = null; pille.classList.remove('gehoben'); if (!w.an || still) return;
      var v = e.type === 'pointerup' ? w.t.lies(e.timeStamp) / w.b : 0, i = klemme(Math.round(ort.jetzt().x + klemme(v * .12, -.6, .6)), 0, n - 1), war = ziel; hin(i, v); if (i !== war) k[i].click();
    }
    r.addEventListener('pointerup', los); r.addEventListener('pointercancel', los);
  }
  window.apUmschalter = umschalter;
  [].forEach.call(document.querySelectorAll('.umschalter, .modi:not(.sicherheit)'), umschalter);
})();
