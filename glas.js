// AP 2.0 Glas: Licht im Hintergrund, Leiste mit Lupe, Fenster, die aus ihrer Kachel wachsen, rollende Ziffern, Kartenstapel.
// Alles läuft über die Federn aus bewegung.js: startet dort, wo es gerade zu sehen ist, und lässt sich jederzeit umkehren.
(function () {
  'use strict';
  var B = window.apBew;
  function neu(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function klemme(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function mix(a, b, p) { return a + (b - a) * p; }

  // ── Licht ── Ein Leitlicht steht hinter dem, was gerade zählt, ein leises Gegenlicht hält die Tiefe. Beide werden nur verschoben und skaliert.
  // orte: je Ansicht [Leitlicht, Gegenlicht] als [x, y, Größe] in Anteilen des Schirms. Zwischen den Ansichten fließt es mit der Lupe,
  // innerhalb einer Ansicht zieht es mit ort() um, etwa zum nächsten Termin.
  function Licht(box, orte) {
    var ich = this, letzte = orte.length - 1; this.box = box; this.roll = 0;
    this.kugeln = [1, 2].map(function (i) { var k = box.querySelector('.k' + i); if (k) return k; k = neu('i', 'kugel k' + i); k.appendChild(neu('i')); box.insertBefore(k, box.firstChild); return k; });   // das Gegenlicht liegt unter dem Leitlicht. Auf der Startseite stehen beide schon im HTML
    this.finger = neu('i', 'finger'); this.wellen = [neu('i', 'welle'), neu('i', 'welle')]; this.finger.style.opacity = 0; box.append(this.finger, this.wellen[0], this.wellen[1]);
    function zeichne() {
      if (!ich.b || !ich.leit) return; var v = klemme(ich.lage.x, 0, letzte), i = Math.floor(v), n = Math.min(letzte, i + 1), p = v - i;
      ich.kugeln.forEach(function (k, j) {
        var a = j ? orte[i][1] : ich.stelle(i), z = j ? orte[n][1] : ich.stelle(n);
        if (k.style.left) k.style.left = k.style.top = '';   // stand bis eben in Prozent da (index.html)
        k.style.transform = 'translate3d(' + (mix(a[0], z[0], p) * ich.b).toFixed(1) + 'px,' + (mix(a[1], z[1], p) * ich.h - ich.roll * (j ? .22 : .12)).toFixed(1) + 'px,0) scale(' + (mix(a[2], z[2], p) * ich.gross).toFixed(3) + ')';
      });
    }
    this.zeichne = zeichne; this.lage = new B.Zahl(0, function () { if (ich.lage) zeichne(); }, 'weit');
    this.leit = orte.map(function (o) { return { x: new B.Zahl(o[0][0], zeichne, 'weit'), y: new B.Zahl(o[0][1], zeichne, 'weit'), g: o[0][2] }; });
    this.fx = new B.Zahl(0, male); this.fy = new B.Zahl(0, male); this.fo = new B.Zahl(0, male, 'weit');
    function male() { if (ich.fo) { ich.finger.style.transform = 'translate3d(' + ich.fx.x.toFixed(1) + 'px,' + ich.fy.x.toFixed(1) + 'px,0) scale(' + (.7 + .3 * ich.fo.x).toFixed(3) + ')'; ich.finger.style.opacity = klemme(ich.fo.x, 0, 1).toFixed(3); } }
    this.atem = []; if (!B.ruhig()) this.atmen();
    if (window.ResizeObserver) new ResizeObserver(function () { ich.messen(); }).observe(box); else this.messen();   // misst nach dem Layout, statt eines zu erzwingen
  }
  Licht.prototype.stelle = function (i) { var l = this.leit[i]; return [l.x.x, l.y.x, l.g]; };
  Licht.prototype.messen = function () { this.b = this.box.clientWidth; this.h = this.box.clientHeight; this.gross = Math.max(1, Math.sqrt(this.b * this.h) / 590);   /* große Schirme: das Licht wächst mit */ this.zeichne(); };
  Licht.prototype.rolle = function (y) { this.roll = klemme(y, 0, 900); if (!this.lage.laeuft()) this.zeichne(); };
  Licht.prototype.ort = function (i, x, y) { var l = this.leit[i], da = Math.abs(this.lage.x - i) < .6 && this.b; if (da) { l.x.ziel(x); l.y.ziel(y); this.wach(); } else { l.x.setze(x); l.y.setze(y); } };
  // Das Licht atmet, solange man AP benutzt, und kommt danach zur Ruhe. Im Leerlauf wird nichts neu gerechnet.
  Licht.prototype.atmen = function () {
    var ich = this; this.atem = this.kugeln.map(function (k, i) { var a = k.firstChild.animate([{ transform: 'translate3d(-14px,-12px,0) scale(1,.95)' }, { transform: 'translate3d(20px,16px,0) scale(1.07,1.02)' }], { duration: 9000 + i * 3500, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' }); a.pause(); return a; });
    this.zug = new B.Zahl(0, function (v) { ich.atem.forEach(function (a) { if (v < .02) a.pause(); else { a.playbackRate = v; if (a.playState !== 'running') a.play(); } }); }, 'weit');
    document.addEventListener('pointerdown', function () { ich.wach(); }, { passive: true }); document.addEventListener('visibilitychange', function () { if (document.hidden) ich.zug.setze(0); else ich.wach(); }); this.wach();
  };
  Licht.prototype.wach = function () { var ich = this; if (!this.zug || document.hidden) return; clearTimeout(this.uhr); this.uhr = setTimeout(function () { ich.zug.ziel(0); }, 7000); if (this.zug.z < 1) this.zug.ziel(1); };
  // Antwort des Lichts: Unter dem Glas läuft einmal eine Welle los, dort wo etwas bestätigt wurde
  Licht.prototype.welle = function (x, y, kraft) {
    if (B.ruhig() || document.hidden) return; var w = this.wellen[0], k = kraft || 1; this.wellen.push(this.wellen.shift()); var ort = 'translate3d(' + x.toFixed(0) + 'px,' + y.toFixed(0) + 'px,0) ';
    if (w.apWelle) w.apWelle.cancel(); w.apWelle = w.animate([{ transform: ort + 'scale(.12)', opacity: 0 }, { transform: ort + 'scale(' + (.42 * k) + ')', opacity: .62 * Math.min(1, k), offset: .22 }, { transform: ort + 'scale(' + (1.25 * k) + ')', opacity: 0 }], { duration: 620 + 260 * k, easing: 'cubic-bezier(.2,.7,.3,1)' });
  };
  Licht.prototype.folge = function (schirm) {   // unter dem Finger wird das Licht heller und zieht mit
    var ich = this; function ort(e, sofort) { var r = schirm.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (sofort) { ich.fx.setze(x); ich.fy.setze(y); } else { ich.fx.ziel(x); ich.fy.ziel(y); } }
    schirm.addEventListener('pointerdown', function (e) { if (!e.isPrimary) return; ort(e, ich.fo.x < .05); ich.fo.ziel(1); });
    schirm.addEventListener('pointermove', function (e) { if (ich.fo.z) ort(e); }, { passive: true });
    ['pointerup', 'pointercancel'].forEach(function (t) { addEventListener(t, function () { if (ich.fo.z) ich.fo.ziel(0); }); });
  };

  // ── Leiste ── Die Lupe zeigt eine vergrößerte Kopie der Symbole. Tippen oder ziehen, sie dehnt sich mit dem Tempo.
  function leiste(nav, o) {
    var reihe = nav.querySelector('.reihe'), knoepfe = [].slice.call(reihe.querySelectorAll('button')), n = knoepfe.length, linse = neu('i', 'linse'), kopie = reihe.cloneNode(true), b = 0;
    linse.setAttribute('aria-hidden', 'true'); kopie.classList.add('kopie'); kopie.setAttribute('inert', ''); kopie.querySelectorAll('[id],[data-v]').forEach(function (e) { e.removeAttribute('id'); e.removeAttribute('data-v'); }); linse.appendChild(kopie); nav.appendChild(linse); nav.removeAttribute('data-still');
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

  // ── Rollende Ziffern ── jede Stelle ist eine Walze mit eigener Feder. Die Ziffern stehen in ihrer natürlichen Breite,
  // darum rückt die Zeile beim Wechsel mit („11:30“ ist schmaler als „08:00“). Bewegt wird nur, nichts wird neu umbrochen.
  // Solange sich nichts dreht, steht dort schlichter Text, genauso gesetzt: Walzen sind große Flächen im Grafikspeicher und kosten beim Start Zeit.
  var MASS = {}, ZIFFERN = '0123456789:', ENG = -.045;
  function lupe(e) { return B.lupe ? B.lupe(e) : 1; }
  function mass(e) {   // Breite jeder Ziffer in em, einmal je Schrift gemessen. Verglichen mit einer Strecke von 10 em, so stört weder Lupe noch laufende Bewegung
    var art = e.className.replace(/\b(rolle|ruht)\b/g, ' ').trim().split(/\s+/)[0] || e.tagName; if (MASS[art]) return MASS[art];   // eine Klasse, eine Schrift
    var kiste = neu('span'), w = {}, l = ZIFFERN.split('').map(function (z) { var p = neu('span', null, z + z + z + z); p.style.cssText = 'position:absolute;top:0'; kiste.appendChild(p); return p; }), strecke = neu('span');
    function breit(x) { return x.getBoundingClientRect().width; }
    strecke.style.cssText = 'position:absolute;width:10em;height:1px'; kiste.appendChild(strecke); kiste.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;letter-spacing:0;font-variant-numeric:proportional-nums'; e.appendChild(kiste);
    var em = breit(strecke) / 10; if (em) l.forEach(function (p, i) { w[ZIFFERN[i]] = breit(p) / 4 / em; }); kiste.remove(); return em ? MASS[art] = w : null;
  }
  function muster(t) { return t.replace(/\d/g, '0'); }
  function stellen(e, text, M) { var x = 0, l = [].slice.call(text).map(function (c) { var hier = x; x += (M[c] || .6) + ENG; return hier; }); e.style.width = (x - ENG).toFixed(3) + 'em'; return l; }
  function schlicht(e, text) { e.apRolle = null; e.style.width = ''; e.classList.add('rolle', 'ruht'); e.textContent = ''; text.split(/(\D)/).forEach(function (t) { if (t) e.appendChild(/\D/.test(t) ? neu('span', null, t) : document.createTextNode(t)); }); }
  function walzen(e, text, M) {   // aus dem ruhenden Text werden Walzen, an derselben Stelle
    var m = { muster: muster(text), w: [], x: [] }, xs = stellen(e, text, M); e.classList.remove('ruht'); e.textContent = '';
    [].slice.call(text).forEach(function (c, i) {
      var ziffer = /\d/.test(c), s = neu('span', ziffer ? 'walze' : 'fest'), ort; s.setAttribute('aria-hidden', 'true'); e.appendChild(s); if (!i) m.erste = s;
      ort = new B.Zahl(xs[i], function (x) { s.style.transform = 'translate3d(' + x.toFixed(4) + 'em,0,0)'; }, 'saftig'); ort.genau = .0012; m.x.push(ort); if (!ziffer) { s.textContent = c; m.w.push(null); return; }
      var band = neu('span', 'band'); for (var z = 0; z < 10; z++) band.appendChild(neu('span', null, z)); s.appendChild(band);
      var w = new B.Zahl(+c, function (x) { band.style.transform = 'translate3d(0,' + (-x * 10).toFixed(3) + '%,0)'; }, 'saftig'); w.k = 95 + i * 32; w.d = 13 + i * 2.2; m.w.push(w);
    }); return e.apRolle = m;
  }
  function ruhe(e) {   // steht alles still, werden aus den Walzen wieder schlichte Ziffern
    clearTimeout(e.apRuhe); e.apRuhe = setTimeout(function () { var m = e.apRolle; if (!m) return; if (m.w.concat(m.x).some(function (f) { return f && f.laeuft(); })) ruhe(e); else schlicht(e, e.apZahl); }, 900);
  }
  function rolle(e, text) {
    text = String(text); var war = e.apZahl, m = e.apRolle, M; if (e.getAttribute('aria-label') !== text) e.setAttribute('aria-label', text);
    if (m ? m.erste.parentNode !== e : !e.classList.contains('ruht')) war = m = e.apRolle = null;   // jemand hat inzwischen etwas anderes hineingeschrieben
    if (war === text) return; e.apZahl = text; if (!war || muster(war) !== muster(text) || !(M = mass(e))) return schlicht(e, text);
    m = m || walzen(e, war, M); var xs = stellen(e, text, M); [].slice.call(text).forEach(function (c, i) { if (m.w[i]) m.w[i].ziel(+c); m.x[i].ziel(xs[i]); }); ruhe(e);
  }
  function wort(e, text) { clearTimeout(e.apRuhe); e.apRolle = e.apZahl = null; e.classList.remove('rolle', 'ruht'); e.style.width = ''; e.textContent = text; }   // dasselbe Feld, diesmal ohne Ziffernrolle („Ganztägig“)

  // ── Tageslinie ── Die Handschrift von AP: Eine feine Linie ist der Tag, jeder Termin ein Punkt in seiner Farbe, genau an seiner Uhrzeit. Der Lichtpunkt aus „AP.“ steht bei jetzt.
  // Liegt das Licht auf einem Termin, öffnet sich dessen Punkt zum Ring. zeige({ tag: 0 Uhr des Tages, termine: [{ id, start, ende, farbe }], aktiv: id, neu: id, jetzt: Date oder null })
  function tageslinie(klasse) {
    var e = neu('span', 'linie' + (klasse ? ' ' + klasse : '')), punkt = neu('i', 'l-punkt'), teile = {}, orte = {}, tag = null, von = 6, weite = 18, stelle = -1, fest = false, geliehen = false, halt = null, lang = null; e.setAttribute('aria-hidden', 'true'); e.append(neu('i', 'l-spur'), punkt);
    function stunde(d) { d = new Date(d); return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - tag) / 864e5) * 24 + d.getHours() + d.getMinutes() / 60; }   // nach der Uhr, auch wenn der Tag bei der Zeitumstellung 23 oder 25 Stunden hat
    function farbe(x, f) { if (f) x.style.setProperty('--kat', f); else x.style.removeProperty('--kat'); }
    function zeige(o) {
      tag = new Date(+o.tag); var j = o.jetzt ? stunde(o.jetzt) : -1, da = {}, neuer = 0, zugleich = [], l = o.termine.map(function (t) { return { id: String(t.id), a: stunde(t.start), z: stunde(t.ende > t.start ? t.ende : +t.start + 36e5), f: t.farbe, flex: t.flex }; }).filter(function (t) { return t.z > 0 && t.a < 24; }).sort(function (x, y) { return x.a - y.a; });
      if (!fest) { von = Math.min.apply(null, [6, j < 0 ? 6 : Math.floor(j)].concat(l.map(function (t) { return t.a < 0 ? 6 : Math.floor(t.a); }))); weite = 24 - von; }   // solange jemand zieht, bleibt der Maßstab stehen
      l.forEach(function (t) { var g = zugleich[zugleich.length - 1]; if (g && t.a - g[0].a < .2) g.push(t); else zugleich.push([t]); });
      zugleich.forEach(function (g) { g.forEach(function (t, i) {   // Was zugleich beginnt, steht übereinander und nie daneben, denn die Stelle ist die Uhrzeit
        var x = teile[t.id] || (teile[t.id] = e.insertBefore(neu('i', 'l-teil'), punkt)), wo = klemme((t.a - von) / weite, 0, 1); da[t.id] = 1; orte[t.id] = { x: wo, allein: g.length === 1 }; farbe(x, t.f); if (t.id === String(o.neu)) { neuer = 1; lang = lang || e.insertBefore(neu('i', 'l-lang'), e.firstChild.nextSibling); farbe(lang, t.f); lang.style.left = (wo * 100).toFixed(2) + '%'; lang.style.width = ((klemme((t.z - von) / weite, 0, 1) - wo) * 100).toFixed(2) + '%'; }
        x.style.left = (wo * 100).toFixed(2) + '%'; x.style.setProperty('--x', wo.toFixed(3)); x.style.translate = g.length > 1 ? '0 ' + ((i - (g.length - 1) / 2) * Math.min(8, 16 / (g.length - 1))).toFixed(1) + 'px' : '';
        x.className = 'l-teil' + (t.flex ? ' flex' : '') + (t.id === String(o.aktiv) ? ' an' : '') + (t.id === String(o.neu) ? ' neu' : '') + (j >= 0 && t.z <= j ? ' vorbei' : '') + (trifft(t.id, t.a, j) ? ' trifft' : '');
      }); });
      if (!neuer && lang) { lang.remove(); lang = null; }
      Object.keys(teile).forEach(function (id) { if (!da[id]) { teile[id].remove(); delete teile[id]; delete orte[id]; } });
      stelle = j < 0 || j > 24 ? -1 : klemme((j - von) / weite, 0, 1); punkt.hidden = stelle < 0 && !geliehen; if (stelle >= 0) punkt.style.left = (stelle * 100).toFixed(2) + '%';
    }
    function trifft(id, a, j) { return orte[id].allein && (fest ? id === halt : j >= 0 && Math.abs(j - a) < .05); }   // das Licht liegt auf diesem Termin: jetzt ist es so weit, oder der Finger hat es hingezogen
    function halte(id) { id = id == null ? null : String(id); if (id === halt) return; [halt, halt = id].forEach(function (x, i) { if (x !== null && teile[x] && orte[x].allein) teile[x].classList.toggle('trifft', !!i); }); }
    // Unter dem Finger leuchtet genau das Stück Tag, von dem die Anzeige spricht: ein Termin in seiner Farbe, freie Zeit ganz ruhig. Ohne Angaben ist es weg
    var stueck = null;
    function spanne(a, z, f, frei) {
      if (!a) { if (stueck) stueck.remove(); stueck = null; return; }
      var l = klemme((stunde(a) - von) / weite, 0, 1), r = klemme((stunde(z) - von) / weite, 0, 1), ort = l.toFixed(4) + ' ' + r.toFixed(4); if (stueck && stueck.apOrt === ort) return;
      if (!stueck) stueck = e.insertBefore(neu('i'), e.firstChild.nextSibling); stueck.apOrt = ort; stueck.className = 'l-spanne' + (frei ? ' luft' : ''); farbe(stueck, f);
      stueck.style.left = (l * 100).toFixed(2) + '%'; stueck.style.width = ((r - l) * 100).toFixed(2) + '%'; B.spiel(stueck, [{ opacity: 0 }, { opacity: 1 }], 200);
    }
    // Durch den Tag ziehen: quer auf der Linie ist die Uhrzeit, senkrecht rollt die Seite wie immer. Ein Tipp springt hin.
    // o = { darf(zeit), anfang(zeit), bei(zeit, minuten, nah, genau), ende(zeit oder null, minuten): true lässt den Lichtpunkt dort stehen,
    //       bei: gibt die Nummer des Termins zurück, auf dem die Anzeige steht. Das Licht rastet dort ein, dann passt es genau zur Uhrzeit. zeit ist auf Viertelstunden gerundet, genau ist die Stelle des Fingers, nah: so viele Millisekunden daneben gelten noch
    //       punkt: false: er bleibt bei jetzt, tipp: false: nur ziehen zählt, ein Tipp ändert nichts }
    function ziehbar(zone, o) {
      var s = null, bild = 0, marke = neu('i', 'l-marke'), px = new B.Zahl(0, function (x) { punkt.style.translate = x ? x.toFixed(1) + 'px 0' : ''; }, 'fest');   // translate, nicht transform: sonst vergrößert der Griff (scale) auch den Weg, und das Licht läuft dem Finger davon
      if (o.punkt !== false) e.insertBefore(marke, punkt);
      function anteil(x) { return klemme((x - s.r.left) / s.r.width, 0, 1); }
      function zeit(x) { return new Date(tag.getFullYear(), tag.getMonth(), tag.getDate(), 0, Math.min(Math.round((von + anteil(x) * weite) * 4) * 15, 1425)); }
      function genau(x) { return new Date(tag.getFullYear(), tag.getMonth(), tag.getDate(), 0, 0, (von + anteil(x) * weite) * 3600); }
      function minuten(x) { return Math.round((x - s.x) / s.r.width * weite * 60); }
      function folge(x) { if (o.punkt === false) return; var w = s.r.width / lupe(e), z = ((halt !== null && orte[halt] ? orte[halt].x : anteil(x)) - Math.max(0, stelle)) * w; if (punkt.hidden) { geliehen = true; punkt.hidden = false; punkt.style.left = 0; px.setze(z); } else px.ziel(z); }
      function fass() { s.an = true; s.r = e.getBoundingClientRect(); fest = true; marke.hidden = stelle < 0; marke.style.left = punkt.style.left; e.classList.add('zieht'); try { zone.setPointerCapture(s.id); } catch (_) {} o.anfang(zeit(s.x), !!s.vor); }
      function male() { bild = 0; if (!s || !s.an) return; halte(o.bei(zeit(s.nun), minuten(s.nun), (s.tipp ? 15 : 6) / s.r.width * weite * 36e5, genau(s.nun))); folge(s.nun); }   // ein Tipp trifft ungenauer als ein Finger, der liegen bleibt
      function heim() { if (o.punkt === false) return; geliehen = false; if (stelle < 0) { punkt.hidden = true; px.setze(0); } else px.ziel(0); }
      // Die Geste einmal selbst vormachen: Das Licht geht zu einer Uhrzeit und wieder heim, die Anzeige läuft mit. Ein Finger übernimmt sofort
      var vor = null;
      function vorbei() { if (!vor) return; var v = vor; vor = null; cancelAnimationFrame(v.bild); o.ende(null, 0); s = null; fest = false; halte(null); spanne(); e.classList.remove('zieht'); heim(); v.fertig(); }
      function vormachen(zu, fertig) {
        var r = e.getBoundingClientRect(), beginn = 0, a, z; if (s || vor || !tag || !r.width) return false;
        a = r.left + Math.max(0, stelle) * r.width; z = r.left + klemme((stunde(zu) - von) / weite, 0, 1) * r.width; s = { x: a, nun: a, id: -1, vor: true }; vor = { bild: 0, fertig: fertig }; fass();
        function weich(p) { p = klemme(p, 0, 1); return p * p * (3 - 2 * p); }
        vor.bild = requestAnimationFrame(function lauf(t) { if (!vor) return; beginn = beginn || t; var m = t - beginn; s.nun = a + (z - a) * (m < 2700 ? weich(m / 1400) : 1 - weich((m - 2700) / 1000)); male(); if (m > 3700) vorbei(); else vor.bild = requestAnimationFrame(lauf); }); return true;
      }
      zone.addEventListener('pointerdown', function (a) { if (a.button > 0 || !a.isPrimary || !tag) return; vorbei(); s = { r: e.getBoundingClientRect() }; if (!o.darf(zeit(a.clientX))) { s = null; return; } s = { x: a.clientX, y: a.clientY, nun: a.clientX, id: a.pointerId, an: false, seit: a.timeStamp }; });
      zone.addEventListener('pointermove', function (a) {
        if (!s || a.pointerId !== s.id) return; var x = a.clientX - s.x, y = a.clientY - s.y;
        if (!s.an) { if (Math.hypot(x, y) < 5) return; if (Math.abs(y) > Math.abs(x)) { s = null; return; } fass(); }
        s.nun = a.clientX; if (!bild) bild = requestAnimationFrame(male);
      });
      function aus(a) {
        if (!s || a.pointerId !== s.id) return; var bleibt = false; cancelAnimationFrame(bild); bild = 0;
        if (a.type === 'pointerup') { if (!s.an) { if (o.tipp === false || a.timeStamp - s.seit > 700) { s = null; return; } fass(); s.tipp = true; } s.nun = a.clientX; male(); bleibt = o.ende(zeit(s.nun), minuten(s.nun)); } else if (s.an) o.ende(null, 0);
        s = null; fest = false; halte(null); spanne(); e.classList.remove('zieht'); if (!bleibt) heim();
      }
      zone.addEventListener('pointerup', aus); zone.addEventListener('pointercancel', aus);
      return { heim: heim, vormachen: vormachen, vorbei: vorbei };
    }
    return { e: e, zeige: zeige, ziehbar: ziehbar, spanne: spanne };
  }
  // Fortschritt ── ein Strich je Eintrag, der Lichtpunkt steht vor dem nächsten offenen
  function zaehllinie() {
    var e = neu('span', 'linie zaehl'), spur = neu('i', 'l-spur'), voll = neu('i', 'l-voll'), lauf = neu('i', 'l-lauf'), letzte = null; e.setAttribute('aria-hidden', 'true'); lauf.appendChild(neu('i', 'l-punkt')); e.append(spur, voll, lauf);
    var x = new B.Zahl(0, function (v) { v = klemme(v, 0, 1); voll.style.clipPath = 'inset(-4px ' + ((1 - v) * 100).toFixed(2) + '% -4px 0)'; lauf.style.transform = 'translateX(' + (v * 100).toFixed(2) + '%)'; }, 'gross');
    return { e: e, zeige: function (fertig, alle) {
      var v = alle ? fertig / alle : 0; e.hidden = !alle; e.style.setProperty('--n', alle > 30 || !alle ? 1 : alle); e.classList.toggle('voll', alle > 0 && v === 1);
      if (letzte === null || !e.offsetParent) x.setze(v); else if (v !== letzte) x.ziel(v); letzte = v;
    } };
  }
  function tagesbild(tag, liste, klasse) {   // fertige Linie für eine Karte. Ohne Termin mit Uhrzeit gibt es keine
    var l = liste.filter(function (t) { return !t.ganz; }).map(function (t) { return { id: t.id, start: new Date(t.start), ende: new Date(t.ende || t.start), farbe: katFarbe(t) }; }), jetzt = new Date(), x; if (!l.length) return null;
    x = tageslinie(klasse); x.zeige({ tag: tag, termine: l, jetzt: jetzt.toDateString() === new Date(tag).toDateString() ? jetzt : null }); return x.e;
  }

  // ── Kartenstapel ── wischen legt die oberste nach hinten, tippen öffnet sie
  function stapel(box, karten, tippen) {
    var folge = karten.map(function (k, i) {
      var t = { e: k, tiefe: null, x: null, weg: false };
      function male() { if (!t.x || !t.tiefe) return; var d = t.tiefe.x, x = t.x.x; k.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + (-d * 38 + Math.abs(x) * .05).toFixed(1) + 'px,0) rotate(' + (x * .045).toFixed(2) + 'deg) scale(' + (1 - d * .055).toFixed(4) + ')'; k.style.opacity = klemme(3.6 - d, 0, 1).toFixed(3); }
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
  function auftritt(liste, richtung, hoch, hell) {
    if (B.ruhig()) return;
    var nochmal = liste.filter(function (e) { return e.classList.contains('streif'); }); if (nochmal.length) { nochmal.forEach(function (e) { e.classList.remove('streif'); }); void liste[0].offsetWidth; }   // einmal für alle, damit der Lichtstreif neu beginnt
    liste.forEach(function (e, i) {
      var w = e.apAuf || (e.apAuf = new B.Wert([[e, function (p) { return { translate: p > .999 && p < 1.001 ? '' : ((1 - p) * (e.apVon || 0)).toFixed(1) + 'px ' + ((1 - p) * (e.apVon ? 0 : e.apHoch)).toFixed(1) + 'px', opacity: p > .999 ? '' : String(klemme(e.apHell + p * 1.6, 0, 1)) }; }]], 1, .002));
      e.apVon = (richtung || 0) * 70; e.apHoch = hoch || 46; e.apHell = i ? 0 : hell || 0; w.zu(1, { von: 0, tempo: 0, art: { dauer: .5, daempf: .74 }, warte: i * 28 }); e.classList.add('streif'); e.style.setProperty('--w', 120 + i * 55 + 'ms');
    });
  }

  // ── Abgang ── Was geht, gleitet kurz in seiner Richtung weiter und wird dabei leise, statt im selben Bild weg zu sein. Das Neue ist trotzdem sofort da und bedienbar
  function abgang(alte, wechsel, ziel) {
    [].forEach.call(document.querySelectorAll('.geht-ab'), function (e) { if (e.apFort) e.apFort(); });   // wer schnell weiterwechselt, wartet auf nichts
    if (B.ruhig() || document.hidden) { wechsel(); return; }
    var l = alte.filter(function (e) { return e && e.offsetWidth; }).map(function (e) { return { e: e, x: e.offsetLeft, y: e.offsetTop, b: e.offsetWidth, h: e.offsetHeight, roll: e.parentNode.scrollTop, art: getComputedStyle(e).display }; });
    wechsel();
    l.forEach(function (o) {
      var e = o.e, s = e.style, namen = ['--f-art', '--f-x', '--f-y', '--f-b', '--f-h']; if (e.offsetWidth) return;   // ist noch da
      [o.art, o.x + 'px', o.y + e.parentNode.scrollTop - o.roll + 'px', o.b + 'px', o.h + 'px'].forEach(function (w, i) { s.setProperty(namen[i], w); }); e.classList.add('geht-ab');
      var a = e.animate([{ opacity: 1 }, Object.assign({ opacity: 0 }, ziel)], { duration: 140, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' });
      var z, fort = e.apFort = function () { if (e.apFort !== fort) return; e.apFort = null; clearTimeout(z); e.classList.remove('geht-ab'); namen.forEach(function (n) { s.removeProperty(n); }); a.cancel(); };
      a.onfinish = fort; z = setTimeout(fort, 400);   // stockt das Bild (Last, Stromsparen), kommt das Ende der Bewegung spät. Die Uhr räumt trotzdem auf
    });
  }

  window.apGlas = { abgang: abgang, Licht: Licht, leiste: leiste, Fenster: Fenster, rolle: rolle, wort: wort, tageslinie: tageslinie, tagesbild: tagesbild, zaehllinie: zaehllinie, stapel: stapel, auftritt: auftritt, neu: neu, klemme: klemme };
})();
