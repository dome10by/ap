// AP – Spracheingabe im Chat: Mikrofon antippen, „Morgen 15 Uhr Training“ sagen, fertig.
// Kostenlos: nutzt die Spracherkennung des Browsers (Web Speech API, auf dem iPhone die von Safari).
// • Text erscheint live im Feld, die Vorschau aus eingabe.js zeigt dabei schon „Morgen · 15:00 Training“
// • Das Mikrofon wird zum Lichtpunkt. Er rührt sich nur, wenn wirklich Worte ankommen, und wächst dann zum Senden-Knopf
// • Nach einer kurzen Sprechpause schickt AP den Satz von selbst ab. Der Ring am Knopf zeigt, wie lange noch
// • Ins Feld tippen = den Text selbst verbessern, Senden-Knopf = sofort abschicken, × oder Esc = verwerfen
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

  var los = form.querySelector('.rund:not(.leise)'), ansicht = document.getElementById('v-chat'), plus = document.getElementById('funktionen'), ohr = document.createElement('i');
  ohr.className = 'lichtpunkt ohr'; ohr.setAttribute('aria-hidden', 'true'); knopf.appendChild(ohr);
  los.insertAdjacentHTML('beforeend', '<svg class="frist" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="23.5" pathLength="1"/></svg>');
  var ring = los.lastChild.firstChild, ringLauf = null;

  function haptikSicher(stark) { try { if (typeof haptik === 'function') haptik(stark); } catch (e) {} }
  function hinweis(t) { try { if (typeof toast === 'function') toast(t); } catch (e) {} }
  function feldGeaendert() { feld.dispatchEvent(new Event('input', { bubbles: true })); }   // Senden-Knopf + Live-Vorschau aktualisieren
  function tastaturHinweis(text) { feld.focus(); hinweis(text || 'Tipp auf das Mikrofon unten auf der Tastatur und sprich einfach.'); }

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

  function mitte() { var r = form.getBoundingClientRect(); return { x: r.right - 26, y: r.bottom - 26 }; }
  function licht(kraft) { if (window.apBuehne) { var m = mitte(); apBuehne.welle(m.x, m.y, kraft); } }
  // Der Ring schließt sich in der Sprechpause. Kommt noch ein Wort, läuft er zurück
  function frist(ms) {
    var stand = ringLauf ? parseFloat(getComputedStyle(ring).strokeDashoffset) : 1; if (ringLauf) ringLauf.cancel(); ringLauf = null; if (apBew.ruhig()) return;
    if (stand < .98) ring.animate([{ strokeDashoffset: stand }, { strokeDashoffset: 1 }], { duration: 180, easing: 'ease-out' });
    if (ms) ringLauf = ring.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { delay: 350, duration: ms - 350, fill: 'forwards' });
  }
  function worte(neu) {   // so viele Buchstaben sind dazugekommen: danach richtet sich die Welle, mehr weiß AP über deine Stimme nicht
    licht(Math.max(.4, Math.min(1, neu / 14))); var e = form.classList.contains('leer') ? ohr : los; if (!apBew.ruhig()) apBew.spiel(e, [{ scale: 1 }, { scale: e === ohr ? 1.7 : 1.09 }, { scale: 1 }], 320, 'cubic-bezier(.3,.7,.3,1)');
  }
  function zustand(an) {
    knopf.classList.toggle('hoert', an);
    form.classList.toggle('hoert', an);
    if (ansicht) ansicht.classList.toggle('hoert', an);
    if (plus) plus.lastElementChild.textContent = an ? 'Abbrechen' : 'Was AP kann';
    if (window.apBuehne) apBuehne.hoeren(an); frist(0);
    knopf.setAttribute('aria-label', an ? 'Zuhören beenden' : 'Sprechen');
    knopf.setAttribute('aria-pressed', an ? 'true' : 'false');
    feld.placeholder = an ? 'Ich höre zu …' : platzhalterVorher;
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
    feld.value = text; apGespraech.heben();   // gesprochen oder getippt, dein Satz fliegt gleich los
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
      var vorher = l.text, hatte = document.activeElement === knopf; l.text = zusammensetzen(e.results); if (l.text !== vorher) worte(l.text.length - vorher.length);
      feld.value = l.text; feldGeaendert(); if (hatte && l.text) los.focus({ preventScroll: true });   // das Mikrofon ist jetzt der Senden-Knopf
      stilleNeu(); frist(PAUSE);
    };
    erk.onspeechstart = function () { if (lauf === l) worte(5); };   // jemand spricht, Worte kommen gleich
    erk.onerror = function (e) {
      if (lauf !== l) return;
      var art = e && e.error;
      if (art === 'aborted') return;
      l.fehler = true;
      if (art === 'not-allowed' || art === 'service-not-allowed') {
        // Mikrofon verboten oder (z. B. als Home-Bildschirm-App) nicht erlaubt: ab jetzt direkt die Tastatur
        try { localStorage.setItem(GESPERRT, '1'); } catch (x) {}
        l.wie = 'weg';
        setTimeout(function () { tastaturHinweis('Mein Mikrofon ist hier gesperrt. Das Mikrofon deiner Tastatur geht immer.'); }, 0);
      } else if (art === 'no-speech') {
        hinweis('Ich hab nichts gehört. Tipp nochmal aufs Mikrofon.');
      } else if (art === 'network') {
        hinweis('Zum Zuhören brauche ich Netz. Das Mikrofon deiner Tastatur geht auch ohne.');
      } else if (art === 'audio-capture') {
        hinweis('Kein Mikrofon gefunden.');
      } else {
        hinweis('Ich hab dich nicht verstanden. Versuch es nochmal.');
      }
    };
    erk.onend = function () { if (lauf === l) fertig(); };

    zustand(true); licht(.8);
    haptikSicher();
    l.ende = setTimeout(function () { if (lauf === l) stoppen('senden'); }, HOECHSTENS);
    try { erk.start(); } catch (e) { lauf = null; zustand(false); tastaturHinweis(); }
  }

  knopf.onclick = function (ev) {
    if (ev) ev.preventDefault();
    if (lauf) { stoppen(lauf.text ? 'senden' : 'weg'); return; }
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
  document.addEventListener('click', function (ev) {   // aus dem Plus ist ein × geworden. Wer die Ansicht wechselt, behält den Text
    if (!lauf) return; if (ev.target.closest('#funktionen')) { ev.preventDefault(); ev.stopImmediatePropagation(); haptikSicher(); stoppen('weg'); } else if (ev.target.closest('nav')) stoppen('behalten');
  }, true);
  // App geht in den Hintergrund: nicht heimlich weiter zuhören
  document.addEventListener('visibilitychange', function () { if (document.hidden && lauf) stoppen('behalten'); });

  // Für Tests
  window.apSprache = { zusammensetzen: zusammensetzen, aufraeumen: aufraeumen, laeuft: function () { return !!lauf; } };
})();
