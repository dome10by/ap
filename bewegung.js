// AP – Bewegung: eine Quelle für alles, was sich bewegt.
//
//  1. Lass niemanden warten: Jede Bewegung startet dort, wo das Element gerade zu sehen ist, und kann jederzeit umkehren.
//     Ein Zustand gilt sofort, das Bild zieht nach. Keine festen Wartezeiten.
//  2. Schwung: Beim Loslassen zählen Weg UND Tempo des Fingers.
//  3. Tiefe: Inhalt → kleine Menüs → große Blätter (Hintergrund rückt zurück).
//
// Federn werden einmal ausgerechnet und als Keyframes an die Web Animations API gegeben. Der Browser spielt sie
// ohne JavaScript pro Bild ab. Keine Bibliothek, keine Dauerschleife. „Bewegung reduzieren“ springt direkt ans Ziel.
(function () {
  'use strict';
  // Neue Teile, aber noch die alte Startseite: Ein Update blieb auf halbem Weg hängen. Sobald die neue Startseite im Speicher liegt, einmal neu laden.
  // Bis dahin bleibt alles bedienbar, was der alten Seite fehlt, hat hier einen schlichten Ersatz
  if (!window.apSonne && window.document && document.getElementById('v-chat')) {
    window.apSonne = function (d, breit) { return [breit ? .38 : .78, .12]; }; window.apDatum = function (d) { return d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }); };
    window.ausGeraet = function () { return null; }; window.mitBildern = window.zuHeute = function () { return false; }; window.tagZuJetzt = function () {};
    window.apGespraech = new Proxy({}, { get: function (x, name) { return name === 'licht' ? function () { return document.createElement('i'); } : name === 'satz' ? function (b, text) { b.textContent = text; return b; } : function (b) { return b; }; } });
    if (!document.getElementById('datumZeile')) { var zeile = document.createElement('div'); zeile.id = 'datumZeile'; zeile.className = 'unter'; document.getElementById('gruss').after(zeile); }
    (function schau(n) {
      if (!window.caches || !n) return;
      caches.match(location.origin + location.pathname).then(function (r) { return r ? r.text() : ''; }).then(function (t) {
        if (t.indexOf('function apSonne') < 0) { setTimeout(function () { schau(n - 1); }, 900); return; }
        try { if (sessionStorage.getItem('ap_halb')) return; sessionStorage.setItem('ap_halb', '1'); } catch (e) { return; } location.reload();
      }).catch(function () {});
    })(12);
  }
  // Was jemand schon kann: Ein Hinweis steht nur so lange da, bis die Geste geklappt hat. apKennt('linie') liest die Zahl, apKennt('linie', 1) setzt sie. Bleibt auf diesem Gerät
  window.apKennt = function (was, zahl) { try { var k = JSON.parse(localStorage.getItem('ap_kennt') || '{}'); if (zahl !== undefined) { k[was] = zahl; localStorage.setItem('ap_kennt', JSON.stringify(k)); } return k[was] || 0; } catch (e) { return 0; } };
  var mq = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  var still = false;
  function ruhig() { return still || !!(mq && mq.matches) || !Element.prototype.animate; }
  function ohne(fn) { still = true; try { fn(); } finally { still = false; } }   // sofort am Ziel, zum Beispiel wenn der Browser den Wechsel schon selbst gezeigt hat

  // ── Feder ── dauer = gefühlte Dauer in s, daempf 1 = ohne Nachschwingen
  var ART = { fest: { dauer: .32, daempf: 1 }, weich: { dauer: .36, daempf: .86 }, lebhaft: { dauer: .34, daempf: .7 } };
  function feder(von, nach, tempo, art) {
    var w = 2 * Math.PI / art.dauer, z = art.daempf, a = von - nach, v = tempo || 0;
    if (z >= 1) return function (t) { var e = Math.exp(-w * t), b = v + w * a; return { x: nach + e * (a + b * t), v: e * (b - w * (a + b * t)) }; };
    var wd = w * Math.sqrt(1 - z * z), c = (v + z * w * a) / wd;
    return function (t) {
      var e = Math.exp(-z * w * t), co = Math.cos(wd * t), si = Math.sin(wd * t);
      return { x: nach + e * (a * co + c * si), v: e * ((c * wd - z * w * a) * co - (a * wd + z * w * c) * si) };
    };
  }
  function ruheZeit(f, nach, genau) {   // ab wann ist die Feder für das Auge angekommen?
    for (var t = .08; t < 1.2; t += .02) { var p = f(t), q = f(t + .02); if (Math.abs(p.x - nach) < genau && Math.abs(q.x - nach) < genau && Math.abs(p.v) < genau * 40) return t; }
    return 1.2;
  }

  // ── Wert ── eine Zahl, die Elemente bewegt. teile: [[element, function (x) → { transform: … }], …]
  function Wert(teile, start, genau) { this.teile = teile; this.x = start; this.genau = genau || .5; this.a = null; }
  Wert.prototype.jetzt = function () {
    if (!this.a) return { x: this.x, v: 0 };
    var t = (Number(this.a[0].currentTime) || 0) / 1000 - this.warte;
    return this.f(Math.max(0, Math.min(t, this.dauer)));
  };
  Wert.prototype.schreibe = function (x) { this.x = x; this.teile.forEach(function (t) { var s = t[1](x); for (var k in s) t[0].style[k] = s[k]; }); };
  Wert.prototype.stopp = function () { var a = this.a; this.a = null; if (a) a.forEach(function (x) { x.onfinish = null; x.cancel(); }); };
  var LEER = { opacity: '1', transformOrigin: '0 0' };   // Ruhewert je Eigenschaft, sonst „none“
  var KURVE = window.CSS && CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)');   // Safari ab 17.2: die Feder als Kurve, zwei Bilder statt dreißig
  function bild(t, x) { var s = t[1](x); for (var e in s) if (s[e] === '') s[e] = LEER[e] || 'none'; return s; }   // leer hieße: nimm den Inline-Wert, und der steht schon am Ziel
  Wert.prototype.setze = function (x) { this.stopp(); this.schreibe(x); };
  Wert.prototype.halt = function () { var j = this.jetzt(); this.setze(j.x); return j; };   // unter dem Finger anhalten
  Wert.prototype.zu = function (nach, o) {
    o = o || {};
    var j = this.jetzt(), von = o.von != null ? o.von : j.x, tempo = o.tempo != null ? o.tempo : j.v, ich = this;
    this.stopp();
    if (ruhig() || (Math.abs(von - nach) < this.genau && Math.abs(tempo) < 40 * this.genau)) { this.schreibe(nach); if (o.fertig) o.fertig(); return this; }
    var f = this.f = feder(von, nach, tempo, o.art || ART.fest);
    this.dauer = ruheZeit(f, nach, this.genau); this.warte = (o.warte || 0) / 1000;
    var n = Math.max(2, Math.ceil(this.dauer * 60)), xs = [];
    for (var i = 0; i <= n; i++) xs.push(i === n ? nach : f(this.dauer * i / n).x);
    this.schreibe(nach);
    var kurve = o.gerade && KURVE && Math.abs(nach - von) > this.genau && 'linear(' + xs.map(function (x) { return +((x - von) / (nach - von)).toFixed(4); }).join() + ')';   // gerade: jeder Stil hängt geradlinig an der Zahl
    this.a = this.teile.map(function (t) { return t[0].animate(kurve ? [bild(t, von), bild(t, nach)] : xs.map(function (x) { return bild(t, x); }), { duration: ich.dauer * 1000, delay: o.warte || 0, fill: 'backwards', easing: kurve || 'linear' }); });
    var dieser = this.a;
    dieser[0].onfinish = function () { if (ich.a !== dieser) return; ich.stopp(); if (o.fertig) o.fertig(); };
    return this;
  };
  function px(x) { return Math.abs(x) < .05 ? 'none' : x.toFixed(2) + 'px'; }
  function schiebX(x) { return { transform: px(x) === 'none' ? '' : 'translate3d(' + px(x) + ',0,0)' }; }
  function schiebY(y) { return { transform: px(y) === 'none' ? '' : 'translate3d(0,' + px(y) + ',0)' }; }

  // ── Zahl ── für alles, was nicht nur ein Element verschiebt (Bühne, Sonne, Leuchtrand): malen(x, v) läuft pro Bild, solange die Feder schwingt.
  var ZAHLART = { fest: { k: 380, d: 36 }, gross: { k: 300, d: 32 }, weit: { k: 90, d: 17 }, saftig: { k: 250, d: 23 }, tropfen: { k: 420, d: 24 } };
  function Zahl(start, malen, art) { var a = ZAHLART[art] || ZAHLART.fest, ich = this; this.k = a.k; this.d = a.d; this.x = this.z = start; this.v = 0; this.malen = malen; this.r = 0; this.bild = function (n) { ich.schritt(n); }; malen(start, 0); }
  Zahl.prototype.laeuft = function () { return !!this.r; };
  Zahl.prototype.setze = function (x) { cancelAnimationFrame(this.r); this.r = 0; this.v = 0; this.x = this.z = x; this.malen(x, 0); };
  Zahl.prototype.ziel = function (z, v) {
    this.z = z; if (v != null) this.v = v; var f = this.fein();
    if (ruhig() || document.hidden || (Math.abs(this.x - z) < f && Math.abs(this.v) < f * 20)) return this.setze(z);
    if (!this.r) { this.l = performance.now(); this.r = requestAnimationFrame(this.bild); }
  };
  Zahl.prototype.fein = function () { return this.genau || Math.max(.0008, Math.min(.3, Math.abs(this.z) * .002)); };
  Zahl.prototype.schritt = function (n) {
    var dt = Math.min(.064, Math.max(0, (n - this.l) / 1000)), f = this.fein(); this.l = n;
    for (; dt > 0; dt -= 1 / 240) { var s = Math.min(dt, 1 / 240); this.v += (-this.k * (this.x - this.z) - this.d * this.v) * s; this.x += this.v * s; }
    if (Math.abs(this.x - this.z) < f && Math.abs(this.v) < f * 20) return this.setze(this.z);
    this.r = requestAnimationFrame(this.bild); this.malen(this.x, this.v);
  };

  // ── Schwung ── Tempo aus den letzten Messpunkten vor dem Loslassen, unglaubwürdige Werte zählen nicht
  function Tempo() { this.p = []; }
  Tempo.prototype.merke = function (t, x) { this.p.push([t, x]); while (this.p.length > 2 && t - this.p[0][0] > 100) this.p.shift(); };
  Tempo.prototype.lies = function (t) {   // px pro Sekunde
    var p = this.p, n = p.length; if (n < 2 || t - p[n - 1][0] > 70) return 0;   // Finger stand vor dem Loslassen still
    var dt = p[n - 1][0] - p[0][0]; if (dt < 20) return 0;
    return Math.max(-3500, Math.min(3500, (p[n - 1][1] - p[0][1]) / dt * 1000));
  };
  // Wohin will der Finger? 0 = zurück, sonst Richtung. Entweder weit genug gezogen oder kurz und schnell geschnippt.
  function wohin(weg, tempo, schwelle, mindestens) {
    if (Math.abs(weg) < (mindestens || 24)) return 0;
    var ziel = weg + tempo * .16;
    return ziel * weg > 0 && Math.abs(ziel) >= schwelle ? (weg > 0 ? 1 : -1) : 0;
  }
  function gummi(x, grenze, weite) { var a = Math.abs(x), w = weite || 90; if (a <= grenze) return x; var u = a - grenze; return (x < 0 ? -1 : 1) * (grenze + w * (1 - 1 / (u * .55 / w + 1))); }
  function lupe(e) { if (e.currentCSSZoom) return e.currentCSSZoom; var w = e.closest('main, .blatt'), z = w ? parseFloat(getComputedStyle(w).zoom) : 1; return z > 0 ? z : 1; }   // Schriftgröße Klein/Groß nutzt zoom

  // ── Tiefe: große Blätter ── Der Hintergrund rückt mit dem Blatt zusammen zurück (nur Handy, ohne Unschärfe)
  var tiefe = null, hinten = [];
  function tiefeWert() {
    if (tiefe) return tiefe;
    var sch = document.getElementById('schleier');
    hinten = ['header', 'main', 'nav', '#buehne'].map(function (s) { return document.querySelector(s); }).filter(Boolean);
    tiefe = new Wert([[sch, function (p) { return { opacity: String(Math.max(0, Math.min(1, p))) }; }]].concat(hinten.map(function (h) {
      return [h, function (p) { return { scale: p < .004 || !tiefe.zurueck ? '' : (1 - .035 * p).toFixed(5) }; }];   // eigene Eigenschaft, damit die Bewegung der Startseite (transform) unberührt bleibt
    })), 0, .004);
    return tiefe;
  }
  function karte(an) { var l = document.getElementById('buehne'); if (l) l.style.borderRadius = an ? '38px' : ''; document.body.style.backgroundColor = an ? 'var(--hinten)' : ''; }   // zurückgetreten ist die Seite eine Karte mit runden Ecken vor dunklem Grund
  function tiefeZu(p, o) {
    var t = tiefeWert();
    if (p && !t.a && t.x < .01) {
      t.zurueck = innerWidth < 860 && !ruhig();
      if (t.zurueck) { hinten.forEach(function (h) { h.style.transformOrigin = '50% ' + (innerHeight / 2 - h.getBoundingClientRect().top).toFixed(1) + 'px'; }); karte(true); }
    }
    if (!p) { o = o || {}; var f = o.fertig; o.fertig = function () { if (f) f(); if (t.x < .01) karte(false); }; }
    t.zu(p, o);
  }
  // ── Keim ── Ein Blatt wächst aus dem, was gerade angetippt wurde: Der Ausschnitt geht von Kachelgröße auf Blattgröße, der Text bleibt unverzerrt
  var keim = null;
  document.addEventListener('click', function (e) {
    var q = e.target.closest && e.target.closest('.g-kachel, .g-haupt, .hkarte, .tkarte, .eintrag, .zblock, .neuknopf, .zchip, .jmonat, #wochenleiste button, .kopfknopf, .abschnitt button'); keim = q && !q.closest('.blatt') ? { e: q, t: e.timeStamp } : null;
  }, true);
  function keimAus(e) { keim = { e: e, t: performance.now() }; }   // das nächste Blatt wächst aus diesem Element
  // outlineOffset sieht man nicht. Es hält die Bewegung in Chrome auf dem Hauptweg: Sonst trifft dort jeder Tipp auf das wachsende Blatt den Schleier dahinter und schließt es wieder
  function schiebBlatt(b) { return function (y) {
    var k = b.apKeim; if (!k) return schiebY(y); var q = y / k.h, r = Math.max(0, q);
    return { transform: Math.abs(q) < .0005 ? '' : 'translate3d(' + (k.x * r).toFixed(1) + 'px,' + (k.y * q).toFixed(1) + 'px,0)', clipPath: q < .0005 ? 'inset(-60px -60px -60px -60px round 30px)' : 'inset(0px ' + (k.b * r).toFixed(1) + 'px ' + (k.u * r).toFixed(1) + 'px 0px round 28px)', opacity: String(Math.max(0, Math.min(1, (1 - q) * 5))), outlineOffset: (r * 9).toFixed(2) + 'px' };
  }; }
  function keimen(b) {   // Maße vom angetippten Element, sonst fährt das Blatt wie gewohnt von unten ein
    var k = keim; keim = null; b.apKeim = null; if (!k || !k.e.isConnected || performance.now() - k.t > 900 || innerWidth >= 860 || ruhig()) return false;
    var z = lupe(b), s = k.e.getBoundingClientRect(), t = b.getBoundingClientRect(); if (!s.width || s.bottom < 0 || s.top > innerHeight) return false;
    b.apKeim = { e: k.e, x: (s.left - t.left) / z, y: (s.top - t.top) / z, b: Math.max(0, (t.width - s.width) / z), u: Math.max(0, (t.height - s.height) / z), h: b.offsetHeight + 24 }; return true;
  }
  function blattWert(b) { return b.apY || (b.apY = new Wert([[b, schiebBlatt(b)]], 0)); }
  function keimWeg(b) { if (!b.apKeim) return; b.apKeim = null; b.style.clipPath = b.style.opacity = ''; }
  // Blätter, die erst zur Laufzeit gebaut werden, bekommen denselben Kopf und dieselbe Beschriftung wie die festen
  function ruesten(b) {
    var griff = b.querySelector(':scope > .griff'), h = b.querySelector(':scope > h2');
    if (griff && h && !b.querySelector(':scope > .blattkopf')) { var k = document.createElement('div'); k.className = 'blattkopf'; b.insertBefore(k, griff); k.appendChild(griff); k.appendChild(h); }
    h = h || b.querySelector('.blattkopf h2');
    var kopf = b.querySelector(':scope > .blattkopf');
    if (kopf && zumachen && !kopf.querySelector('.blatt-schluss')) {   // Herunterziehen und Antippen daneben kennt nicht jeder: Das X steht in jedem Fenster an derselben Stelle
      var x = document.createElement('button'); x.type = 'button'; x.className = 'blatt-schluss'; x.setAttribute('aria-label', 'Schließen'); x.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-zu"/></svg>'; x.onclick = function () { zumachen(); }; kopf.appendChild(x);
    }
    if (!b.hasAttribute('role')) b.setAttribute('role', 'dialog');
    b.setAttribute('aria-modal', 'true');
    if (h && !b.hasAttribute('aria-label')) { if (!h.id) h.id = b.id + 'Kopf'; b.setAttribute('aria-labelledby', h.id); }
  }
  function blattAuf(b) {
    ruesten(b);
    var w = blattWert(b), neu = b.hidden || !b.apOffen;
    b.hidden = false; b.removeAttribute('inert'); b.apOffen = true; b.classList.add('an');
    if (neu && !w.a) { keimWeg(b); b.style.transform = ''; b.scrollTop = 0; keimen(b); w.setze(b.offsetHeight + 24); }
    w.zu(0, { art: b.apKeim ? { dauer: .44, daempf: .84 } : ART.fest }); tiefeZu(1);
  }
  function blattZu(b, tempo, nurBlatt) {
    var w = blattWert(b), danach = b.beimZu; b.beimZu = null; b.apOffen = false; b.classList.remove('an'); b.setAttribute('inert', ''); if (danach) danach();
    if (b.apKeim && !b.apKeim.e.isConnected) keimWeg(b);
    w.zu(b.apKeim ? b.apKeim.h : b.offsetHeight + 24, { tempo: tempo, art: ART.fest, fertig: function () { if (!b.apOffen) { b.hidden = true; b.removeAttribute('inert'); keimWeg(b); w.schreibe(0); } } });
    if (!nurBlatt) tiefeZu(0);
  }
  // Am Kopf nach unten ziehen oder schnippen schließt. Gilt für jedes Blatt.
  var zumachen = null;
  function blattZiehen(schliessen) {
    zumachen = schliessen;
    document.addEventListener('pointerdown', function (e) {
      var kopf = e.target.closest && e.target.closest('.blatt.an > .blattkopf'); if (!kopf || e.button > 0 || !e.isPrimary || e.target.closest('button, a, input')) return;
      var b = kopf.parentNode, w = blattWert(b), start = b.apKeim ? (w.setze(0), 0) : w.halt().x, y0 = e.clientY, z = lupe(b), h = b.offsetHeight, t = new Tempo(), y = start, id = e.pointerId;
      keimWeg(b); t.merke(e.timeStamp, e.clientY); tiefeWert().halt();
      try { kopf.setPointerCapture(id); } catch (x) {}
      function zug(ev) {
        if (ev.pointerId !== id) return;
        t.merke(ev.timeStamp, ev.clientY);
        y = start + (ev.clientY - y0) / z; if (y < 0) y = gummi(y, 0, 40);
        w.setze(y); tiefeWert().setze(1 - Math.max(0, y) / h);
      }
      function ende(ev) {
        if (ev.pointerId !== id) return;
        ['pointermove', 'pointerup', 'pointercancel'].forEach(function (n, i) { kopf.removeEventListener(n, i ? ende : zug); });
        if (!b.apOffen) return;   // inzwischen anders geschlossen (Esc)
        var v = ev.type === 'pointerup' ? t.lies(ev.timeStamp) / z : 0;
        if (ev.type === 'pointerup' && wohin(y, v, Math.min(120, h * .4), 16) > 0) schliessen(v); else { w.zu(0, { tempo: v, art: ART.weich }); tiefeZu(1); }
      }
      kopf.addEventListener('pointermove', zug); kopf.addEventListener('pointerup', ende); kopf.addEventListener('pointercancel', ende);
    });
  }

  // ── Kleine Menüs ── wachsen aus ihrem Knopf
  function menue(m, auf) {
    var w = m.apP || (m.apP = new Wert([[m, function (p) { return { opacity: String(Math.max(0, Math.min(1, p))), transform: p > .996 && p < 1.004 ? '' : 'translate3d(0,' + ((1 - p) * 14).toFixed(2) + 'px,0) scale(' + (.9 + .1 * p).toFixed(4) + ')' }; }]], 0, .004));
    if (auf) { m.hidden = false; m.removeAttribute('inert'); w.zu(1, { art: ART.weich }); }
    else { m.setAttribute('inert', ''); w.zu(0, { fertig: function () { m.hidden = true; } }); }
  }

  // ── Markierung gleitet vom alten zum neuen Knopf ── (::before trägt die Farbe)
  function kurve(art) { var f = feder(0, 1, 0, art), d = ruheZeit(f, 1, .002), n = Math.ceil(d * 60), l = []; for (var i = 0; i <= n; i++) l.push(i === n ? 1 : f(d * i / n).x); return { d: d * 1000, l: l }; }
  var GLEIT = kurve(ART.weich);
  function gleite(alt, neu) {
    if (!alt || !neu || alt === neu || ruhig()) return;
    var a = alt.getBoundingClientRect(), b = neu.getBoundingClientRect(); if (!a.width || !b.width) return;
    var z = lupe(neu), dx = (a.left - b.left) / z, dy = (a.top - b.top) / z, sx = a.width / b.width, sy = a.height / b.height;
    if (alt.apGleit && alt.apGleit.playState === 'running') { var m = new DOMMatrixReadOnly(getComputedStyle(alt, '::before').transform); dx += m.m41; dy += m.m42; sx *= m.a; sy *= m.d; alt.apGleit.cancel(); }
    try {
      neu.apGleit = neu.animate(GLEIT.l.map(function (p) { var q = 1 - p; return { transformOrigin: '0 0', transform: 'translate(' + (dx * q).toFixed(2) + 'px,' + (dy * q).toFixed(2) + 'px) scale(' + (1 + (sx - 1) * q).toFixed(4) + ',' + (1 + (sy - 1) * q).toFixed(4) + ')' }; }), { duration: GLEIT.d, pseudoElement: '::before' });
    } catch (e) {}
  }

  // ── Listen: Zeilen wandern an ihren neuen Platz (FLIP) ──
  // Gemessen werden nur Zeilen in Sichtweite, damit auch 3000 Einträge flüssig bleiben.
  function sichtbar(box, rand) {
    var r = box.closest('.scroll'), k = box.children, o = r.getBoundingClientRect(), lo = 0, hi = k.length, l = [];
    if (!o.height) return l;
    while (lo < hi) { var m = lo + hi >> 1; if (k[m].getBoundingClientRect().bottom < o.top - rand) lo = m + 1; else hi = m; }
    for (var i = lo; i < k.length && l.length < 60; i++) { var q = k[i].getBoundingClientRect(); if (q.top > o.bottom + rand) break; l.push([k[i], q]); }
    return l;
  }
  function merke(box) {
    if (ruhig() || !box.offsetParent) return null;
    var oben = box.getBoundingClientRect().top;
    return { oben: oben, zeilen: sichtbar(box, 260).map(function (x) { return { e: x[0], id: x[0].apId, y: x[1].top - oben, r: x[1] }; }) };
  }
  function wandern(box, vorher) {
    if (!vorher) return;
    var alt = {}, oben = box.getBoundingClientRect().top, schirm = innerHeight, versatz = 0, lu = lupe(box);
    vorher.zeilen.forEach(function (z) { if (z.id != null) alt[z.id] = z; });
    sichtbar(box, 60).forEach(function (x) {
      var e = x[0], z = e.apId != null && alt[e.apId], jetzt = x[1].top - oben;
      if (e.classList.contains('neu')) return;
      if (e.apWeg) { e.apWeg.stopp(); jetzt = e.getBoundingClientRect().top - oben; }
      var d = z ? z.y - jetzt : e.apId == null ? versatz : 0; if (z) versatz = d;
      if (Math.abs(d) < 1) return;
      d = Math.max(-schirm, Math.min(schirm, d));
      var w = e.apWeg = e.apWeg || new Wert([[e, schiebY]], 0), warte = e.apHaken ? 130 : 0;   // frisch abgehakt: erst den Haken zu Ende zeichnen
      e.classList.add('wandert'); clearTimeout(e.apLand);
      if (warte && Math.abs(d) > x[1].height * .8) { e.classList.add('fliegt'); getComputedStyle(e.lastChild, '::before').opacity; e.classList.add('hebt'); }   // hebt sich als Karte über die anderen
      e.apHaken = false;
      w.zu(0, { von: d / lu, tempo: 0, art: ART.weich, warte: warte, fertig: function () { e.classList.remove('wandert', 'fliegt', 'hebt'); } });
      if (w.a && e.classList.contains('hebt')) e.apLand = setTimeout(function () { e.classList.remove('hebt'); }, warte + w.dauer * 1000 - 190);   // und legt sich beim Ankommen wieder hinein
    });
  }
  // Gelöschte Zeilen verschwinden als Bild ihrer selbst. Die Liste selbst ist da schon auf dem neuen Stand.
  function geist(e, r, x, tempo) {
    if (ruhig() || !r || !r.height || r.bottom < 0 || r.top > innerHeight) return;
    var g = document.createElement('div'), k = e.cloneNode(true); g.className = 'geist'; g.setAttribute('aria-hidden', 'true'); g.setAttribute('inert', '');
    k.className = e.classList.contains('eintrag') ? 'eintrag geht' + (e.classList.contains('erledigt') ? ' erledigt' : '') : e.className; k.removeAttribute('style'); k.removeAttribute('role'); k.style.zoom = lupe(e);
    g.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px'; g.appendChild(k); document.body.appendChild(g);
    if (x) { var v = k.querySelector('.vorne'); v.style.transform = ''; k.classList.add('wischt'); new Wert([[v, schiebX]], x).zu((x < 0 ? -1 : 1) * r.width * 1.05, { von: x, tempo: tempo }); }
    g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: x ? 'none' : 'scale(.96)' }], { duration: x ? 260 : 170, easing: 'ease-out', fill: 'forwards' }).onfinish = function () { g.remove(); };
  }

  // Ein Bild fliegt von r (altes Rechteck) an seinen Platz. Quer und hoch laufen verschieden, das gibt den Bogen. Der Platz selbst ist sofort bedienbar
  // Funken: Der Lichtpunkt zerspringt dort, wo etwas geschafft wurde. Wurf mit Reibung und Schwerkraft, einmal vorab gerechnet
  function funken(x, y, zahl) {
    if (ruhig() || document.hidden) return;
    var feld = document.createElement('div'), n = zahl || 26; feld.className = 'funken'; feld.setAttribute('aria-hidden', 'true'); feld.style.left = x + 'px'; feld.style.top = y + 'px';
    for (var i = 0; i < n; i++) {
      var e = document.createElement('i'), w = Math.PI * 2 * (i + Math.random() * .8) / n, v = 220 + Math.random() * 420, vx = Math.cos(w) * v, vy = Math.sin(w) * v - 170, d = 800 + Math.random() * 500, s = .4 + Math.random() * .8, bilder = [];
      for (var k = 0; k <= 10; k++) { var t = k * d / 10000, r = (1 - Math.exp(-3 * t)) / 3; bilder.push({ transform: 'translate3d(' + (vx * r).toFixed(1) + 'px,' + (vy * r + 230 * t * t).toFixed(1) + 'px,0) scale(' + (s * (1 - Math.pow(k / 10, 3))).toFixed(3) + ')', opacity: k < 5 ? 1 : (10 - k) / 5 }); }
      if (i % 3 === 2) e.className = 'hell'; feld.appendChild(e); e.animate(bilder, { duration: d, fill: 'both' });
    }
    document.body.appendChild(feld); setTimeout(function () { feld.remove(); }, 1400);
  }
  function flug(ziel, r, weg, warte) {
    if (ruhig() || !ziel.animate || !r || !r.width) return;
    var n = ziel.getBoundingClientRect(), a = document.createElement('div'), i = ziel.cloneNode(true), ms = 460, o = { duration: ms, delay: warte || 0, fill: 'both' }; if (!n.width) return;
    a.className = 'flug'; a.setAttribute('aria-hidden', 'true'); a.style.cssText = 'left:' + n.left + 'px;top:' + (n.top - (weg || 0)) + 'px;width:' + n.width + 'px;height:' + n.height + 'px'; a.appendChild(i); document.body.appendChild(a);
    a.animate([{ transform: 'translateX(' + (r.left + r.width / 2 - n.left - n.width / 2) + 'px)' }, { transform: 'none' }], Object.assign({ easing: 'cubic-bezier(.35,0,.25,1)' }, o));
    i.animate([{ transform: 'translateY(' + (r.top + r.height / 2 - n.top + (weg || 0) - n.height / 2) + 'px) scale(' + (r.width / n.width).toFixed(3) + ')' }, { transform: 'none' }], Object.assign({ easing: 'cubic-bezier(.2,.9,.25,1)' }, o)).onfinish = function () { a.remove(); };
    ziel.animate([{ opacity: 0 }, { opacity: 0, offset: .97 }, { opacity: 1 }], { duration: ms + (warte || 0) });
  }

  // ── Seitenbild tauschen (Monat, Woche, Tag) ── das alte Bild gleitet hinaus, das neue ist sofort bedienbar
  function blaettern(e, richtung, neuZeichnen, x, tempo) {
    if (ruhig() || !e.offsetWidth) { neuZeichnen(); if (e.apX) e.apX.setze(0); return; }
    var w = e.apX || (e.apX = new Wert([[e, schiebX]], 0)), von = x != null ? x : w.halt().x, b = e.offsetWidth, rollt = e.scrollTop, alt = e.cloneNode(true), eltern = e.parentNode; richtung = richtung < 0 ? -1 : 1;
    if (e.apBild) e.apBild.remove();
    alt.removeAttribute('id'); alt.querySelectorAll('[id]').forEach(function (k) { k.removeAttribute('id'); });
    alt.setAttribute('aria-hidden', 'true'); alt.setAttribute('inert', ''); alt.classList.add('altbild'); alt.classList.remove('von-rechts', 'von-links');
    alt.style.cssText = 'left:' + e.offsetLeft + 'px;top:' + e.offsetTop + 'px;width:' + b + 'px;height:' + e.offsetHeight + 'px'; b += 14;   // kleine Lücke zwischen den beiden Karten
    neuZeichnen(); eltern.appendChild(alt); if (rollt) alt.scrollTop = rollt; e.apBild = alt;
    new Wert([[alt, schiebX]], von).zu(-richtung * b, { von: von, tempo: tempo, fertig: function () { alt.remove(); if (e.apBild === alt) e.apBild = null; } });
    w.zu(0, { von: von + richtung * b, tempo: tempo });
  }

  // ── Kleine Zeichen ──
  function spiel(e, bilder, ms, kurveCss) { if (!ruhig() && e.animate) { if (e.apSpiel) e.apSpiel.cancel(); e.apSpiel = e.animate(bilder, { duration: ms, easing: kurveCss || 'cubic-bezier(.2,.8,.2,1)' }); } }
  function zahl(e, n) {   // nur die Zahl, die sich wirklich ändert
    var neu = String(n), alt = e.textContent; if (neu === alt) return; e.textContent = neu;
    var auf = parseFloat(neu) >= parseFloat(alt); if (alt !== '') spiel(e, [{ opacity: 0, transform: 'translateY(' + (auf ? 45 : -45) + '%)' }, { opacity: 1, transform: 'none' }], 200);
  }
  function text(e, t) { if (e.textContent === t) return; var war = e.textContent; e.textContent = t; if (war) spiel(e, [{ opacity: .2, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }], 170); }
  function schuettel(e) { spiel(e, [0, -6, 5, -3, 2, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)' }; }), 280, 'ease-out'); }
  function pop(e) { spiel(e, [{ transform: 'scale(.72)' }, { transform: 'scale(1.1)', offset: .55 }, { transform: 'scale(1)' }], 240); }
  function haken() {   // zeichnet sich einmal, erst nach echter Bestätigung einsetzen
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'gutzeichen'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<circle cx="12" cy="12" r="10"/><path pathLength="1" d="M7.5 12.4l3 3 6-6.6"/>'; return s;
  }
  function zeichen(art) {   // geschafft: weiße Scheibe, der Haken zeichnet sich. Fehler: roter Ring mit Ausrufezeichen
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('class', 'zeichen ' + art); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<circle cx="10" cy="10" r="' + (art === 'gut' ? 10 : 9) + '"/>' + (art === 'gut' ? '<path pathLength="1" d="M5.9 10.4l2.7 2.7 5.5-6"/>' : '<path d="M10 5.4v5.4M10 14.3v.1"/>'); if (art !== 'gut') setTimeout(function () { schuettel(s); }, 160); return s;
  }
  function aufloesen(feld, t) {   // abgeschickter Text löst sich nach oben auf, das Feld ist schon leer
    if (ruhig() || !t || !feld.offsetWidth) return;
    var r = feld.getBoundingClientRect(), c = getComputedStyle(feld), g = document.createElement('div'); g.className = 'geist'; g.setAttribute('aria-hidden', 'true'); g.textContent = t.slice(0, 120);
    g.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;padding:' + c.padding + ';font:' + c.font + ';color:' + c.color + ';white-space:nowrap;overflow:hidden';
    document.body.appendChild(g);
    g.animate([{ opacity: .8, transform: 'none' }, { opacity: 0, transform: 'translateY(-16px) scale(.98)' }], { duration: 200, easing: 'ease-out', fill: 'forwards' }).onfinish = function () { g.remove(); };
  }

  window.apBew = { ART: ART, Wert: Wert, Zahl: Zahl, Tempo: Tempo, feder: feder, wohin: wohin, gummi: gummi, lupe: lupe, ruhig: ruhig, schiebX: schiebX, schiebY: schiebY,
    ohne: ohne, blattAuf: blattAuf, blattZu: blattZu, blattZiehen: blattZiehen, keimAus: keimAus, menue: menue, gleite: gleite, merke: merke, wandern: wandern, flug: flug, funken: funken, geist: geist, blaettern: blaettern,
    zahl: zahl, text: text, schuettel: schuettel, pop: pop, spiel: spiel, haken: haken, zeichen: zeichen, aufloesen: aufloesen };
})();
