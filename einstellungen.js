// AP 2.0: Einstellungen mit Hauptseite und Unterseiten, dazu der Designwechsel aus dem Finger heraus.
// Die Bedienteile gehören weiter ihren Modulen (push.js, sicherung.js, sicherheit.js …). Hier werden sie nur einsortiert.
(function () {
  'use strict';
  var blatt = $('blattThema'), kopf = blatt && blatt.querySelector('.blattkopf'), h2 = $('themaTitel'); if (!kopf) return;
  function neu(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function setze(e, t) { if (e.textContent !== t) e.textContent = t; }

  // ── Aufteilung ──
  var SEITEN = [
    ['aussehen', 'Erscheinungsbild', 'farbe', 'Farben und Schrift'],
    ['mitteilungen', 'Mitteilungen', 'glocke', 'Erinnerungen und Tagesplan'],
    ['kalender', 'Kalender', 'kal', 'Feiertage und Farben'],
    ['mitdenken', 'Mitdenken', 'uhr', 'Vorschläge und Nachfragen'],
    ['gedaechtnis', 'Gedächtnis', 'fest', 'Was AP sich gemerkt hat'],
    ['schule', 'Schule', 'schule', 'Stundenplan und Hausaufgaben'],
    ['widget', 'Schnellzugriff', 'widget', 'Einfügen, Teilen, Widget und Siri'],
    ['sicherung', 'Datensicherung', 'sicherung', 'Eine Kopie zum Aufheben'],
    ['sicherheit', 'Sicherheit', 'schild', 'Anmeldung, AP‑Link, Abmelden'],
    ['freunde', 'Freunde einladen', 'leute', 'Wer ein Konto anlegen darf'],
    ['hilfe', 'Hilfe und Support', 'hilfe', 'Einführung, Gesten, Fragen und Ideen'],
    ['ueber', 'Über AP', 'info', 'Made by Dominic.M']
  ];
  var menue = neu('div', 'einst-menue'), seite = {}, zeile = {}, offen = '';
  // Wie soll AP dich nennen? Gespeichert wird beim Verlassen des Felds, wie in den iPhone-Einstellungen
  var nZeile = neu('label', 'einst-zeile ez-name'), nText = neu('span', 'ez-text'), nFeld = neu('input'); nText.append(neu('b', null, 'Dein Name'), neu('small', null, 'So begrüßt dich AP')); nFeld.maxLength = 40; nFeld.autocomplete = 'given-name'; nFeld.enterKeyHint = 'done'; nFeld.placeholder = 'Eintragen'; nFeld.id = 'nameFeld'; nZeile.append(ico('ich'), nText, nFeld); menue.appendChild(nZeile);
  nFeld.onchange = function () { (window.nameNehmen || function (n) { try { localStorage.setItem('ap_name', n); } catch (e) {} })(nFeld.value, true); }; nFeld.onkeydown = function (e) { if (e.key === 'Enter') nFeld.blur(); };
  // AP behalten: Die Zeile steht nur da, solange AP hier noch im Browser steckt (apGast.behalten, die Schritte zeigt mitnehmen.js)
  var bZeile = neu('button', 'einst-zeile'), bText = neu('span', 'ez-text'), bTitel = neu('b'), bUnter = neu('small'); bZeile.type = 'button'; bZeile.id = 'heimZeile'; bZeile.hidden = true; bText.append(bTitel, bUnter); bZeile.append(ico('handy'), bText, neu('span', 'ez-wert'), ico('rechts')); menue.appendChild(bZeile);
  bZeile.onclick = function () { haptik(); apGast.behalte(); };
  function ab(titel) {   // eine Überschrift und alles bis zur nächsten
    var h = [].filter.call(blatt.querySelectorAll('h3.gruppe'), function (x) { return x.textContent === titel; })[0], l = []; if (!h) return l;
    for (var e = h; e && (e === h || !e.matches('h3.gruppe')); e = e.nextElementSibling) l.push(e); return l;
  }
  function hin(id, l) { l.forEach(function (e) { if (e) seite[id].appendChild(e); }); }
  SEITEN.forEach(function (s) {
    var d = seite[s[0]] = neu('section', 'einst-seite'), z = zeile[s[0]] = neu('button', 'einst-zeile'), t = neu('span', 'ez-text'); d.hidden = true; d.dataset.seite = s[0]; d.setAttribute('aria-label', s[1]); z.hidden = s[0] === 'freunde';   // kommt erst mit dem Ja vom Server (konto.js)
    z.type = 'button'; z.dataset.seiteAuf = s[0]; t.append(neu('b', null, s[1]), neu('small', null, s[3])); z.append(ico(s[2]), t, neu('span', 'ez-wert'), ico('rechts')); z.onclick = function () { haptik(); auf(s[0]); }; menue.appendChild(z);
  });
  var push = [$('erinnertBox'), $('pushBox') && $('pushBox').previousElementSibling, $('pushBox'), $('pushInfo')], plan = $('tagesplanWahl') ? [$('tagesplanWahl'), $('tagesplanWahl').nextElementSibling] : [];
  hin('mitteilungen', push.concat(plan));
  hin('aussehen', ab('Hell oder Dunkel').concat(ab('Schriftgröße'), ab('Farbdesign'), ab('Akzentfarbe'), [$('autoHinweis')]));   // wer schlecht sieht, sucht die Schrift und nicht die Farben
  // Schnell rein: was auf diesem Gerät ohne Einrichtung geht. Widget und Siri brauchen einen AP-Link und stehen darunter
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, wege = neu('ul', 'schnellwege');
  [['Bildschirmfoto oder Nachricht', 'Kopieren, in AP auf das Plus tippen, dann „Aus Nachricht oder Bild“ und „Einfügen“.'], ['Sprechen', ios ? 'Tippe auf das Mikrofon deiner Tastatur und rede einfach drauflos.' : 'Tippe auf das Mikrofon im Schreibfeld und rede einfach drauflos.']].concat(ios ? [] : [['Aus anderen Apps teilen', 'Ist AP installiert, steht es im Teilen-Menü. Text und Bilder kommen direkt an.'], ['AP-Symbol gedrückt halten', 'Oder am PC rechts anklicken: Von dort geht es direkt zu „Kopf leeren“, zum Einkauf oder zu „Was schaffe ich jetzt?“.']])
    .forEach(function (x) { var z = neu('li'); z.append(neu('b', null, x[0]), neu('span', null, x[1])); wege.append(z); });
  hin('widget', [neu('h3', 'gruppe', 'Schnell rein'), wege].concat(ab('Home-Widget'), ab('Siri')));
  hin('sicherung', ab('Datensicherung')); hin('sicherheit', ab('Sicherheit'));
  var hilfe = ab('AP kennenlernen')[1], sup = $('supportKnopf'), anl = neu('a', 'einst-link'); anl.href = 'anleitung.html'; anl.target = '_blank'; anl.rel = 'noopener'; anl.append(ico('ablage'), neu('span', null, 'Anleitung öffnen'));
  ab('AP kennenlernen').forEach(function (e) { e.remove(); });
  // Alle Gesten zum Nachschlagen (gesten.js, lädt erst hier)
  window.apGesten = function () { if (window.apGestenZeigen) return apGestenZeigen(); var s = neu('script'); s.src = 'gesten.js'; s.onload = function () { apGestenZeigen(); }; s.onerror = function () { s.remove(); toast('Keine Verbindung. Versuch es gleich nochmal.'); }; document.body.appendChild(s); };
  var gesten = neu('button'); gesten.type = 'button'; gesten.id = 'gestenKnopf'; gesten.append(ico('geste'), neu('span', null, matchMedia('(hover: hover) and (pointer: fine)').matches ? 'Was deine Maus kann' : 'Was deine Finger können')); gesten.onclick = function () { haptik(); apGesten(); };
  if (hilfe) { hilfe.insertBefore(sup, hilfe.firstChild); hilfe.append(gesten, anl); hin('hilfe', [hilfe]); }
  var tasten = document.querySelector('.tastenhilfe'); if (tasten && hilfe) { tasten.insertBefore(neu('h3', null, 'Tastenkürzel'), tasten.firstChild); hilfe.appendChild(tasten); tasten.hidden = false; }
  hin('kalender', [neu('label', null, 'Feiertage'), document.querySelector('.landwahl'), neu('label', null, 'Farben der Termine'), $('legende'), neu('div', 'hinweisleise', 'AP erkennt die Art eines Termins am Namen. „Zahnarzt“ wird zu Gesundheit, „Training“ zu Sport.')]);
  var u = seite.ueber, marke = neu('div', 'ueber-marke'); marke.append(neu('b', null, 'AP'), neu('i', null, '.')); marke.setAttribute('aria-label', 'AP');
  u.append(marke, neu('p', 'ueber-text', 'Dein persönlicher Assistent für Termine, Listen und alles, woran du denken willst.'), neu('p', 'creator', 'Made by Dominic.M'), neu('p', 'hinweisleise', 'Keine Werbung, kein Verkauf deiner Daten.'));
  // Eine Seite mit nur einem Thema braucht dessen Überschrift nicht noch einmal
  ['sicherung', 'sicherheit'].forEach(function (id) { var h = seite[id].querySelector('h3.gruppe'); if (h) h.classList.add('unsichtbar'); });
  kopf.after(menue); SEITEN.forEach(function (s) { blatt.appendChild(seite[s[0]]); });
  [].slice.call(blatt.children).forEach(function (e) { if (e !== kopf && e !== menue && !e.matches('.einst-seite, .gastbox')) seite.widget.appendChild(e); });   // nichts verlieren, was später dazukommt
  var zurueck = neu('button', 'einst-zurueck'); zurueck.type = 'button'; zurueck.setAttribute('aria-label', 'Zurück zu den Einstellungen'); zurueck.appendChild(ico('links')); zurueck.hidden = true; kopf.insertBefore(zurueck, h2);

  // ── Werte rechts in den Zeilen, leere Seiten verschwinden (als Gast gibt es keinen Geheimcode) ──
  function wert(id, t) { setze(zeile[id].querySelector('.ez-wert'), t || ''); }
  function hatInhalt(id) { return [].some.call(seite[id].children, function (e) { return !e.hidden && e.style.display !== 'none' && !e.classList.contains('unsichtbar') && getComputedStyle(e).display !== 'none'; }); }
  function werte() {
    if (document.activeElement !== nFeld) nFeld.value = apName();
    var b = window.apGast && apGast.behalten ? apGast.behalten() : ''; bZeile.hidden = !b; setze(bTitel, b === 'app' ? 'AP in ' + (apGast.ios ? 'Safari' : 'deinem Browser') + ' öffnen' : b === 'ios' ? 'Auf den Home‑Bildschirm' : 'AP installieren'); setze(bUnter, b === 'app' ? 'Deine Einträge nimmst du mit' : 'Dann öffnet es sich wie jede andere App');
    var f = apFarben(), t = THEMEN_LISTE.filter(function (x) { return x.id === f.thema; })[0]; wert('aussehen', t && t.name);
    var e = window.apErinnert ? apErinnert() : ''; wert('mitteilungen', { zu: 'An', aus: 'Aus' }[e]); setze(zeile.mitteilungen.querySelector('small'), e === 'offen' ? 'Erinnert dich, wenn AP offen ist' : 'Erinnerungen und Tagesplan'); setze(zeile.widget.querySelector('small'), document.documentElement.hasAttribute('data-gast') ? 'Einfügen, Sprechen, Teilen' : 'Einfügen, Teilen, Widget und Siri');
    var l = $('landWahl'); wert('kalender', l && l.value ? l.options[l.selectedIndex].text : ''); wert('ueber', '4.0'); wert('schule', window.apSchuleAn && apSchuleAn() ? 'An' : 'Aus');
    var versteckt = SEITEN.filter(function (s) { return seite[s[0]].hidden; }); versteckt.forEach(function (s) { seite[s[0]].hidden = false; }); SEITEN.forEach(function (s) { zeile[s[0]].hidden = !hatInhalt(s[0]); }); versteckt.forEach(function (s) { seite[s[0]].hidden = true; });
  }

  // ── Hinein und zurück: der Zeilenname wird zur Überschrift ──
  function fliege(e, von, zu) {
    if (apBew.ruhig() || !von.width || !zu.width) return; var s = von.height / zu.height, z = apBew.lupe(e);
    apBew.spiel(e, [{ transformOrigin: '0 0', transform: 'translate(' + ((von.left - zu.left) / z).toFixed(1) + 'px,' + ((von.top - zu.top) / z).toFixed(1) + 'px) scale(' + s.toFixed(3) + ')' }, { transformOrigin: '0 0', transform: 'none' }], 340, 'cubic-bezier(.2,.9,.25,1)');
  }
  function auf(id, still) {
    if (!seite[id]) return; if (offen) seite[offen].hidden = true;
    var name = zeile[id].querySelector('b'), von = name.getBoundingClientRect(), s = SEITEN.filter(function (x) { return x[0] === id; })[0]; menue.dataset.oben = blatt.scrollTop;
    offen = id; blatt.classList.add('unter-seite'); menue.hidden = true; seite[id].hidden = false; zurueck.hidden = false; h2.lastChild.textContent = s[1]; blatt.scrollTop = 0;
    if (id === 'aussehen') streifen();
    if (!still) { var r = document.createRange(); r.selectNodeContents(h2.lastChild); fliege(h2, von, r.getBoundingClientRect()); apBew.spiel(seite[id], [{ opacity: 0, transform: 'translateX(26px)' }, { opacity: 1, transform: 'none' }], 300, 'cubic-bezier(.2,.9,.25,1)'); zurueck.focus({ preventScroll: true }); }
  }
  function zu(still) {
    if (!offen) return; var id = offen, r = document.createRange(); r.selectNodeContents(h2.lastChild); var von = r.getBoundingClientRect();
    offen = ''; seite[id].hidden = true; seite[id].style.transform = ''; menue.hidden = false; zurueck.hidden = true; blatt.classList.remove('unter-seite'); h2.lastChild.textContent = 'Einstellungen'; werte();
    if (still) return; blatt.scrollTop = +menue.dataset.oben || 0; var name = zeile[id].querySelector('b'); fliege(name, von, name.getBoundingClientRect());
    apBew.spiel(h2, [{ opacity: 0, transform: 'translateX(-20px)' }, { opacity: 1, transform: 'none' }], 260); zeile[id].focus({ preventScroll: true });
  }
  zurueck.onclick = function () { haptik(); zu(); };
  // Nach rechts wischen geht zurück, wie überall auf dem iPhone. Die Seite hängt dabei am Finger.
  (function () {
    var s = null, w = {};
    function weg(x) { return { transform: x ? 'translate3d(' + x.toFixed(1) + 'px,0,0)' : '', opacity: x ? String(Math.max(.3, 1 - x / 420)) : '' }; }
    blatt.addEventListener('pointerdown', function (e) { if (!offen || e.pointerType === 'mouse' || !e.isPrimary || e.target.closest('input, select, textarea, .akzente, .blattkopf')) return; s = { x: e.clientX, y: e.clientY, id: e.pointerId, t: new apBew.Tempo() }; });
    blatt.addEventListener('pointermove', function (e) {
      if (!s || e.pointerId !== s.id) return; var dx = e.clientX - s.x, dy = e.clientY - s.y; s.t.merke(e.timeStamp, e.clientX);
      if (!s.an) { if (Math.hypot(dx, dy) < 10) return; if (dx < 0 || Math.abs(dy) > dx * .8) { s = null; return; } s.an = true; s.x = e.clientX; s.w = w[offen] = w[offen] || new apBew.Wert([[seite[offen], weg]], 0); try { blatt.setPointerCapture(s.id); } catch (_) {} return; }
      s.w.setze(Math.max(0, dx));
    });
    function aus(e) { if (!s || e.pointerId !== s.id) return; var a = s; s = null; if (!a.an) return; var v = e.type === 'pointerup' ? a.t.lies(e.timeStamp) : 0; if (e.type === 'pointerup' && apBew.wohin(a.w.x, v, 110, 16) > 0) { a.w.setze(0); haptik(); zu(); } else a.w.zu(0, { tempo: v }); }
    blatt.addEventListener('pointerup', aus); blatt.addEventListener('pointercancel', aus);
  })();
  $('themaKnopf').addEventListener('click', function () { zu(true); werte(); });
  // Für Seiten, deren Inhalt erst später kommt (freunde.js)
  window.apEinstSeite = function (id, inhalt) { seite[id].textContent = ''; if (inhalt) seite[id].appendChild(inhalt); else if (offen === id) zu(true); zeile[id].hidden = !inhalt; return seite[id]; };
  window.apEinst = function (id) { if (blatt.hidden || !blatt.classList.contains('an')) $('themaKnopf').click(); auf(id, true); };
  new MutationObserver(function () { if (!offen && blatt.classList.contains('an')) werte(); }).observe($('pushBox') || blatt, { childList: true });

  // ── Designs: jede Kachel zeigt das Licht ihres Designs, dieselben Farben wie der Hintergrund ──
  function streifen() {
    [].forEach.call($('themen').children, function (k) { if (k.querySelector('.g-probe')) return; var p = neu('span', 'g-probe'); p.dataset.probe = k.dataset.wert; p.setAttribute('aria-hidden', 'true'); k.insertBefore(p, k.firstChild); });
  }

  // ── Designwechsel: die neue Farbwelt breitet sich vom Finger aus. Ohne View Transitions blendet design.css weich über. ──
  var punkt = null, vormerk = null, zuletzt = 0, altSetzen = window.farbenSetzen, h = document.documentElement;
  document.addEventListener('click', function (e) { var k = e.target.closest && e.target.closest('#themen button, #modi button, #akzente button, .w-licht button, .w-modus button'); if (!k) return; var r = k.getBoundingClientRect(); punkt = e.clientX || e.clientY ? [e.clientX, e.clientY] : [r.left + r.width / 2, r.top + r.height / 2]; }, true);
  window.farbenSetzen = farbenSetzen = function (schluessel, wert) {
    var p = punkt; punkt = null; if (!p || !document.startViewTransition || apBew.ruhig() || document.hidden || schluessel === 'ap_groesse') return altSetzen(schluessel, wert);
    // Schnelle Wechsel hintereinander: die vorige Wahl sofort setzen, dann diese. So gilt immer die letzte, und niemand wartet auf einen Kreis.
    var eilig = h.apWandel && performance.now() - zuletzt < 160; zuletzt = performance.now(); if (vormerk) vormerk(); if (h.apWandel) h.apWandel.skipTransition();
    if (eilig) { altSetzen(schluessel, wert); if (window.apBuehne) apBuehne.neu(); if (offen === 'aussehen') streifen(); return; }
    h.classList.add('kreis'); var setzen = vormerk = function () { if (vormerk === setzen) vormerk = null; if (setzen) { setzen = null; altSetzen(schluessel, wert); } };
    var w = h.apWandel = document.startViewTransition(function () { if (setzen) setzen(); h.classList.remove('wechsel'); if (window.apBuehne) apBuehne.neu(); if (offen === 'aussehen') streifen(); });
    w.ready.then(function () { var r = Math.hypot(Math.max(p[0], innerWidth - p[0]), Math.max(p[1], innerHeight - p[1])); h.animate({ clipPath: ['circle(0 at ' + p[0] + 'px ' + p[1] + 'px)', 'circle(' + r + 'px at ' + p[0] + 'px ' + p[1] + 'px)'] }, { duration: 480, easing: 'cubic-bezier(.3,.1,.2,1)', pseudoElement: '::view-transition-new(root)' }); }).catch(function () {});
    w.finished.catch(function () {}).then(function () { if (h.apWandel === w) { h.apWandel = null; h.classList.remove('kreis'); } });
  };
  if (blatt.classList.contains('an')) werte();   // jemand war schneller als das Laden
  window.dispatchEvent(new Event('ap-einst'));
  setTimeout(werte, 1500);   // beim Öffnen wird ohnehin neu gelesen, der Start wartet nicht darauf
})();
