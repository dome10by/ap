// AP – Design-Teil: schöne leere Zustände, Willkommen beim ersten Start, Gruß passt immer in den Kopf.
// Hängt sich nur von außen an (beobachtet die Seite), damit index.html und extras.js unverändert bleiben.
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function lies(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function schreib(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function knoten(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var NS = 'http://www.w3.org/2000/svg';
  function bild(name) { var s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'ico'); var u = document.createElementNS(NS, 'use'); u.setAttribute('href', '#i-' + name); s.appendChild(u); return s; }
  function tipp(stark) { if (typeof window.haptik === 'function') window.haptik(stark); }

  // ── Zusätzliche Icons in den vorhandenen SVG-Vorrat ──
  var ICONS = {
    sonne: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
    mond: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4c0-4.5-4-8.2-9-8.2z"/><circle cx="7.5" cy="11" r="1.1" fill="currentColor"/><circle cx="10.5" cy="7.5" r="1.1" fill="currentColor"/><circle cx="15" cy="7.5" r="1.1" fill="currentColor"/>',
    funken: '<path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/><path d="M19 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    wolke: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 18.5z"/><path d="M3 3l18 18"/>',
    schloss: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    blitz: '<path d="M13 3L5 13.5h6l-1 7.5 8-10.5h-6z"/>',
    leer: '<path d="M4 13.5l2.6-7.2A2 2 0 0 1 8.5 5h7a2 2 0 0 1 1.9 1.3l2.6 7.2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 13.5h4.5l1 2h5l1-2H20"/>',
    stern: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>'
  };
  (function () {
    var vorrat = document.querySelector('svg symbol') && document.querySelector('svg symbol').parentNode;
    if (!vorrat) { vorrat = document.createElementNS(NS, 'svg'); vorrat.setAttribute('width', '0'); vorrat.setAttribute('height', '0'); vorrat.style.position = 'absolute'; document.body.insertBefore(vorrat, document.body.firstChild); }
    Object.keys(ICONS).forEach(function (n) {
      if (document.getElementById('i-' + n)) return;
      var s = document.createElementNS(NS, 'symbol'); s.setAttribute('id', 'i-' + n); s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = ICONS[n]; vorrat.appendChild(s);
    });
  })();

  // ── Leere Zustände: aus schlichtem Text wird ein freundliches Bild mit Titel und Knopf ──
  function leerZustand(o) {
    var w = knoten('div', 'leer-zustand' + (o.kompakt ? ' kompakt' : '') + (o.fehler ? ' fehler' : ''));
    w.dataset.design = '1';
    var b = knoten('div', 'leer-bild'); b.appendChild(bild(o.icon)); w.appendChild(b);
    w.appendChild(knoten('b', null, o.titel));
    if (o.text) w.appendChild(knoten('span', null, o.text));
    if (o.knopf) { var k = knoten('button'); k.type = 'button'; k.appendChild(bild(o.knopfIcon || 'plus')); k.appendChild(document.createTextNode(o.knopf)); k.onclick = function () { tipp(); o.los(); }; w.appendChild(k); }
    return w;
  }
  function istFehler(t) { return /online|Verbindung|nicht geklappt/i.test(t || ''); }
  function eingabeFokus(liste) { var f = document.querySelector('form[data-liste="' + liste + '"] input'); if (f) f.focus(); }
  function terminSchreiben() {
    var d = window.gewaehlt instanceof Date ? window.gewaehlt : new Date();
    var heute = new Date(); heute.setHours(0, 0, 0, 0);
    var diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - heute) / 86400000);
    var vorne = diff === 0 ? 'Heute ' : diff === 1 ? 'Morgen ' : diff === 2 ? 'Übermorgen ' : 'Am ' + d.getDate() + '.' + (d.getMonth() + 1) + '. ';
    if (typeof window.zeigeAnsicht === 'function') window.zeigeAnsicht('chat');
    var f = $('t'); if (!f) return;
    f.value = vorne; f.dispatchEvent(new Event('input'));   // Senden-Knopf und Live-Vorschau passen sich an (sonst alte Vorschau)
    setTimeout(function () { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (e) {} }, 60);
  }
  function vorbei() { var d = window.gewaehlt, h = new Date(); h.setHours(0, 0, 0, 0); return d instanceof Date && d < h; }
  function verschoenere(n) {
    if (!n || n.nodeType !== 1 || n.dataset.design) return;
    var eltern = n.parentNode, id = eltern && eltern.id, text = n.textContent || '', neu = null;
    if (n.classList.contains('leerhinweis')) {
      if (istFehler(text)) neu = leerZustand({ icon: 'wolke', titel: 'Keine Verbindung', text: 'Bist du online? Versuch es gleich nochmal.', fehler: true, kompakt: true });
      else if (/Versuch es .*nochmal/i.test(text)) neu = leerZustand({ icon: 'wolke', titel: 'Hat gerade nicht geklappt', text: text.replace(/[\u{1F300}-\u{1FAFF}☀-➿]️?/gu, '').trim(), fehler: true, kompakt: true });   // Fehlertext vom Google-Teil, nicht „Nichts gefunden“
      else if (id === 'l-einkauf') neu = leerZustand({ icon: 'einkauf', titel: 'Die Einkaufsliste ist leer', text: 'Schreib unten, was du brauchst – z. B. „Milch, Eier und Brot“.', knopf: 'Etwas hinzufügen', los: function () { eingabeFokus('einkauf'); } });
      else if (id === 'l-todo') neu = leerZustand({ icon: 'todo', titel: 'Alles erledigt', text: 'Keine offenen To-dos. Stark! Neue Aufgaben tippst du einfach unten ein.', knopf: 'Neues To-do', los: function () { eingabeFokus('todo'); } });
      else if (id === 'tagTermine') neu = leerZustand({ icon: 'kal', titel: 'Nichts eingetragen', text: 'Dieser Tag ist noch frei.', kompakt: true, knopf: vorbei() ? null : 'Termin eintragen', los: terminSchreiben });   // „Am 10.12.“ an einem vergangenen Tag hieße nächstes Jahr
      else if (id === 'sucheErgebnis') neu = leerZustand({ icon: 'suche', titel: 'Nichts gefunden', text: text.replace(/[\u{1F300}-\u{1FAFF}☀-➿]️?/gu, '').trim(), kompakt: true });
      else { n.dataset.design = '1'; return; }
    } else if (n.classList.contains('hkarte') && n.classList.contains('leer')) {
      n.dataset.design = '1'; n.textContent = '';
      var fehler = istFehler(text) || /keine Verbindung/i.test(text);
      n.appendChild(bild(fehler ? 'wolke' : 'funken'));
      var t = knoten('div');
      t.appendChild(knoten('b', null, fehler ? 'Gerade keine Verbindung' : 'Heute und morgen frei'));
      t.appendChild(knoten('small', null, fehler ? 'Ich versuch es gleich nochmal.' : 'Genieß es – oder schreib mir einen Termin.'));
      n.appendChild(t);
      return;
    }
    if (neu) n.replaceWith(neu);
  }
  function durchsuche(wurzel) {
    if (wurzel.nodeType !== 1) return;
    if (wurzel.matches('.leerhinweis, .hkarte.leer')) verschoenere(wurzel);
    wurzel.querySelectorAll && wurzel.querySelectorAll('.leerhinweis, .hkarte.leer').forEach(verschoenere);
  }
  new MutationObserver(function (liste) {
    liste.forEach(function (m) { m.addedNodes.forEach(durchsuche); });
  }).observe(document.body, { childList: true, subtree: true });
  durchsuche(document.body);

  // ── Gruß: wird bei langem Namen kleiner statt abgeschnitten ──
  var gruss = $('gruss');
  var passtFuer = '';
  function gruessPassen() {   // misst nur neu, wenn sich Name, Breite oder Schriftgröße ändern
    if (!gruss) return;
    var fuer = [gruss.textContent, window.innerWidth, document.documentElement.getAttribute('style')].join('|'); if (fuer === passtFuer) return;
    gruss.style.removeProperty('--gruss-groesse');
    var platz = gruss.clientWidth, g = 14; if (!platz) return;   // noch unsichtbar, später noch einmal
    while (gruss.scrollWidth > platz && g > 11) { g--; gruss.style.setProperty('--gruss-groesse', g + 'px'); }
    passtFuer = fuer;
  }
  if (gruss) {
    new MutationObserver(gruessPassen).observe(gruss, { childList: true, characterData: true, subtree: true });
    window.addEventListener('resize', gruessPassen);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(gruessPassen);
    requestAnimationFrame(gruessPassen); setTimeout(gruessPassen, 600);
  }

  // ── Willkommen: kurze Einführung beim allerersten Start ──
  var SEITEN = [
    { bild: 'logo', titel: function () { var n = typeof window.apName === 'function' ? window.apName() : ''; return n ? 'Hallo ' + n + '!' : 'Hallo, ich bin AP'; },
      text: 'Du schreibst, woran du denken willst. AP erinnert dich.' },
    { bild: 'chat', titel: 'Schreib einfach drauflos', text: 'AP versteht Uhrzeiten, Wiederholungen und Geburtstage.' },
    { bild: 'kacheln', titel: 'Alles an einem Ort', text: 'Drei Orte: Heute, Kalender, Listen. In Listen wischst du nach rechts zum Abhaken.' },
    { bild: 'farben', titel: 'Mach es zu deinem AP', text: '14 Designs, hell und dunkel. Du findest sie oben in den Einstellungen.' }
  ];
  function seitenBild(art) {
    var b = knoten('div', 'w-bild');
    if (art === 'logo') return b;   // hier spricht die Landschaft allein
    if (art === 'chat') {
      var c = knoten('div', 'w-chat');
      c.appendChild(knoten('i', 'w-ich', 'Morgen 9 Uhr Zahnarzt'));
      var a = knoten('i', 'w-ap', 'Zahnarzt'); var s = knoten('small'); s.appendChild(bild('glocke')); s.appendChild(document.createTextNode('Morgen 09:00 · 30 Min vorher')); a.appendChild(s); c.appendChild(a);
      c.appendChild(knoten('i', 'w-ich', 'Milch auf die Einkaufsliste'));
      b.appendChild(c);
    } else if (art === 'kacheln') {
      var k = knoten('div', 'w-kacheln');
      [['kal', 'Kalender'], ['einkauf', 'Einkauf'], ['todo', 'To-dos'], ['ziel', 'Gewohnheiten']].forEach(function (x) { var d = knoten('div'); d.appendChild(bild(x[0])); d.appendChild(document.createTextNode(x[1])); k.appendChild(d); });
      b.appendChild(k);
    } else {
      var f = knoten('div', 'w-farben');
      ['aurora', 'ozean', 'sonne', 'rose', 'graphit', 'oled'].forEach(function (k) { var e = knoten('b'); e.className = 'g-probe'; e.dataset.probe = k; f.appendChild(e); });
      b.appendChild(f);
    }
    return b;
  }
  var offen = false;
  function willkommen() {
    if (offen || $('willkommen')) return; offen = true;
    var w = knoten('div'); w.id = 'willkommen'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Willkommen bei AP');
    var oben = knoten('div', 'w-oben'), ueber = knoten('button', null, 'Überspringen'); ueber.type = 'button'; oben.appendChild(ueber); w.appendChild(oben);
    var bahn = knoten('div', 'w-bahn'), punkte = knoten('div', 'w-punkte');
    SEITEN.forEach(function (s, i) {
      var sei = knoten('section', 'w-seite' + (i === 0 ? ' an' : ''));
      sei.appendChild(seitenBild(s.bild));
      sei.appendChild(knoten('h1', null, typeof s.titel === 'function' ? s.titel() : s.titel));
      sei.appendChild(knoten('p', null, s.text));
      bahn.appendChild(sei); punkte.appendChild(knoten('i', i === 0 ? 'an' : null));
    });
    w.appendChild(bahn);
    var unten = knoten('div', 'w-unten'), weiter = knoten('button', 'weiter', 'Weiter'); weiter.type = 'button';
    unten.appendChild(punkte); unten.appendChild(weiter); w.appendChild(unten);
    var himmel = null, lw = window.apGlas ? knoten('div', 'licht') : null; if (lw) { lw.setAttribute('aria-hidden', 'true'); w.insertBefore(lw, w.firstChild); }
    document.body.appendChild(w); if (lw) himmel = new apGlas.Licht(lw, [[[.1, .15, 1], [.9, .1, .85], [.9, .7, 1], [.1, .9, .9]], [[.9, .1, .95], [.2, .3, .8], [.1, .8, 1.05], [.95, .75, .9]], [[.5, .05, 1.05], [.95, .6, .85], [.05, .5, .95], [.6, .98, .95]]]);   // beim Weiterwischen fließt das Licht mit
    function malTag() { if (himmel) himmel.lage.setze(bahn.scrollLeft / Math.max(1, bahn.clientWidth * (SEITEN.length - 1)) * 2); }
    weiter.focus({ preventScroll: true });   // Tastatur/VoiceOver starten im Dialog, nicht dahinter
    var nr = 0;
    function zeige(i) { nr = i; bahn.scrollTo({ left: i * bahn.clientWidth, behavior: 'smooth' }); }
    function markiere(i) {
      if (i === markiere.letzt) return; markiere.letzt = i; nr = i;
      Array.prototype.forEach.call(punkte.children, function (p, j) { p.classList.toggle('an', j === i); });
      Array.prototype.forEach.call(bahn.children, function (p, j) { p.classList.toggle('an', j === i); });
      weiter.textContent = i === SEITEN.length - 1 ? 'Los geht’s' : 'Weiter';
      tipp();
    }
    markiere.letzt = 0;
    bahn.addEventListener('scroll', function () { malTag(); markiere(Math.round(bahn.scrollLeft / Math.max(1, bahn.clientWidth))); }, { passive: true });
    function fertig() {
      schreib('ap_willkommen', '1'); tipp(true);
      w.classList.add('zu'); document.removeEventListener('keydown', taste);
      setTimeout(function () { w.remove(); offen = false; var f = $('t'); if (f && window.matchMedia('(min-width: 860px)').matches) f.focus(); }, 340);
    }
    function taste(e) { if (e.key === 'Escape') fertig(); else if (e.key === 'ArrowRight' || (e.key === 'Enter' && e.target.tagName !== 'BUTTON')) { e.preventDefault(); weiter.click(); } else if (e.key === 'ArrowLeft' && nr > 0) zeige(nr - 1); }   // Enter auf einem Knopf (z. B. „Überspringen“) drückt diesen Knopf
    weiter.onclick = function () { if (nr >= SEITEN.length - 1) fertig(); else zeige(nr + 1); };
    ueber.onclick = fertig;
    document.addEventListener('keydown', taste);
  }
  window.apWillkommen = willkommen;
  function vielleichtWillkommen() {
    if (lies('ap_willkommen') || document.body.classList.contains('ohne-code')) return;
    var verlauf = []; try { verlauf = JSON.parse(lies('ap_verlauf') || '[]'); } catch (e) {}
    if (verlauf.length > 2) { schreib('ap_willkommen', '1'); return; }   // kennt AP schon
    willkommen();
  }
  function start() {
    setTimeout(vielleichtWillkommen, 250);
    // nach dem Einrichten (Link eingefügt) ebenfalls zeigen
    new MutationObserver(function () { if (!document.body.classList.contains('ohne-code')) setTimeout(vielleichtWillkommen, 350); })
      .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // ── Zusatz-Teile: Zeichen-Plus durch das echte Icon ersetzen, Teilen mit Icon ──
  ICONS.teilen = '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>';
  (function () {
    var v = document.querySelector('svg symbol') && document.querySelector('svg symbol').parentNode;
    if (v && !$('i-teilen')) { var s = document.createElementNS(NS, 'symbol'); s.setAttribute('id', 'i-teilen'); s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = ICONS.teilen; v.appendChild(s); }
  })();
  function plusIcon(knopf, text) {
    if (!knopf || knopf.dataset.design) return; knopf.dataset.design = '1';
    knopf.textContent = ''; knopf.appendChild(bild('plus')); if (text) knopf.appendChild(document.createTextNode(text));
  }
  function zusatzTeile() {
    var t = $('neuTerminTipp'); if (t && /^[＋+]/.test(t.textContent)) plusIcon(t, 'Termin');
    var n = document.querySelector('.neuknopf'); if (n && /^[＋+]$/.test(n.textContent.trim())) plusIcon(n);
    var e = document.querySelector('#eigenForm .rund'); if (e && /^[＋+]$/.test(e.textContent.trim())) plusIcon(e);
    var te = $('eigenTeilen'); if (te && !te.dataset.design) { te.dataset.design = '1'; te.insertBefore(bild('teilen'), te.firstChild); }
  }
  zusatzTeile();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', zusatzTeile);
  setTimeout(zusatzTeile, 400);

  // ── „Was ist neu“: einmal nach dem großen Update zeigen (nur wer AP schon kannte) ──
  var NEU = 4;   // bei der nächsten großen Neuerung erhöhen und PUNKTE anpassen
  var PUNKTE = [
    ['heute', 'Dein nächster Termin ganz groß', 'Wisch über die Uhrzeit und du blätterst durch den Tag. Antippen öffnet den Termin.'],
    ['farbe', 'Glas und Licht', 'Sechs Designs mit eigenem Licht, hell und dunkel. Beim Wechseln fließt das Licht mit.'],
    ['todo', 'Abhaken ohne Umweg', 'Tipp auf To-dos oder Einkauf: Ein Fenster geht auf, dort hakst du ab und trägst ein.'],
    ['chat', 'Der Chat hat seinen eigenen Platz', 'Unten rechts. Ein Punkt zeigt dir, wenn AP etwas geschrieben hat.'],
    ['zahnrad', 'Einstellungen aufgeräumt', 'Eine Übersicht und dahinter Seiten. Support und Anleitung findest du unter Hilfe und Support.']
  ];
  function wasIstNeu() {
    if (typeof blattAuf !== 'function') return;
    var b = $('blattWasIstNeu');   // eigene Kennung: „blattNeu“ gehört dem Termin-Formular
    if (!b) {
      b = knoten('div', 'blatt'); b.id = 'blattWasIstNeu'; b.hidden = true;
      b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-labelledby', 'neuTitel');
      b.appendChild(knoten('div', 'griff'));
      var h = knoten('h2', null, 'Neu in AP'); h.id = 'neuTitel'; b.appendChild(h);
      b.appendChild(knoten('p', 'neu-unter', 'AP sieht ab jetzt anders aus. Deine Termine, Listen und Einstellungen sind unverändert da.'));
      var ul = knoten('ul', 'neu-liste');
      PUNKTE.forEach(function (p) {
        var li = knoten('li'); var i = knoten('span', 'neu-ico'); i.appendChild(bild(p[0])); li.appendChild(i);
        var t = knoten('div'); t.appendChild(knoten('b', null, p[1])); t.appendChild(knoten('span', null, p[2])); li.appendChild(t);
        ul.appendChild(li);
      });
      b.appendChild(ul);
      var ok = knoten('button', 'knopf', 'Los geht’s'); ok.type = 'button';
      ok.onclick = function () { tipp(true); if (typeof blattZu === 'function') blattZu(); };
      b.appendChild(ok);
      document.body.appendChild(b);
    }
    schreib('ap_neu', String(NEU));
    blattAuf(b);
  }
  window.apWasIstNeu = wasIstNeu;
  var warNeuling = !lies('ap_willkommen');
  setTimeout(function () {
    if ((+lies('ap_neu') || 0) >= NEU) return;
    var verlauf = []; try { verlauf = JSON.parse(lies('ap_verlauf') || '[]'); } catch (e) {}
    // Wer gerade zum ersten Mal da ist, bekommt die Einführung – die zeigt schon alles
    if ($('willkommen') || (warNeuling && verlauf.length <= 2)) { schreib('ap_neu', String(NEU)); return; }
    if (document.body.classList.contains('ohne-code') || (typeof offenesBlatt !== 'undefined' && offenesBlatt)) return;
    wasIstNeu();
  }, 1200);

  // ── Bewegung „Federnd“: Haken ploppt beim Abhaken, :active greift auch auf dem iPhone ──
  document.addEventListener('touchstart', function () {}, { passive: true });   // sonst kennt iOS-Safari kein :active
  document.addEventListener('click', function (e) {
    var h = e.target.closest && e.target.closest('.haken'); if (!h) return;
    var zeile = h.closest('.eintrag');
    if (!zeile || !zeile.classList.contains('erledigt')) return;   // nur beim Abhaken, nicht beim Zurücknehmen
    h.classList.remove('plopp'); void h.offsetWidth; h.classList.add('plopp');
  });
  document.addEventListener('animationend', function (e) { if (e.animationName === 'f-plopp') e.target.classList.remove('plopp'); });

  // ── Im Farben-Blatt: Einführung nochmal ansehen ──
  var blatt = $('blattThema');
  if (blatt) {
    var nochmal = knoten('button'); nochmal.type = 'button';
    nochmal.appendChild(bild('funken')); nochmal.appendChild(knoten('span', null, 'Einführung nochmal ansehen'));
    nochmal.onclick = function () { if (typeof window.blattZu === 'function') window.blattZu(); willkommen(); };
    blatt.appendChild(knoten('h3', 'gruppe', 'AP kennenlernen'));
    var kennen = knoten('div', 'aktionen'); kennen.appendChild(nochmal); blatt.appendChild(kennen);
    var neuK = knoten('button'); neuK.type = 'button';
    neuK.appendChild(bild('stern')); neuK.appendChild(knoten('span', null, 'Was ist neu?'));
    neuK.onclick = wasIstNeu;
    kennen.appendChild(neuK);
  }
})();
