// AP – Einführung beim ersten Start. Wird erst geladen, wenn sie gebraucht wird (design.js).
// Sie erklärt AP mit seinen eigenen Teilen: Beim Wischen wird aus dem Satz die Uhrzeit, die Leiste lässt sich wirklich ziehen,
// das Design wirklich wählen. Der Lichtpunkt führt durch die Schritte und fliegt am Ende auf die Tageslinie der Startseite.
(function () {
  'use strict';
  var B = window.apBew, G = window.apGlas, SATZ = 'Morgen um 15 Uhr Zahnarzt', offen = false;
  function neu(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function klemme(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function anteil(p, a, b) { return klemme((p - a) / (b - a), 0, 1); }
  function mix(a, b, p) { return a + (b - a) * p; }
  function lies(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var ORTE = [['heute', 'Heute', 'Dein nächster Termin ganz groß, darunter Einkauf und To‑dos.'], ['kal', 'Kalender', 'Monat, sieben Tage, ein Tag oder das ganze Jahr.'],
    ['listen', 'Listen', 'Einkauf, To‑dos und eigene Listen. Ein Tipp aufs Bild hakt ab.'], ['chat', 'Chat', 'Schreib oder sprich. AP trägt ein, verschiebt und sagt dir, was ansteht.']];
  var DESIGNS = [['aurora', 'Aurora'], ['ozean', 'Ozean'], ['sonne', 'Sonnenuntergang'], ['rose', 'Rosé'], ['graphit', 'Graphit'], ['oled', 'OLED-Schwarz']];

  // Schritt 3: dieselbe Leiste wie unten in AP, nur zum Ausprobieren
  function leiste() {
    var box = neu('div', 'w-bild w-orte'), text = neu('div', 'w-ort'), name = neu('b', null, ORTE[0][1]), was = neu('span', null, ORTE[0][2]), nav = neu('div', 'leiste w-nav'), reihe = neu('div', 'reihe'); nav.setAttribute('role', 'group'); nav.setAttribute('aria-label', 'Leiste zum Ausprobieren');
    ORTE.forEach(function (o) { var k = neu('button'), s = neu('span'); k.type = 'button'; s.appendChild(ico(o[0])); k.append(s, neu('b', 'unsichtbar', o[1])); reihe.appendChild(k); });
    text.setAttribute('aria-live', 'polite'); text.append(name, was); nav.appendChild(reihe); box.append(text, nav);
    G.leiste(nav, { wahl: function (i) { if (name.textContent === ORTE[i][1]) return; haptik(); B.text(name, ORTE[i][1]); B.text(was, ORTE[i][2]); } });
    return box;
  }
  // Schritt 4: Licht und Helligkeit gelten sofort, genau wie in den Einstellungen
  function farben() {
    var box = neu('div', 'w-bild'), wahl = neu('div', 'w-licht'), modus = neu('div', 'modi w-modus'), knoepfe = [], modi = [];
    wahl.setAttribute('role', 'group'); wahl.setAttribute('aria-label', 'Farbdesign'); modus.setAttribute('role', 'group'); modus.setAttribute('aria-label', 'Hell oder Dunkel');
    DESIGNS.forEach(function (d) { var k = neu('button'), p = neu('span', 'g-probe'); k.type = 'button'; p.dataset.probe = d[0]; p.appendChild(ico('haken')); k.append(p, neu('small', null, d[1])); k.onclick = function () { haptik(); farbenSetzen('ap_thema', d[0]); malen(); }; knoepfe.push([k, d[0]]); wahl.appendChild(k); });
    [['hell', 'Hell', 'sonne'], ['dunkel', 'Dunkel', 'mond'], ['auto', 'Auto', 'auto']].forEach(function (m) { var k = neu('button'); k.type = 'button'; k.append(ico(m[2]), document.createTextNode(m[1])); k.onclick = function () { haptik(); farbenSetzen('ap_modus', m[0]); malen(); }; modi.push([k, m[0]]); modus.appendChild(k); });
    function malen() { var f = apFarben(); [[knoepfe, f.thema], [modi, lies('ap_modus') || 'auto']].forEach(function (x) { x[0].forEach(function (k) { var an = k[1] === x[1]; k[0].classList.toggle('an', an); k[0].setAttribute('aria-pressed', String(an)); }); }); }
    malen(); if (window.apUmschalter) apUmschalter(modus); box.append(wahl, modus); return box;
  }

  window.apWillkommenZeigen = function (nachher) {
    if (offen) return; offen = true;
    var n = typeof window.apName === 'function' ? apName() : '', SEITEN = [[n ? 'Hallo ' + n + '!' : 'Hallo, ich bin AP', 'Du schreibst, woran du denken willst. AP hält es für dich fest.'], ['Ein Satz reicht', 'AP versteht Uhrzeiten, Wiederholungen und Geburtstage. Tipp oder sprich einfach, wie du redest.'],
      ['Vier Orte, ein Daumen', 'Tipp auf einen Platz oder zieh über die Leiste. Probier es aus.', leiste], ['Such dir dein Licht aus', 'Sechs Designs, hell und dunkel. Ändern kannst du es jederzeit in den Einstellungen.', farben]];
    var w = neu('div'), licht = neu('div', 'licht'), oben = neu('div', 'w-oben'), ueber = neu('button', null, 'Überspringen'), bahn = neu('div', 'w-bahn'), szene = neu('div', 'w-szene'), unten = neu('div', 'w-unten'), weg = neu('div', 'w-weg'), weiter = neu('button', 'weiter', 'Weiter'), sagt = neu('div', 'unsichtbar');
    w.id = 'willkommen'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Willkommen bei AP'); w.tabIndex = -1; licht.setAttribute('aria-hidden', 'true'); szene.setAttribute('aria-hidden', 'true'); sagt.setAttribute('role', 'status'); ueber.type = weiter.type = 'button';
    var seiten = SEITEN.map(function (s) { var x = neu('section', 'w-seite'); x.append(neu('h1', null, s[0]), neu('p', null, s[1])); if (s[2]) x.appendChild(s[2]()); bahn.appendChild(x); return x; });
    // Schritt 1 und 2 teilen sich eine Szene: der Satz im Feld wird zur Uhrzeit
    var feld = neu('i', 'w-feld'), satz = neu('div', 'w-satz'), blase = neu('i'), worte = neu('span'), strich = neu('i', 'w-strich'), antwort = neu('div', 'w-antwort'), uhr = neu('span', 'w-uhr'), d = new Date(), jetzt = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    satz.append(blase, worte, strich); antwort.append(neu('small', null, 'Morgen'), uhr, neu('b', null, 'Zahnarzt'), neu('small', null, 'Steht im Kalender')); szene.append(feld, satz, antwort); worte.textContent = SATZ; G.rolle(uhr, jetzt);
    var linie = neu('span', 'linie zaehl'), voll = neu('i', 'l-voll'), lauf = neu('i', 'l-lauf'), punkt = neu('i', 'l-punkt'); lauf.appendChild(punkt); linie.append(neu('i', 'l-spur'), voll, lauf); linie.style.setProperty('--n', SEITEN.length); weg.setAttribute('aria-hidden', 'true'); weg.appendChild(linie);
    oben.appendChild(ueber); unten.append(weg, weiter); w.append(licht, oben, bahn, szene, unten, sagt); document.body.appendChild(w); hintergrundSperren(true);
    var himmel = new G.Licht(licht, [[[.3, .55, .92], [.95, .08, .9]], [[.34, .5, 1.05], [.98, .9, .8]], [[.5, .72, .95], [.04, .1, .9]], [[.5, .6, 1.15], [.96, .06, .8]]]);

    var nr = 0, p = 0, L = null, tipper = 0, da = 0, letzte = SEITEN.length - 1;
    function messen() { var b = szene.clientWidth, h = szene.clientHeight; L = { b: b, h: h, w: worte.offsetWidth, z: satz.offsetHeight }; }
    function male() {
      if (!L) messen(); var a = klemme(p, 0, 1), e = a * a * (3 - 2 * a), s = mix(Math.min(1.16, (L.b - 34) / L.w), 1, e); w.style.setProperty('--p', p.toFixed(4));
      satz.style.transform = 'translate3d(' + mix(20, L.b - L.w - 18, e).toFixed(1) + 'px,' + mix(L.h * .46 - L.z / 2, 0, e).toFixed(1) + 'px,0) scale(' + s.toFixed(4) + ')'; blase.style.opacity = anteil(a, .35, .9).toFixed(3); strich.style.opacity = a > .02 ? 0 : '';
      feld.style.opacity = (1 - anteil(a, 0, .4)).toFixed(3); feld.style.transform = 'translate3d(0,' + (L.h * .46 - 33).toFixed(1) + 'px,0) scale(' + (1 - .1 * anteil(a, 0, .5)).toFixed(4) + ')';
      var q = anteil(a, .3, 1); antwort.style.opacity = anteil(a, .34, .86).toFixed(3); antwort.style.transform = 'translate3d(0,' + ((1 - q) * 54).toFixed(1) + 'px,0) scale(' + (.9 + .1 * q).toFixed(4) + ')'; G.rolle(uhr, a > .5 ? '15:00' : jetzt);
      szene.style.transform = p > 1 ? 'translate3d(' + (-(p - 1) * 100).toFixed(2) + '%,0,0)' : ''; szene.style.visibility = p > 1.98 ? 'hidden' : '';
      var v = (p + .5) / SEITEN.length; voll.style.clipPath = 'inset(-4px ' + ((1 - v) * 100).toFixed(2) + '% -4px 0)'; lauf.style.transform = 'translateX(' + (v * 100).toFixed(2) + '%)'; himmel.lage.setze(klemme(p, 0, letzte));
    }
    function fertigTippen() { clearInterval(tipper); tipper = 0; worte.textContent = SATZ; }
    function hier(i, still) {
      if (i === nr && !still) return; nr = i; seiten.forEach(function (x, j) { x.classList.toggle('an', j === i); if (j === i) x.removeAttribute('inert'); else x.setAttribute('inert', ''); });
      ueber.classList.toggle('weg', i === letzte); if (still) return; weiter.textContent = i === letzte ? 'Los geht’s' : 'Weiter'; sagt.textContent = 'Schritt ' + (i + 1) + ' von ' + (letzte + 1) + ': ' + SEITEN[i][0] + '. ' + SEITEN[i][1]; haptik();
    }
    function geh(i) { fertigTippen(); bahn.scrollTo({ left: i * bahn.clientWidth, behavior: B.ruhig() ? 'auto' : 'smooth' }); }
    bahn.addEventListener('scroll', function () { if (tipper) fertigTippen(); p = bahn.scrollLeft / Math.max(1, bahn.clientWidth); male(); hier(klemme(Math.round(p), 0, letzte)); }, { passive: true });
    function neuMessen() { L = null; bahn.scrollLeft = nr * bahn.clientWidth; male(); } addEventListener('resize', neuMessen);

    function fertig() {
      if (da) return; da = 1; try { localStorage.setItem('ap_willkommen', '1'); } catch (e) {} haptik(true); fertigTippen(); removeEventListener('resize', neuMessen); document.removeEventListener('keydown', taste);
      hintergrundSperren(false); flieg(punkt); w.classList.add('zu'); setTimeout(function () { w.remove(); offen = false; if (nachher) nachher(); }, 420);
    }
    function taste(e) { if (e.key === 'Escape') fertig(); else if (e.target.closest && e.target.closest('.w-nav, .w-licht, .w-modus')) return; else if (e.key === 'ArrowRight' || (e.key === 'Enter' && e.target.tagName !== 'BUTTON')) { e.preventDefault(); if (nr < letzte) geh(nr + 1); } else if (e.key === 'ArrowLeft' && nr > 0) geh(nr - 1); }
    weiter.onclick = function () { if (nr >= letzte) fertig(); else geh(nr + 1); }; ueber.onclick = fertig; document.addEventListener('keydown', taste);

    messen(); male(); hier(0, true); w.focus({ preventScroll: true });   // Tastatur und Vorlesen starten im Dialog, nicht dahinter
    if (!B.ruhig()) { var i = 0; worte.textContent = ''; tipper = setInterval(function () { i++; worte.textContent = SATZ.slice(0, i); if (i >= SATZ.length) fertigTippen(); }, 42); }
  };

  // Der Lichtpunkt verlässt die Einführung und landet dort, wo auf der Startseite „jetzt“ ist
  function flieg(quelle) {
    var ziel = [].filter.call(document.querySelectorAll('.g-vorn .l-punkt'), function (e) { return e.offsetParent && !e.hidden; })[0], a = quelle.getBoundingClientRect(), z = ziel && ziel.getBoundingClientRect(); if (B.ruhig() || !z || z.bottom < 0 || z.top > innerHeight || !a.width) return;
    var f = neu('i', 'l-punkt w-flug'); f.setAttribute('aria-hidden', 'true'); document.body.appendChild(f); ziel.style.visibility = 'hidden'; var x = a.left + a.width / 2, y = a.top + a.height / 2, zx = z.left + z.width / 2, zy = z.top + z.height / 2, px = x, py = y, offenX = true, offenY = true;
    function ort() { f.style.transform = 'translate3d(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px,0)'; }
    function an() { if (offenX || offenY) return; ziel.style.visibility = ''; f.remove(); if (window.apBuehne) apBuehne.welle(zx, zy, .8); }
    var X = new B.Zahl(x, function (v) { px = v; ort(); if (X && !X.laeuft() && v === zx) { offenX = false; an(); } }, 'gross'), Y = new B.Zahl(y, function (v) { py = v; ort(); if (Y && !Y.laeuft() && v === zy) { offenY = false; an(); } }, 'saftig'); X.ziel(zx); Y.ziel(zy, -900);   // erst hoch, dann hinüber: ein Bogen
  }
})();
