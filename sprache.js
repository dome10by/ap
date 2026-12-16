// AP – Spracheingabe im Chat: Mikrofon antippen, „Morgen 15 Uhr Training“ sagen, fertig.
// Kostenlos: nutzt die Spracherkennung des Browsers (Web Speech API, auf dem iPhone die von Safari).
// • Text erscheint live im Feld, die Vorschau aus eingabe.js zeigt dabei schon „Morgen · 15:00 Training“
// • Nach einer kurzen Sprechpause schickt AP den Satz von selbst ab
// • Ins Feld tippen = abbrechen und den Text selbst verbessern, Senden-Knopf = sofort abschicken
// • Kein Mikrofon/keine Erkennung: Hinweis auf das Diktier-Mikrofon der Tastatur (geht immer)
(function () {
  'use strict';
  var knopf = document.getElementById('mikro');
  var feld = document.getElementById('t');
  var form = document.getElementById('f');
  if (!knopf || !feld || !form) return;

  var Erkenner = window.SpeechRecognition || window.webkitSpeechRecognition;
  var PAUSE = 1600;      // so lange Stille nach dem letzten Wort, dann wird abgeschickt
  var HOECHSTENS = 15000; // spätestens dann hört AP auf zuzuhören
  var GESPERRT = 'ap_sprache_gesperrt';

  // ── Stil (nur Themen-Variablen) ──
  var css = document.createElement('style');
  css.textContent =
    '#mikro { position: relative; overflow: hidden; transition: background-color .2s ease, color .2s ease, transform .15s ease; }' +
    '#mikro:active { transform: scale(.92); }' +
    '#mikro .wellen { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; gap: 3px; }' +
    '#mikro .wellen i { width: 3px; height: 16px; border-radius: 2px; background: currentColor; transform: scaleY(.3); animation: apWelle .9s ease-in-out infinite; }' +
    '#mikro .wellen i:nth-child(2) { animation-delay: .15s; } #mikro .wellen i:nth-child(3) { animation-delay: .3s; } #mikro .wellen i:nth-child(4) { animation-delay: .45s; }' +
    '#mikro.hoert .ico { opacity: 0; } #mikro.hoert .wellen { display: flex; }' +
    '#mikro.hoert.spricht .wellen i { animation-duration: .5s; }' +
    '@keyframes apWelle { 0%, 100% { transform: scaleY(.3); } 50% { transform: scaleY(1); } }' +
    '#f.hoert input { border-color: var(--rot); font-style: italic; }' +
    '#f.hoert input::placeholder { color: var(--rot); opacity: .85; }' +
    '#f.hoert .rund:not(.leise) { opacity: 1; filter: none; }' +
    '@media (prefers-reduced-motion: reduce) { #mikro .wellen i { animation: none; transform: scaleY(.7); } #mikro { transition: none; } }';
  document.head.appendChild(css);

  var wellen = document.createElement('span');
  wellen.className = 'wellen'; wellen.setAttribute('aria-hidden', 'true');
  wellen.innerHTML = '<i></i><i></i><i></i><i></i>';
  knopf.appendChild(wellen);

  function haptikSicher(stark) { try { if (typeof haptik === 'function') haptik(stark); } catch (e) {} }
  function hinweis(t) { try { if (typeof toast === 'function') toast(t); } catch (e) {} }
  function feldGeaendert() { feld.dispatchEvent(new Event('input', { bubbles: true })); }   // Senden-Knopf + Live-Vorschau aktualisieren
  function tastaturHinweis(text) { feld.focus(); hinweis(text || 'Tipp auf das 🎙️ unten auf der Tastatur und sprich einfach.'); }

  // Safari wiederholt manchmal Teilstücke („Morgen Morgen 15 Morgen 15 Uhr“): nur Neues anhängen
  function zusammensetzen(ergebnisse) {
    var t = '';
    for (var i = 0; i < ergebnisse.length; i++) {
      var s = String(ergebnisse[i][0] && ergebnisse[i][0].transcript || '').trim();
      if (!s) continue;
      var a = t.toLowerCase(), b = s.toLowerCase();
      if (b.indexOf(a) === 0) t = s;               // neues Stück enthält schon alles bisherige
      else if (a.slice(-b.length) === b) continue; // schon drin
      else t += (t ? ' ' : '') + s;
    }
    return t;
  }
  function aufraeumen(t) {
    t = String(t || '').replace(/\s+/g, ' ').trim().replace(/[.。]+$/, '');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  var lauf = null;   // { erk, text, abschicken, abbrechen, stille, ende }
  var platzhalterVorher = feld.placeholder;

  function zustand(an) {
    knopf.classList.toggle('hoert', an);
    form.classList.toggle('hoert', an);
    knopf.setAttribute('aria-label', an ? 'Zuhören beenden' : 'Sprechen');
    knopf.setAttribute('aria-pressed', an ? 'true' : 'false');
    feld.placeholder = an ? 'Ich höre zu …' : platzhalterVorher;
    if (!an) knopf.classList.remove('spricht');
  }

  function stoppen(wie) {   // wie: 'senden' | 'behalten' | 'weg'
    if (!lauf) return;
    lauf.wie = wie;
    clearTimeout(lauf.stille); clearTimeout(lauf.ende);
    try { lauf.erk.stop(); } catch (e) {}
    // Manche Browser melden kein onend – dann nach kurzer Zeit selbst abschließen
    var l = lauf;
    setTimeout(function () { if (lauf === l) fertig(); }, 900);
  }

  function fertig() {
    var l = lauf; if (!l) return;
    lauf = null;
    clearTimeout(l.stille); clearTimeout(l.ende);
    zustand(false);
    var text = aufraeumen(l.text);
    if (l.wie === 'weg') { feld.value = l.vorher; feldGeaendert(); return; }
    if (l.wie === 'behalten') { feld.value = text || l.vorher; feldGeaendert(); feld.focus(); return; }
    if (!text) { feld.value = l.vorher; feldGeaendert(); if (!l.fehler) hinweis('Ich hab nichts gehört. Tipp nochmal aufs Mikrofon.'); return; }
    haptikSicher();
    feld.value = ''; feldGeaendert();
    if (typeof window.senden === 'function') window.senden(text);
    else { feld.value = text; feldGeaendert(); form.requestSubmit ? form.requestSubmit() : form.submit(); }
  }

  function starten() {
    var erk;
    try { erk = new Erkenner(); } catch (e) { tastaturHinweis(); return; }
    erk.lang = 'de-DE';
    erk.interimResults = true;
    erk.continuous = false;
    erk.maxAlternatives = 1;
    var l = lauf = { erk: erk, text: '', vorher: feld.value, wie: 'senden', fehler: false };

    function stilleNeu() {
      clearTimeout(l.stille);
      l.stille = setTimeout(function () { if (lauf === l) stoppen('senden'); }, PAUSE);
    }
    erk.onresult = function (e) {
      if (lauf !== l) return;
      l.text = zusammensetzen(e.results);
      feld.value = l.text; feldGeaendert();
      knopf.classList.add('spricht');
      clearTimeout(l.sprichtAus); l.sprichtAus = setTimeout(function () { knopf.classList.remove('spricht'); }, 400);
      stilleNeu();
    };
    erk.onspeechstart = function () { if (lauf === l) knopf.classList.add('spricht'); };
    erk.onerror = function (e) {
      if (lauf !== l) return;
      var art = e && e.error;
      if (art === 'aborted') return;
      l.fehler = true;
      if (art === 'not-allowed' || art === 'service-not-allowed') {
        // Mikrofon verboten oder (z. B. als Home-Bildschirm-App) nicht erlaubt: ab jetzt direkt die Tastatur
        try { localStorage.setItem(GESPERRT, '1'); } catch (x) {}
        l.wie = 'weg';
        setTimeout(function () { tastaturHinweis('Mikrofon ist hier gesperrt. Tipp auf das 🎙️ der Tastatur – das geht immer.'); }, 0);
      } else if (art === 'no-speech') {
        hinweis('Ich hab nichts gehört. Tipp nochmal aufs Mikrofon.');
      } else if (art === 'network') {
        hinweis('Für die Spracherkennung brauchst du Netz. Die 🎙️ der Tastatur geht auch offline.');
      } else if (art === 'audio-capture') {
        hinweis('Kein Mikrofon gefunden.');
      } else {
        hinweis('Ich hab dich nicht verstanden. Versuch es nochmal.');
      }
    };
    erk.onend = function () { if (lauf === l) fertig(); };

    zustand(true);
    haptikSicher();
    l.ende = setTimeout(function () { if (lauf === l) stoppen('senden'); }, HOECHSTENS);
    try { erk.start(); } catch (e) { lauf = null; zustand(false); tastaturHinweis(); }
  }

  knopf.onclick = function (ev) {
    if (ev) ev.preventDefault();
    if (lauf) { stoppen('senden'); return; }
    var gesperrt = false;
    try { gesperrt = localStorage.getItem(GESPERRT) === '1'; } catch (e) {}
    if (!Erkenner || gesperrt) { tastaturHinweis(); return; }
    starten();
  };
  // Lange drücken auf das Mikrofon: Sperre vergessen und Erkennung neu probieren (z. B. nach Erlauben in den Einstellungen)
  var druck = null;
  knopf.addEventListener('pointerdown', function () {
    clearTimeout(druck);
    druck = setTimeout(function () { try { localStorage.removeItem(GESPERRT); } catch (e) {} druck = 'lang'; }, 700);
  });
  knopf.addEventListener('pointerup', function () { if (druck !== 'lang') clearTimeout(druck); druck = null; });

  // Während AP zuhört: ins Feld tippen = selbst weiterschreiben, Senden = sofort abschicken, Esc = abbrechen
  feld.addEventListener('pointerdown', function () { if (lauf) stoppen('behalten'); });
  form.addEventListener('submit', function (ev) {
    if (!lauf) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    stoppen('senden');
  }, true);
  document.addEventListener('keydown', function (ev) { if (lauf && ev.key === 'Escape') stoppen('weg'); });
  // App geht in den Hintergrund: nicht heimlich weiter zuhören
  document.addEventListener('visibilitychange', function () { if (document.hidden && lauf) stoppen('behalten'); });

  // Für Tests
  window.apSprache = { zusammensetzen: zusammensetzen, aufraeumen: aufraeumen, laeuft: function () { return !!lauf; } };
})();
