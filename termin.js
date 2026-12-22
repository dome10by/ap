// AP – Termin per Formular eintragen (statt Satz im Chat).
// Einstieg: „＋“-Knopf im Kalender (nimmt den gewählten Tag), „＋ Termin“ über der Chat-Eingabe, Taste „t“ am PC.
// Neuer Google-Teil: aktion 'termin_neu' (mit Dauer, ganztägig, Wiederholen).
// Alter Google-Teil: AP schickt stattdessen einen Satz („am 17.12.2026 um 15:30 Physio“) an den Chat.
(function () {
  'use strict';
  if (typeof api !== 'function' || typeof blattAuf !== 'function') return;

  var css = document.createElement('style');
  css.textContent = [
    '.neuknopf { position: absolute; right: 18px; bottom: calc(18px + env(safe-area-inset-bottom) * 0); width: 56px; height: 56px; border-radius: 50%; border: 0; z-index: 4;',
    '  font-size: 28px; line-height: 1; color: #fff; background: var(--knopf, linear-gradient(135deg, #4a7bff, #1b2f8a)); box-shadow: 0 8px 24px rgba(0,0,0,.3); }',
    '.neuknopf:active { transform: scale(.94); }',
    '#blattNeu .zwei { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 138px), 1fr)); gap: 10px; }',
    '#blattNeu .zwei input:disabled { opacity: .4; }',
    '#blattNeu .knoepfe { margin-top: 4px; }'
  ].join('\n');
  document.head.appendChild(css);

  var DAUER = [['15 Min', 15], ['30 Min', 30], ['1 Std', 60], ['1,5 Std', 90], ['2 Std', 120], ['3 Std', 180]];
  var ERINN = [['Pünktlich', 0], ['10 Min', 10], ['30 Min', 30], ['1 Std', 60], ['1 Tag', 1440]];
  var WIEDER = [['Nie', ''], ['Täglich', 'tag'], ['Wöchentlich', 'woche'], ['Monatlich', 'monat'], ['Jährlich', 'jahr']];
  function datumWert(d) { return d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()); }

  function pillen(liste, start, mehrfach, fertig) {
    var kn = el('div', 'knoepfe'), wahl = mehrfach ? start.slice() : start;
    liste.forEach(function (x) {
      var an = mehrfach ? wahl.indexOf(x[1]) >= 0 : wahl === x[1];
      var p = el('button', 'pille' + (an ? ' an' : ''), x[0]); p.type = 'button';
      p.onclick = function () {
        if (mehrfach) { var i = wahl.indexOf(x[1]); if (i >= 0) wahl.splice(i, 1); else wahl.push(x[1]); p.classList.toggle('an', i < 0); }
        else { wahl = x[1]; kn.querySelectorAll('.pille').forEach(function (q) { q.classList.toggle('an', q === p); }); }
        fertig(wahl);
      };
      kn.appendChild(p);
    });
    return kn;
  }

  function neuerTermin(tag, vorgabe) {   // vorgabe: { titel, vorher, kopf }
    var jetzt = new Date(), start;
    if (tag && !gleicherTag(tag, jetzt)) start = new Date(tag.getFullYear(), tag.getMonth(), tag.getDate(), 9, 0);
    else start = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate(), jetzt.getHours() + 1, 0);   // nächste volle Stunde

    var b = $('blattNeu');
    if (!b) { b = el('div', 'blatt'); b.id = 'blattNeu'; document.body.appendChild(b); }
    b.textContent = '';
    b.appendChild(el('div', 'griff'));
    vorgabe = vorgabe || {};
    b.appendChild(el('h2', null, vorgabe.kopf || 'Neuer Termin'));

    b.appendChild(el('label', null, 'Was'));
    var titel = el('input'); titel.value = vorgabe.titel || ''; titel.placeholder = 'z. B. Zahnarzt'; titel.maxLength = 200; titel.setAttribute('enterkeyhint', 'done'); b.appendChild(titel);

    b.appendChild(el('label', null, 'Wann'));
    var zwei = el('div', 'zwei');
    var datum = el('input'); datum.type = 'date'; datum.value = datumWert(start);
    var zeit = el('input'); zeit.type = 'time'; zeit.value = hhmm(start); zeit.step = 300;
    zwei.appendChild(datum); zwei.appendChild(zeit); b.appendChild(zwei);

    var ganz = false, dauer = 30, vorher = (vorgabe.vorher || [30, 0]).slice(), wieder = '', letzter = '', cid = '';
    var ganzKn = pillen([['Ganztägig', true]], false, false, function () {});
    var ganzP = ganzKn.firstChild;
    ganzP.onclick = function () { ganz = !ganz; ganzP.classList.toggle('an', ganz); zeit.disabled = ganz; dauerBox.hidden = ganz; erinnBox.hidden = ganz; };
    b.appendChild(ganzKn);

    var dauerBox = el('div');
    dauerBox.appendChild(el('label', null, 'Dauer'));
    dauerBox.appendChild(pillen(DAUER, 30, false, function (w) { dauer = w; }));
    b.appendChild(dauerBox);

    var erinnBox = el('div');
    erinnBox.appendChild(el('label', null, 'Erinnerung'));
    erinnBox.appendChild(pillen(ERINN, vorher, true, function (w) { vorher = w; }));
    b.appendChild(erinnBox);

    b.appendChild(el('label', null, 'Wiederholen'));
    b.appendChild(pillen(WIEDER, '', false, function (w) { wieder = w; }));

    var fehler = el('div', 'hinweisleise'); fehler.style.color = 'var(--rot)'; b.appendChild(fehler);
    var ok = el('button', 'knopf', 'Eintragen'); ok.type = 'button'; b.appendChild(ok);
    titel.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } };

    ok.onclick = function () {
      var t = titel.value.trim();
      if (!t) { fehler.textContent = 'Wie heißt der Termin?'; titel.focus(); apBew.schuettel(titel); return; }
      if (!datum.value) { fehler.textContent = 'Bitte ein Datum wählen.'; return; }
      var s = new Date(datum.value + 'T' + (ganz ? '12:00' : (zeit.value || '09:00')));   // ganztägig: Mittag – Mitternacht wäre östlich von Berlin (Google-Teil) schon der Vortag
      if (isNaN(s)) { fehler.textContent = 'Das Datum verstehe ich nicht.'; return; }
      fehler.textContent = '';
      ok.disabled = true; ok.setAttribute('aria-busy', 'true'); ok.textContent = 'Trage ein …';
      var d = { aktion: 'termin_neu', titel: t, start: s.toISOString(), ganz: ganz, dauer: ganz ? 1440 : dauer, vorher: ganz ? null : (vorher.length ? vorher : [0]), wieder: wieder };
      if (JSON.stringify(d) !== letzter) { letzter = JSON.stringify(d); cid = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
      d.cid = cid;   // gleiches Formular nach Funkloch nochmal abgeschickt → Google-Teil trägt nicht doppelt ein
      api(d).then(function (r) {
        if (r && r.typ === 'eingetragen') return r;
        if (r && r.fehler) throw { text: r.text };   // neuer Google-Teil mit Fehler (z. B. Google bremst): nicht als „alt“ deuten, kein zweiter Versuch
        // Alter Google-Teil: als Satz in den Chat
        if (ganz || wieder) throw { alt: true };
        var satz = 'am ' + s.getDate() + '.' + (s.getMonth() + 1) + '.' + s.getFullYear() + ' um ' + hhmm(s) + (s.getHours() >= 1 && s.getHours() <= 6 ? ' früh ' : ' ') + t;   // sonst liest der alte Google-Teil „6:00“ als 18 Uhr
        return api({ aktion: 'nachricht', text: satz, vorher: vorher.length ? vorher : [0] }).then(function (r2) {
          if (!r2 || r2.typ !== 'eingetragen') throw { text: (r2 && r2.text) || 'Hat nicht geklappt.' };
          return r2;
        });
      }).then(function (r) {
        if (offenesBlatt === b && b.contains(ok)) blattZu();   // nur dieses Formular schließen, nicht ein inzwischen geöffnetes anderes Blatt
        toast('Eingetragen ✨');
        try { if (typeof haptik === 'function') haptik(); } catch (e) {}
        // Wie im Chat anzeigen, damit „Doch nicht“ und Verschieben gleich da sind
        try { var bl = zeile('ap'); zeige(bl, r); merke({ wer: 'ap', r: r, zeit: Date.now() }); } catch (e) {}
        if (typeof aktualisieren === 'function') aktualisieren(); else if (typeof ladeHeute === 'function') ladeHeute();
        if (aktiv === 'kal' && typeof ladeKalender === 'function') ladeKalender();
      }).catch(function (x) {
        ok.disabled = false; ok.removeAttribute('aria-busy'); ok.textContent = 'Eintragen'; apBew.schuettel(ok);
        fehler.textContent = x && x.alt ? 'Ganztägig und Wiederholen gehen erst mit dem neuen Google-Teil. Im Chat klappt z. B. „jeden Montag 19 Uhr Training“.'
          : x && x.text ? x.text : 'Hat nicht geklappt. Bist du online?';
        if (offenesBlatt !== b || !b.contains(ok)) toast('„' + t + '“ ist nicht eingetragen. ' + fehler.textContent);   // Blatt schon zu: sonst merkt es niemand
      });
    };
    blattAuf(b);
    if (!vorgabe.titel) titel.focus({ preventScroll: true });
  }
  window.apNeuerTermin = neuerTermin;

  // Einstiege
  var kal = $('v-kal');
  if (kal) {
    var plus = el('button', 'neuknopf', '+'); plus.type = 'button'; plus.setAttribute('aria-label', 'Neuer Termin');
    plus.onclick = function () { neuerTermin(typeof tagDatum !== 'undefined' && typeof kalModus !== 'undefined' && kalModus === 'tag' ? tagDatum : gewaehlt); };
    kal.appendChild(plus);
  }
  var erinnerung = $('erinnKnopf');
  if (erinnerung) {
    var tb = el('button', null, '＋ Termin'); tb.type = 'button'; tb.id = 'neuTerminTipp';
    tb.onclick = function () { neuerTermin(null); };
    erinnerung.after(tb);
  }
  document.addEventListener('keydown', function (ev) {
    var z = ev.target; if (z && (z.tagName === 'INPUT' || z.tagName === 'TEXTAREA' || z.tagName === 'SELECT' || z.isContentEditable)) return;
    if (ev.key === 't' && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !offenesBlatt && !document.body.classList.contains('ohne-code')) {
      ev.preventDefault(); if (aktiv === 'kal' && plus) plus.onclick(); else neuerTermin(null);   // wie der „+“-Knopf: in der Tagesansicht den gezeigten Tag
    }
  });
})();
