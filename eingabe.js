// AP – schlauere Chat-Eingabe (läuft nach dem Haupt-Skript, braucht parser.js)
// • Live-Vorschau beim Tippen: zeigt sofort, wann und was AP eintragen würde
// • Antippbare Vorschläge, wenn AP nachfragt ("Wann denn?", "schon vorbei")
// • Annahmen und Überschneidungen sichtbar auf der Bestätigungs-Karte
// • Tipps über der Eingabe passen sich an Tageszeit und deine häufigsten Einträge an
(function () {
  'use strict';
  var feld = document.getElementById('t');
  var tipps = document.getElementById('tipps');
  if (!feld || !tipps) return;

  // Die Auswahl schließt vor der Aktion, damit Dialoge den Auslöser als Rücksprungziel merken.
  var ausloeser = document.getElementById('funktionen');
  var menue = document.getElementById('tippMenue');
  function zu() { return ausloeser.getAttribute('aria-expanded') !== 'true'; }   // gilt sofort, das Bild zieht nach
  function platzAnpassen() {
    if (zu()) return;
    var oben = window.visualViewport ? window.visualViewport.offsetTop : 0;
    menue.style.setProperty('--platz', Math.max(0, tipps.getBoundingClientRect().top - oben - 8) + 'px');
  }
  function schliessen(fokus) {
    ausloeser.setAttribute('aria-expanded', 'false'); apBew.menue(menue, false);
    if (fokus) ausloeser.focus({ preventScroll: true });
  }
  if (ausloeser && menue) {
    ausloeser.onclick = function () {
      if (!zu()) { schliessen(true); return; }
      if (typeof parseEintrag === 'function') tippsAnpassen();
      ausloeser.setAttribute('aria-expanded', 'true'); apBew.menue(menue, true);
      platzAnpassen();
      menue.scrollTop = 0;
      menue.querySelector('button').focus({ preventScroll: true });
    };
    menue.addEventListener('keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      var knoepfe = Array.from(menue.querySelectorAll('button'));
      var i = knoepfe.indexOf(e.target);
      if (e.key === 'ArrowDown') i++;
      else if (e.key === 'ArrowUp') i--;
      else if (e.key === 'Home') i = 0;
      else if (e.key === 'End') i = knoepfe.length - 1;
      else return;
      e.preventDefault();
      knoepfe[(i + knoepfe.length) % knoepfe.length].focus();
    });
    menue.addEventListener('click', function (e) {
      var knopf = e.target.closest('button');
      if (knopf && knopf.id !== 'erinnKnopf') schliessen(true);
    }, true);
    document.addEventListener('keydown', function (e) {
      if (zu()) return;
      if (e.key === 'Escape') { e.preventDefault(); schliessen(true); }
      // Die Zahlentasten wechseln die Ansicht ohne Klick oder Fokuswechsel.
      else if (!tipps.getClientRects().length) schliessen(false);
    });
    function ausserhalb(e) {
      // WebKit erzeugt bei der Vibration je einen Klick auf Label und Schalter.
      if (e.target.closest && e.target.closest('[data-ap-haptik]')) return;
      if (!zu() && !tipps.contains(e.target)) schliessen(false);
    }
    document.addEventListener('click', ausserhalb, true);
    document.addEventListener('focusin', ausserhalb);
    window.addEventListener('resize', platzAnpassen);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', platzAnpassen);
      window.visualViewport.addEventListener('scroll', platzAnpassen);
    }
  }

  if (typeof parseEintrag !== 'function') return;

  // ── Stil (nur Farb-Variablen der Themen, keine festen Farben) ──
  var css = document.createElement('style');
  css.textContent =
    '#vorschau { flex: none; display: flex; align-items: center; gap: 8px; margin: 0 14px 2px; padding: 0 12px; max-height: 0; opacity: 0; overflow: hidden;' +
    ' font-size: 14px; color: var(--leise); transition: max-height .18s ease, opacity .18s ease, padding .18s ease; }' +
    '#vorschau.an { max-height: 64px; opacity: 1; padding: 6px 12px; }' +
    '#vorschau .vz { flex: none; font-size: 15px; }' +
    '#vorschau .vt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }' +
    '#vorschau .vt b { color: var(--text); font-weight: 600; }' +
    '#vorschau .vt i { font-style: normal; color: var(--akzent-text); font-weight: 600; }' +
    '#vorschau.warn .vt { color: var(--leise); }' +
    '#vorschau .vh { display: block; font-size: 12px; opacity: .85; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }' +
    '.karte .info.annahme, .karte .info.warnung { font-size: 13px; }' +
    '.knoepfe.vorschlaege { margin-top: 8px; }' +
    '@media (min-width: 860px) { #vorschau { width: calc(100% - 28px); max-width: 792px; margin-left: auto; margin-right: auto; } }' +
    '@media (prefers-reduced-motion: reduce) { #vorschau { transition: none; } }';
  document.head.appendChild(css);

  // ── Live-Vorschau ──
  var vorschau = document.createElement('div');
  vorschau.id = 'vorschau';
  vorschau.setAttribute('aria-live', 'polite');
  tipps.parentNode.insertBefore(vorschau, tipps);

  var TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  function tagWort(d, jetzt) {
    var h = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
    var diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - h) / 86400000);
    if (diff === 0) return 'Heute';
    if (diff === 1) return 'Morgen';
    if (diff === 2) return 'Übermorgen';
    return TAGE[d.getDay()] + ' ' + zz(d.getDate()) + '.' + zz(d.getMonth() + 1) + '.';
  }
  function wannText(e, jetzt) {
    if (e.ganz) {
      var letzter = new Date(e.ende.getFullYear(), e.ende.getMonth(), e.ende.getDate() - 1);   // nach Kalender, nicht 24 h (Zeitumstellung)
      var mehr = letzter.toDateString() !== e.start.toDateString();
      return tagWort(e.start, jetzt) + (mehr ? ' – ' + tagWort(letzter, jetzt) : '') + ' · ganztägig';
    }
    var t = tagWort(e.start, jetzt) + ' · ' + zz(e.start.getHours()) + ':' + zz(e.start.getMinutes());
    if (e.ende && e.ende.toDateString() === e.start.toDateString()) t += '–' + zz(e.ende.getHours()) + ':' + zz(e.ende.getMinutes());
    return t;
  }

  // Befehle, die keine neuen Termine sind (grob, wie apBefehle im Google-Teil)
  var BEFEHLE = [
    [/^((mach|nimm)\s+)?((den|das)\s+)?(letzten?\s*(eintrag|termin)?\s+|wieder\s+)*(rückgängig|zurück)(\s+machen)?$/i, '↩️', 'Letzten Eintrag zurücknehmen'],
    [/^(erinnere?|sag)\s+(mich|mir)\s+((doch|lieber|stattdessen|bitte|daran|bescheid)\s+)*\S+\s+(minuten?|min|stunden?|std|tage?)\s+vorher(\s+bescheid)?$/i, '🔔', 'Erinnerung beim letzten Eintrag ändern'],
    [/\svon\s+(der|meiner)\s+\S*liste(\s|$)/i, '🗑️', 'Von der Liste streichen'],
    [/^.+\s(schon\s+)?(gekauft|abhaken|erledigt)$/i, '✅', 'Auf der Liste abhaken'],
    [/^(bin|sind|habe?|haben)\s+(ich|wir)\s.*(frei|zeit|vor|termin)\??$/i, '🔎', 'Ich schaue in deinen Kalender'],
    [/^(.+?)\s+(auf|in|zur)\s+(die\s+|meine\s+|den\s+|meinen\s+)?(einkaufsliste|liste|einkauf|einkaufszettel)$|^(kaufen|einkaufen|kauf|einkauf)[:\s]+(?!gehen$)\S/i, '🛒', 'Kommt auf die Einkaufsliste'],
    [/^(to-?do|aufgabe|task)[:\s]+\S|\s(auf|in|zur)\s+(die\s+|meine\s+)?(to-?do-?liste|to-?dos?|aufgaben(liste)?)$/i, '✅', 'Kommt auf die To-do-Liste'],
    [/\s(absagen|löschen|streichen|entfernen|canceln)$|^(sag|sage)\s+.+\s+ab$|^(lösch|lösche|streich|streiche|entferne)\s/i, '🗑️', 'Termin absagen'],
    [/\sfällt\s+(.*\s)?aus$/i, '🗑️', 'Termin absagen'],
    [/^(verschieb|verschiebe|verleg|verlege|schieb|schiebe)\s+.+\s+um\s+\S+\s+(min|minuten|minute|stunde|stunden|std|tag|tage|woche|wochen)\b|\s(min|minuten|minute|stunde|stunden|std|tag|tage|woche|wochen)\s+(später|früher|eher|nach hinten|nach vorne)$/i, '📆', 'Termin verschieben'],
    [/^(verschieb|verschiebe|verleg|verlege|leg|lege|schieb|schiebe)\s+.+\s+(auf|nach)\s|\s+auf\s+.+\s+(verschieben|verlegen|legen)$|^.+\s+ist\s+(jetzt|doch|erst|nun|stattdessen)\s+.*(\d|heute|morgen|tag|halb|viertel)/i, '📆', 'Termin verschieben'],
    [/^(und\s+)?(was\s+(steht|ist|hab\s+ich|habe\s+ich|kommt|mach\s+ich|liegt|läuft|geht)|hab\s+ich|habe\s+ich|bin\s+ich|termine|meine\s+termine|zeig\s+(mir\s+)?(die\s+|meine\s+)?termine)\s+.*(heute|morgen|woche|wochenende|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|\d)/i, '📋', 'Zeigt dir, was ansteht'],
    [/\s+umbenennen\s+in\s|^(benenn|benenne)\s/i, '✏️', 'Termin umbenennen'],
    [/^wann\s+(ist|war|sind|waren|habe ich|hab ich|hatte ich)\s|^(such|suche|finde|find)\s/i, '🔎', 'Suche in deinem Kalender'],
    [/\shat\s+.+\s+geburtstag$|^geburtstag\s+(von\s+)?\S+.*\d/i, '🎂', 'Geburtstag – jedes Jahr mit Erinnerung'],
    [/^(was steht an|was kommt|termine|übersicht|meine termine|was (muss|soll) ich)/i, null, null]
  ];
  var SERIE = /(^|\s)(jeden|jede|jedes|täglich|wöchentlich|monatlich|jährlich|werktags|wochenends|montags|dienstags|mittwochs|donnerstags|freitags|samstags|sonntags|alle\s+(\d+|zwei|drei|vier)\s+(tage|wochen|monate|jahre))(\s|$)/i;

  function zeigeVorschau(zeichen, html, hinweis, warn) {
    vorschau.innerHTML = '';
    var z = document.createElement('span'); z.className = 'vz'; z.textContent = zeichen;
    var t = document.createElement('span'); t.className = 'vt'; t.innerHTML = html;
    if (hinweis) { var h = document.createElement('span'); h.className = 'vh'; h.textContent = hinweis; t.appendChild(h); }
    vorschau.appendChild(z); vorschau.appendChild(t);
    vorschau.classList.toggle('warn', !!warn);
    vorschau.classList.add('an');
  }
  function versteckeVorschau() { vorschau.classList.remove('an'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function aktualisiereVorschau() {
    var text = feld.value.trim();
    if (text.length < 4) { versteckeVorschau(); return; }
    var s = text.replace(/([^\d])[.!]+$/, '$1');
    for (var i = 0; i < BEFEHLE.length; i++) {
      if (BEFEHLE[i][0].test(s)) {
        if (BEFEHLE[i][1]) zeigeVorschau(BEFEHLE[i][1], esc(BEFEHLE[i][2])); else versteckeVorschau();
        return;
      }
    }
    var jetzt = new Date(), e;
    try {
      if (SERIE.test(' ' + s + ' ')) {
        // Wiederholung: grob vorschauen (der Google-Teil rechnet es genau aus)
        var ohne = (' ' + s + ' ').replace(/\s(jeden|jede|jedes|immer)\s+(zweiten|zweite|zweites|dritten|dritte)?\s*/gi, ' ')
          .replace(/\s(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)s(?=\s)/gi, ' $1')
          .replace(/\s(täglich|tag|wöchentlich|woche|monatlich|jährlich|jahr|werktags|werktag|wochenende|wochenends)(?=\s)/gi, ' ')
          .replace(/\salle\s+\S+\s+(tage|wochen|monate|jahre)(?=\s)/gi, ' ')
          .replace(/\sbis\s+(zum\s+)?\d{1,2}\.\d{1,2}\.(\d{2,4})?(?=\s)/gi, ' ');
        e = parseEintrag(ohne.trim(), jetzt);
        if (e.fehler && /wann/i.test(e.fehler)) e = parseEintrag(ohne.trim() + ' um 9:00', jetzt);
        if (e.fehler) { versteckeVorschau(); return; }
        zeigeVorschau('🔁', '<b>' + esc(e.titel) + '</b> · wiederholt sich, ab <i>' + esc(wannText(e, jetzt)) + '</i>');
        return;
      }
      if (apZweiSachen(s)) { zeigeVorschau('✌️', 'Das sind zwei Sachen, ich frage gleich nach'); return; }
      e = parseEintrag(s, jetzt);
      if (!e.fehler && e.ohneZeit && apUnklareZeit(s)) { zeigeVorschau('🕐', 'Ich frage gleich nach der Uhrzeit'); return; }
    } catch (x) { versteckeVorschau(); return; }
    if (e.fehler) {
      if (e.frage === 'wann' && apKaufArtikel(s)) { zeigeVorschau('🛒', 'Kommt auf die Einkaufsliste'); return; }
      if (e.frage && e.frage !== 'vergangenheit') { versteckeVorschau(); return; }   // "Wann denn?" – noch am Tippen
      zeigeVorschau('⚠️', esc(e.fehler.replace(/\s*Schreib.*$/, '')), null, true);
      return;
    }
    var annahme = (e.annahmen || [])[0] || '';
    if (e.vorher) {
      var v = e.vorher[0];
      var vt = !e.vorher.length ? '🔕 ohne Erinnerung' : '🔔 ' + (v % 1440 === 0 ? (v / 1440 === 1 ? '1 Tag' : v / 1440 + ' Tage') : v % 60 === 0 ? (v / 60 === 1 ? '1 Stunde' : v / 60 + ' Stunden') : v + ' Min') + ' vorher';
      annahme = annahme ? vt + ' · ' + annahme : vt;
    }
    zeigeVorschau(e.erinnerung ? '🔔' : '🗓️', '<i>' + esc(wannText(e, jetzt)) + '</i> · <b>' + esc(e.titel) + '</b>', annahme);
  }
  // Schnell: Ist der Satz eindeutig ein neuer, einzelner Termin? Dann zeigt index.html ihn sofort an
  // (vorläufig), noch bevor Google antwortet. Bei allem anderen (Befehle, Serien, Rückfragen) → null.
  var GRUSS = /^(hallo|hi|hey|moin|servus|huhu|guten\s+(morgen|tag|abend))\b[\s,!.]*/i;
  window.apSofortTermin = function (text) {
    var s = String(text || '').trim().replace(GRUSS, '').replace(/([^\d])[.!]+$/, '$1');
    if (s.length < 4 || /\?$/.test(s)) return null;
    for (var i = 0; i < BEFEHLE.length; i++) if (BEFEHLE[i][0].test(s)) return null;
    if (SERIE.test(' ' + s + ' ')) return null;
    var jetzt = new Date(), e = apZweiSachen(s) ? null : parseEintrag(s, jetzt);
    if (e && e.ohneZeit && apUnklareZeit(s)) return null;
    if (!e || e.fehler || !e.titel || !(e.start instanceof Date)) return null;
    return { titel: e.titel, start: e.start, ende: e.ende || null, ganz: !!e.ganz, wann: wannText(e, jetzt) };
  };
  if (feld.value) aktualisiereVorschau();   // schon getippt, bevor dieses Skript da war
  feld.addEventListener('input', aktualisiereVorschau);
  feld.addEventListener('focus', aktualisiereVorschau);   // Feld von außen gefüllt (Kalender „+ Termin“, Pfeil hoch …) – kein input-Ereignis
  var form = document.getElementById('f');
  if (form) form.addEventListener('submit', function () { setTimeout(versteckeVorschau, 0); });
  // Jedes Senden (auch Diktat übers Mikro oder Vorschlag antippen): Vorschau passt danach wieder zum Feld
  var altSenden = window.senden;
  if (typeof altSenden === 'function') window.senden = function () { var x = altSenden.apply(this, arguments); setTimeout(aktualisiereVorschau, 0); return x; };

  // ── Antworten anreichern: Annahmen, Überschneidungen, Vorschläge ──
  function fuegeVorUhr(b, knoten) {
    var uhr = b.querySelector(':scope > .uhr');
    if (uhr) b.insertBefore(knoten, uhr); else b.appendChild(knoten);
  }
  function pille(text, klick, klasse) {
    var p = document.createElement('button');
    p.className = 'pille' + (klasse ? ' ' + klasse : '');
    p.textContent = text;
    p.onclick = klick;
    return p;
  }
  var altZeige = window.zeige;
  if (typeof altZeige === 'function') {
    window.zeige = function (b, r, alt) {
      altZeige.apply(this, arguments);
      try {
        if (!r) return;
        if (alt) return;   // aus dem Verlauf: keine Knöpfe (Annahme/Warnung zeichnet zeige() in index.html selbst)
        var liste = (r.vorschlaege || []).filter(Boolean).slice(0, 4);
        if (liste.length || r.ergaenzen) {
          // Das Beispiel im Text ist für Siri/ältere Apps – hier stehen die Knöpfe stattdessen
          var tx = b.firstChild;
          if (tx && tx.nodeType === 3) tx.nodeValue = tx.nodeValue.replace(/\s*(Schreib\s+)?zum Beispiel:?\s*„[^“]*“\s*$/i, '');
          var kn = document.createElement('div');
          kn.className = 'knoepfe vorschlaege';
          liste.forEach(function (v) {
            kn.appendChild(pille(v, function () { if (r.einzeln && kn.children.length > 1) this.remove(); else kn.remove(); if (typeof senden === 'function') senden(v); }));
          });
          if (r.ergaenzen) {
            kn.appendChild(pille('✏️ ' + r.ergaenzen.trim() + ' …', function () {
              feld.value = r.ergaenzen; feld.focus();
              try { feld.setSelectionRange(feld.value.length, feld.value.length); } catch (x) {}
              aktualisiereVorschau();
            }));
          }
          fuegeVorUhr(b, kn);
        }
      } catch (x) {}
    };
  }

  // ── Tipps passend zur Tageszeit + häufige Einträge ──
  // Text mit Linien-Icon (wie die anderen Tipps) statt Emoji
  function tippBeschriften(k, icon, text) {
    k.textContent = '';
    if (icon && typeof ico === 'function') k.appendChild(ico(icon));
    k.appendChild(document.createTextNode(text));
  }
  function tippKnopf(text, fuellen, vorne, icon) {
    var k = document.createElement('button');
    k.type = 'button'; tippBeschriften(k, icon, text); k.dataset.eingabe = '1';
    k.onclick = function () {
      feld.value = fuellen; feld.dispatchEvent(new Event('input')); feld.focus();
      var pos = vorne ? 0 : feld.value.length;
      try { feld.setSelectionRange(pos, pos); } catch (x) {}
      aktualisiereVorschau();
    };
    return k;
  }
  function tippsAnpassen() {
    var std = new Date().getHours();
    var zeitTipp = tipps.querySelector('button[data-text^="Morgen 9 Uhr"], button[data-tageszeit]');
    if (zeitTipp) {
      var t = std < 15 ? ['Heute Abend …', 'Heute 19 Uhr ', 'mond'] : std < 21 ? ['Morgen 9 Uhr …', 'Morgen 9 Uhr ', 'uhr'] : ['Morgen früh …', 'Morgen 8 Uhr ', 'sonne'];
      tippBeschriften(zeitTipp, t[2], t[0]); zeitTipp.dataset.text = t[1]; zeitTipp.dataset.tageszeit = '1';
    }
    // Häufigste Titel aus dem Verlauf ("🕘 Zahnarzt …" → "Zahnarzt " zum Ergänzen)
    tipps.querySelectorAll('button[data-oft]').forEach(function (b) { b.remove(); });
    var verlauf = [];
    try { verlauf = JSON.parse(localStorage.getItem('ap_verlauf') || '[]'); } catch (x) {}
    var zaehler = {};
    verlauf.forEach(function (v) {
      if (v && v.r && v.r.typ === 'eingetragen' && !v.r.serie && v.r.titel && v.r.titel.length <= 24) zaehler[v.r.titel] = (zaehler[v.r.titel] || 0) + 1;
    });
    var oft = Object.keys(zaehler).filter(function (k) { return zaehler[k] >= 2; })
      .sort(function (a, b) { return zaehler[b] - zaehler[a]; }).slice(0, 3);
    var vor = tipps.querySelector('button[data-senden]');
    if (!vor) return;
    var anker = vor.nextSibling;
    oft.forEach(function (titel) {
      var k = tippKnopf(titel + ' …', titel + ' ', false, 'wieder');
      k.dataset.oft = '1';
      vor.parentNode.insertBefore(k, anker);
    });
  }
  tippsAnpassen();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tippsAnpassen(); });
  // Der Haupt-Code setzt beim Antippen das Feld; danach auch die Vorschau zeigen
  tipps.addEventListener('click', function () { setTimeout(aktualisiereVorschau, 0); });
})();
