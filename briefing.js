// AP – Briefing: die eine Stelle, an der AP entscheidet, was es von sich aus sagt, wie es klingt und wann es lieber schweigt.
// Reine Rechnung ohne Anzeige, Netz und Speicher. Dieselbe Datei läuft an drei Orten, damit App, Mail und Mitteilung nie Verschiedenes behaupten:
// in der App, als google/Briefing.gs und als zukunft/push/briefing.mjs. Nach jeder Änderung: node werkzeug/briefing-bauen.js (tests/briefing.test.js vergleicht alle drei).
// Grundsatz: Gesagt wird nur, was in den Daten steht. Ein leerer Kalender heißt „kein Termin im Kalender“ und nie „du hast frei“. Fehlen Daten, sagt AP genau das.
var ApBriefing = (function () {
  'use strict';
  var MIN = 6e4, STD = 60 * MIN, TAG = 24 * STD;
  var ZAHL = ['keine', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
  var WT = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'], MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  var WICHTIG = /prüfung|klausur|klassenarbeit|vorstellungsgespräch|bewerbungsgespräch|\bop\b|operation|\bflug\b|abflug|umzug|präsentation|vortrag|hochzeit|führerschein|gericht/i;   // daran denkt man besser schon am Tag davor

  // ── Sprache ──
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  function tt(d) { return d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()); }
  function tag0(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function lies(t) { var m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?/.exec(t || ''); return m ? new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null; }
  function abstand(a, b) { return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / TAG); }   // in Kalendertagen, auch über die Zeitumstellung
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function kurz(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); if (t.length <= n) return t; t = t.slice(0, n - 1).replace(/[\ud800-\udbff]$/, ''); return (/\s\S{0,14}$/.test(t) ? t.replace(/\s+\S*$/, '') : t) + ' …'; }
  function zit(t) { return '„' + kurz(t, 60) + '“'; }
  function reihe(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]; }
  function uhr(d) { d = new Date(d); return d.getHours() + (d.getMinutes() ? ':' + zz(d.getMinutes()) : '') + ' Uhr'; }   // „9:30 Uhr“, „18 Uhr“
  // „ein Termin“, „vier Termine“, „23 Termine“. fall: 'den' für „Du hast einen Termin“. Weibliches heißt „eine“, das steht in eins
  function anzahl(n, eins, viele, fall) { return n === 1 ? (fall === 'den' && /^ein /.test(eins) ? 'einen ' + eins.slice(4) : eins) : (ZAHL[n] || String(n)) + ' ' + viele; }
  function wochentag(d) { return WT[d.getDay()]; }
  function amTag(d, jetzt) { var n = abstand(jetzt, d); return n === 0 ? 'heute' : n === 1 ? 'morgen' : 'am ' + WT[d.getDay()]; }
  function datum(d, jetzt) { return WT[d.getDay()] + ', ' + d.getDate() + '. ' + MON[d.getMonth()] + (jetzt && jetzt.getFullYear() !== d.getFullYear() ? ' ' + d.getFullYear() : ''); }
  function spanne(a, b) {   // „21. bis 27. Dezember“, „28. Dezember 2026 bis 3. Januar 2027“
    var j = a.getFullYear() !== b.getFullYear(); return a.getDate() + '.' + (a.getMonth() !== b.getMonth() || j ? ' ' + MON[a.getMonth()] + (j ? ' ' + a.getFullYear() : '') : '') + ' bis ' + b.getDate() + '. ' + MON[b.getMonth()] + (j ? ' ' + b.getFullYear() : '');
  }
  function dauerWort(min) { var h = Math.floor(min / 60), m = min % 60; return !h ? min + ' Minuten' : (h === 1 ? 'eine Stunde' : (ZAHL[h] || h) + ' Stunden') + (m ? ' und ' + m + ' Minuten' : ''); }
  function abdruck(t) { for (var h = 5381, i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }   // zum Vergleichen. Aus ihm lässt sich nichts zurücklesen

  // ── Was steht an einem Tag? ──
  // o: { jetzt, name, termine: [{ id, titel, start, ende, ganz, vor, nach, bereit, los, gemerkt, nurErinnern }], aufgaben: [{ id, text, bis, plan, wichtig, zu, dauer, erledigt }],
  //      hausaufgaben: [{ text, in }], gewohnheiten: [Namen], schule: { von, bis }, wetter: { tipp }, bild(tag) → { stufe, luecken: [{ a, e }] }, dauer(aufgabe) → Minuten, stand: seit wann die Daten so sind }
  // termine oder aufgaben = null heißt: unbekannt. Alles andere darf fehlen und wird dann nicht erwähnt.
  function nurErinnern(t) { return !!t && !t.ganz && !!t.vorher && t.vorher.length === 1 && !t.vorher[0] && (!t.ende || new Date(t.ende) - new Date(t.start) <= 30 * MIN); }   // „Erinnere mich um 8 an die Tablette“ ist eine Erinnerung und kein Termin
  function echte(o, von, bis) { return (o.termine || []).filter(function (x) { return !x.nurErinnern && !x.gemerkt && x.start < bis && (x.ende > von || +x.start === +x.ende && x.start >= von); }); }
  function am(t) { return t ? String(t).slice(0, 10) : ''; }
  // Was jeden Tag oder jede Woche zur selben Uhrzeit da ist, weißt du selbst. Allein ist das kein Grund, sich zu melden. Verlegt ist es wieder etwas Neues
  function routine(t, o) { return !t.ganz && !!t.id && (o.termine || []).some(function (y) { return y.id === t.id && +y.start !== +t.start && Math.abs(abstand(t.start, y.start)) <= 7 && y.start.getHours() === t.start.getHours() && y.start.getMinutes() === t.start.getMinutes(); }); }
  // Passen zwei Termine nacheinander? stoss: sie überschneiden sich. weg: mit dem, was du über Weg und Fertigmachen gesagt hast, reicht es nicht
  function engstelle(l) {
    var fund = null; l.forEach(function (a, i) {
      var b = l[i + 1], luft; if (!b || fund) return; if (b.start < a.ende - 5 * MIN) { fund = { art: 'stoss', a: a.titel, b: b.titel, ids: [a.id, b.id], wann: b.start }; return; }
      luft = Math.round((b.start - (b.vor || 0) * MIN - a.ende - (a.nach || 0) * MIN) / MIN); if (b.vor && luft < 10) fund = { art: 'weg', a: a.titel, b: b.titel, luft: luft, ids: [a.id, b.id], wann: b.start };
    }); return fund;
  }
  function fakten(o, tag) {
    var d = tag0(tag), t = tt(d), heute = t === tt(o.jetzt), morgen = plus(d, 1), l = echte(o, d, morgen), zeit = l.filter(function (x) { return !x.ganz && x.start >= d && (!heute || x.ende > o.jetzt); }).sort(function (a, b) { return a.start - b.start; });
    var offen = (o.aufgaben || []).filter(function (a) { return !a.erledigt; }), frist = offen.filter(function (a) { var b = am(a.bis), p = am(a.plan); return b && b >= t && b <= tt(morgen) && (b === t || !p || p > b); }).sort(function (a, b) { return a.bis < b.bis ? -1 : a.bis > b.bis ? 1 : 0; });
    var da = offen.filter(function (a) { var p = am(a.plan); return p && (heute ? p <= t : p === t); }), bild = o.bild ? o.bild(d) : null;
    return { tag: t, d: d, heute: heute, ganz: l.filter(function (x) { return x.ganz; }), zeit: zeit, kommt: zeit.filter(function (x) { return !heute || x.start > o.jetzt; }), knapp: engstelle(zeit), frist: frist, da: da, eng: !!bild && bild.stufe === 'eng', bild: bild, vor: da.filter(function (a) { return a.zu; }), wichtig: da.filter(function (a) { return a.wichtig; }), offen: offen, ueber: offen.filter(function (a) { return a.bis && am(a.bis) < t; }),
      vorbei: heute && !zeit.length && l.some(function (x) { return !x.ganz && x.start >= d; }), kennt: { termine: o.termine !== null, aufgaben: o.aufgaben !== null } };
  }
  function terminSatz(f, wort) {
    var l = f.kommt, n = l.length, g = f.ganz.length ? zit(f.ganz[0].titel) : '', s; if (!n) return g ? wort + ' ist ' + g + '.' : '';
    if (n === 1) s = wort + ' steht ' + zit(l[0].titel) + ' um ' + uhr(l[0].start) + ' an.'; else if (n < 4) s = wort + ' stehen ' + reihe(l.map(function (x) { return zit(x.titel) + ' um ' + uhr(x.start); })) + ' an.';
    else s = wort + ' stehen ' + anzahl(n, '', 'Termine') + ' an. Los geht es um ' + uhr(l[0].start) + ' mit ' + zit(l[0].titel) + ', Schluss ist gegen ' + uhr(l.reduce(function (a, b) { return a.ende > b.ende ? a : b; }).ende) + '.';
    return s + (g ? ' Ganztägig: ' + g + '.' : '');
  }
  // Wo ist heute wirklich noch Platz? Nur, wenn jemand den Tag gerechnet hat (bild kennt Arbeit, Schule, Wege und Freigehaltenes). Sonst sagt AP dazu nichts
  function platz(f, min) {
    var teile = [[0, 12, 'Vormittag'], [12, 17, 'Nachmittag'], [17, 24, 'Abend']], b = f.bild, fund = ''; if (!b || !b.luecken || b.stufe === 'eng') return '';
    teile.forEach(function (t) { if (fund) return; var a = +new Date(f.d.getFullYear(), f.d.getMonth(), f.d.getDate(), t[0]), e = +new Date(f.d.getFullYear(), f.d.getMonth(), f.d.getDate(), t[1]); if (b.luecken.some(function (l) { return Math.min(l.e, e) - Math.max(l.a, a) >= (min + 10) * MIN; })) fund = t[2]; }); return fund;
  }
  function fristWort(b, jetzt) { var n = abstand(jetzt, lies(b)); return n === 0 ? 'heute' : n === 1 ? 'morgen' : n === 2 ? 'übermorgen' : 'am ' + WT[lies(b).getDay()]; }

  // Die Zeilen unter dem ersten Satz, das Wichtigste zuerst, höchstens drei. [Symbol, Text]. gruende: warum es sich lohnt, jetzt davon zu wissen
  function zeilen(f, o) {
    var l = [], g = [], k = f.knapp, j = o.jetzt, wort = f.heute ? 'heute' : 'morgen'; function dazu(i, t, grund) { if (l.length < 3) { l.push([i, t]); if (grund) g.push(grund); } }
    if (k) dazu('info', k.art === 'stoss' ? zit(k.a) + ' und ' + zit(k.b) + ' überschneiden sich.' : k.luft < 0 ? 'Von ' + zit(k.a) + ' zu ' + zit(k.b) + ' fehlen dir mit Weg und Fertigmachen ' + -k.luft + ' Minuten.' : 'Zwischen ' + zit(k.a) + ' und ' + zit(k.b) + ' bleiben mit Weg nur ' + k.luft + ' Minuten.', k.art + ':' + (k.ids || []).join('+') + ':' + tt(new Date(k.wann)));
    var x = f.frist[0], zugleich = x ? f.frist.filter(function (a) { return am(a.bis) === am(x.bis); }) : [], w, p;
    if (x) {
      w = fristWort(x.bis, j); p = x.plan && am(x.plan) <= am(x.bis); var wo = f.heute && !p && zugleich.length === 1 ? platz(f, o.dauer ? o.dauer(x) : x.dauer || 30) : '';
      dazu('uhr', zugleich.length > 1 ? (zugleich.length === 2 ? zit(x.text) + ' und ' + zit(zugleich[1].text) + ' müssen ' : gross(anzahl(zugleich.length, '', 'Sachen')) + ' müssen ') + w + ' fertig sein' + (zugleich.length > 2 ? ', zum Beispiel ' + zit(x.text) : '') + '.' : zit(x.text) + ' muss ' + w + ' fertig sein' + (p ? '.' : wo ? '. Heute ' + wo + ' wäre dafür noch Platz.' : ' und hat noch keinen festen Platz.'), 'frist:' + zugleich.map(function (a) { return a.id + '>' + am(a.bis); }).join('+'));
    }
    var los = f.heute ? f.zeit.filter(function (y) { return y.vor && y.start - y.vor * MIN > +j; })[0] : null; if (los && los !== null && !(k && k.art === 'weg')) dazu('uhr', 'Für ' + zit(los.titel) + (los.bereit ? ' solltest du dich spätestens um ' + uhr(los.bereit) + ' fertig machen.' : ' solltest du spätestens um ' + uhr(los.los || los.start - los.vor * MIN) + ' los.'), 'los:' + los.id);
    if (f.heute && o.termine) { var mo = echte(o, plus(f.d, 1), plus(f.d, 2)).filter(function (y) { return y.start >= plus(f.d, 1) && WICHTIG.test(y.titel); }).sort(function (a, b) { return a.start - b.start; })[0]; if (mo) dazu('kal', 'Morgen ist ' + zit(mo.titel) + (mo.ganz ? '.' : ' um ' + uhr(mo.start) + '.'), 'morgen:' + mo.id); }
    var h = (o.hausaufgaben || []).filter(function (y) { return f.heute || y.in === 1; }); if (h.length) dazu('heft', (h.every(function (y) { return y.in === 1; }) ? 'Bis morgen: ' : 'Hausaufgaben: ') + reihe(h.slice(0, 2).map(function (y) { return kurz(y.text, 40); })) + (h.length > 2 ? ' und ' + (h.length === 3 ? 'eine weitere' : anzahl(h.length - 2, '', 'weitere')) : '') + '.', 'schule:' + f.tag);
    var v = f.vor.filter(function (a) { return zugleich.indexOf(a) < 0; }), wi = f.wichtig.filter(function (a) { return zugleich.indexOf(a) < 0 && v.indexOf(a) < 0; }); if (v.length) dazu('haken', 'Zum Vorbereiten: ' + reihe(v.slice(0, 2).map(function (a) { return kurz(a.text, 60); })) + (v.length > 2 ? ' und mehr' : '') + '.', 'vor:' + f.tag);
    if (wi.length) dazu('haken', 'Dir wichtig: ' + kurz(wi[0].text, 60) + '.');
    var rest = f.da.filter(function (a) { return zugleich.indexOf(a) < 0 && v.indexOf(a) < 0 && wi.indexOf(a) < 0; }), alt = rest.filter(function (a) { return am(a.plan) < f.tag; }).length, r = rest.length - alt, ohne = f.offen.length - zugleich.length - f.da.filter(function (a) { return zugleich.indexOf(a) < 0; }).length;
    if (r) dazu('haken', gross(anzahl(r, 'ein To\u2011do steht', 'To\u2011dos stehen')) + ' für ' + wort + ' auf dem Plan.'); if (alt) dazu('haken', gross(anzahl(alt, 'ein To\u2011do ist', 'To\u2011dos sind')) + ' von vorher noch offen.');
    if (f.heute && !f.zeit.length && !r && !alt && ohne > 0) dazu('haken', gross(anzahl(ohne, 'ein To\u2011do ist', 'To\u2011dos sind')) + (x || v.length || wi.length ? ' noch offen, ohne festen Tag.' : ' offen, davon drängt heute nichts.'));
    if (f.heute && o.wetter && o.wetter.tipp && f.zeit.length) dazu('wetter', String(o.wetter.tipp));
    if (f.eng && !k) dazu('info', 'Der Tag ist ziemlich voll. Nimm dir nebenbei nicht zu viel vor.'); var gw = o.gewohnheiten || []; if (f.heute && gw.length && !f.eng) dazu('kreis', 'Heute dran: ' + reihe(gw.slice(0, 3).map(function (y) { return kurz(y, 30); })) + (gw.length > 3 ? ' und mehr' : '') + '.');
    return { zeilen: l, gruende: g, zuTun: f.da.concat(f.frist.filter(function (a) { return f.da.indexOf(a) < 0; })).length };
  }

  // ── Der Tag in Worten ── art: 'heute' oder 'morgen'. gewicht 0: nichts, was man jetzt wissen müsste. 1: es steht etwas an. 2: es drängt oder braucht dich
  function tag(o, art, gruss) {
    var j = o.jetzt, heute = art !== 'morgen', f = fakten(o, heute ? j : plus(j, 1)), z = zeilen(f, o), wort = heute ? 'Heute' : 'Morgen', fehlt = !f.kennt.termine, text = terminSatz(f, wort);
    if (o.schule && heute && f.kennt.termine && o.schule.bis) text = 'Schule hast du bis ' + uhr(o.schule.bis) + '.' + (text ? ' ' + text : '');
    if (fehlt) text = 'Deinen Kalender kann ich gerade nicht laden, zu Terminen sage ich darum nichts.'; else if (!text) text = (f.vorbei ? 'Die Termine für heute sind durch.' : f.zeit.length ? zit(f.zeit[0].titel) + ' läuft gerade, danach steht kein Termin mehr im Kalender.' : wort + ' steht kein Termin im Kalender.') + (!z.zeilen.length && f.kennt.aufgaben ? ' Und sonst drängt nichts.' : '');
    if (o.stand) text += ' Das ist der Stand von ' + standWort(o.stand, j) + ', gerade bin ich offline.';
    var schwer = z.gruende.length > 0, r = { art: art, tag: f.tag, text: (gruss ? gruss + ' ' : '') + text, satz: text, zeilen: z.zeilen, gruende: z.gruende, gewicht: fehlt && !schwer ? 0 : schwer ? 2 : f.kommt.some(function (x) { return !routine(x, o); }) || f.ganz.length || f.da.some(function (a) { return am(a.plan) === f.tag; }) || o.schule && heute ? 1 : 0, unklar: fehlt || !f.kennt.aufgaben || !!o.stand, zeit: f.zeit.map(function (x) { return { titel: x.titel, start: x.start, ende: x.ende }; }), ganz: f.ganz.map(function (x) { return x.titel; }), fristen: f.frist.length, vorbei: f.vorbei, knopf: heute && z.zuTun > 1 ? 'plan' : '', stoss: !!f.knapp };
    r.abdruck = abdruck(JSON.stringify([f.zeit.map(function (x) { return x.titel + x.start.getHours() + x.start.getMinutes(); }), f.ganz.map(function (x) { return x.titel; }), z.zeilen]));   // ohne Datum: Steht morgen genau dasselbe da, ist es nichts Neues
    r.mitteilung = tagMitteilung(f, z, r); return r;
  }
  function standWort(s, j) { s = new Date(s); var n = abstand(s, j); return (n === 0 ? 'heute' : n === 1 ? 'gestern' : 'vor ' + (ZAHL[n] ? ZAHL[n].replace(/^zwei$/, 'zwei') : n) + ' Tagen') + (n < 2 ? ' um ' + uhr(s) : ''); }
  // Dieselben Fakten für den Sperrbildschirm: Überschrift, die allein schon hilft, darunter eine Zeile
  function tagMitteilung(f, z, r) {
    var l = f.kommt, n = l.length, x = f.frist[0], einzeln = x && (f.frist.length === 1 || am(x.bis) !== am(f.frist[1].bis)), kopf, text = [], termine = n ? n < 4 ? reihe(l.map(function (y) { return kurz(y.titel, 30) + ' um ' + uhr(y.start); })) + '.' : 'Los geht es um ' + uhr(l[0].start) + ' mit ' + kurz(l[0].titel, 30) + '.' : '', g = z.zeilen.slice(0, z.gruende.length).map(function (y) { return y[1]; });   // Zeilen mit Grund stehen vorn
    kopf = f.knapp ? 'Heute wird es knapp' : x ? (einzeln ? kurz(x.text, 34) + ': ' + (am(x.bis) === f.tag ? 'heute' : 'morgen') + ' fällig' : gross(anzahl(f.frist.length, '', 'Fristen')) + ' stehen an') : n ? 'Heute ' + anzahl(n, 'ein Termin', 'Termine') : f.ganz.length ? 'Heute: ' + kurz(f.ganz[0].titel, 40) : 'Dein Tag ist bereit';
    if (!f.knapp && einzeln) { var p = / Heute \S+ wäre dafür noch Platz\./.exec(g[0]); g[0] = p ? p[0].trim() : x.plan && am(x.plan) <= am(x.bis) ? '' : 'Dafür ist noch keine Zeit eingeplant.'; }   // was oben schon steht, steht unten nicht nochmal
    if (g[0]) text.push(g[0]); if (termine && !(f.knapp && g[1])) text.push(termine); text = text.concat(g.slice(1)); if (!text.length) text.push(x && einzeln ? 'Steht schon auf deinem Plan.' : z.zeilen.length ? z.zeilen[0][1] : f.ganz.length ? 'Steht ganztägig im Kalender.' : 'Tippe hier zum Ansehen.');
    return { titel: kopf, text: kurz(text.slice(0, 2).join(' '), 178) };
  }

  // ── Was zeigt „Heute“ gerade? ── m: was AP sich zu diesem Morgen gemerkt hat { seit, aus, g: [gesehene Gründe], bis: später }. Gibt { art, zeilen } oder null
  // voll: das ganze Briefing, einmal am Morgen. kurz: schon gesehen, aber es drängt noch etwas. neu: seitdem ist etwas dazugekommen. Sonst Ruhe
  function zeigen(r, m, jetzt, o) {
    o = Object.assign({ von: 4, bis: 12, spaet: 20 }, o); m = m || {}; var h = jetzt.getHours(), DRAENGT = /^(?:stoss|weg|frist):/, schon = m.g || []; if (!r || h < o.von || h >= o.spaet || m.bis && +jetzt < m.bis) return null;
    function nur(art, l) { return l.length ? { art: art, zeilen: r.zeilen.filter(function (z, i) { return l.indexOf(r.gruende[i]) >= 0; }) } : null; } var eilig = r.gruende.filter(function (g) { return DRAENGT.test(g); });   // Zeilen mit Grund stehen immer vorn, darum passt der Platz
    if (m.aus) return nur('neu', eilig.filter(function (g) { return schon.indexOf(g) < 0; }));
    if (!(m.seit && +jetzt - m.seit > 20 * MIN) && h < o.bis && r.gewicht > 0) return { art: 'voll', zeilen: r.zeilen };
    return nur('kurz', eilig);
  }

  // ── Die Woche ── o: { jetzt, von, tage, name, termine, aufgaben, bild(tag), vorschlag: [{ text, tag, frist }] }. Gibt Fakten zurück, aus denen Satz, Karte, Mail und Mitteilung entstehen
  function woche(o) {
    if (o.termine) o = Object.assign({}, o, { termine: o.termine.filter(function (t) { return t.ganz || t.ende > o.jetzt; }) });   // was heute schon vorbei ist, steht nicht mehr an
    var n = o.tage || 7, von = tag0(o.von), ende = plus(von, n), name = o.name || 'Nächste Woche', offen = (o.aufgaben || []).filter(function (a) { return !a.erledigt; }), tage = [], i;
    for (i = 0; i < n; i++) tage.push(wochenTag(plus(von, i), o));
    var termine = echte(o, von, ende).filter(function (t) { return !t.ganz && t.start >= von; }), ganz = echte(o, von, ende).filter(function (t) { return t.ganz; }), a = tt(von), b = tt(plus(ende, -1));
    var fristen = offen.filter(function (x) { return x.bis && am(x.bis) >= a && am(x.bis) <= b; }).sort(function (x, y) { return am(x.bis) < am(y.bis) ? -1 : am(x.bis) > am(y.bis) ? 1 : 0; });
    var wichtig = termine.concat(ganz).filter(function (t) { return o.wichtig ? !!o.wichtig(t.titel) : WICHTIG.test(t.titel); }).sort(function (x, y) { return x.start - y.start; });
    var r = { name: name, von: a, bis: b, tage: tage, n: termine.length, ganz: ganz.length, eng: tage.filter(function (t) { return t.eng; }), stelle: tage.filter(function (t) { return t.knapp; }).sort(function (x, y) { return (x.knapp.art === 'stoss' ? 0 : 1) - (y.knapp.art === 'stoss' ? 0 : 1); })[0] || null, fristen: fristen, wichtig: wichtig.slice(0, 2), leer: tage.filter(function (t) { return t.leer; }).map(function (t) { return t.tag; }), kennt: o.termine !== null };
    r.platz = platzTag(o, r, fristen); r.saetze = wochenSaetze(r, o); r.text = r.saetze.join(' ');
    r.gewicht = !r.kennt ? 0 : r.eng.length || r.stelle || fristen.length || wichtig.length ? 2 : r.ganz || termine.some(function (t) { return !routine(t, o); }) ? 1 : 0; r.abdruck = abdruck(r.text + tage.map(function (t) { return t.n; }).join()); r.mitteilung = wochenMitteilung(r, o); return r;
  }
  function wochenTag(d, o) {
    var e = plus(d, 1), l = echte(o, d, e), zeit = l.filter(function (t) { return !t.ganz && t.start >= d; }).sort(function (a, b) { return a.start - b.start; }), t = tt(d), da = (o.aufgaben || []).filter(function (a) { return !a.erledigt && am(a.plan) === t; }), b = o.bild ? o.bild(d) : null, k = engstelle(zeit), luecke = null, belegt = 0;
    zeit.forEach(function (x, i) { belegt += Math.max(0, x.ende - x.start) / MIN; var y = zeit[i + 1], m = y ? Math.round((y.start - x.ende) / MIN) : 0; if (y && m > 0 && m <= 30 && x.titel !== y.titel && (!luecke || m < luecke.luft)) luecke = { a: x.titel, b: y.titel, luft: m, wann: y.start }; });
    return { tag: t, d: d, n: zeit.length, ganz: l.filter(function (x) { return x.ganz; }).map(function (x) { return x.titel; }), zeit: zeit.map(function (x) { return { id: x.id, titel: x.titel, start: x.start, ende: x.ende }; }), da: da.length, knapp: k, luecke: luecke, eng: b ? b.stufe === 'eng' : zeit.length > 4 || belegt > 600 || !!k, frei: b ? b.frei : null, leer: !zeit.length && !l.length && !da.length };
  }
  // An welchem Tag wäre Platz für die erste Frist ohne Platz? Nur aus dem, was der Wochenplan vorschlägt. Selbst raten darf hier niemand
  function platzTag(o, r, fristen) { var v = (o.vorschlag || []).filter(function (x) { return x.tag && fristen.some(function (f) { return f.id === x.id; }); })[0]; return v ? { text: v.text, tag: am(v.tag) } : null; }
  function wochenSaetze(r, o) {
    var s = [], j = o.jetzt, noch = +tag0(o.von) === +tag0(j) ? ' noch' : '', n = r.eng.length, k = r.stelle, w = r.wichtig, eine = r.n === 1 && !r.ganz ? r.tage.filter(function (t) { return t.n; })[0] : null; function wo(t) { return amTag(lies(t), j); }
    if (!r.kennt) return ['Deinen Kalender kann ich gerade nicht laden. Zur Woche sage ich darum lieber nichts.'];
    s.push(eine ? r.name + ' steht' + noch + ' ein Termin an: ' + zit(eine.zeit[0].titel) + ' ' + wo(eine.tag) + ' um ' + uhr(eine.zeit[0].start) + '.' : r.n ? r.name + ' hast du' + noch + ' ' + anzahl(r.n, 'ein Termin', 'Termine', 'den') + '.' : r.ganz ? r.name + ' steht kein Termin mit Uhrzeit im Kalender.' : noch ? r.name + ' steht kein Termin mehr im Kalender.' : r.name + ' steht noch kein Termin im Kalender.');
    if (k && k.knapp.art === 'stoss') s.push(gross(wo(k.tag)) + ' überschneiden sich ' + zit(k.knapp.a) + ' und ' + zit(k.knapp.b) + '.'); else if (k) s.push(gross(wo(k.tag)) + ' wird es eng: Von ' + zit(k.knapp.a) + ' zu ' + zit(k.knapp.b) + (k.knapp.luft < 0 ? ' fehlen dir ' + -k.knapp.luft + ' Minuten.' : ' bleiben mit Weg nur ' + k.knapp.luft + ' Minuten.'));
    var eng = r.eng.filter(function (t) { return t !== k; }), e = eng[0]; if (n > 3) s.push('Die meisten Tage sind ziemlich voll.'); else if (eng.length === 1) s.push(gross(wo(e.tag)) + (k ? ' ist auch viel los.' : ' wird es eng' + (e.luecke ? '. Zwischen ' + zit(e.luecke.a) + ' und ' + zit(e.luecke.b) + ' bleiben dir nur ' + e.luecke.luft + ' Minuten.' : ', da ' + (e.n === 1 ? 'steht ein langer Termin an.' : 'stehen ' + anzahl(e.n, '', 'Termine') + ' an.')))); else if (eng.length) s.push(gross(reihe(eng.map(function (t) { return wo(t.tag); })).replace(/ und am /g, ' und ').replace(/, am /g, ', ')) + ' wird es eng.');
    var kn = !k && !eng.length ? r.tage.filter(function (t) { return t.luecke; }) : []; if (kn.length === 1) s.push(gross(wo(kn[0].tag)) + ' bleiben dir zwischen ' + zit(kn[0].luecke.a) + ' und ' + zit(kn[0].luecke.b) + ' nur ' + (kn[0].luecke.luft === 1 ? 'eine Minute' : kn[0].luecke.luft + ' Minuten') + '.');   // an mehreren Tagen gehört es zu deinem Alltag, dann ist es keine Nachricht
    var f = r.fristen; if (f.length) s.push(f.length === 1 ? zit(f[0].text) + ' muss bis ' + tagKurz(f[0].bis, j) + ' fertig sein' + (r.platz ? ', ' + wo(r.platz.tag) + ' wäre dafür Platz.' : '.') : gross(anzahl(f.length, '', 'Fristen')) + ' stehen an, zuerst ' + zit(f[0].text) + ' bis ' + tagKurz(f[0].bis, j) + '.');
    w = w.filter(function (x) { return !(eine && x.titel === eine.zeit[0].titel); }); if (w.length) s.push(gross(wo(tt(w[0].start))) + ' ist ' + zit(w[0].titel) + (w[1] ? ', ' + wo(tt(w[1].start)) + ' ' + zit(w[1].titel) : '') + '.');
    return s.slice(0, 4);   // mehr liest keiner. Fristen gehen vor, der Rest steht darunter
  }
  function tagKurz(t, j) { var d = lies(t), n = abstand(j, d); return n === 0 ? 'heute' : n === 1 ? 'morgen' : WT[d.getDay()]; }
  function leereTage(r) { return reihe(r.leer.map(function (t) { return WT[lies(t).getDay()]; })); }   // „Dienstag, Samstag und Sonntag“
  function wochenMitteilung(r, o) { var e = r.saetze.length === 1 && r.n ? r.tage.filter(function (t) { return t.n; })[0] : null; if (e && !(r.stelle || r.eng.length)) return { titel: r.name + ': ' + anzahl(r.n, 'ein Termin', 'Termine'), text: (r.n === 1 ? '' : 'Zuerst ') + zit(e.zeit[0].titel) + ' ' + amTag(e.d, o.jetzt) + ' um ' + uhr(e.zeit[0].start) + '.' };   // sonst stünde zweimal dasselbe da
    return { titel: r.stelle || r.eng.length ? r.name + ' wird es ' + (r.eng.length > 3 ? 'voll' : amTag(lies((r.stelle || r.eng[0]).tag), o.jetzt) + ' eng') : r.name + (r.n ? ': ' + anzahl(r.n, 'ein Termin', 'Termine') : ''), text: kurz(r.saetze.slice(r.n && !(r.stelle || r.eng.length) && r.saetze.length > 1 ? 1 : 0).join(' '), 178) }; }

  // Offene Gewohnheiten am Abend
  function gewohnheiten(l) { return l.length === 1 ? { titel: kurz(l[0], 60), text: 'Ist für heute noch offen.' } : { titel: 'Heute noch dran', text: reihe(l.slice(0, 3).map(function (n) { return kurz(n, 40); })) + (l.length > 3 ? ' und mehr' : '') + '.' }; }
  // ── Darf AP jetzt stören? ── Die eine Entscheidung für alles, was AP von sich aus sagt: Mitteilung, Mail oder Hinweis.
  // n: { art, key, gewicht, abdruck, unklar, erledigt, abgesagt, ausdruecklich, um: gewählte Zeit, bis: ab wann es zu spät ist, spaeter }
  // lage: { jetzt, an, ruhe: { ab, bis }, gesendet: { key: ms }, letzter: abdruck, gesehen, heute, amTag, zuletzt, abstand }. Gibt { ja, grund, wann } zurück. wann: dann nochmal fragen
  function darf(n, l) {
    var j = +l.jetzt, nein = function (grund, wann) { return { ja: false, grund: grund, wann: wann || null }; };
    if (n.erledigt) return nein('ist schon erledigt'); if (n.abgesagt) return nein('gibt es nicht mehr'); if (n.key && l.gesendet && l.gesendet[n.key]) return nein('ist schon gesagt');
    if (n.ausdruecklich) return { ja: true, grund: 'du hast darum gebeten', wann: null };   // „Erinnere mich um 8“ gilt immer: keine Ruhezeit, keine Tagesgrenze, kein Zusammenfassen
    if (!l.an) return nein('ist ausgeschaltet'); if (n.unklar) return nein('die Daten fehlen'); if (!(n.gewicht > 0)) return nein('es gibt nichts zu sagen'); if (n.spaeter && n.spaeter > j) return nein('du wolltest es später', n.spaeter);
    if (n.um && +n.um > j) return nein('ist noch nicht so weit', +n.um); if (n.bis && j >= +n.bis) return nein('kommt zu spät'); if (l.gesehen) return nein('hast du schon gesehen'); if (n.abdruck && n.abdruck === l.letzter) return nein('ist dasselbe wie beim letzten Mal');
    if (l.ruhe && !n.um && still(l.jetzt, l.ruhe)) return nein('es ist Ruhezeit', +ruheEnde(l.jetzt, l.ruhe));   // eine Uhrzeit, die du selbst gewählt hast, gilt auch in der Ruhezeit
    if (!n.um && l.amTag && l.heute >= l.amTag) return nein('für heute reicht es'); if (!n.um && l.abstand && l.zuletzt && j - l.zuletzt < l.abstand * MIN) return nein('eben kam schon etwas', l.zuletzt + l.abstand * MIN);
    return { ja: true, grund: n.gewicht > 1 ? 'es braucht dich' : 'es steht etwas an', wann: null };
  }
  function still(d, r) { var h = d.getHours() + d.getMinutes() / 60; return r.ab === r.bis ? false : r.ab > r.bis ? h >= r.ab || h < r.bis : h >= r.ab && h < r.bis; }   // 21 bis 8 geht über Mitternacht, 1 bis 9 nicht
  function ruheEnde(d, r) { var h = d.getHours() + d.getMinutes() / 60, e = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (h >= r.bis ? 1 : 0), r.bis); return e; }

  return { tt: tt, lies: lies, plus: plus, tag0: tag0, abstand: abstand, uhr: uhr, zit: zit, reihe: reihe, kurz: kurz, gross: gross, anzahl: anzahl, amTag: amTag, wochentag: wochentag, datum: datum, spanne: spanne, dauerWort: dauerWort, abdruck: abdruck, nurErinnern: nurErinnern, engstelle: engstelle, routine: routine, fakten: fakten, terminSatz: terminSatz, zeilen: zeilen, tag: tag, zeigen: zeigen, woche: woche, leereTage: leereTage, gewohnheiten: gewohnheiten, darf: darf, still: still, ruheEnde: ruheEnde, WICHTIG: WICHTIG };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = ApBriefing;
