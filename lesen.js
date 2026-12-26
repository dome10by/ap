// AP – Text aus Bildern und Nachrichten lesen. Reine Logik ohne Anzeige und ohne Netz.
// Der Text ist nur Inhalt: Hier wird nichts ausgeführt und nichts gespeichert. Was fehlt oder unklar ist, steht in „pruefen“, erfunden wird nichts.
// lies(text, jetzt, { schwach: [[von, bis]], titel: function (satz) }) → { termine: [{ titel, tag, uhr, ende, bisTag, pruefen: [] }], aufgaben: [{ text, bis, pruefen }], einkauf: [text] }
(function (wurzel) {
  'use strict';
  var MON = { jan: 1, 'jän': 1, feb: 2, 'mär': 3, mrz: 3, mae: 3, apr: 4, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, nov: 11, dez: 12 }, MONAT = '(?:januar|jänner|februar|märz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember|jan|feb|mrz|mär|apr|jun|jul|aug|sept?|okt|nov|dez)';
  var WOCHE = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'], WL = '(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag)', WK = '(?:mo|di|mi|do|fr|sa|so)', W = '(?:(' + WL + '|' + WK + ')\\b\\.?,?\\s*(?:(?:den|der|dem|am)\\s+)?)?';
  var DATUM = new RegExp('(?:^|[^\\wäöüß.:])(?:' + W + '(\\d{1,2})\\.\\s*(?:(' + MONAT + ')\\b\\.?|(\\d{1,2})(\\.|(?![\\d.:,]|\\s*(?:uhr|h\\b|€|euro))))(?:\\s?(20\\d{2}|\\d{2})(?![\\d:]|\\.\\d|\\s*uhr))?|(20\\d{2})-(\\d{2})-(\\d{2})|((?:nächste[nrs]?|kommende[nrs]?|diese[nrs]?)\\s+)?(' + WL + '(?![a-zäöü])|' + WK + '(?=\\.?,?\\s+\\d{1,2}(?::|\\s*[-–]|\\s*uhr)))|(heute|übermorgen|morgen)(?![a-zäöü]))', 'gi');
  var T = '(\\d{1,2})(?:[:.](\\d{2}))?', UHR = new RegExp('(?:^|[^\\d.,:/])(?:' + T + '\\s*(?:uhr|h)?\\s*(?:-|–|—|bis(?:\\s+(?:um|ca\\.?))?)\\s*' + T + '\\s*(uhr|h\\b)?|' + T + '\\s*(uhr|h\\b)(?:\\s?(\\d{2})\\b)?|(\\d{1,2}):(\\d{2}))(?![\\d€%]|\\s*(?:€|euro|%|km|kg))', 'gi');
  var ART = [[/\b(?:mathe|deutsch|englisch|bio|physik|chemie|geschichte|latein|französisch|spanisch|erdkunde|politik|informatik|bwl|vwl)\w*[- ]?(?:arbeit|klausur|test|prüfung)\b/i], [/\b[a-zäöüß]*(?:klausur|klassenarbeit|prüfung|kontrolltermin|vorstellungsgespräch|elternabend|elternsprechtag|konzert|hochzeit|geburtstagsfeier|geburtstagsparty|geburtstag|weihnachtsfeier|sommerfest|abiball|training|probe|besichtigung|besprechung|meeting|vorlesung|seminar|workshop|sprechstunde|impfung|untersuchung|vorsorge|zahnreinigung|beratung|lieferung|abholung|treffen|spieltag|ausflug|wandertag|premiere|feier|party)\b/i], [/\b[a-zäöüß]*termin\b/i]];
  var WER = /\b(?:[a-zäöü]*praxis|zahnarzt|zahnärztin|friseur|salon|kanzlei|werkstatt|autohaus|bürgeramt|bürgerbüro|jobcenter|agentur für arbeit|klinik(?:um)?|krankenhaus|fahrschule|physiotherapie)\b(?:\s+(?:am|im|an der|für|dr\.?(?:\s*med\.?)?|prof\.?|[A-ZÄÖÜ][\wäöüß&-]+))*|\bDr\.?(?:\s*med\.?(?:\s*dent\.?)?)?\s+[A-ZÄÖÜ][\wäöüß-]+(?:\s[A-ZÄÖÜ][\wäöüß-]+)?/i;
  var FRIST = /\b(?:bis(?:\s+(?:spätestens|zum|einschließlich|am|kommenden|nächsten|diesen))*\s*$|spätestens(?:\s+(?:am|bis|zum))*\s*$)/i, FRISTWORT = /\b(?:rücksende\w*|rückgabe\w*|abgabe\w*|frist|fällig\w*|zahlbar|einreich\w*|zurücksend\w*|zurückschick\w*|überweis\w*|deadline|gültig bis|abhol\w*frist|kündig\w*)\b/i;
  function zwei(n) { return (n < 10 ? '0' : '') + n; }
  function tt(d) { return d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate()); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function putz(t) { return t.replace(/\s+/g, ' ').replace(/^[\s,.;:|•·*\-–—>()]+|[\s,;:|•·*\-–—(]+$/g, '').trim(); }
  function wtag(w) { w = w.toLowerCase(); if (w === 'sonnabend') return 6; for (var i = 0; i < 7; i++) if (w === WOCHE[i] || w === WOCHE[i].slice(0, 2)) return i; return -1; }

  // Typische Lesefehler in Uhrzeiten und Daten („l5:3O“). Gleich lang, damit Stellen vergleichbar bleiben. Jede Änderung gilt als unsicher
  function richten(t, schwach) {
    return t.replace(/(^|[\s(,])([\dOolISB|]{1,2})([:.])([\dOolISB|]{2})(?=$|[\s,;.)–-])/gm, function (g, v, a, z, b, i) {
      if (!/\d/.test(a + b) || !/\D/.test(a + b)) return g; var n = function (x) { return x.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(/S/g, '5').replace(/B/g, '8'); }; schwach.push([i + v.length, i + g.length]); return v + n(a) + z + n(b);
    });
  }
  function istSchwach(s, a, e) { return s.some(function (x) { return x[0] < e && x[1] > a; }); }

  // Zeilen eines Bildes zu ganzen Sätzen verbinden, jede Angabe behält ihre Stelle im Text
  function stuecke(t) {
    var l = [], i = 0; t.split('\n').forEach(function (z) { var a = i; i += z.length + 1; if (z.trim()) l.push({ t: z.replace(/\t/g, ' '), a: a }); });
    var v = []; l.forEach(function (z) { var o = v[v.length - 1]; if (o && !/^\s*[-•*·☐□✓]\s/.test(z.t) && (/^\s*[a-zäöüß]/.test(z.t) && !/[.!?:]\s*$/.test(o.t) && !/^\s*(?:und|bis|ab|von|um)\s*$/.test(o.t) || /^\s*Uhr\b/.test(z.t) && /\d\s*$/.test(o.t) || /(?:,|\b(?:am|um|den|der|dem|im|in|bis|zum|von|und|mit|ab|dein[a-z]{0,2}|ihr[a-z]{0,2}|unser[a-z]{0,2}|eine?[nrms]?|das|die))\s*$/i.test(o.t))) { var luecke = z.a - (o.a + o.t.length); o.t += ' '.repeat(Math.max(1, luecke)) + z.t; } else v.push({ t: z.t, a: z.a }); });
    var r = []; v.forEach(function (z) { var re = /([.!?])\s+(?=[A-ZÄÖÜ„"])/g, m, ab = 0; while ((m = re.exec(z.t))) { var vor = z.t.slice(0, m.index); if (m[1] === '.' && /(?:\b(?:dr|med|dent|prof|str|nr|st|tel|ca|bzw|z\.\s?b|inkl|evtl|usw|abs|hr|fr|jan|feb|mrz|apr|jun|jul|aug|sept?|okt|nov|dez|mo|di|mi|do|sa|so)|(?:^|\D)\d{1,2})$/i.test(vor)) continue; r.push({ t: z.t.slice(ab, m.index + 1), a: z.a + ab }); ab = m.index + m[0].length; } r.push({ t: z.t.slice(ab), a: z.a + ab }); });
    return r.filter(function (x) { return x.t.trim(); });
  }
  function daten(s, bezug, schwach) {
    var l = [], m; DATUM.lastIndex = 0;
    while ((m = DATUM.exec(s.t))) {
      var a = m.index + (/^[^\wäöüß]/.test(m[0]) ? 1 : 0), e = m.index + m[0].length, d, p = [], h = bezug, x; DATUM.lastIndex = Math.max(e, m.index + 1);
      if (m[2]) {
        if (m[4] && !m[5] && !m[1] && !/\b(?:am|den|dem|bis|zum|ab|vom|der)\s*$/i.test(s.t.slice(0, a))) continue;   // „14.01“ ohne Punkt nur, wenn ein Datum gemeint sein muss
        var mo = m[3] ? MON[m[3].toLowerCase().slice(0, 3)] : +m[4], jahr = m[6] ? (m[6].length === 2 ? 2000 + +m[6] : +m[6]) : 0; d = new Date(jahr || h.getFullYear(), mo - 1, +m[2]); if (mo < 1 || mo > 12 || d.getDate() !== +m[2] || d.getMonth() !== mo - 1) { if (mo < 1 || mo > 12 || +m[2] > 31 || !+m[2]) continue; p.push('Diesen Tag gibt es nicht'); d = null; }
        if (d && !jahr && d < plus(h, -60)) d = new Date(h.getFullYear() + 1, mo - 1, +m[2]);
        if (d && m[1] && wtag(m[1]) !== d.getDay()) p.push('Wochentag passt nicht zum Datum');
      } else if (m[7]) { d = new Date(+m[7], +m[8] - 1, +m[9]); if (d.getDate() !== +m[9]) continue; }
      else if (m[11]) { if (m[11].length === 2 && (!/^[A-Z]/.test(m[11]) || s.t.slice(0, a).trim())) continue; if (/\b(?:jeden|jede|immer|mein|dein|schönen|schöner)\s*$/i.test(s.t.slice(0, a))) continue; x = (wtag(m[11]) - h.getDay() + 7) % 7; d = plus(h, x || 7); if (/näch/i.test(m[10] || '') && x && x < 3) p.push('Welche Woche ist gemeint?'); else p.push('Tag aus „' + (m[11].length === 2 ? gross(WOCHE[wtag(m[11])]) : gross(m[11].toLowerCase())) + '“ berechnet'); }
      else { x = m[12].toLowerCase(); if (x === 'morgen' && /\b(?:guten|heute|jeden|schönen|am)\s*$/i.test(s.t.slice(0, a))) continue; d = plus(h, x === 'heute' ? 0 : x === 'morgen' ? 1 : 2); p.push('Tag aus „' + x + '“ berechnet'); }
      if (istSchwach(schwach, s.a + a, s.a + e)) p.push('Datum war schlecht lesbar');
      if (m[2] && d && (x = /(\d{1,2})\.\s*(?:-|–|—|bis(?:\s+zum)?)\s*$/.exec(s.t.slice(0, a))) && +x[1] < d.getDate()) l.push({ a: x.index, e: x.index + x[1].length + 1, d: new Date(d.getFullYear(), d.getMonth(), +x[1]), p: [] });   // „12. - 14. Januar“
      l.push({ a: a, e: e, d: d, p: p, nurWort: !m[2] && !m[7] });
    } return l;
  }
  function zeiten(s, tage, schwach) {
    var l = [], m, t = s.t; tage.forEach(function (x) { t = t.slice(0, x.a) + '~'.repeat(x.e - x.a) + t.slice(x.e); }); UHR.lastIndex = 0;
    while ((m = UHR.exec(t))) {
      var a = m.index + (/^\D/.test(m[0]) ? 1 : 0), e = m.index + m[0].length, z = { a: a, e: e, p: [] };
      if (m[1]) { if (!m[5] && !(m[2] && m[4]) || +m[1] > 23 || +m[3] > 24) continue; z.von = zwei(+m[1]) + ':' + (m[2] || '00'); z.bis = zwei(+m[3] % 24) + ':' + (m[4] || '00'); z.klar = 1; }
      else if (m[6]) { if (+m[6] > 24) continue; z.von = zwei(+m[6] % 24) + ':' + (m[7] || m[9] || '00'); z.klar = 1; }
      else { if (+m[10] > 23) continue; z.von = m[10].length === 1 ? '0' + m[10] + ':' + m[11] : m[10] + ':' + m[11]; }
      if (/:[6-9]/.test(z.von + (z.bis || ''))) continue; var vor = t.slice(0, a), nach = t.slice(e);
      if (!z.klar && (/^\s*(?:[✓√]|[\/\\vVwWyY«»]{1,3}\s*$)/.test(nach) || /[.!?]\s*$/.test(vor) && !nach.trim() || !tage.length && !nach.trim() && putz(vor).split(' ').length > 1 && !/\b(?:um|ab|gegen|beginn|start|einlass|ankunft|abfahrt|uhrzeit|zeit)\s*:?\s*$/i.test(vor))) continue;   // Sendezeit einer Nachricht
      z.ende = /\bbis\s*(?:um\s*)?$/i.test(vor); z.einlass = /\b(?:einlass|einlaß|treffpunkt|check-?in|ankunft|an)\b[^~]{0,12}$/i.test(vor.slice(-20)); z.start = /\b(?:beginn|start|los|ab|abfahrt|anpfiff)\b[^~]{0,12}$/i.test(vor.slice(-20));
      if (istSchwach(schwach, s.a + a, s.a + e)) z.p.push('Uhrzeit war schlecht lesbar'); l.push(z);
    } return l;
  }
  function rest(s, l) { var t = s.t; l.slice().sort(function (a, b) { return b.a - a.a; }).forEach(function (x) { t = t.slice(0, x.a) + '~' + t.slice(x.e); }); return t.replace(/~\s*(?:-|–|—|bis(?:\s+zum)?)\s*~/g, '~').replace(/~\.(?=\s|$)/g, '~'); }
  function satzform(t) { return /\b(?:ist|sind|findet|finden|haben|hat|treffen|schreiben|laden|möchte\w*|freuen|kommen|kommt|bitte|wir|ich|ihr|du|sie|dein\w*|ihre?[nrms]?|unser\w*)\b/i.test(t); }
  function wer(r, nachbarn) { return [r].concat(nachbarn).map(function (x) { return WER.exec(x); }).filter(Boolean).sort(function (a, b) { return putz(b[0]).length - putz(a[0]).length; })[0] || null; }   // „Praxis Dr. Schulz“ sagt mehr als „Praxis“
  function titel(s, l, h, nachbarn) {
    var r = rest(s, l), o = ort(r), kurz = putz((o ? r.replace(new RegExp('(?:\\b(?:in|im|am|bei|auf)\\s+)?' + o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), ' ') : r).replace(/(?:\b(?:um|ab|von)\s+)?[\d?_*#]*[?_*#][\d?_*#]*[:.][\d?_*#]+(?:\s*uhr)?|(?:\b(?:um|ab|von)\s+)?\d{1,2}[:.][\d]?[?_*#]+(?:\s*uhr)?/gi, '~').replace(/(?:\b(?:am|um|von|ab|bis|gegen|den|der|dem|zum|vom|ca)\b\.?\s*)+(?=~|$)/gi, ' ').replace(/~/g, ' ').replace(/\b(?:uhr|beginn|einlass|start|datum|uhrzeit|wann|zeit)\b\.?\s*:?(?=\s|$)/gi, ' ').replace(/\s[:|,]+/g, ' ')), m, i, x;
    if (kurz && !satzform(kurz) && kurz.split(' ').length <= 7 && /[a-zäöüß]{2}/i.test(kurz)) return { t: gross(kurz) };
    if (/\b(?:schreiben|schreibt)\b/i.test(r) && (m = /\b(?:schreiben|schreibt)\s+(?:wir|ihr|alle)?\s*(?:~\s*)?(?:(?:in|die|eine|den|einen)\s+)?([A-ZÄÖÜ][\wäöüß-]+)/.exec(r))) return { t: /arbeit|klausur|test|prüfung/i.test(m[1]) ? m[1] : m[1] + (/\btest\b/i.test(r) ? '-Test' : /klausur/i.test(r) ? '-Klausur' : ' (Arbeit)') };
    for (i = 0; i < ART.length; i++) for (x = 0; x < 1 + nachbarn.length; x++) if ((m = ART[i][0].exec(x ? nachbarn[x - 1] : r))) { var w = wer(r, nachbarn), wort = gross(putz(m[0])); return { t: w && i === 2 ? /^dr/i.test(w[0]) ? 'Termin bei ' + putz(w[0]) : gross(putz(w[0])) : w && !/klausur|arbeit|test/i.test(wort) ? wort + ', ' + putz(w[0]) : wort, sicher: 1 }; }
    if ((m = wer(r, nachbarn))) return { t: gross(putz(m[0])) };
    if (kurz && h.titel && s.t.length < 160) { try { x = h.titel(putz(s.t)); } catch (e) { x = ''; } if (x && x.length < 60 && x.split(' ').length < 9) return { t: x }; }
    nachbarn = nachbarn.slice().sort(function (a, b) { return !!ort(a) - !!ort(b); }); for (i = 0; i < nachbarn.length; i++) { x = putz(nachbarn[i]); if (x && x.split(' ').length <= 6 && !satzform(x) && !/^(?:hallo|hi|hey|guten|liebe|sehr|moin|danke|viele|mit|reihe|platz|sitz|preis|ticket|beginn|einlass|ende|seite)\b/i.test(x)) return { t: x }; }
    return { t: 'Termin', frage: 1 };
  }
  function ort(r) { var m = /\b(?:ort|adresse|treffpunkt|raum|wo)\s*:\s*([^~\n]{3,70})/i.exec(r) || /\b((?:in der|im|am|bei|in)\s+[A-ZÄÖÜ][\wäöüß.-]*(?:straße|str\.|platz|weg|allee|halle|haus|saal|arena|theater|park|bahnhof)(?:\s*\d+[a-z]?)?)/.exec(r) || /\b([A-ZÄÖÜ][\wäöüß-]*(?:straße|str\.|platz|weg|allee)\s*\d+[a-z]?(?:,\s*\d{5}\s+[A-ZÄÖÜ][\wäöüß-]+)?)/.exec(r) || /\b([A-ZÄÖÜ][\wäöüß-]*(?:halle|arena|theater|stadion|saal)(?:\s+[A-ZÄÖÜ][\wäöüß-]+)?)/.exec(r) || /\b(Raum\s+[A-Z]?\d+[\w.]*)/.exec(r); return m ? putz(m[1].replace(/[.!?]\s.*$/, '')) : ''; }

  // Mitbringen, denken an, nicht vergessen: eigene kleine Aufgaben
  function dazu(t) {
    var l = [], m; function rein(x) { putz(x).split(/\s*,\s*|\s+und\s+/).forEach(function (y) { y = putz(y.replace(/^(?:bitte|unbedingt|noch|auch|deine?n?|ihre?n?|eure?n?|die|den|das|eine?n?)\s+/i, '')); if (y && y.split(' ').length < 6 && !/\b(?:wir|ich|du|sie|ihr|mich|uns|dich)\b/i.test(y)) l.push(gross(y) + ' mitbringen'); }); }
    if ((m = /\bbring(?:t|e|en)?\s+(?:sie\s+)?(?:bitte\s+)?(.+?)\s+mit\b/i.exec(t)) || (m = /\bmitbringen\s*:\s*(.+)$/i.exec(t)) || (m = /\b(?:bitte\s+)(.+?)\s+mitbringen\b/i.exec(t))) rein(m[1]);
    else if ((m = /\bdenk(?:t|en sie|e)?\s+(?:bitte\s+)?(?:auch\s+)?an\s+([^.!?~]{3,50})/i.exec(t))) l.push('An ' + putz(m[1]) + ' denken'); else if ((m = /\bvergiss\s+(?:bitte\s+)?(.{3,50}?)\s+nicht\b/i.exec(t)) || (m = /\bbitte\s+(.{3,50}?)\s+nicht vergessen\b/i.exec(t))) l.push('An ' + putz(m[1]) + ' denken');
    return l;
  }
  function aufgabe(s, l, h, nachbarn) {
    var r = putz(rest(s, l).replace(/\b(?:bis|spätestens|zum|am|einschließlich)\b\s*(?=~|spät|zum|am|\b)/gi, ' ').replace(/~/g, ' ')), m;
    if ((m = /(?:^|\s)([\wäöüß]+en)\s+sie\s+(?:bitte\s+)?(?:(?:den|die|das|ihre?n?|uns)\s+)?(.+)$/i.exec(r)) && !/^(?:können|möchten|haben|werden|sollten|müssen)$/i.test(m[1])) { var v = m[1].toLowerCase(), o = putz(m[2].replace(/\s+(?:zurück|ein|ab|aus|an)\s*$/i, function (x) { v = x.trim().toLowerCase() + v; return ''; })); return gross(o) + ' ' + v; }
    r = putz(r.replace(/\s+(?:möglich|erforderlich|nötig)\s*$/i, '').replace(/^(?:bitte|hallo[^,]*,|denk(?:t|e)? (?:bitte )?(?:dran|daran),?|ihr müsst|wir müssen|du musst)\s+/i, '')); r = putz(r); if (/^abholfrist$/i.test(r) && /\bpaket/i.test(nachbarn.join(' '))) return 'Paket abholen'; if (/^(?:\w*frist|fällig|zahlbar|abgabe|rückgabe|rücksendung|gültig|deadline)?$/i.test(r)) { m = nachbarn.map(putz).filter(function (x) { return x && x.split(' ').length <= 6 && !satzform(x); })[0]; return r && m ? gross(r) + ': ' + m : gross(r || m || ''); }
    return r.length > 80 ? r.slice(0, 77).replace(/\s\S*$/, '') + ' …' : gross(r);
  }

  function lies(roh, jetzt, h) {
    h = h || {}; jetzt = jetzt || new Date(); var schwach = (h.schwach || []).slice(), text = richten(String(roh || '').slice(0, 12000).replace(/\r\n?/g, '\n').replace(/[\u00a0\u202f]/g, ' '), schwach), heute = plus(jetzt, 0), bezug = heute, s = stuecke(text), r = { termine: [], aufgaben: [], einkauf: [] }, letzter = null, kopfTag = null, offen = [], i;
    r.einkauf = einkauf(text); if (r.einkauf.length) return r;
    s.forEach(function (x) { x.d = daten(x, heute, schwach); x.z = zeiten(x, x.d, schwach); x.r = rest(x, x.d.concat(x.z)); x.leer = !putz(x.r.replace(/~/g, '')); });
    var echte = s.filter(function (x) { return x.d.length && !(x.leer && !x.z.length && x.d[0].nurWort); }).length;
    for (i = 0; i < s.length; i++) (function (x) {
      var nah = [s[i - 1], s[i + 1], s[i - 2], s[i - 3], s[i + 2]].concat(i > 3 ? s[0] : []).filter(function (y) { return y && !y.d.length && !/^\s*(?:mo|di|mi|do|fr|sa|so)\b/i.test(y.t); }).map(function (y) { return y.r.replace(/~/g, ' '); });
      if (/zuletzt online|^\s*(?:online|tippt|schreibt)\W*$/i.test(x.t)) return;   // Kopf eines Messengers
      if (/^\s*gestern\s*$/i.test(x.t)) { bezug = plus(heute, -1); return; }
      if (x.leer && x.d.length === 1 && !x.z.length) { if (x.d[0].nurWort && echte) { if (/heute/i.test(x.t)) bezug = heute; return; } kopfTag = x.d[0]; letzter = null; return; }   // Überschrift: Tag einer Nachricht oder eines Plans
      if (+bezug !== +heute && x.d.some(function (d) { return d.nurWort; })) x.d = daten(x, bezug, schwach);
      if (x.d.length) {
        // Zeitraum „vom 3. bis 5. Januar“
        if (x.d.length === 2 && x.d[0].d && x.d[1].d && /^\s*(?:-|–|—|bis(?:\s+(?:zum|einschließlich))?)\s*$/.test(x.t.slice(x.d[0].e, x.d[1].a)) && x.d[1].d > x.d[0].d) { neu(x, x.d[0], x.z, nah, x.d[1].d); return; }
        if (x.d.length === 1) { var d = x.d[0], vor = x.t.slice(0, d.a); if (FRIST.test(vor) || FRISTWORT.test(x.t) && !x.z.some(function (z) { return z.bis; })) { frist(x, d, nah); return; } neu(x, d, x.z, nah); return; }
        x.d.forEach(function (d, n) { var e = x.d[n + 1] ? x.d[n + 1].a : x.t.length, von = n ? d.a : 0, y = { t: x.t.slice(von, e), a: x.a + von }; if (FRIST.test(x.t.slice(n ? x.d[n - 1].e : 0, d.a))) { y.d = daten(y, bezug, schwach); if (y.d[0]) frist(y, y.d[0], nah); return; } y.d = daten(y, bezug, schwach); if (!y.d[0]) return; y.z = zeiten(y, y.d, schwach); neu(y, y.d[0], y.z, nah); });
      } else if (x.z.length) {
        var b = x.z.filter(function (z) { return z.start; })[0] || x.z.filter(function (z) { return z.klar; })[0] || x.z[0];
        if (letzter && (!letzter.uhr || b.start && letzter.einlass || b.einlass)) { if (b.einlass && letzter.uhr) { letzter.auch.push(putz(x.t)); return; } if (letzter.einlass && letzter.uhr) letzter.auch.push('Einlass ' + letzter.uhr + ' Uhr'); letzter.uhr = b.von; letzter.ende = b.bis || ''; letzter.einlass = b.einlass; letzter.pruefen = letzter.pruefen.filter(function (p) { return !/^Uhrzeit/.test(p); }).concat(b.p); }
        else if (kopfTag || letzter && letzter.tag && !x.leer) neu(x, kopfTag || { d: new Date(letzter.tag + 'T00:00'), p: [], a: 0, e: 0, geerbt: 1 }, x.z, nah);
        else if (!s.some(function (y) { return y.d.length; }) && b.klar && !x.leer) neu(x, null, x.z, nah); else offen.push(x);
      }
      dazu(x.t).forEach(function (a) { var da = r.termine[r.termine.length - 1]; r.aufgaben.push({ text: a, bis: da && da.tag || '', pruefen: [] }); });
      if (letzter && !letzter.ort) { var o = ort(x.r); if (o) letzter.ort = o; }
    })(s[i]);
    function neu(x, d, z, nah, bisTag) {
      z = z.filter(function (y) { return !y.ende || z.length === 1; }); var b = z.filter(function (y) { return y.start; })[0] || z.filter(function (y) { return y.klar && !y.einlass; })[0] || z.filter(function (y) { return !y.einlass; })[0] || z[0], l = (d && !d.geerbt ? x.d : []).concat(x.z || z), n = titel(x, l, h, nah), p = (d ? d.p : []).concat(b ? b.p : []), bis2 = b && !b.bis && z.filter(function (y) { return y !== b && y.a > b.a && !y.start && /\ban\b/i.test(x.t.slice(b.e, y.a)); })[0];
      if (!d) p.push('Tag fehlt'); if (d && !b && !bisTag) p.push(/\buhr\b/i.test(x.r || x.t) ? 'Uhrzeit nicht lesbar' : 'Uhrzeit fehlt'); if (/^arbeitsplan|^dienstplan|^schichtplan/i.test(n.t)) n.t = 'Arbeit'; if (n.frage || n.t === 'Termin') p.push('Worum geht es?');
      if (bis2) n.t = n.t.replace(/\s+an\s+/, ' nach '); if (/^(?:frei|urlaub|ruhetag|feiertag)\b/i.test(n.t)) p = p.filter(function (y) { return y !== 'Uhrzeit fehlt'; });
      var t = { titel: n.t.slice(0, 120), tag: d && d.d ? tt(d.d) : '', uhr: b && !bisTag ? b.von : '', ende: b && !bisTag ? b.bis || bis2 && bis2.von || '' : '', bisTag: bisTag ? tt(bisTag) : '', ort: ort(rest(x, l)) || ort(nah.slice(0, 1).concat(nah.slice(2)).join(' \n ')), pruefen: p, auch: [], einlass: !!(b && b.einlass) };
      if (t.tag && t.tag < tt(heute)) t.vorbei = true; if (/^frei$/i.test(t.titel)) t.aus = true; if (r.termine.some(function (y) { return y.tag === t.tag && y.uhr === t.uhr && (y.titel === t.titel || n.frage); })) return; r.termine.push(t); letzter = t;
      dazu(x.t).forEach(function (a) { r.aufgaben.push({ text: a, bis: t.tag, pruefen: [] }); }); x.fertig = 1;
    }
    function frist(x, d, nah) { var a = aufgabe(x, x.d, h, nah); r.aufgaben.push({ text: a || 'Frist', bis: d.d ? tt(d.d) : '', pruefen: d.p.concat(a ? [] : ['Worum geht es?']) }); }
    var da = {}; r.aufgaben = r.aufgaben.filter(function (a) { var k = a.text.toLowerCase(); if (da[k]) return false; da[k] = 1; return true; });
    r.termine.forEach(function (t) { if (t.ort && t.titel.toLowerCase().indexOf(t.ort.toLowerCase()) >= 0) t.ort = ''; delete t.einlass; }); r.aufgaben.forEach(function (a) { a.text = a.text.replace(/([a-zäöüß]{4})\.$/, '$1'); }); return r;
  }
  function einkauf(t) {
    var l = t.split('\n').map(function (x) { return x.trim(); }).filter(Boolean), kopf = l.findIndex(function (x) { return /^(?:die |unsere? |meine? )?(?:einkauf(?:s?liste|szettel|en)?|besorgen|wir brauchen|noch kaufen|bitte (?:mitbringen|kaufen))\s*:?$/i.test(x); }), p = /^(?:[-•*·☐□○◯▢✓]|\[ ?\]|\d{1,2}[.)])\s*/; if (kopf >= 0) l = l.slice(kopf + 1); else if (l.length < 3 || l.filter(function (x) { return p.test(x); }).length < l.length * .7) return [];
    l = l.map(function (x) { return putz(x.replace(p, '')); }).filter(function (x) { return x && x.length < 50; }); if (kopf < 0 && l.some(function (x) { return x.split(' ').length > 4 || satzform(x); })) return [];
    if (l.some(function (x) { DATUM.lastIndex = 0; return DATUM.test(x) || /\d\s*uhr/i.test(x); })) return []; return l.slice(0, 60);
  }

  // Steht das schon im Kalender? Gleicher Tag und gleiche Zeit oder ein ähnlicher Name
  function doppelt(t, vorhandene) {
    function woerter(x) { return String(x).toLowerCase().split(/[^a-zäöüß0-9]+/).filter(function (w) { return w.length > 3 && !/^(?:termin|beim|praxis)$/.test(w); }); }
    return (vorhandene || []).filter(function (v) { var s = new Date(v.start); if (tt(s) !== t.tag) return false; var u = v.ganz ? '' : zwei(s.getHours()) + ':' + zwei(s.getMinutes()), a = woerter(t.titel), b = woerter(v.titel), gleich = a.some(function (w) { return b.some(function (x) { return x === w || w.length > 5 && (x.indexOf(w) >= 0 || w.indexOf(x) >= 0) && x.length > 4; }); }); return gleich || u && u === t.uhr; })[0] || null;
  }
  var L = { lies: lies, doppelt: doppelt, stuecke: stuecke };
  if (typeof module !== 'undefined' && module.exports) module.exports = L; else wurzel.ApLesen = L;
})(typeof window !== 'undefined' ? window : this);
