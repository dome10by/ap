// AP – schlauere Chat-Eingabe (läuft nach dem Haupt-Skript, braucht parser.js)
// • Live-Vorschau beim Tippen: zeigt sofort, wann und was AP eintragen würde
// • Tipps über der Eingabe passen sich an Tageszeit und deine häufigsten Einträge an
// ── Tastatur ── iOS macht die Seite nicht kleiner, sondern schiebt sie hoch: Kopf und Antwort wären weg, solange du tippst.
// AP passt sich deshalb selbst in den freien Platz darüber ein. Nur solange ein Feld am unteren Rand aktiv ist und wirklich viel Höhe fehlt,
// sonst gilt das normale Verhalten. Auf Werte nach dem Schließen verlässt sich hier nichts, die stimmen auf iOS nicht immer.
(function () {
  'use strict';
  var vv = window.visualViewport, wurzel = document.documentElement, kopf = document.querySelector('header'), buehne = document.getElementById('buehne');
  if (!vv || !kopf || !buehne || !window.matchMedia || !matchMedia('(pointer: coarse)').matches) return;
  var ART = { dauer: .36, daempf: 1 }, oben = new apBew.Wert([], 0, .4), unten = new apBew.Wert([], 0, .4), voll = 0, breite = 0, stand = 0, form = null;
  function schieb(e) { return [e, apBew.schiebY]; }
  function aktiv() { var e = document.activeElement; return e && /^(INPUT|TEXTAREA)$/.test(e.tagName) ? e.closest('.ansicht > .eingabe') : null; }
  function messen() {
    if (innerWidth !== breite) { breite = innerWidth; voll = 0; } voll = Math.max(voll, innerHeight);
    var f = vv.scale < 1.05 && aktiv(), frei = f && voll - vv.height > 120 ? Math.round(vv.height) : 0;
    if (frei) wurzel.style.setProperty('--sicht-y', Math.round(vv.pageTop) + 'px');   // verschiebt iOS nur den Ausschnitt, geht AP einfach mit
    if (frei !== stand) einpassen(frei, f || form); else if (!frei && oben.a && Math.abs(oben.jetzt().x - vv.pageTop) > 48) oben.zu(0, { von: vv.pageTop, art: ART, gerade: true });   // beim Schließen rückt iOS den Ausschnitt selbst zurück, manchmal schneller als gedacht
  }
  function einpassen(frei, f) {   // das Layout sitzt sofort, sichtbar gleitet alles von dort, wo es gerade zu sehen war
    var k = [].slice.call(f.parentNode.children), i = k.findIndex(function (e) { return e.classList.contains('scroll'); }) + 1, o = oben.jetzt(), u = unten.jetzt(), a = kopf.getBoundingClientRect().top, b = f.getBoundingClientRect().top;
    oben.setze(0); unten.setze(0); stand = frei; form = f;
    wurzel.style.setProperty('--sicht-h', frei + 'px'); wurzel.style.setProperty('--sicht-voll', voll + 'px'); if (frei) wurzel.setAttribute('data-tastatur', vv.pageTop > 40 ? 'schub' : 'still'); else wurzel.removeAttribute('data-tastatur');
    wurzel.toggleAttribute('data-eng', !!frei && frei < 370 * (parseFloat(getComputedStyle(wurzel).getPropertyValue('--zoom')) || 1));   // kleines Handy: Die große Uhrzeit macht sich schmal, damit auch der Titel über der Tastatur steht
    if (window.apBuehne) apBuehne.boden(frei ? frei / voll : 1); if (apBew.ruhig()) return;
    oben.teile = [kopf, buehne].concat(k.slice(0, i)).map(schieb); unten.teile = k.slice(i).map(schieb);
    oben.zu(0, { von: a - kopf.getBoundingClientRect().top, tempo: o.v, art: ART, gerade: true }); unten.zu(0, { von: b - f.getBoundingClientRect().top, tempo: u.v, art: ART, gerade: true });
  }
  vv.addEventListener('resize', messen); vv.addEventListener('scroll', messen); window.addEventListener('pageshow', messen);
  document.addEventListener('focusin', function () { if (aktiv()) messen(); }); document.addEventListener('focusout', function () { setTimeout(messen, 30); });   // wechselt der Fokus nur das Feld, bleibt alles stehen. Geht er an einen Knopf, kommt erst dessen Klick, dann rückt das Layout: Sonst träfe der erste Tipp daneben
})();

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
    if (diff === 2) return ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][d.getDay()];   // wer „Freitag“ schreibt, will „Freitag“ lesen und nicht nachrechnen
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
    [/^((mach|nimm)\s+)?((den|das)\s+)?(letzten?\s*(eintrag|termin)?\s+|wieder\s+)*(rückgängig|zurück)(\s+machen)?$/i, 'zurueck', 'Letzten Eintrag zurücknehmen'],
    [/^(erinnere?|sag)\s+(mich|mir)\s+((doch|lieber|stattdessen|bitte|daran|bescheid)\s+)*\S+\s+(minuten?|min|stunden?|std|tage?)\s+vorher(\s+bescheid)?$/i, 'glocke', 'Erinnerung beim letzten Eintrag ändern'],
    [/\svon\s+(der|meiner)\s+\S*liste(\s|$)/i, 'muell', 'Von der Liste streichen'],
    [/^.+\s(schon\s+)?(gekauft|abhaken|erledigt)$/i, 'haken', 'Auf der Liste abhaken'],
    [/^(bin|sind|habe?|haben)\s+(ich|wir)\s.*(frei|zeit|vor|termin)\??$/i, 'suche', 'Ich schaue in deinen Kalender'],
    [/^(.+?)\s+(auf|in|zur)\s+(die\s+|meine\s+|den\s+|meinen\s+)?(einkaufsliste|liste|einkauf|einkaufszettel)$|^(kaufen|einkaufen|kauf|einkauf)[:\s]+(?!gehen$)\S/i, 'einkauf', 'Kommt auf die Einkaufsliste'],
    [/^(to-?do|aufgabe|task)[:\s]+\S|\s(auf|in|zur)\s+(die\s+|meine\s+)?(to-?do-?liste|to-?dos?|aufgaben(liste)?)$/i, 'todo', 'Kommt auf die To-do-Liste'],
    [/\s(absagen|löschen|streichen|entfernen|canceln)$|^(sag|sage)\s+.+\s+ab$|^(lösch|lösche|streich|streiche|entferne)\s/i, 'muell', 'Termin löschen'],
    [/\sfällt\s+(.*\s)?aus$/i, 'muell', 'Termin löschen'],
    [/^(verschieb|verschiebe|verleg|verlege|schieb|schiebe)\s+.+\s+um\s+\S+\s+(min|minuten|minute|stunde|stunden|std|tag|tage|woche|wochen)\b|\s(min|minuten|minute|stunde|stunden|std|tag|tage|woche|wochen)\s+(später|früher|eher|nach hinten|nach vorne)$/i, 'kal', 'Termin verschieben'],
    [/^(verschieb|verschiebe|verleg|verlege|leg|lege|schieb|schiebe)\s+.+\s+(auf|nach)\s|\s+auf\s+.+\s+(verschieben|verlegen|legen)$|^.+\s+ist\s+(jetzt|doch|erst|nun|stattdessen)\s+.*(\d|heute|morgen|tag|halb|viertel)/i, 'kal', 'Termin verschieben'],
    [/^(und\s+)?(was\s+(steht|ist|hab\s+ich|habe\s+ich|kommt|mach\s+ich|liegt|läuft|geht)|hab\s+ich|habe\s+ich|bin\s+ich|termine|meine\s+termine|zeig\s+(mir\s+)?(die\s+|meine\s+)?termine)\s+.*(heute|morgen|woche|wochenende|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|\d)/i, 'kal', 'Zeigt dir, was ansteht'],
    [/\s+umbenennen\s+in\s|^(benenn|benenne)\s/i, 'stift', 'Termin umbenennen'],
    [/^wann\s+(ist|war|sind|waren|habe ich|hab ich|hatte ich)\s|^(such|suche|finde|find)\s/i, 'suche', 'Suche in deinem Kalender'],
    [/\shat\s+.+\s+geburtstag$|^geburtstag\s+(von\s+)?\S+.*\d/i, 'kuchen', 'Geburtstag, jedes Jahr'],
    [/^(was steht an|was kommt|termine|übersicht|meine termine|was (muss|soll) ich)/i, null, null]
  ];
  var SERIE = /(^|\s)(jeden|jede|jedes|täglich|wöchentlich|monatlich|jährlich|werktags|wochenends|montags|dienstags|mittwochs|donnerstags|freitags|samstags|sonntags|alle\s+(\d+|zwei|drei|vier)\s+(tage|wochen|monate|jahre))(\s|$)/i;

  // zeichen: Name eines Symbols, 'licht' = verstanden (daraus wird gleich die Antwort) oder eine Liste von Sachen, die ihr Bild zeigen
  var karte = document.createElement('div'); karte.className = 'vk'; vorschau.appendChild(karte);
  function zeigeVorschau(zeichen, html, hinweis, warn) {
    karte.textContent = '';
    var z = document.createElement('span'); z.className = 'vz'; z.setAttribute('aria-hidden', 'true');
    if (Array.isArray(zeichen)) zeichen.slice(0, 3).forEach(function (x) { var f = document.createElement('span'); f.className = 'fassung klein'; f.appendChild(apSymbole.bild(x)); z.appendChild(f); });
    else z.appendChild(zeichen.nodeType ? zeichen : zeichen === 'licht' ? apGespraech.licht() : ico(zeichen));
    var t = document.createElement('span'); t.className = 'vt'; t.innerHTML = html;
    if (hinweis) { var h = document.createElement('span'); h.className = 'vh'; h.textContent = hinweis; t.appendChild(h); }
    karte.appendChild(z); karte.appendChild(t);
    vorschau.classList.toggle('warn', !!warn); vorschau.classList.remove('weg');
    vorschau.classList.add('an');
  }
  window.apVorschau = zeigeVorschau;
  window.apBefehl = function (s) { return BEFEHLE.some(function (x) { return x[0].test(s); }); };
  // Was auf die Liste soll, zeigt sich schon beim Tippen mit seinem Bild
  function sachen(s) {
    var t = s.replace(/^(setze?|schreibe?|tue?|füge?|packe?|notiere?|kaufen?|kauf|einkaufen|einkauf)[:\s]+(noch\s+)?/i, '').replace(/\s+hinzu$/i, '').replace(/\s+(auf|in|zur)\s+(die\s+|meine\s+|den\s+|meinen\s+)?(einkaufsliste|liste|einkauf|einkaufszettel)$/i, '').replace(/\s+(ein)?kaufen$/i, '');
    var l = window.apSymbole && typeof listenTeile === 'function' ? listenTeile(t) : []; return l.length ? l : 'einkauf';
  }
  function versteckeVorschau(sofort) { vorschau.classList.toggle('weg', !!sofort); vorschau.classList.remove('an'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // Wiederholung: nur grob, wann es losgeht (der Motor rechnet es genau aus)
  function ersterVon(s, jetzt) {
    var ohne = (' ' + s + ' ').replace(/\s(jeden|jede|jedes|immer)\s+(zweiten|zweite|zweites|dritten|dritte)?\s*/gi, ' ')
      .replace(/\s(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)s(?=\s)/gi, ' $1')
      .replace(/\s(täglich|tag|wöchentlich|woche|monatlich|jährlich|jahr|werktags|werktag|wochenende|wochenends)(?=\s)/gi, ' ')
      .replace(/\salle\s+\S+\s+(tage|wochen|monate|jahre)(?=\s)/gi, ' ')
      .replace(/\sbis\s+(zum\s+)?\d{1,2}\.\d{1,2}\.(\d{2,4})?(?=\s)/gi, ' '), e = parseEintrag(ohne.trim(), jetzt);
    return e.fehler && /wann/i.test(e.fehler) ? parseEintrag(ohne.trim() + ' um 9:00', jetzt) : e;
  }
  function aktualisiereVorschau() {
    var text = feld.value.trim();
    if (text.length < 4) { versteckeVorschau(); return; }
    var v = window.apVerstehen ? apVerstehen(text) : null;   // „Doch lieber um 17 Uhr“ zeigt schon beim Tippen, was sich ändert
    if (v && !v.text) { if (v.vorschau) zeigeVorschau.apply(null, v.vorschau); else versteckeVorschau(); return; }
    var s = (v && v.text || text).replace(/([^\d])[.!]+$/, '$1');
    for (var i = 0; i < BEFEHLE.length; i++) {
      if (BEFEHLE[i][0].test(s)) {
        if (BEFEHLE[i][1]) zeigeVorschau(BEFEHLE[i][1] === 'einkauf' ? sachen(s) : BEFEHLE[i][1], esc(BEFEHLE[i][2])); else versteckeVorschau();
        return;
      }
    }
    var jetzt = new Date(), e;
    try {
      if (SERIE.test(' ' + s + ' ')) {
        e = ersterVon(s, jetzt);
        if (e.fehler) { versteckeVorschau(); return; }
        zeigeVorschau('wieder', '<b>' + esc(e.titel) + '</b> · wiederholt sich, ab <i>' + esc(wannText(e, jetzt)) + '</i>');
        return;
      }
      if (apZweiSachen(s)) { zeigeVorschau('info', 'Das sind zwei Sachen, ich frage gleich nach'); return; }
      e = parseEintrag(s, jetzt);
      if (!e.fehler && e.ohneZeit && apUnklareZeit(s)) { zeigeVorschau('uhr', 'Ich frage gleich nach der Uhrzeit'); return; }
    } catch (x) { versteckeVorschau(); return; }
    if (e.fehler) {
      if (e.frage === 'wann' && apKaufArtikel(s)) { zeigeVorschau(sachen(s), 'Kommt auf die Einkaufsliste'); return; }
      if (e.frage && e.frage !== 'vergangenheit') { versteckeVorschau(); return; }   // "Wann denn?" – noch am Tippen
      zeigeVorschau('info', esc(e.fehler.replace(/\s*Schreib.*$/, '')), null, true);
      return;
    }
    var annahme = (e.annahmen || [])[0] || '';
    if (e.vorher) {
      var v = e.vorher[0];
      var vt = !e.vorher.length ? 'Ohne Erinnerung' : 'Erinnerung ' + (v % 1440 === 0 ? (v / 1440 === 1 ? '1 Tag' : v / 1440 + ' Tage') : v % 60 === 0 ? (v / 60 === 1 ? '1 Stunde' : v / 60 + ' Stunden') : v + ' Min') + ' vorher';
      annahme = annahme ? vt + ' · ' + annahme : vt;
    }
    zeigeVorschau('licht', '<i>' + esc(wannText(e, jetzt)).replace(/\d\d:\d\d/, '<em class="vu">$&</em>') + '</i> · <b>' + esc(e.titel) + '</b>', annahme);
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
  // Dasselbe als Daten: Die Bühne auf der Anmeldeseite zeigt groß, was AP in einem Satz erkennt (vorfuehrung.js). null = noch nichts Klares
  window.apErkennt = function (text) {
    var v = window.apVerstehen ? apVerstehen(text) : null; if (v && v.teile) { var t0 = apErkennt(v.teile[0]); if (t0) t0.mehr = v.teile.length - 1; return t0; } if (v && v.text) text = v.text; else if (v && v.neu) return { art: 'termin', titel: v.neu.titel, start: v.neu.start, ende: v.neu.ende, ganz: false, tag: tagWort(v.neu.start, new Date()) };   // „Weck mich um 7“, „Milch“, „Müll rausbringen“
    var s = String(text || '').trim().replace(GRUSS, '').replace(/([^\d])[.!]+$/, '$1'), b, t; if (s.length < 3) return null;
    b = BEFEHLE.find(function (x) { return x[0].test(s); });
    if (!b && !(t = apSofortTermin(text)) && apKaufArtikel(s)) b = [0, 'einkauf'];
    if (b) { t = b[1] === 'einkauf' ? sachen(s) : b[1] === 'todo' ? s.replace(/^(to-?do|aufgabe|task)[:\s]+/i, '').replace(/\s+(auf|in|zur)\s+(die\s+|meine\s+)?(to-?do-?liste|to-?dos?|aufgaben(liste)?)$/i, '') : null; return t && (typeof t === 'string' ? b[1] === 'todo' : t.length) ? { art: b[1], sachen: [].concat(t) } : null; }
    if (!t && SERIE.test(' ' + s + ' ')) {
      try { t = ersterVon(s, new Date()); } catch (x) { return null; } if (t.fehler || !t.titel) return null;
      b = s.match(/(jeden|jede|jedes)\s+((ersten|zweiten|dritten|letzten|zweite|dritte)\s+)?\S+|alle\s+\S+\s+\S+|täglich|wöchentlich|monatlich|jährlich|werktags|wochenends|\S+tags/i)[0];
      return { art: 'termin', titel: t.titel, start: t.start, ende: t.ende, ganz: t.ganz, tag: b.charAt(0).toUpperCase() + b.slice(1) };
    }
    return t && { art: 'termin', titel: t.titel, start: t.start, ende: t.ende, ganz: t.ganz, tag: tagWort(t.start, new Date()) };
  };
  if (feld.value) aktualisiereVorschau();   // schon getippt, bevor dieses Skript da war
  feld.addEventListener('input', aktualisiereVorschau);
  feld.addEventListener('focus', aktualisiereVorschau);   // Feld von außen gefüllt (Kalender „+ Termin“, Pfeil hoch …) – kein input-Ereignis
  var form = document.getElementById('f');
  if (form) form.addEventListener('submit', function () { versteckeVorschau(true); });
  // Jedes Senden (auch Diktat übers Mikro oder Vorschlag antippen): Vorschau passt danach wieder zum Feld
  var altSenden = window.senden;
  if (typeof altSenden === 'function') window.senden = function () { var x = altSenden.apply(this, arguments); setTimeout(aktualisiereVorschau, 0); return x; };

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
