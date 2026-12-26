// AP – Aufträge: Sätze mit mehreren Aufgaben, Fristen oder einem Planungswunsch. Reine Logik ohne Anzeige, Daten liest der Parser (parser.js).
// Was AP schon einzeln versteht, wird hier nur sauber zerlegt. Einfache Sätze wie „Bis Freitag Rechnung zahlen“ bleiben, wie sie waren.
// lies(satz, jetzt, { eintrag: parseEintrag, plan: ApPlaner, vor: ApVorbereiten }) → { plan } | { karte: { text, v } } | { text } | { teile } | null
(function (wurzel) {
  'use strict';
  var WT = '(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag)', TAG = '(?:heute(?: abend)?|morgen|übermorgen|(?:am |an |nächsten? |kommenden? |diesen? |zum )*' + WT + '|(?:am |zum )?\\d{1,2}\\. ?(?:\\d{1,2}\\.(?:\\d{2,4})?|(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember))|(?:zum )?wochenende|ende (?:der|dieser) woche)';
  var DAUER = '((?:\\d+(?:[.,]\\d+)?|eine[rn]?|ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwölf|fünfzehn|zwanzig|anderthalb|eineinhalb|zweieinhalb|eine halbe|ne halbe)\\s*(?:stunden?|std\\.?|h|minuten?|min\\.?))', ETWA = '(?:(?:noch|ungefähr|etwa|ca\\.?|circa|rund|insgesamt|so|bestimmt|sicher|mindestens) )*';
  var UHR = /\b\d{1,2}(?:[:.]\d{2})?\s*uhr\b|\b(?:um|gegen|ab)\s+(?:halb\s+)?\d{1,2}\b/i, WOCHE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  function re(q) { return new RegExp(q, 'i'); }
  function tag0(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function abstand(a, b) { return Math.round((tag0(b) - tag0(a)) / 864e5); }
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function saetze(t) { return t.replace(/([a-zäöüß]{3,})[.!?;]+\s+(?=\S)/gi, '$1\u0001').split('\u0001').map(function (x) { return x.replace(/[\s.!?]+$/, '').trim(); }).filter(Boolean); }
  function reinName(t) { return gross(String(t).replace(/^(?:(?:mein|dein|unser)(?:e[nrms]?)?|die|der|das|den|dem|eine?[nrms]?)\s+/i, '').replace(/[\s,.;]+$/, '').trim()); }

  function lies(s, jetzt, h) {
    var t = String(s || '').replace(/\s+/g, ' ').trim(), l, m, a, b; if (t.length < 12 || t.length > 300) return null; l = saetze(t); var eins = l[0], zwei = l[1] || '', P = h.plan, V = h.vor;
    function datum(x) { x = String(x || '').replace(/^(?:bis|zum|zu)\s+/i, ''); if (/ende (?:der|dieser) woche/i.test(x)) x = 'Freitag'; if (/wochenende/i.test(x)) x = 'Samstag'; if (re('^(?:\\d|' + WT + ')').test(x)) x = 'am ' + x; try { var e = h.eintrag('Probe ' + x, jetzt); return e && e.start ? tag0(new Date(e.start)) : null; } catch (f) { return null; } }
    function titel(x) { try { var e = h.eintrag(x, jetzt); return e && e.titel || ''; } catch (f) { return ''; } }
    function tt(d) { return V.tagText(d); }

    // „Ich bin erst um 19 Uhr zu Hause. Was schaffe ich heute noch?“
    m = /^(.+?)[,.!]?\s+(?:und )?(was (?:schaffe?|kann|könnte|soll) ich.*|(?:kannst du )?(?:bitte )?plane? (?:mir |bitte )*(?:den |meinen )?(?:rest|tag|abend).*)$/i.exec(t); if (m && (a = P.satz(m[1], jetzt)) && a.was === 'plan') return { plan: a };
    // „Ich habe morgen von 14 bis 17 Uhr Zeit. Plane meine wichtigsten Aufgaben ein.“
    m = re('^(?:ich )?(?:hab|habe|hätte) (?:ich )?(' + TAG + ' )?(?:von |zwischen )?(\\d{1,2})(?:[:.](\\d{2}))?(?: uhr)? (?:bis|und) (\\d{1,2})(?:[:.](\\d{2}))?(?: uhr)? (' + TAG + ' )?(?:zeit|frei|luft)[,.!]? (?:und )?(?:(?:kannst du |bitte )*(?:plane?|leg|pack|verteile?|füll)\\b.*|was (?:schaffe|kann) ich.*)$').exec(t);
    if (m) { a = m[1] || m[6] ? datum((m[1] || m[6]).trim()) : tag0(jetzt); if (a && +m[2] < 24 && +m[4] <= 24) { b = new Date(a); a = new Date(a); a.setHours(+m[2], +(m[3] || 0)); b.setHours(+m[4], +(m[5] || 0)); if (b > a && b > jetzt) return { plan: { was: 'plan', anlass: 'fenster', art: 'normal', ab: a > jetzt ? a : null, bis: b } }; } }
    // „Verschieb alles, was heute nicht dringend ist, auf morgen“
    if (/^(?:bitte |kannst du |ap |und )*(?:verschiebe?|schiebe?|lege?|packe?|mache?)\s+(?:bitte |mir )*(?:alles(?: andere)?|den rest|den ganzen rest)(?:,? (?:was|das) .*(?:nicht|kein|warten).*?)?,? (?:auf |bis |für )?morgen(?: verschieben| legen)?$/i.test(eins) && !zwei || /^(?:bitte |kannst du )*(?:verschiebe?|schiebe?) (?:bitte )?(?:alles )?(?:unwichtige|nicht dringende|nicht so dringende)s? auf morgen$/i.test(eins)) return { plan: { was: 'plan', anlass: 'schieben', art: 'ruhig' } };
    // „Erinnere mich daran, das Paket abzuholen, bevor die Abholfrist am Freitag endet“: der Tag davor, wenn es den noch gibt
    m = re('^(?:bitte )?erinner[en]? mich (?:bitte )?(?:daran,? |an )?(.+?),? bevor (?:.*?\\s)?(' + TAG + ')(?: .*)?$').exec(eins);
    if (m && !zwei && (a = datum(m[2]))) { b = plus(a, -1); if (b <= tag0(jetzt)) b = a; return { text: 'Erinnere mich am ' + b.getDate() + '.' + (b.getMonth() + 1) + '. ' + (/^(?:das|die|den|der|meine?n?|ein(?:e|en)?)\s.+\szu\s|\w+zu\w+en$/i.test(m[1]) ? 'daran, ' : 'an ') + m[1].replace(/^,\s*/, '') }; }
    // „Jeden Dienstag habe ich Training. Plane dort keine Lernzeiten ein.“: Um feste Termine plant AP immer herum
    if (l.length === 2 && /^(?:und )?(?:bitte )?(?:plane?|leg|trag)\b.*\b(?:dort|da|dann|an (?:den|diesen) tagen|in der zeit|zu der zeit)\b.*\b(?:kein|keine|keinen|nichts)\b/i.test(zwei)) return { text: eins };
    // „Heute Abend kommen Freunde. Ich brauche noch Getränke, Chips und Pizza.“
    m = /^(?:dafür |dazu |und )?(?:brauche?n? (?:ich|wir)|(?:ich|wir) brauchen?|es fehlen?|mir fehlen?|uns fehlen?)\s+(?:dafür |dazu |noch |also |unbedingt )*(.+)$/i.exec(zwei);
    if (l.length === 2 && m && /,|\sund\s/.test(m[1]) && !UHR.test(m[1]) && !/\b(?:hilfe|zeit|ruhe|geld|rat|urlaub|stunden?|minuten?|euch|dich|jemanden)\b/i.test(m[1]) && (a = titel(eins))) return { teile: [eins, m[1] + ' auf die Einkaufsliste'] };

    // „Nächste Woche schreibe ich Mathe und Englisch. Plane mir genug Zeit zum Lernen ein.“
    m = re('^(?:ich |wir )?(?:(nächste woche|kommende woche|' + TAG + ') )?(?:schreiben?|habe?n?)\\s+(?:ich |wir )?(?:(nächste woche|kommende woche|' + TAG + ') )?(?:eine? |die )?(.+?)(?:[- ]?(?:klausur|arbeit|test|prüfung|klassenarbeit)(?:en|s)?)?$').exec(eins);
    if (m && (m[1] || m[2]) && /\b(?:plane?|verteile?|teil|leg|reserviere?)\b.*\b(?:lern\w*|üben|vorbereit\w*)\b|\blernplan\b/i.test(zwei)) {
      var f = m[3].split(/\s*,\s*|\s+und\s+/).map(reinName).filter(function (x) { return x && x.split(' ').length < 4; }).slice(0, 5), ganz = /woche/i.test(m[1] || m[2]), am = ganz ? plus(tag0(jetzt), (8 - (jetzt.getDay() || 7))) : datum(m[1] || m[2]);
      if (f.length && am && am > tag0(jetzt)) return { karte: { text: 'So hättest du vor ' + (ganz ? 'nächster Woche' : WOCHE[am.getDay()]) + ' genug Zeit zum Lernen.', notiz: ganz ? 'Ich gehe davon aus, dass es am Montag losgeht. Tippe auf einen Tag, um ihn zu ändern.' : '', v: { liste: lernen(f, jetzt, am, tt) }, lern: { faecher: f, am: am, zu: null } } };
    }
    // „Ich brauche ungefähr zwei Stunden für meine Bewerbung. Verteile das auf die nächsten Tage.“
    var dauer, was, rest; m = re('^(?:ich )?(?:brauche?|benötige|rechne mit) ' + ETWA + DAUER + ' (?:zeit )?(?:für |zum |fürs |um )(.+?)[,.;]? (?:und )?(?:bitte |kannst du |dann )*(?:verteile?|teile?|plane?)\\b(.*)$').exec(t); if (m) { dauer = m[1]; was = m[2]; rest = m[3]; }
    if (!m) { m = re('^(?:bitte |kannst du |ap )*(?:verteile?|teile?|plane?) (?:mir |bitte )*' + ETWA + DAUER + ' (?:zeit )?(?:für |zum |fürs )?(.+?)((?: bis | auf (?:die |mehrere )| über (?:die |mehrere )| (?:in |über )?(?:diese|nächste) woche).*)$').exec(t); if (m) { dauer = m[1]; was = m[2]; rest = m[3]; } }
    if (dauer && !UHR.test(t)) {
      var min = P.inMinuten(dauer.toLowerCase().replace(/\bne\b/, 'eine')), q = re('\\bbis (?:spätestens )?(' + TAG + ')').exec(was + ' ' + rest) , n = /(?:nächsten|kommenden) (\d+|zwei|drei|vier|fünf|sechs|sieben) tage/i.exec(rest), ende = null, von = tag0(jetzt); was = reinName(was.replace(re('\\s*\\bbis (?:spätestens )?' + TAG), ''));
      if (q) { ende = datum(q[1]); if (ende && ende > von) ende = plus(ende, -1); } else if (n) ende = plus(von, (+n[1] || { zwei: 2, drei: 3, vier: 4, 'fünf': 5, sechs: 6, sieben: 7 }[n[1].toLowerCase()]) - 1); else if (/nächste woche/i.test(rest)) { von = plus(von, 8 - (jetzt.getDay() || 7)); ende = plus(von, 4); }
      if (jetzt.getHours() >= 18 && +von === +tag0(jetzt) && (!ende || ende > von)) von = plus(von, 1);   // abends fängt heute keiner mehr an
      if (min && was && was.length < 80) { var liste = V.verteilen({ text: was, min: min, von: von, bis: ende, jetzt: jetzt }); if (q && ende) liste.forEach(function (x) { x.bis = tt(datum(q[1])); }); return { karte: { text: liste.length > 1 ? 'So wäre es gut verteilt.' : 'So würde ich es einplanen.', v: { liste: liste } } }; }
    }
    // „Ich muss bis Freitag meine Bewerbung fertig haben und morgen noch ein Foto dafür machen“
    m = /^(?:ich|wir) (?:muss|müssen|soll|sollen|sollte|will|wollen|möchte) (.+)$/i.exec(eins);
    if (m && !zwei && re('\\bbis (?:spätestens )?' + TAG).test(m[1]) && !UHR.test(m[1])) {
      var teile = m[1].split(re('(?:,? und|,)\\s+(?=(?:bis |dann )?' + TAG + '\\b)')).map(function (x) { return x.trim(); }); if (teile.length < 2 || teile.length > 5) return null;
      var zeilen = teile.map(function (x) { var y = re('\\b(bis )?(?:spätestens )?(' + TAG + ')\\b').exec(x), d = y && datum(y[2]), w = titel('Ich muss ' + x).replace(/\s+fertig haben$/i, ' fertig machen'); if (!d || !w) return null; return y[1] ? { text: w, bis: tt(d), tag: tt(plus(d, -1) < tag0(jetzt) ? d : plus(d, -1)), dauer: null } : { text: w, tag: tt(d), dauer: null }; });
      if (zeilen.every(Boolean)) return { karte: { text: 'So passt es in deine Tage.', v: { liste: zeilen.sort(function (x, y) { return x.tag < y.tag ? -1 : 1; }) } } };
    }
    return null;
  }
  // Fächer reihum auf die Tage davor, höchstens drei Runden je Fach. Am letzten Termin wird nur noch wiederholt
  function lernen(faecher, jetzt, am, tt) {
    var frei = Math.max(1, abstand(jetzt, am) - 1), erster = abstand(jetzt, am) > 1 ? 1 : 0, runden = Math.max(1, Math.min(3, Math.floor(frei / faecher.length) || 1)), n = faecher.length * runden, l = [], letzte = {};
    for (var i = 0; i < n; i++) l.push({ text: faecher[i % faecher.length], tag: tt(plus(tag0(jetzt), erster + Math.min(frei - 1, Math.floor(i * frei / n)))) });
    for (i = n - 1; i >= 0; i--) { var f = l[i].text; l[i].text = letzte[f] || runden === 1 ? f + ' lernen' : f + ' wiederholen'; l[i].dauer = letzte[f] || runden === 1 ? 45 : 30; l[i].bis = tt(am); letzte[f] = 1; } return l;
  }

  var A = { lies: lies, lernen: lernen, saetze: saetze };
  if (typeof module !== 'undefined' && module.exports) module.exports = A; else wurzel.ApAuftrag = A;
})(typeof window !== 'undefined' ? window : this);
