// AP – Vorbereiten: Was ist vor einem Termin zu tun? Reine Rechnung ohne Anzeige und Netz, läuft deshalb auch in den Tests (tests/vorbereiten.test.js).
// Neue Situation = eine Zeile in REGELN. Höchstens drei Vorschläge je Termin: Ein guter Tipp hilft mehr als zehn allgemeine.
// Jede Vorbereitung merkt sich in „zu“ ihren Termin UND dessen Tag („t1@geraet|2026-12-19“). Stimmt der Kalender damit nicht mehr überein, fragt AP nach,
// egal ob der Termin im Chat, im Kalender, bei Google oder auf einem anderen Gerät verschoben wurde.
(function (wurzel) {
  'use strict';
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  function tag0(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function tagText(d) { return d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()); }
  function lies(t) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(t || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; }
  function abstand(a, b) { return Math.round((tag0(b) - tag0(a)) / 864e5); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ').trim(); }
  // Der Titel ohne Bildchen und ohne „hat Geburtstag“
  function rein(t) { return String(t || '').replace(/[^\wäöüÄÖÜß.,:!?&()'’\- ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function name(t) { var m = /^geburtstag\s+(?:von\s+|bei\s+)?(.+)$/i.exec(t) || /^(.+?)\s+(?:hat\s+)?(?:geburtstag|geb\.?)$/i.exec(t); m = m ? m[1].trim() : ''; return m && !/\b(?:mein|ich|der|die|das|\d+\.?)\b/i.test(m) && !/s$/i.test(m) && m.length < 30 ? m : ''; }

  // [Kennung, woran man es erkennt, woran nicht, Vorschläge(titel, name) → [Tage davor, Text, Minuten]]
  var REGELN = [
    ['geburtstag', /\bgeb(?:urtstag|\.)(?:sfeier|sparty|sessen)?\b|\w+s?geburtstag\b/i, /\bmein(?:e|en|er)?\s+(?:\d+\.\s+)?geb/i, function (t, n) { return [[3, n ? 'Geschenk für ' + n + ' besorgen' : 'Geburtstagsgeschenk besorgen', 45], [1, 'Geburtstagskarte schreiben', 15], [0, n ? n + ' gratulieren' : 'Zum Geburtstag gratulieren', 5]]; }],
    ['gespraech', /\b(?:vorstellungs|bewerbungs|job)(?:gespräch|interview|termin)\b|\bprobearbeiten\b|\bassessment/i, null, function () { return [[3, 'Über die Firma informieren', 30], [2, 'Eigene Fragen fürs Gespräch aufschreiben', 20], [1, 'Kleidung, Unterlagen und Weg vorbereiten', 30]]; }],
    ['bewerbung', /\bbewerbung(?:en|sfrist|sschluss|sunterlagen)?\b|\bbewerben\b/i, /foto|training|absage|zusage|nachfrag|geschickt|gesendet/i, function (t) { return [[5, 'Lebenslauf und Zeugnisse zusammensuchen', 30], [3, 'Anschreiben schreiben', 60], [1, /schick|send|abgeb|einreich/i.test(t) ? 'Bewerbung noch einmal in Ruhe lesen' : 'Bewerbung durchlesen und abschicken', 20]]; }],
    ['pruefung', /\b\w*(?:prüfung|klausur|klassenarbeit|schulaufgabe|schularbeit|examen|abitur)\b|\b(?:mathe|englisch|deutsch|bio|chemie|physik|geschichte|latein|französisch|spanisch|vokabel|theorie)\s?-?test\b|\b(?:mathe|englisch|deutsch|bio|biologie|chemie|physik|geschichte|latein|französisch|spanisch|erdkunde|geo|religion|ethik|info|informatik|politik)-?(?:arbeit|ex)\b/i, /tüv|haupt|nachbesprechung|rückgabe|ergebnis/i, function (t) { t = 'Für „' + t + '“ lernen'; return [[6, t, 45], [3, t, 45], [1, t + ': wiederholen', 30]]; }],
    ['vortrag', /\b(?:referat|präsentation|vortrag)\b/i, /\b(?:anhören|von)\b/i, function (t) { return [[5, t + ' ausarbeiten', 60], [2, t + ' einmal laut üben', 20]]; }],
    ['umzug', /\bumzug\b|\bumziehen\b/i, /umzugs?(?:tag|kisten) von|karneval|fasching|laternen/i, function () { return [[14, 'Umzugskartons besorgen', 45], [7, 'Helfer fragen und Transporter klären', 20], [3, 'Post nachsenden lassen und ummelden', 20]]; }],
    ['reise', /\b(?:urlaub|reise|kurztrip|städtetrip|klassenfahrt|studienfahrt|abflug|flug|camping|festival|skifahren)\b|\bfliege?n?\s+nach\b|\bfahr(?:e|en|t)\s+nach\b|\bnach\s+[A-ZÄÖÜ]\w+\s+(?:fahren|fliegen|reisen)\b/i, /\bnach\s+(?:hause|haus|der|dem)\b|reisebüro|urlaub\s+(?:planen|buchen|beantragen|einreichen)/i, function (t) { return [[3, 'Ausweis und Tickets prüfen, Packliste schreiben', 20], [1, 'Packen, Ladegeräte nicht vergessen', 60], [1, /\b(?:ab)?flug|flieg/i.test(t) ? 'Einchecken und Weg zum Flughafen klären' : 'Abfahrt klären: wann los und wie', 10]]; }],
    ['besuch', /\b(?:besuch|gäste)\b(?!\s+(?:bei|in|im|beim))|\bkommen\b.*\b(?:essen|vorbei|zu\s+(?:mir|uns)|besuch)|\b(?:freunde|familie|eltern|oma|opa|schwiegereltern)\b.*\b(?:kommen|kommt)\b|\b(?:spieleabend|filmabend|grillen|raclette)\b/i, /\bbesuche?n?\s+(?:bei|in|im|beim)\b|besuchen$/i, function (t) { return [[1, 'Für den Besuch einkaufen', 45], [0, 'Aufräumen', 30]].concat(/essen|kochen|raclette|grillen/i.test(t) ? [[0, 'Essen vorbereiten', 60]] : []); }],
    ['feier', /\b(?:hochzeit|taufe|konfirmation|kommunion|jugendweihe|einschulung|abschlussfeier|abiball|jubiläum)\b/i, /hochzeitstag\b/i, function (t) { return [[5, 'Geschenk für „' + t + '“ besorgen', 45], [2, 'Outfit zurechtlegen', 15]]; }],
    ['amt', /\b(?:bürgeramt|bürgerbüro|einwohnermeldeamt|standesamt|finanzamt|jobcenter|arbeitsagentur|ausländerbehörde|zulassungsstelle|führerscheinstelle|behörde)\b/i, null, function () { return [[2, 'Unterlagen fürs Amt zusammensuchen', 20]]; }],
    ['arzt', /\b\w*(?:arzt|ärztin|arzttermin)\b|\b(?:krankenhaus|op|mrt|vorsorge|impfung|hautcheck)\b/i, /tierarzt/i, function (t) { return (/\b(?:haut|augen|frauen|hno|ortho|kardio|neuro|radio|uro|lungen|fach)\w*(?:arzt|ärztin)|\b(?:krankenhaus|op|mrt)\b/i.test(t) ? [[3, 'Überweisung und Befunde heraussuchen', 10]] : []).concat([[1, 'Versichertenkarte und Fragen bereitlegen', 5]]); }],
    ['sport', /\b(?:turnier|wettkampf|marathon|halbmarathon|volkslauf|punktspiel|auswärtsspiel|heimspiel)\b/i, null, function () { return [[1, 'Sporttasche packen', 10]]; }],
    ['karten', /\b(?:konzert|theater|musical|oper|stadion)\b/i, null, function () { return [[1, 'Tickets bereitlegen', 5]]; }],
    ['werkstatt', /\b(?:tüv|hauptuntersuchung|werkstatt|reifenwechsel)\b/i, null, function () { return [[1, 'Fahrzeugschein ins Auto legen', 5]]; }],
    ['abgabe', /\b(?:abgabe|abgabetermin|abgabefrist|einsendeschluss)\b/i, null, function (t) { return [[5, t + ': fertig machen', 60], [1, t + ': letzter Blick', 15]]; }]
  ];
  function art(titel) { var t = rein(titel); for (var i = 0; i < REGELN.length; i++) if (REGELN[i][1].test(t) && !(REGELN[i][2] && REGELN[i][2].test(t))) return REGELN[i]; return null; }
  function gleich(a, b) { a = norm(a); b = norm(b); return a === b || a.length > 5 && b.length > 5 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0); }

  // { termin: { id, titel, start, ganz }, jetzt, aufgaben } → { art, titel, zu, liste: [{ text, tag, dauer }] } oder null
  function fuer(d) {
    var t = d.termin, r = art(t.titel), am = tag0(new Date(t.start)), heute = tag0(d.jetzt), n = abstand(heute, am), da = d.aufgaben || [], belegt = {}; if (!r || n < 0) return null;
    var liste = r[3](rein(t.titel), name(rein(t.titel))).filter(function (v) {
      if (!v[0]) return n > 0 || t.ganz || new Date(t.start) - d.jetzt > (v[2] + 30) * 6e4;   // am Tag selbst nur, wenn davor noch Zeit ist
      return n > 0 || v[2] <= 15 && new Date(t.start) - d.jetzt > 36e5;                          // heute noch: nur, was schnell geht
    }).map(function (v) {
      // Bleiben weniger Tage als gedacht, rückt alles zusammen: das Erste heute, das Letzte am Tag davor
      var tage = Math.min(v[0], n); return { text: v[1], tag: tagText(plus(am, -tage)), dauer: v[2] };
    }).filter(function (v) {
      if (da.some(function (a) { return gleich(a.text, v.text) && (!a.erledigt || a.zu && String(a.zu).split('|')[0] === String(t.id)); })) return false;   // steht schon da oder ist dafür schon erledigt
      var k = v.text + v.tag; if (belegt[k]) return false; belegt[k] = 1; return true;
    }).slice(0, 3);
    return liste.length ? { art: r[0], titel: rein(t.titel), zu: t.id + '|' + tagText(am), liste: liste } : null;
  }

  // Zwei Stunden auf die nächsten Tage: Blöcke von 30 bis 60 Minuten, gleichmäßig verteilt, höchstens einer am Tag, solange die Tage reichen
  function verteilen(d) {
    var von = tag0(d.von || d.jetzt), bis = d.bis ? tag0(d.bis) : plus(von, 6), tage = Math.max(1, abstand(von, bis) + 1), min = Math.max(10, Math.min(1200, d.min)), n = Math.max(1, Math.ceil(min / (min > 60 * tage ? 90 : 60)));
    if (min >= 60 && n < 2 && tage > 1 && min > 45) n = 2; n = Math.min(n, 12); var stueck = Math.ceil(min / n / 5) * 5, aus = [];
    for (var i = 0; i < n; i++) aus.push({ text: d.text + (n > 1 ? ' (' + (i + 1) + ' von ' + n + ')' : ''), tag: tagText(plus(von, n === 1 ? 0 : Math.min(tage - 1, Math.floor(i * tage / n)))), dauer: stueck }); return aus;
  }

  // Offene Vorbereitungen, deren Termin nicht mehr da steht, wo er war. termine: alles zwischen heute und dem spätesten Tag, um den es geht (und danach)
  function nachziehen(aufgaben, termine, jetzt) {
    var gruppen = {}, heute = tag0(jetzt), aus = [];
    aufgaben.forEach(function (a) { var z = /^(.+)\|(\d{4}-\d\d-\d\d)$/.exec(a.zu || ''); if (!z || a.erledigt || lies(z[2]) < heute) return; (gruppen[a.zu] = gruppen[a.zu] || { id: z[1], alt: z[2], l: [] }).l.push(a); });
    Object.keys(gruppen).forEach(function (k) {
      var g = gruppen[k], da = termine.filter(function (t) { return t.id === g.id; }); if (da.some(function (t) { return tagText(new Date(t.start)) === g.alt; })) return;
      var neu = da.filter(function (t) { return new Date(t.start) >= heute; }).sort(function (a, b) { return Math.abs(new Date(a.start) - lies(g.alt)) - Math.abs(new Date(b.start) - lies(g.alt)); })[0], werte = {}, weit = neu ? abstand(lies(g.alt), new Date(neu.start)) : 0;
      if (neu) g.l.forEach(function (a) { var w = { zu: g.id + '|' + tagText(new Date(neu.start)) }, p = lies(a.plan); if (a.bis && String(a.bis).slice(0, 10) === g.alt) w.bis = tagText(new Date(neu.start)); if (p) { p = plus(p, weit); w.plan = tagText(p < heute ? heute : p) + (a.plan.length > 10 && p >= heute ? a.plan.slice(10) : ''); } werte[a.id] = w; });
      aus.push({ art: neu ? 'verschoben' : 'weg', zu: k, id: g.id, alt: g.alt, neu: neu ? tagText(new Date(neu.start)) : null, titel: neu ? rein(neu.titel) : '', aufgaben: g.l.map(function (a) { return { id: a.id, text: a.text }; }), werte: werte });
    });
    return aus;
  }

  // ── AP bleibt dran ── Höchstens EINE Frage, nach dem offenen Stand und nie danach, ob eine Mitteilung ankam (das weiß AP nicht).
  // merk: { 'p:id|zeit': { n: wie oft gefragt, tag: zuletzt, bis: Zeitpunkt, aus: 1 }, heute: { tag, l: [Schlüssel] } }. Neue Zeit = neuer Schlüssel, erledigt = kommt gar nicht erst vor
  var DRAN = { an: true, warten: 60, amTag: 3, von: 8, bis: 21, was: 'alles', oft: 2 };
  function dran(d) {
    var r = Object.assign({}, DRAN, d.regeln), j = d.jetzt, heute = tagText(j), merk = d.merk || {}, schon = merk.heute && merk.heute.tag === heute ? merk.heute.l : [], l = [];
    if (!r.an || j.getHours() < r.von || j.getHours() >= r.bis) return null;
    if (r.was !== 'termine') (d.aufgaben || []).forEach(function (a) { var p = /T(\d\d):(\d\d)$/.exec(a.plan || ''), s = p && lies(a.plan); if (!s || a.erledigt || a.frag === a.plan) return; s.setHours(+p[1], +p[2]); l.push({ art: 'aufgabe', key: 'p:' + a.id + '|' + a.plan, id: a.id, titel: a.text, war: s, ab: +s + ((a.dauer || 30) + r.warten) * 6e4 }); });
    if (r.was !== 'termine' && j.getHours() >= Math.min(17, r.bis - 1)) (d.aufgaben || []).forEach(function (a) { var b = lies(a.bis); if (!b || a.erledigt || a.plan || a.frag === a.bis || abstand(j, b) !== 1) return; l.push({ art: 'frist', key: 'b:' + a.id + '|' + a.bis, id: a.id, titel: a.text, war: j, ab: +j }); });   // morgen fertig, und noch kein Platz dafür
    if (r.was !== 'aufgaben') (d.termine || []).forEach(function (t) { if (!t.nurErinnern) return; var s = new Date(t.start); l.push({ art: 'erinnerung', key: 'e:' + t.id + '|' + t.start, id: t.id, titel: rein(t.titel), start: t.start, war: s, ab: +s + r.warten * 6e4 }); });
    l = l.filter(function (x) {
      var m = merk[x.key] || {}; if (x.ab > +j || abstand(x.war, j) > 3 || m.aus || m.bis > +j) return false;
      return schon.indexOf(x.key) >= 0 || (m.n || 0) < r.oft && schon.length < r.amTag;
    }).sort(function (a, b) { return (schon.indexOf(b.key) >= 0) - (schon.indexOf(a.key) >= 0) || b.war - a.war; });
    return l[0] || null;
  }
  function gefragt(merk, x, jetzt) {   // hält fest, dass die Frage gestellt ist: je Tag zählt sie einmal. Altes fliegt nach zwei Wochen raus
    var heute = tagText(jetzt), m = {}; Object.keys(merk || {}).forEach(function (k) { if (k !== 'heute' && merk[k] && merk[k].tag && abstand(lies(merk[k].tag), jetzt) <= 14) m[k] = merk[k]; });
    m.heute = merk && merk.heute && merk.heute.tag === heute ? { tag: heute, l: merk.heute.l.slice() } : { tag: heute, l: [] };
    if (m.heute.l.indexOf(x.key) < 0) { m.heute.l.push(x.key); var alt = m[x.key] || {}; m[x.key] = Object.assign({}, alt, { n: (alt.n || 0) + 1, tag: heute }); } return m;
  }

  var V = { REGELN: REGELN, DRAN: DRAN, dran: dran, gefragt: gefragt, art: function (t) { var r = art(t); return r ? r[0] : ''; }, fuer: fuer, verteilen: verteilen, nachziehen: nachziehen, tagText: tagText, lies: lies, abstand: abstand, rein: rein };
  // ── Kleiner Anfang ── Was immer wieder verschoben wird, ist meistens zu groß oder zu unklar. Dann hilft ein erster Schritt, der in zehn Minuten geht
  var ANFANG = [[/steuer/i, 'Unterlagen auf einen Stapel legen'], [/bewerb/i, 'Stellenanzeige öffnen und drei Stichpunkte notieren'], [/kündig/i, 'Vertragsnummer heraussuchen'], [/anruf|telefonier|termin (?:machen|vereinbaren|ausmachen)|arzt/i, 'Nummer heraussuchen'], [/aufräum|ausmist|keller|garage|dachboden|kleiderschrank/i, 'nur eine Ecke'], [/putz|wisch|saug|fenster/i, 'nur ein Zimmer'], [/lern|klausur|prüfung|vokabel|wiederhol/i, 'nur eine Seite anschauen'],
    [/referat|hausarbeit|bericht|aufsatz|präsentation|schreib/i, 'nur die Überschriften aufschreiben'], [/mail|brief|antwort/i, 'den ersten Satz schreiben'], [/überweis|rechnung|zahlen/i, 'Rechnung bereitlegen'], [/paket|retoure|zurückschick/i, 'Paket an die Tür stellen'], [/koffer|packen/i, 'Tasche hinstellen und Liste schreiben']];
  V.anfang = function (text) { var t = String(text || '').trim(), r; if (!t || ANFANG.some(function (a) { return t.slice(-a[1].length) === a[1]; }) || /: zehn Minuten anfangen$/.test(t)) return null; r = ANFANG.filter(function (a) { return a[0].test(t); })[0]; return (t.length > 60 ? t.slice(0, 59).replace(/\s+\S*$/, '') + ' …' : t) + ': ' + (r ? r[1] : 'zehn Minuten anfangen'); };

  // ── Und danach? ── Manches ist mit dem Abhaken nicht vorbei: Dann muss sich jemand anderes melden, und genau das vergisst man. [woran, woran nicht, Satz, Text davor, Tage]
  var WEG = '(?:(?:ab|ein|los|weg|raus|zurück)?(?:ge)?(?:schick(?:en|t)|send(?:en|et)|sandt|reich(?:en|t)|geb(?:en)?|stell(?:en|t))|raus|weg)';
  var DANACH = [[new RegExp('\\bbewerbung.*\\b' + WEG + '\\b', 'i'), 'Die Bewerbung ist raus.', 'Nachfragen: ', 14], [new RegExp('\\b(?:retoure|rücksendung)\\b|\\bzurück(?:ge)?(?:schick|send)', 'i'), 'Die Rücksendung ist weg.', 'Geld zurück? ', 14], [/\bkündig(?:ung|en)\b/i, 'Die Kündigung ist erledigt.', 'Bestätigung da? ', 14],
    [new RegExp('\\b\\w*(?:antrag|widerspruch)\\b.*\\b' + WEG + '\\b', 'i'), 'Das ist beantragt.', 'Nachfragen: ', 28], [/\b(?:angebot|kostenvoranschlag)e?\b.*\b(?:anfragen|einholen|anfordern)\b/i, 'Das ist angefragt.', 'Nachfragen: ', 7]];
  V.danach = function (a, jetzt) {   // a: abgehakte Aufgabe → { key, satz, text, tag } oder null
    var t = rein(a.text), r; if (!a.erledigt || !a.erledigtAm || jetzt - a.erledigtAm > 1728e5 || /^(?:nachfragen|geld zurück|bestätigung da)/i.test(t) || /(?:durchlesen|schreiben|anfangen)$/i.test(t)) return null; r = DANACH.filter(function (x) { return x[0].test(t); })[0]; if (!r) return null;
    var kern = t.replace(new RegExp('\\s+(?:und\\s+)?' + WEG + '$', 'i'), '').replace(/\s+(?:kündigen|anfragen|einholen|anfordern|(?:durch)?lesen|fertig\s?machen|ausdrucken)$/i, '').replace(/^(?:die|den|das|meine?n?)\s+/i, ''); return { key: 'd:' + a.id, satz: r[1], text: r[2] + kern.charAt(0).toUpperCase() + kern.slice(1), tag: tagText(plus(new Date(+jetzt), r[3])), wochen: r[3] / 7 };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = V; else wurzel.ApVorbereiten = V;
})(typeof window !== 'undefined' ? window : this);
