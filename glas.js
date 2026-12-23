// AP 2.0 Glas: Licht im Hintergrund, Leiste mit Lupe, Fenster, die aus ihrer Kachel wachsen, rollende Ziffern, Kartenstapel.
// Alles läuft über die Federn aus bewegung.js: startet dort, wo es gerade zu sehen ist, und lässt sich jederzeit umkehren.
(function () {
  'use strict';
  var B = window.apBew;
  function neu(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function klemme(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function mix(a, b, p) { return a + (b - a) * p; }

  // ── Licht ── weiche Farbkugeln, nur verschoben und skaliert (keine Unschärfe zur Laufzeit). Jede Ansicht hat ihre Anordnung, dazwischen fließt es.
  // plaetze: je Ansicht vier Kugeln [x, y, Größe] in Anteilen des Schirms
  function Licht(box, plaetze) {
    var ich = this, n = plaetze[0].length; this.box = box; this.kugeln = []; this.roll = 0; box.textContent = '';
    for (var i = 0; i < n; i++) { var k = neu('i', 'kugel k' + (i + 1)); k.appendChild(neu('i')); box.appendChild(k); this.kugeln.push(k); }
    this.finger = neu('i', 'finger'); box.appendChild(this.finger);
    this.lage = new B.Zahl(0, function (v) {
      if (!ich.b) return; var a = plaetze[klemme(Math.floor(v), 0, plaetze.length - 1)], z = plaetze[klemme(Math.floor(v) + 1, 0, plaetze.length - 1)], p = klemme(v, 0, plaetze.length - 1) - Math.floor(klemme(v, 0, plaetze.length - 1));
      ich.kugeln.forEach(function (k, i) { k.style.transform = 'translate3d(' + (mix(a[i][0], z[i][0], p) * ich.b).toFixed(1) + 'px,' + (mix(a[i][1], z[i][1], p) * ich.h - ich.roll * (.1 + i * .05)).toFixed(1) + 'px,0) scale(' + (mix(a[i][2], z[i][2], p) * ich.gross).toFixed(3) + ')'; });
    }, 'weit');
    this.fx = new B.Zahl(0, male); this.fy = new B.Zahl(0, male); this.fo = new B.Zahl(0, male, 'weit');
    function male() { if (ich.fo) { ich.finger.style.transform = 'translate3d(' + ich.fx.x.toFixed(1) + 'px,' + ich.fy.x.toFixed(1) + 'px,0) scale(' + (.7 + .3 * ich.fo.x).toFixed(3) + ')'; ich.finger.style.opacity = klemme(ich.fo.x, 0, 1).toFixed(3); } }
    if (window.ResizeObserver) new ResizeObserver(function () { ich.messen(); }).observe(box); else this.messen();   // misst nach dem Layout, statt eines zu erzwingen
  }
  Licht.prototype.messen = function () { this.b = this.box.clientWidth; this.h = this.box.clientHeight; this.gross = Math.max(1, Math.sqrt(this.b * this.h) / 590);   /* große Schirme: Kugeln wachsen mit */ this.lage.malen(this.lage.x, 0); };
  Licht.prototype.rolle = function (y) { this.roll = klemme(y, 0, 900); if (!this.lage.laeuft()) this.lage.malen(this.lage.x, 0); };
  Licht.prototype.folge = function (schirm) {   // unter dem Finger wird das Licht heller und zieht mit
    var ich = this; function ort(e, sofort) { var r = schirm.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (sofort) { ich.fx.setze(x); ich.fy.setze(y); } else { ich.fx.ziel(x); ich.fy.ziel(y); } }
    schirm.addEventListener('pointerdown', function (e) { if (!e.isPrimary) return; ort(e, ich.fo.x < .05); ich.fo.ziel(1); });
    schirm.addEventListener('pointermove', function (e) { if (ich.fo.z) ort(e); }, { passive: true });
    ['pointerup', 'pointercancel'].forEach(function (t) { addEventListener(t, function () { if (ich.fo.z) ich.fo.ziel(0); }); });
  };

  // ── Druck ── Glas gibt unter dem Finger nach und leuchtet an der Stelle
  function druck(wurzel, wahl) {
    var jetzt = null;
    function wert(e) { return e.apDruck || (e.apDruck = new B.Wert([[e, function (p) { return { scale: Math.abs(p - 1) < .0005 ? '' : p.toFixed(4) }; }]], 1, .001)); }
    wurzel.addEventListener('pointerdown', function (e) {
      var g = e.target.closest(wahl); if (!g || e.button > 0) return; var r = g.getBoundingClientRect(); jetzt = g;
      g.style.setProperty('--lx', (e.clientX - r.left).toFixed(0) + 'px'); g.style.setProperty('--ly', (e.clientY - r.top).toFixed(0) + 'px'); g.classList.add('gedrueckt'); wert(g).zu(r.width > 200 ? .975 : .95, { art: B.ART.fest });
    });
    function los() { if (!jetzt) return; var g = jetzt; jetzt = null; g.classList.remove('gedrueckt'); wert(g).zu(1, { art: B.ART.lebhaft }); }
    ['pointerup', 'pointercancel'].forEach(function (t) { addEventListener(t, los); });
  }

  // ── Leiste ── Die Lupe zeigt eine vergrößerte Kopie der Symbole. Tippen oder ziehen, sie dehnt sich mit dem Tempo.
  function leiste(nav, o) {
    var reihe = nav.querySelector('.reihe'), knoepfe = [].slice.call(reihe.querySelectorAll('button')), n = knoepfe.length, linse = neu('i', 'linse'), kopie = reihe.cloneNode(true), b = 0;
    linse.setAttribute('aria-hidden', 'true'); kopie.classList.add('kopie'); kopie.setAttribute('inert', ''); kopie.querySelectorAll('[id],[data-v]').forEach(function (e) { e.removeAttribute('id'); e.removeAttribute('data-v'); }); linse.appendChild(kopie); nav.appendChild(linse);
    var symbole = knoepfe.map(function (k) { return k.firstElementChild; }), heb = new B.Zahl(0, function () { male(platz ? platz.x : 0, platz ? platz.v : 0); }, 'tropfen'), platz = new B.Zahl(0, male, 'saftig');
    function male(x, v) {
      if (!b || !platz) return; var s = Math.min(.26, Math.abs(v) * .028), h = heb.x;
      linse.style.transform = 'translate3d(' + (x * b).toFixed(2) + 'px,0,0) scale(' + (1 + s + h * .13).toFixed(4) + ',' + (1 - s * .55 + h * .13).toFixed(4) + ')';
      kopie.style.transformOrigin = ((x + .5) * b).toFixed(2) + 'px 50%'; kopie.style.transform = 'translate3d(' + (-x * b).toFixed(2) + 'px,0,0) scale(' + (1.16 + h * .1).toFixed(3) + ')';
      symbole.forEach(function (e, i) { var d = Math.abs(i - x); e.style.opacity = klemme(d * 2.2 - .75, 0, 1).toFixed(2); });
      if (o.lage) o.lage(x);
    }
    function messen() { var w = reihe.clientWidth; if (!w) return; b = w / n; linse.style.width = b + 'px'; kopie.style.width = w + 'px'; male(platz.x, 0); }
    function zu(i, tempo) { knoepfe.forEach(function (k, j) { if (j === i) k.setAttribute('aria-current', 'page'); else k.removeAttribute('aria-current'); }); platz.ziel(i, tempo); }
    var z = null;
    nav.addEventListener('pointerdown', function (e) { if (e.button > 0 || !e.isPrimary) return; z = { x: e.clientX, id: e.pointerId, a: platz.x, an: false, t: new B.Tempo() }; z.t.merke(e.timeStamp, e.clientX); if (e.target.closest('[aria-current]')) heb.ziel(1); });
    nav.addEventListener('pointermove', function (e) {
      if (!z || e.pointerId !== z.id) return; var d = e.clientX - z.x; if (!z.an) { if (Math.abs(d) < 6) return; z.an = true; z.x += d > 0 ? 6 : -6; d = e.clientX - z.x; z.a = platz.x; heb.ziel(1); try { nav.setPointerCapture(z.id); } catch (_) {} }
      z.t.merke(e.timeStamp, e.clientX); var ziel = z.a + d / b; platz.ziel(klemme(ziel, -.12, n - .88));
    });
    function aus(e) {
      if (!z || e.pointerId !== z.id) return; var w = z; z = null; heb.ziel(0); if (!w.an) return;
      nav.addEventListener('click', stumm, true); setTimeout(function () { nav.removeEventListener('click', stumm, true); }, 60);
      var v = w.t.lies(e.timeStamp) / b, i = klemme(Math.round(platz.z + klemme(v * .05, -.3, .3)), 0, n - 1); zu(i); o.wahl(i);
    }
    function stumm(e) { e.stopPropagation(); e.preventDefault(); }
    nav.addEventListener('pointerup', aus); nav.addEventListener('pointercancel', aus);
    knoepfe.forEach(function (k, i) { k.addEventListener('click', function () { zu(i); o.wahl(i); }); });
    if (window.ResizeObserver) new ResizeObserver(messen).observe(reihe); else messen();   // nach dem Layout messen, nicht eines erzwingen
    zu(0); platz.setze(0); return { zu: zu, messen: messen };
  }

  // ── Fenster ── wächst aus seiner Kachel, folgt beim Runterziehen dem Finger und fällt in die Kachel zurück
  function Fenster(schirm, hinten) {
    var ich = this, f = neu('div', 'fenster'), altes = neu('div', 'f-alt'), inhalt = neu('div', 'f-inhalt'), dunkel = neu('div', 'f-dunkel'), deck = neu('div', 'f-deck'), q = null;
    f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.hidden = dunkel.hidden = true; altes.setAttribute('aria-hidden', 'true'); f.append(deck, altes, inhalt); schirm.append(dunkel, f);
    var p = new B.Zahl(0, male, 'saftig'), zx = new B.Zahl(0, male, 'saftig'), zy = new B.Zahl(0, male, 'saftig'); this.f = f; this.inhalt = inhalt;
    function male() {
      if (!q || !zy) return; var P = p.x, a = q.von, z = q.nach, b = Math.max(20, mix(a.b, z.b, P)), h = Math.max(20, mix(a.h, z.h, P)), k = klemme(P, 0, 1);
      f.style.width = b.toFixed(1) + 'px'; f.style.height = h.toFixed(1) + 'px'; f.style.borderRadius = mix(a.r, z.r, k).toFixed(1) + 'px';
      f.style.transform = 'translate3d(' + (mix(a.x, z.x, P) + zx.x).toFixed(1) + 'px,' + (mix(a.y, z.y, P) + zy.x).toFixed(1) + 'px,0)';
      altes.style.opacity = klemme(1 - P * 3.2, 0, 1).toFixed(3); altes.style.transform = 'scale(' + (b / a.b).toFixed(4) + ')';
      inhalt.style.opacity = klemme((P - .12) / .4, 0, 1).toFixed(3); inhalt.style.transform = 'scale(' + (b / z.b).toFixed(4) + ')';
      deck.style.opacity = klemme((P - .02) / .3, 0, 1).toFixed(3); dunkel.style.opacity = k.toFixed(3);
      hinten.forEach(function (e) { e.style.scale = P < .002 ? '' : (1 - .07 * P).toFixed(4); });
      if (q.zu && !p.laeuft() && p.x === 0) fertig();
    }
    function fertig() { var a = q; q = null; f.hidden = dunkel.hidden = true; hinten.forEach(function (e) { e.style.scale = ''; e.classList.remove('zurueck'); }); a.quelle.style.visibility = ''; if (a.nachher) a.nachher(); if (a.fokus && a.fokus.isConnected) a.fokus.focus({ preventScroll: true }); }
    this.offen = function () { return !!q && !q.zu; };
    this.auf = function (quelle, kind, o) {
      if (q) { p.setze(0); if (q) fertig(); } o = o || {};
      var s = schirm.getBoundingClientRect(), r = quelle.getBoundingClientRect(), rand = 12;
      inhalt.replaceChildren(kind); altes.replaceChildren(); var bild = quelle.cloneNode(true); bild.removeAttribute('id'); bild.setAttribute('inert', ''); bild.style.cssText = 'width:' + r.width + 'px;height:' + r.height + 'px;margin:0;scale:none;transform:none'; bild.classList.add('bild'); altes.appendChild(bild);
      f.hidden = dunkel.hidden = false; var b = Math.min(s.width - 2 * rand, 560); inhalt.style.width = b + 'px'; inhalt.style.height = 'auto'; var h = Math.min(s.height - 2 * rand - (o.oben || 0), Math.max(inhalt.scrollHeight, o.hoehe || 0)); inhalt.style.height = h + 'px';
      q = { quelle: quelle, fokus: document.activeElement, nachher: o.nachher, von: { x: r.left - s.left, y: r.top - s.top, b: r.width, h: r.height, r: parseFloat(getComputedStyle(quelle).borderTopLeftRadius) || 20 }, nach: { x: (s.width - b) / 2, y: s.height - h - rand - (o.unten || 0), b: b, h: h, r: 38 } };
      hinten.forEach(function (e) { e.setAttribute('inert', ''); e.classList.add('zurueck'); }); quelle.style.visibility = 'hidden'; zx.setze(0); zy.setze(0); p.setze(0); p.ziel(1); f.setAttribute('aria-label', o.name || ''); var erster = inhalt.querySelector('[data-fokus]'); if (erster) erster.focus({ preventScroll: true });
    };
    this.zu = function (vy, vx) { if (!q || q.zu) return; q.zu = true; hinten.forEach(function (e) { e.removeAttribute('inert'); }); zx.ziel(0, vx || 0); zy.ziel(0, vy ? Math.min(vy, 900) : 0); p.ziel(0); if (!p.laeuft()) male(); };
    this.messen = function () { if (q) { p.setze(0); if (q) fertig(); } };
    dunkel.addEventListener('click', function () { ich.zu(); }); addEventListener('keydown', function (e) { if (e.key === 'Escape' && ich.offen()) ich.zu(); });
    var g = null;
    f.addEventListener('pointerdown', function (e) { if (!ich.offen() || e.button > 0 || !e.isPrimary || e.target.closest('button, input, [data-rollt]')) return; g = { x: e.clientX, y: e.clientY, id: e.pointerId, t: new B.Tempo(), tx: new B.Tempo() }; f.setPointerCapture(e.pointerId); });
    f.addEventListener('pointermove', function (e) { if (!g || e.pointerId !== g.id) return; var dx = e.clientX - g.x, dy = e.clientY - g.y; g.t.merke(e.timeStamp, e.clientY); g.tx.merke(e.timeStamp, e.clientX); zx.setze(dy > 0 ? dx * .55 : B.gummi(dx, 0, 30)); zy.setze(dy > 0 ? dy * .82 : B.gummi(dy, 0, 40)); p.setze(1 - klemme(dy / 1100, 0, .34)); });
    function los(e) { if (!g || e.pointerId !== g.id) return; var w = g; g = null; if (!ich.offen()) return; var v = w.t.lies(e.timeStamp); if (e.type === 'pointerup' && B.wohin(e.clientY - w.y, v, 110, 16) > 0) ich.zu(v, w.tx.lies(e.timeStamp) * .5); else { zx.ziel(0); zy.ziel(0, v * .5); p.ziel(1); } }
    f.addEventListener('pointerup', los); f.addEventListener('pointercancel', los);
  }

  // ── Rollende Ziffern ── jede Stelle ist eine Walze mit eigener Feder, die letzte ist die schnellste
  function rolle(e, text) {
    text = String(text); e.setAttribute('aria-label', text); var m = e.apRolle;
    if (!m || m.muster !== text.replace(/\d/g, '0')) {
      e.classList.add('rolle'); e.textContent = ''; m = e.apRolle = { muster: text.replace(/\d/g, '0'), w: [] };
      [].slice.call(text).forEach(function (c, i) {
        var s = neu('span', /\d/.test(c) ? 'walze' : 'fest'); s.setAttribute('aria-hidden', 'true'); e.appendChild(s); if (!/\d/.test(c)) { s.textContent = c; m.w.push(null); return; }
        var band = neu('span', 'band'); for (var z = 0; z < 10; z++) band.appendChild(neu('span', null, z)); s.append(band, neu('span', 'platz', '0'));
        var w = new B.Zahl(+c, function (x) { band.style.transform = 'translate3d(0,' + (-x * 10).toFixed(3) + '%,0)'; }, 'saftig'); w.k = 95 + i * 32; w.d = 13 + i * 2.2; m.w.push(w);
      }); return;
    }
    [].slice.call(text).forEach(function (c, i) { if (m.w[i]) m.w[i].ziel(+c); });
  }

  // ── Kartenstapel ── wischen legt die oberste nach hinten, tippen öffnet sie
  function stapel(box, karten, tippen) {
    var folge = karten.map(function (k, i) {
      var t = { e: k, tiefe: null, x: null, weg: false };
      function male() { if (!t.x || !t.tiefe) return; var d = t.tiefe.x, x = t.x.x; k.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + (-d * 38 + Math.abs(x) * .05).toFixed(1) + 'px,0) rotate(' + (x * .045).toFixed(2) + 'deg) scale(' + (1 - d * .055).toFixed(4) + ')'; k.style.opacity = klemme(3.6 - d, 0, 1).toFixed(3); k.style.setProperty('--tief', klemme(d, 0, 4).toFixed(2)); }
      t.tiefe = new B.Zahl(i, male, 'saftig'); t.x = new B.Zahl(0, male, 'saftig'); return t;
    });
    function ordne() { folge.forEach(function (t, i) { t.e.style.zIndex = 20 - i; t.e.inert = i > 0; t.tiefe.ziel(i); }); }
    folge.forEach(function (t) {
      var z = null; box.appendChild(t.e);
      t.e.addEventListener('pointerdown', function (e) { if (e.button > 0 || !e.isPrimary || folge[0] !== t) return; z = { x: e.clientX, y: e.clientY, id: e.pointerId, a: t.x.x, weg: 0, t: new B.Tempo() }; });
      t.e.addEventListener('pointermove', function (e) { if (!z || e.pointerId !== z.id) return; var d = e.clientX - z.x; if (!z.weg) { if (Math.abs(d) < 7) return; z.weg = 1; try { t.e.setPointerCapture(z.id); } catch (_) {} } z.t.merke(e.timeStamp, e.clientX); t.x.setze(z.a + d); if (folge[1]) folge[1].tiefe.ziel(1 - klemme(Math.abs(d) / 260, 0, .7)); });
      function los(e) {
        if (!z || e.pointerId !== z.id) return; var w = z; z = null; if (!w.weg) { if (e.type === 'pointerup') tippen(t.e); return; }
        var v = w.t.lies(e.timeStamp), r = e.type === 'pointerup' ? B.wohin(t.x.x, v, 84, 20) : 0; if (!r) { t.x.ziel(0, v); ordne(); return; } naechste(r, v);
      }
      t.e.addEventListener('pointerup', los); t.e.addEventListener('pointercancel', los);
      t.e.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tippen(t.e); } if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { naechste(e.key === 'ArrowRight' ? 1 : -1, 0); folge[0].e.focus({ preventScroll: true }); } });
    });
    function naechste(r, v) {   // fliegt hinaus und taucht hinten wieder auf
      var t = folge.shift(); folge.push(t); t.x.ziel(r * box.clientWidth * 1.25, v); folge.slice(0, -1).forEach(function (x, i) { x.e.style.zIndex = 20 - i; x.e.inert = i > 0; x.tiefe.ziel(i); });
      setTimeout(function () { t.e.style.zIndex = 1; t.e.inert = folge[0] !== t; t.tiefe.setze(folge.length + .6); t.x.setze(0); t.tiefe.ziel(folge.indexOf(t)); }, B.ruhig() ? 0 : 230);
    }
    ordne(); folge.forEach(function (t, i) { t.tiefe.setze(i); });
    return { auftritt: function () { folge.forEach(function (t, i) { t.tiefe.setze(i + 1.6 + i * .5); t.tiefe.ziel(i); }); } };
  }

  // ── Auftritt ── Glas steigt gestaffelt auf, ein Lichtstreif läuft einmal darüber
  function auftritt(liste, richtung) {
    if (B.ruhig()) return;
    liste.forEach(function (e) { e.classList.remove('streif'); }); if (liste[0]) void liste[0].offsetWidth;   // einmal für alle, damit der Lichtstreif neu beginnt
    liste.forEach(function (e, i) {
      var w = e.apAuf || (e.apAuf = new B.Wert([[e, function (p) { return { translate: p > .999 && p < 1.001 ? '' : ((1 - p) * (e.apVon || 0)).toFixed(1) + 'px ' + ((1 - p) * (e.apVon ? 0 : 46)).toFixed(1) + 'px', opacity: p > .999 ? '' : String(klemme(p * 1.6, 0, 1)) }; }]], 1, .002));
      e.apVon = (richtung || 0) * 70; w.zu(1, { von: 0, tempo: 0, art: { dauer: .5, daempf: .74 }, warte: i * 45 }); e.classList.add('streif'); e.style.setProperty('--w', 140 + i * 70 + 'ms');
    });
  }

  window.apGlas = { Licht: Licht, druck: druck, leiste: leiste, Fenster: Fenster, rolle: rolle, stapel: stapel, auftritt: auftritt, neu: neu, klemme: klemme };
})();
