// AP – Verstehen: weiß, worüber ihr gerade sprecht. „Doch lieber um 17 Uhr“, „Erinnere mich in 20 Minuten daran“, „Und am Freitag?“
// Übersetzt im Gerät, bevor ein Satz zum Server geht. Im Gespräch stehen weiter deine eigenen Worte. Was hier niemand kennt, geht unverändert durch.
//
// apVerstehen(satz) → null: genau so senden, sonst eins davon:
//   { text }            dasselbe, deutlicher gesagt            { termin, um | weg }  der Termin von eben: verschieben (Minuten) oder absagen
//   { neu, daten, notiz } neuer Termin mit festem Auftrag       { holen, danach }     sieht selbst nach und liefert eine fertige Antwort
//   { termin, nur, holen } fragt nur nach: am Termin selbst, wenn er noch dasteht, sonst mit Auswahl
//   vorschau: [Zeichen, HTML, Hinweis] steht schon beim Tippen über dem Feld
(function () {
  'use strict';
  var THEMA = 18e5, GERADE = 6e5;   // so lange bleibt ein Gespräch beim Thema, so lange gilt etwas als eben erst eingetragen
  var TAG = /\s(heute|morgen|übermorgen|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|wochenende|nächste\s+woche|in\s+\S+\s+(tag|tagen|woche|wochen))\s|\d{1,2}\.\d{1,2}\.|\d{1,2}\.?\s+(jan|feb|mär|apr|mai|jun|jul|aug|sep|okt|nov|dez)/i;
  var UHR = /\d{1,2}:\d{2}|(^|\s)\d{1,2}\.\d{2}(\s|$)|\d{1,2}\s*(uhr|h\s)|\s(um|gegen|ab)\s+\S|halb\s+\S|viertel|abends|abend|morgens|nachmittags|mittags|früh/i;
  var WANN = '(?:heute|morgen|übermorgen|(?:am\\s+|nächsten\\s+|diesen\\s+|kommenden\\s+|am\\s+kommenden\\s+)?(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)|(?:am\\s+|dieses\\s+|nächstes\\s+)?wochenende|(?:diese|nächste|kommende)\\s+woche|am\\s+\\d{1,2}\\.\\s*(?:\\d{1,2}\\.?|[a-zä]+)?)(?:\\s+(?:früh|vormittag|mittag|nachmittag|abend))?';
  var ZAHL = '(\\d+(?:[.,]5)?|einer?\\s+halben?|eine|einen|ein|ne|zwei|drei|vier|fünf|sechs|zehn|fünfzehn|zwanzig|dreißig|vierzig|fünfundvierzig|anderthalb|eineinhalb|halbe)', EINHEIT = '(minuten|minute|min|viertelstunde|dreiviertelstunde|stunden|stunde|std|h|tage|tag|wochen|woche)', WEIT = '(nach\\s+hinten|später|nach\\s+vorne?|vor|früher|eher|zurück)';
  var MONAT = 'januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember';
  function re(t) { return new RegExp(t, 'i'); }
  function klar(s) { return String(s || '').replace(/\s+/g, ' ').trim().replace(/[?!\s]+$/, '').replace(/([^\d])\.+$/, '$1').trim(); }
  function lies(s, ab) { try { return parseEintrag(s, ab || new Date()); } catch (x) { return null; } }
  function mehrAls(s, worte) { return s.toLowerCase().replace(/[^a-zäöüß0-9\s-]/g, ' ').split(/\s+/).filter(function (x) { return x && worte.indexOf(' ' + x + ' ') < 0; }); }   // welche Wörter kennt die Liste nicht?
  function sicher(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function zwei(n) { return (n < 10 ? '0' : '') + n; }
  function uhr(d) { return zwei(d.getHours()) + ':' + zwei(d.getMinutes()); }
  function tag(d) { var t = new Date(), n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5); return ['heute', 'morgen', 'übermorgen'][n] || 'am ' + ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][d.getDay()] + (n > 6 || n < 0 ? ', ' + d.getDate() + '.' + (d.getMonth() + 1) + '.' : ''); }
  function vorschau(titel, d, hinweis) { return ['licht', '<i>' + tag(d).replace(/^./, function (c) { return c.toUpperCase(); }) + ' · <em class="vu">' + uhr(d) + '</em></i> · <b>' + sicher(titel) + '</b>', hinweis]; }

  // ── Worüber sprecht ihr? ── steht alles schon im Verlauf, gemerkt wird nichts zusätzlich
  function bekannt() {   // Termine, die das Gerät gerade kennt
    var l = [], da = {}; function rein(t) { var k = t.id + '|' + new Date(t.start).getTime(); if (!da[k] && !t.vorlaeufig) { da[k] = 1; l.push(t); } }
    if (HEUTE && Array.isArray(HEUTE.termine)) HEUTE.termine.forEach(rein); Object.keys(MONATS_CACHE || {}).forEach(function (k) { (MONATS_CACHE[k] || []).forEach(rein); });
    return l.sort(function (a, b) { return new Date(a.start) - new Date(b.start); });
  }
  function aktuell(t) {   // im Kalender inzwischen geändert? Dann zählt, was dort steht
    var l = bekannt().filter(function (x) { return x.id === t.id; }); return Object.assign({}, t, l.length === 1 ? l[0] : l.filter(function (x) { return +new Date(x.start) === +new Date(t.start); })[0] || {});
  }
  function letzte(wer) { for (var i = VERLAUF.length - 1; i >= 0; i--) if (VERLAUF[i].wer === wer) return VERLAUF[i]; return null; }
  function bezug(nurTermin) {   // das Letzte, worum es ging. nurTermin: Listen dazwischen zählen nicht
    var schritt = 0;
    for (var i = VERLAUF.length - 1; i >= 0; i--) {
      var v = VERLAUF[i], r = v.r, alt = Date.now() - v.zeit; if (alt > THEMA) break; if (v.wer !== 'ap' || !r) continue; if (!r.frage) schritt++;
      if (r.typ === 'text' && /abgesagt|wieder raus|komplett raus|wieder von der Liste/.test(r.text || '')) return null;
      if (r.typ === 'eingetragen' && !r.weg && r.id) return { t: aktuell({ id: r.id, titel: r.titel, start: r.start, ende: r.ende || new Date(+new Date(r.start) + 18e5).toISOString(), ganz: !!r.ganz, serie: !!r.serie, vonAP: true }), frisch: alt < GERADE, eben: schritt === 1, serie: !!r.serie, gesagt: i ? VERLAUF[i - 1].text || '' : '' };
      if (r.typ === 'geaendert' && !r.weg && r.termin) return { t: aktuell(r.termin), eben: schritt === 1, gesagt: '' };
      if (r.typ === 'liste' && r.eintraege && r.eintraege.length) return r.eintraege.length === 1 ? { t: aktuell(r.eintraege[0]), eben: schritt === 1, gesagt: '' } : { mehrere: r.eintraege };
      if (r.typ === 'liste2' && r.neu && r.neu.length && !r.weg && !nurTermin) return { sachen: r.neu, name: r.name, frisch: alt < GERADE };
    }
    return null;
  }
  function fragtNach() {   // hat AP gerade etwas gefragt? „Wann denn?“, „Was soll ich eintragen?“
    var a = letzte('ap'), i = letzte('ich'), t = a && a.r && a.r.typ === 'text' && a.r.text || '', m = t.match(/^(Gern! Wann denn|Wann genau|Und was soll ich eintragen)/); if (!m || !i || Date.now() - a.zeit > GERADE) return null;
    return { was: /^Und/.test(m[1]) ? 'was' : 'wann', satz: klar(i.gemeint || i.text) };
  }

  // ── Zeitangaben ── Der Parser entscheidet: Bleibt als Titel nur das angehängte X übrig, stand sonst nichts da
  function nurZeit(w, ab) { var e = lies(w + ' X', ab); return e && !e.fehler && e.titel === 'X' && !e.vorher ? e : null; }
  function zeitArt(w) { var n = ' ' + (typeof apNormalisieren === 'function' ? apNormalisieren(w) : w) + ' '; return { tag: TAG.test(n), uhr: UHR.test(n.replace(/\d{1,2}\.\d{1,2}\.(\d{2,4})?/g, ' ')) }; }
  function neuerStart(t, w) {   // wie beim Verschieben im Google-Teil: nur Uhrzeit = gleicher Tag, nur Tag = gleiche Uhrzeit
    var alt = new Date(t.start), a = zeitArt(w), e; if (/^\d{1,2}$/.test(w)) { w = 'um ' + w; a.uhr = true; } if (!a.tag && !a.uhr) return null;
    if (a.tag && a.uhr) { e = nurZeit(w); return e && e.start; }
    if (a.uhr) { e = nurZeit('heute ' + w, new Date(alt.getFullYear(), alt.getMonth(), alt.getDate(), 0, 0, 1)); return e && new Date(alt.getFullYear(), alt.getMonth(), alt.getDate(), e.start.getHours(), e.start.getMinutes()); }
    e = nurZeit(w + ' um ' + alt.getHours() + ':' + zwei(alt.getMinutes())); return e && new Date(e.start.getFullYear(), e.start.getMonth(), e.start.getDate(), alt.getHours(), alt.getMinutes());
  }
  function spanne(w, ohneRichtung) {   // „eine Stunde später“, „um 30 Minuten nach vorne“ → Minuten
    var m = w.match(re('^(?:noch\\s+)?(?:um\\s+)?' + ZAHL + '\\s*' + EINHEIT + '(?:\\s+' + WEIT + ')?$')); if (!m || !m[3] && !ohneRichtung) return 0;
    var n = /halbe/i.test(m[1]) ? .5 : m[1] === 'ne' ? 1 : apZahl(m[1]), e = m[2].toLowerCase(); return Math.round(n * (/^min/.test(e) ? 1 : /^viertel/.test(e) ? 15 : /^drei/.test(e) ? 45 : /^(std|stunde|h)/.test(e) ? 60 : /^tag/.test(e) ? 1440 : 10080)) * (/vor|früher|eher/i.test(m[3] || '') ? -1 : 1);
  }

  // ── Korrektur ── „Nein, doch lieber um 17 Uhr“, „Mach 18 Uhr draus“, „Nicht 16, sondern 17 Uhr“
  var ACH = /^(?:(?:nein|nee|ne|nö|doch|ach|äh|ähm|hm|oh|ups|sorry|moment|warte|halt|stopp|quatsch|falsch|mist|entschuldigung|korrektur)(?:[\s,.!…-]+|$))+/i;
  var LIEBER = /^(?:(?:doch|lieber|besser|erst|schon|eher|bitte|stattdessen|ich\s+meinte|ich\s+meine|ich\s+wollte\s+sagen|sagen\s+wir|mach(?:\s+(?:es|ihn|das))?|machen\s+wir|nimm|es\s+ist|er\s+ist|das\s+ist)\s+)+/i;
  var DRAUS = /\s+(?:draus|daraus|bitte|stattdessen|lieber|doch|meinte\s+ich|meine\s+ich|machen|nehmen|verschieben|verlegen|legen|ist\s+besser|passt\s+besser|wäre\s+besser|geht\s+auch)$/i;
  function kern(s) { var r = s.replace(ACH, ''), v; do { v = r; r = r.replace(LIEBER, '').replace(DRAUS, '').replace(/^nicht\s.+?,?\s+sondern\s+/i, ''); } while (r !== v); return r; }
  function verschieben(b, w, ohneRichtung) {   // der Termin von eben soll woandershin. w: „17 Uhr“, „eine Stunde später“, „Freitag um 9“
    if (b.mehrere) return welchen(b.mehrere, function (n) { return 'Verschieb ' + n + (/^\s*(?:um\s+)?\S+\s*(?:min|stund|std|tag|woche)/i.test(w) ? ' um ' : ' auf ') + w.replace(/^(um|auf|nach)\s+/i, ''); });
    var t = b.t, um = spanne(w, ohneRichtung), n = um ? null : neuerStart(t, w); if (!um && !n) return null;
    if (b.serie) return antwort('Das ist eine Serie. Ändern kannst du sie direkt im Termin.');
    if (t.ganz && (!um || um % 1440)) { if (!n || zeitArt(w).uhr) return antwort('Ganztägige Termine verschiebe ich nur um ganze Tage.'); n.setHours(0, 0); }
    var alt = new Date(t.start), neu = n || (um % 1440 ? new Date(+alt + um * 6e4) : new Date(alt.getFullYear(), alt.getMonth(), alt.getDate() + um / 1440, alt.getHours(), alt.getMinutes()));
    if (+neu === +alt) return antwort('Steht schon ' + tag(alt) + (t.ganz ? '' : ' um ' + uhr(alt)) + '.'); if (neu <= new Date()) return antwort('Das wäre schon vorbei. Sag mir eine Zeit, die noch kommt.');
    return { termin: t, um: Math.round((neu - alt) / 6e4), neu: neu, vorschau: vorschau(t.titel, neu, 'statt ' + (neu.toDateString() === alt.toDateString() ? uhr(alt) : tag(alt) + (neu.getHours() * 60 + neu.getMinutes() === alt.getHours() * 60 + alt.getMinutes() ? '' : ' um ' + uhr(alt)))) };
  }
  function absagen(b, w) { return b.mehrere ? welchen(b.mehrere, function (n) { return 'Sag ' + n + ' ab'; }) : { termin: b.t, weg: true, serie: b.serie, vorschau: ['muell', '<b>' + sicher(b.t.titel) + '</b> ' + (w || 'absagen')] }; }
  function welchen(l, satz) { return fragen('Welchen meinst du?', l.slice(0, 4).map(function (t) { var d = new Date(t.start); return satz(t.titel + ' ' + (typeof apWannKurz === 'function' ? apWannKurz(d, new Date()).replace(/ \d{2}:\d{2}$/, '') : '') + (t.ganz ? '' : ' um ' + uhr(d))); })); }

  // ── Antworten, die AP selbst weiß ──
  function antwort(text, mehr) { return { holen: function () { return Promise.resolve(Object.assign({ typ: 'text', text: typeof text === 'function' ? text() : text }, mehr)); } }; }
  function fragen(text, vorschlaege, ergaenzen) { var a = antwort(text, { vorschlaege: vorschlaege || [], ergaenzen: ergaenzen, frage: true }); a.vorschau = ['info', 'Ich frage gleich nach']; return a; }
  function termine(von, bis) { return api({ aktion: 'termine', von: von.toISOString(), bis: bis.toISOString() }).then(function (r) { if (!r || !Array.isArray(r.termine)) throw new Error('keine Termine'); return r.termine; }); }
  function spaeter(tage) { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + tage); }
  function naechster() {
    function aus(l, stand) {   // eine Uhrzeit heute sagt mehr als „Urlaub“ den ganzen Tag
      var jetzt = Date.now(), laeuft = l.filter(function (t) { return !t.ganz && new Date(t.start) <= jetzt && new Date(t.ende || t.start) > jetzt; })[0], k = l.filter(function (t) { return new Date(t.start) > jetzt; }), n = k[0]; if (!n) return null;
      if (n.ganz) n = k.filter(function (t) { return !t.ganz && new Date(t.start).toDateString() === new Date(n.start).toDateString(); })[0] || n;
      return { typ: 'liste', titel: laeuft ? 'Gerade läuft ' + laeuft.titel + '. Danach:' : 'Dein nächster Termin', eintraege: [n], stand: stand };
    }
    return { vorschau: ['kal', 'Ich schaue in deinen Kalender'], holen: function () {
      return termine(new Date(), spaeter(45)).then(function (l) { return aus(l) || termine(spaeter(45), spaeter(90)).then(function (l) { return aus(l); }); })
        .then(function (r) { return r || { typ: 'text', text: 'In den nächsten drei Monaten steht nichts im Kalender.' }; }, function (e) { var r = aus(bekannt(), 'Ohne Netz: der Stand, den ich zuletzt gesehen habe'); if (r) return r; throw e; });
    } };
  }
  function monat(name, jahr) {
    var h = new Date(), m = MONAT.split('|').indexOf(name.toLowerCase()), j = Number(jahr) || h.getFullYear() + (m < h.getMonth() ? 1 : 0), wort = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase() + (jahr ? ' ' + jahr : '');
    return { vorschau: ['kal', 'Ich schaue in deinen Kalender'], holen: function () {
      return termine(new Date(j, m, 1), new Date(j, m + 1, 1)).then(function (l) { l = l.filter(function (t) { return new Date(t.ende || t.start) > h; }); return l.length ? { typ: 'liste', titel: 'Das steht im ' + wort + ' an', eintraege: l.slice(0, 12), mehr: Math.max(0, l.length - 12) } : { typ: 'text', text: 'Im ' + wort + ' ist noch nichts eingetragen.' }; });
    } };
  }

  var FUELL = ' was wann wo welche welcher welches welchen wie ist sind kommt steht stehen hab habe haben ich wir uns du denn noch noch mal nochmal mir mich bitte mal so alles jetzt eigentlich gerade und zeig zeige öffne lies vor sag gib der die das den dem mein meine meinen meiner meinem unser unsere unserer auf an in im drauf es ';
  function weiter(w) { return w.replace(/^(die|der|das|den|dem|meine[nrm]?|unsere[nr]?)\s+/i, ''); }

  var EIGEN = /^(ja|ok|okay|danke|hallo|hi|hey|super|gut|passt|hilfe|wir|und|kauf|kaufe|besorg|besorge|pack|packe|setz|setze|schreib|schreibe|notier|tu|füg|verschieb|verschiebe|verleg|verlege|schieb|leg|lege|lösch|lösche|streich|streiche|entfern|sag|nimm|mach|zeig|such|suche|finde?|hake?|erinner[en]?|weck|stell|öffne|benenne?|neue|erstelle|was|wann|wie|wer|wo|warum|wieso|welche[rsn]?|bin|ist|sind|gibt|kann|kannst|jeden?|jedes|täglich|ich\s+(?:brauche?|habe?\s+kein\S*))(\s|$)|(^|\s)(\S*liste|\S*zettel|to-?dos?|gekauft|erledigt|alle|absagen|löschen|streichen|verschieben|verlegen|rückgängig|vorher|später|früher|eher|hinten|vorne)$|^termine\s|\sumbenennen\s/i;   // ein Satz mit eigenem Auftrag
  var REGELN = [
    // „Morgen um 15 Uhr“ auf die Frage „Wann denn?“
    function (s, frage) { var o = !frage && fragtNach(); if (!o) return; var k = kern(s), e; if (o.was === 'wann' && nurZeit(k)) { e = lies(o.satz); return { text: k + ' ' + (e && e.titel || o.satz) }; } },
    // „Weck mich um 6:30“: gemeint ist der nächste Morgen, nicht heute Abend. AP schickt eine Mitteilung und sagt ehrlich, dass das kein lauter Wecker ist
    function (s) {
      var m = s.match(/^(?:bitte\s+|kannst\s+du\s+|könntest\s+du\s+)*(?:weck(?:e|en)?\s+(?:mich|uns)|(?:stell(?:e|en)?|mach(?:e)?|ich\s+brauche)\s+(?:mir\s+|uns\s+|den\s+|einen\s+|nen\s+)*wecker|(?:den\s+)?wecker(?:\s+stellen)?)(?:\s+(.*))?$/i); if (!m) return;
      var w = (' ' + (m[1] || '') + ' ').replace(/\s(bitte|stellen|wecken|aufwecken|für|auf|doch|mal)(?=\s)/gi, ' ').replace(/\s+/g, ' ').trim(), a = zeitArt(w), e; if (/^\d{1,2}([:.]\d{2})?$/.test(w)) { w = 'um ' + w; a = { uhr: true }; }
      if (!w) return fragen('Wann soll ich dich wecken?', ['Weck mich morgen um 7 Uhr'], 'Weck mich um ');
      var frueh = a.uhr && !/(abend|mittag|nacht)/i.test(w); e = frueh && !a.tag ? nurZeit('heute ' + w, new Date(new Date().setHours(0, 0, 1, 0))) : nurZeit(w); if (!e) return;
      var st = e.start.getHours(), eher = new Date(+e.start - 432e5); if (frueh && st > 12 && w.indexOf(String(st)) < 0 && (!a.tag || eher > new Date())) e.start = eher;   // der Parser denkt bei „6 Uhr“ an abends
      if (!a.tag && a.uhr && e.start <= new Date()) e.start.setDate(e.start.getDate() + 1);
      return { neu: { titel: 'Aufstehen', start: e.start, ende: new Date(+e.start + 18e5) }, daten: { aktion: 'termin_neu', titel: 'Aufstehen', start: e.start.toISOString(), dauer: 30, vorher: [0] }, notiz: 'Das wird eine Mitteilung. Einen lauten Wecker kann ich nicht stellen.', vorschau: vorschau('Aufstehen', e.start, 'als Mitteilung, nicht als lauter Wecker') };
    },
    // „Erinnere mich in 20 Minuten daran“, „Sag mir morgen um 9 nochmal Bescheid“
    function (s) {
      var m = s.match(/^(?:bitte\s+)?(?:erinner[en]?|erinnre)\s+(?:mich|uns)(?:\s+(.*))?$/i), n = m ? null : s.match(/^(?:bitte\s+)?(?:sag|gib)\s+(?:mir|uns)\s+(.*?)\s*bescheid$/i) || s.match(/^(?:nochmal\s+|noch\s+mal\s+)?(.+?)\s+(?:nochmal\s+|noch\s+mal\s+|daran\s+|wieder\s+)*erinnern$/i); if (!m && !n || /vorher/i.test(s)) return;
      var w = ' ' + ((m || n)[1] || '') + ' ', zeiger = /\s(daran|dran|nochmal|noch\s+mal|an\s+(das|den|ihn|sie|es)(\s+termin)?)(?=\s)/i, meint = zeiger.test(w) || !!n, z = w.replace(zeiger, ' ').replace(/\s(bitte|doch|auch|wieder|nochmal|dann)(?=\s)/gi, ' ').replace(/\s+/g, ' ').trim(), e = z ? nurZeit(z) : null; if (z && !e) return;
      var b = bezug(), was = b && (b.t ? woran(b) : b.sachen ? 'Denk an ' + (b.sachen.length > 3 ? 'den Einkauf' : aufzaehlen(b.sachen)) : null), wort = z ? z.replace(/^(\S)/, function (c) { return c.toLowerCase(); }) + ' ' : '';
      if (!meint || !was) return z || meint ? fragen(z ? 'Woran soll ich dich ' + wort + 'erinnern?' : 'Woran und wann soll ich dich erinnern?', was && z ? ['Erinnere mich ' + wort + 'daran'] : [], 'Erinnere mich ' + (wort || 'in 20 Minuten ') + 'an ') : null;
      if (!e) return fragen('Wann soll ich dich daran erinnern?', ['Erinnere mich in 20 Minuten daran', 'Erinnere mich in 1 Stunde daran', 'Erinnere mich morgen um 9 Uhr daran']);
      var ende = new Date(+e.start + 18e5); return { neu: { titel: was, start: e.start, ende: ende }, daten: { aktion: 'termin_neu', titel: was, start: e.start.toISOString(), dauer: 30, vorher: [0] }, vorschau: vorschau(was, e.start) };
    },
    // „Wann ist mein nächster Termin?“, „Was kommt als Nächstes?“
    function (s) { if (/(^|\s)n(ä|ae)chste[rsn]?(\s|$)/i.test(s) && !mehrAls(s, FUELL + 'als nächster nächstes nächsten nächste naechster naechstes termin termine dran los heißt ansteht anstehende ').length) return naechster(); },
    // Uhr und Datum
    function (s) {
      if (!mehrAls(s, FUELL + 'spät viel wieviel uhr uhrzeit aktuelle genau ').length && /(^|\s)(spät|uhr|uhrzeit)(\s|$)/i.test(s) && !/\d/.test(s)) return antwort(function () { return 'Es ist ' + uhr(new Date()) + ' Uhr.'; });
      if (!mehrAls(s, FUELL + 'heute tag datum wochentag wievielte wievielten für ein einen ').length && /(^|\s)(tag|datum|wochentag|wievielten?)(\s|$)/i.test(s) && /^(was|welche|der\s+wie|den\s+wie|wie|datum)/i.test(s)) return antwort(function () { var d = new Date(); return 'Heute ist ' + d.toLocaleDateString('de-DE', { weekday: 'long' }) + ', der ' + d.getDate() + '. ' + d.toLocaleDateString('de-DE', { month: 'long' }) + '.'; });
    },
    // „Was steht auf der Einkaufsliste?“, „Was brauchen wir noch?“, „Zeig mir die Packliste“
    function (s) {
      var f = /^(was|welche|zeig|öffne|lies|gib|wie|meine|unsere)/i.test(s); if (/(^|\s)(einkaufsliste|einkaufszettel)(\s|$)/i.test(s) && f && !mehrAls(s, FUELL + 'einkaufsliste einkaufszettel ').length) return { text: 'Einkaufsliste' };
      if (/^was\s/i.test(s) && /(^|\s)(brauchen?|fehlt|fehlen|besorgen|holen|kaufen|einkaufen)(\s|$)/i.test(s) && !mehrAls(s, FUELL + 'brauche brauchen fehlt fehlen besorgen holen kaufen einkaufen muss müssen soll sollen ').length) return { text: 'Einkaufsliste' };
      if (/(^|\s)(to-?do-?liste|to-?dos?|aufgaben|aufgabenliste)(\s|$)/i.test(s) && f && !mehrAls(s, FUELL + 'to-do-liste todo-liste todoliste to-doliste to-do to-dos todo todos aufgaben aufgabenliste offen offene offenen ').length) return { text: 'To-do-Liste' };
      var m = s.match(/^(?:was\s+steht\s+(?:alles\s+|noch\s+)*auf|zeig(?:e)?(?:\s+mir)?(?:\s+mal)?|öffne|lies(?:\s+mir)?|geh\s+(?:zu|in|auf))\s+(?:die\s+|der\s+|meine[r]?\s+|unsere[r]?\s+)?(?:liste\s+)?(\S+?)-?\s*liste(?:\s+(?:drauf|vor|an))?$/i) || s.match(/^(\S{3,}?)-?liste$/i); if (!m || /^(einkaufs|to-?do|aufgaben)-?$/i.test(m[1])) return;
      var l = window.apListenInfo ? apListenInfo() : null, name = m[1].charAt(0).toUpperCase() + m[1].slice(1); if (!Array.isArray(l)) return; function kurz(t) { return String(t || '').toLowerCase().replace(/-?\s*liste$/, ''); }
      return l.some(function (x) { return kurz(x.titel) === kurz(m[1]); }) ? { text: 'Zeig mir die ' + name + '-Liste' } : fragen('Eine Liste „' + name + '“ gibt es noch nicht.', ['Neue Liste ' + name]);
    },
    // „Und morgen?“, „Was mache ich heute?“, „Wie sieht mein Tag aus?“, „Was steht im Januar an?“
    function (s, frage) {
      var a = letzte('ap'), kal = a && a.r && Date.now() - a.zeit < THEMA && (/^(liste|tagesplan)$/.test(a.r.typ) || /nichts eingetragen|Heute steht|Morgen steht/.test(a.r.text || '')), m;
      if ((m = s.match(re('^(?:und|aber|was\\s+ist\\s+mit)\\s+(?:was\\s+ist\\s+(?:mit\\s+)?)?(' + WANN + ')$'))) && (frage || kal)) return was(m[1]);
      if ((m = s.match(re('^(?:und\\s+)?was\\s+(?:mache?|machen|tue?|unternehmen?|geht|passiert|läuft)(?:\\s+(?:ich|wir))?(?:\\s+(?:denn|so|noch))*\\s+(' + WANN + ')(?:\\s+(?:so|noch|ab|denn))?$')))) return was(m[1]);
      if ((m = s.match(re('^(?:zeig|zeige)(?:\\s+mir)?(?:\\s+mal)?(?:\\s+(?:den|das|die))?\\s+(' + WANN + ')$')))) return was(m[1]);
      if ((m = s.match(re('^wie\\s+sieht(?:\\s+(?:es|denn|mein\\s+tag|der\\s+tag|mein\\s+kalender|bei\\s+mir))*(?:\\s+(' + WANN + '|meine\\s+woche|die\\s+woche))?\\s+aus$')))) return was(!m[1] ? 'heute' : /^(meine|die)\s+woche$/i.test(m[1]) ? 'diese Woche' : m[1]);
      if ((m = s.match(re('^(?:und|was|welche|termine|zeig|zeige|habe?|gibt)(?:\\s.*)?\\sim\\s+(' + MONAT + ')(?:\\s+(\\d{4}))?(?:\\s+(?:an|los|vor|so|noch|alles))*$'))) && !/\d\.|geburtstag|feiertag|wetter/i.test(s)) return monat(m[1], m[2]);
      function was(t) { return { text: 'Was steht ' + (/^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|wochenende)/i.test(t) ? 'am ' : '') + t.replace(/^(diesen|dieses|kommenden|am\s+kommenden)\s+/i, 'am ') + ' an?' }; }
    },
    // „Öffne den Kalender“
    function (s) {
      var m = s.match(/^(?:bitte\s+)?(?:(?:öffne|zeig|zeige|geh|gehe|mach|spring)(?:\s+mir)?(?:\s+bitte)?\s+)?(?:(?:zu|in|auf)\s+)?(?:(?:den|die|der|das|dem|meinen|meine|mein|zum|zur|ins|unseren)\s+)?(kalender|einstellungen)(?:\s+(?:auf|an|bitte))*$/i); if (!m) return;
      var kal = /^k/i.test(m[1]); return Object.assign(antwort(kal ? 'Dein Kalender ist offen.' : 'Die Einstellungen sind offen.'), { vorschau: [kal ? 'kal' : 'zahnrad', kal ? 'Kalender öffnen' : 'Einstellungen öffnen'], danach: function () { if (kal) zeigeAnsicht('kal'); else { var z = document.getElementById('zahnrad'); if (z) z.click(); } } });
    },
    // „Doch nicht“, „Nein“
    function (s) {
      var nein = /^(?:nein|nee|ne|nö|falsch|stimmt\s+nicht|das\s+stimmt\s+nicht)$/i.test(s), b, o; if (!nein && !/^(?:(?:ach|nein|ne|nee|okay|ok|och)[\s,]+)*(?:doch\s+(?:lieber\s+)?nicht|vergiss\s+(?:es|das)(?:\s+wieder)?|abbrechen|lass\s+(?:es|das|mal)(?:\s+(?:sein|gut\s+sein|lieber))*|egal|nicht\s+eintragen|cancel)$/i.test(s)) return;
      o = fragtNach(); b = bezug(); if (o || letzte('ap') && letzte('ap').r && letzte('ap').r.frage) return antwort('Okay, dann nicht.');
      if (b && b.frisch) return nein && b.t ? Object.assign(fragen('Was soll ich an „' + b.t.titel + '“ ändern?', ['Nimm ihn wieder raus'], 'Doch lieber um '), { termin: b.t, nur: 'Was soll ich ändern?' }) : b.t ? absagen(b, 'wieder rausnehmen') : { text: 'Mach das rückgängig' };
      return antwort(nein ? 'Okay.' : 'Okay. Gerade gibt es nichts, das ich zurücknehmen könnte.');
    },
    // „Verschieb ihn um eine Stunde“, „Sag das ab“
    function (s) {
      var m = s.match(/^(?:kannst\s+du\s+)?(?:verschieb|verschiebe|verleg|verlege|schieb|schiebe|leg|lege|setz|setze|mach)\s+(?:den\s+termin|den\s+letzten(?:\s+termin)?|das\s+ganze|ihn|es|das|den|sie|die)\s+(?:(?:bitte|doch|lieber|mal|noch)\s+)*(.+)$/i), b;
      if (m) { b = bezug(true); if (!b) return; var w = kern(m[1]).replace(/^(auf|nach)\s+(?!hinten|vorne?\b)/i, ''); return verschieben(b, w, true); }
      if (/^(?:(?:sag|sage)\s+(?:den\s+termin|das\s+ganze|ihn|es|das|den|sie)\s+(?:(?:doch|bitte|wieder|lieber)\s+)*ab|(?:lösch|lösche|streich|streiche|nimm|entfern|entferne|cancel)\s+(?:den\s+termin|das\s+ganze|ihn|es|das|den|sie)(?:\s+(?:doch|bitte|wieder|lieber|raus|weg|runter))*|(?:ihn|es|das|den\s+termin)\s+(?:(?:bitte|wieder)\s+)*(?:absagen|löschen|streichen|entfernen))$/i.test(s)) { b = bezug(); return b && b.sachen ? { text: 'Mach das rückgängig' } : b ? absagen(b) : null; }
    },
    // „Doch lieber um 17 Uhr“, „Eine Stunde später“, gleich nach dem Eintragen auch nur „Um 17 Uhr“
    function (s, frage) { if (frage || fragtNach()) return; var k = kern(s), b = bezug(true); if (!b || b.mehrere && k === s || k === s && !(b.eben || spanne(k))) return; return verschieben(b, k.replace(/^(auf|nach)\s+(?!hinten|vorne?\b)/i, '')); },
    // „Friseur auf 17 Uhr“, „Friseur um 1 Stunde verschieben“
    function (s) {
      var m = s.match(re('^(?:den\\s+|die\\s+|das\\s+)?(.+?)\\s+(?:um\\s+)?' + ZAHL + '\\s*' + EINHEIT + '(?:\\s+' + WEIT + ')?\\s+(?:verschieben|verlegen|schieben)$')); if (m && !/^(verschieb|verleg|schieb)/i.test(m[1])) { var n = spanne(m[2] + ' ' + m[3], true); return { text: 'Verschieb ' + m[1] + ' um ' + (n % 1440 ? n + ' Minuten' : n / 1440 + ' Tage') + (m[4] ? ' ' + m[4] : '') }; }
      m = s.match(/^(?:den\s+|die\s+|das\s+)?(.+?)\s+auf\s+(.+)$/i); if (!m || !nurZeit(m[2]) && !nurZeit('um ' + m[2])) return; var q = m[1].toLowerCase();
      if (bekannt().some(function (t) { return new Date(t.start) > new Date() && String(t.titel).toLowerCase().indexOf(q) >= 0; })) return { text: 'Verschieb ' + m[1] + ' auf ' + m[2] };
    },
    // Listen: „Hak Nudeln ab“, „Milch von der Einkaufsliste“, „Streich Milch“
    function (s) {
      var m = s.match(/^hake?\s+(.+?)\s+ab$/i); if (m) return { text: weiter(m[1]) + ' abhaken' };
      m = s.match(/^(?:(?:nimm|mach)\s+)?(.+?)\s+von\s+(?:der|meiner|unserer)\s+(\S*liste)(?:\s+(?:weg|runter|nehmen))*$/i); if (m && !/^(was|streich|lösch|entfern)/i.test(s)) return { text: weiter(m[1]) + ' von der ' + m[2] + ' streichen' };
      m = s.match(/^(?:streich|streiche|lösch|lösche)\s+(.+)$/i) || s.match(/^(?:(?:nein|nee|ne|ach|ok|okay)[\s,]+)?(?:doch\s+)?kein(?:e|en)?\s+(.+?)(?:\s+(?:mehr|kaufen|holen|bitte))*$/i) || s.match(/^(?:(?:die|den|das)\s+)?(.+?)\s+(?:(?:lieber\s+)?doch\s+nicht|brauch(?:e|en)?\s+(?:ich|wir)\s+(?:doch\s+)?nicht)(?:\s+mehr)?$/i); if (!m) return;   // auch „Doch keine Butter“ und „Butter doch nicht“
      var q = weiter(m[1]).toLowerCase(), l = (LISTEN.einkauf || []).filter(function (x) { var w = String(x.text).toLowerCase(); return !x.erledigt && (w === q || w.replace(/^\d+\s*(?:x\s+)?|\s+\d+(?:[.,]\d+)?\s*(?:€|euro)$/g, '') === q); });
      if (l.length && !bekannt().some(function (t) { return String(t.titel).toLowerCase().indexOf(q) >= 0; })) return { text: l[0].text + ' von der Einkaufsliste streichen' };
    },
    // „Stell einen Timer auf 10 Minuten“
    function (s) { var m = s.match(re('^(?:(?:stell|stelle|starte?|mach)\\s+)?(?:mir\\s+)?(?:bitte\\s+)?(?:einen\\s+|den\\s+)?timer\\s+(?:auf\\s+|für\\s+|von\\s+|in\\s+)?' + ZAHL + '\\s*' + EINHEIT + '$')) || s.match(re('^' + ZAHL + '\\s*' + EINHEIT + '\\s+timer$')); if (m) return { text: 'In ' + spanne(m[1] + ' ' + m[2], true) + ' Minuten Timer' }; },
    // „Einkaufen heute um 17 Uhr“ ist ein Termin, keine Ware
    function (s) { var m = s.match(/^(einkaufen(?:\s+gehen)?|einkauf|shoppen)\s+(.+)$/i); if (m && nurZeit(m[2])) return { text: m[2] + ' Einkaufen gehen' }; },
    // „Wann hat Mama Geburtstag?“
    function (s) { var m = s.match(/^wann\s+(?:hat|ist)\s+(?:denn\s+)?(?:der\s+geburtstag\s+von\s+)?(.+?)(?:\s+geburtstag)?$/i); if (m && /geburtstag/i.test(s) && !/\sgeburtstag/i.test(' ' + m[1])) return { text: 'Wann ist ' + m[1].replace(/^(meine|mein|die|der)\s+/i, '') + ' hat Geburtstag?' }; },
    // „Zahnarzt“ auf die Frage „Was soll ich eintragen?“
    function (s, frage) { var o = !frage && fragtNach(); if (!o || o.was !== 'was' || s.split(' ').length > 7 || EIGEN.test(s) || typeof apKaufArtikel === 'function' && apKaufArtikel(s) || window.apBefehl && apBefehl(s)) return; var e = lies(s), a = zeitArt(o.satz), z = zeitArt(s); if (nurZeit(s) ? !(a.tag && z.tag) && !(a.uhr && z.uhr) : e && e.frage === 'wann') return { text: o.satz + ' ' + s }; }
  ];
  function aufzaehlen(l) { return l.length < 2 ? String(l[0]) : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]; }
  function woran(b) {   // eine Erinnerung nochmal: gleicher Name. An einen echten Termin denken: „Denk an Friseur“
    var t = String(b.t.titel), g = t.match(/^🎂\s*(.+?)\s+hat\s+Geburtstag$/i); return g ? 'Denk an den Geburtstag von ' + g[1] : /^denk\s/i.test(t) || /erinner|denk\s|vergiss/i.test(b.gesagt) || new Date(b.t.start) <= new Date() ? t : 'Denk an ' + t;
  }

  function verstehe(satz) {
    var s = klar(satz), frage = /\?\s*$/.test(satz); if (s.length < 2 || s.length > 160 || typeof parseEintrag !== 'function') return null;
    for (var i = 0; i < REGELN.length; i++) { var v = REGELN[i](s, frage); if (v) return v; } return null;
  }
  var zuletzt = null;   // die Vorschau hat den Satz beim Tippen schon verstanden, Absenden soll nicht nochmal nachdenken
  window.apVerstehen = function (satz) {
    var l = VERLAUF[VERLAUF.length - 1], jetzt = Date.now(); satz = String(satz || '').trim();
    if (!zuletzt || zuletzt.satz !== satz || zuletzt.l !== l || jetzt - zuletzt.z > 2000 || jetzt < zuletzt.z) zuletzt = { satz: satz, l: l, z: jetzt, v: verstehe(satz) }; return zuletzt.v;
  };
})();
