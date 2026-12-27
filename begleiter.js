// AP – Tagesbegleiter: morgens, was heute zählt. Abends, was geschafft ist und was morgen wichtig wird. Oben reine Rechnung (tests/begleiter.test.js), unten die Anzeige.
// Kein Ritual: Von selbst meldet sich AP nur, wenn es wirklich etwas zu sagen gibt (es wird knapp, eine Frist hat keinen Platz, morgen geht es früh los). Fragen kann man immer.
(function (wurzel) {
  'use strict';
  var knoten = typeof module !== 'undefined' && module.exports, P = knoten ? require('./planer.js') : wurzel.ApPlaner, W = knoten ? require('./wochenplan.js') : wurzel.ApWochenplan, MIN = 6e4, ZAHL = ['keine', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
  function tag0(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function uhr(d) { d = new Date(d); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function zit(t) { t = String(t); return '„' + (t.length > 60 ? t.slice(0, 58).replace(/\s+\S*$/, '') + ' …' : t) + '“'; }
  function reihe(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]; }
  function zahl(n) { return ZAHL[n] || String(n); }
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  var tt = P.tagText;

  // Fakten zu einem Tag. o: { jetzt, termine (mit Weg), aufgaben, gelernt, regeln, schule }, tag: welcher Tag
  function fakten(o, tag) {
    var d = tag0(tag), t = tt(d), heute = t === tt(o.jetzt), morgen = plus(d, 1), l = (o.termine || []).filter(function (x) { return !x.nurErinnern && !x.gemerkt && x.start < morgen && x.ende > d; }), ganz = l.filter(function (x) { return x.ganz; }), zeit = l.filter(function (x) { return !x.ganz && x.start >= d && (!heute || x.ende > o.jetzt); }).sort(function (a, b) { return a.start - b.start; }), knapp = null;
    zeit.forEach(function (a, i) { var b = zeit[i + 1], luft; if (!b || knapp) return; if (b.start < a.ende - 5 * MIN) { knapp = { art: 'stoss', a: a.titel, b: b.titel }; return; } luft = Math.round((b.start - (b.vor || 0) * MIN - a.ende - (a.nach || 0) * MIN) / MIN); if (b.vor && luft < 10) knapp = { art: 'weg', a: a.titel, b: b.titel, luft: luft }; });
    var offen = (o.aufgaben || []).filter(function (a) { return !a.erledigt; }), frist = offen.filter(function (a) { var b = a.bis && String(a.bis).slice(0, 10), p = a.plan && String(a.plan).slice(0, 10); return b && b >= t && b <= tt(morgen) && (b === t || !p || p > b); }).sort(function (a, b) { return a.bis < b.bis ? -1 : 1; });
    var da = offen.filter(function (a) { var p = a.plan && String(a.plan).slice(0, 10); return p && (heute ? p <= t : p === t); }), bild = W.tagBild(d, { jetzt: o.jetzt, termine: o.termine, aufgaben: o.aufgaben, gelernt: o.gelernt, regeln: o.regeln, schule: o.schule });
    return { tag: t, heute: heute, ganz: ganz, zeit: zeit, knapp: knapp, frist: frist, da: da, eng: bild.stufe === 'eng', vor: da.filter(function (a) { return a.zu; }), wichtig: da.filter(function (a) { return a.wichtig; }) };
  }
  // Wann muss man morgens wirklich los? Weg und Fertigmachen zählen mit
  function erster(f) { var x = f.zeit[0]; if (!x) return null; var ab = new Date(x.start - (x.vor || 0) * MIN); return { titel: x.titel, start: x.start, ab: ab, frueh: ab.getHours() * 60 + ab.getMinutes() < 450 }; }
  function termine(f, wort) {
    var n = f.zeit.length, g = f.ganz.length ? zit(f.ganz[0].titel) : ''; if (!n) return g ? wort + ' ist ' + g + '.' : '';
    if (n === 1) return wort + ' steht ' + zit(f.zeit[0].titel) + ' um ' + uhr(f.zeit[0].start) + ' an.'; if (n < 4) return wort + ' stehen ' + reihe(f.zeit.map(function (x) { return zit(x.titel) + ' um ' + uhr(x.start); })) + ' an.';
    return wort + ' stehen ' + zahl(n) + ' Termine an. Los geht es um ' + uhr(f.zeit[0].start) + ' mit ' + zit(f.zeit[0].titel) + ', Schluss ist gegen ' + uhr(f.zeit.reduce(function (a, b) { return a.ende > b.ende ? a : b; }).ende) + '.';
  }
  // Höchstens drei Zeilen, das Wichtigste zuerst: [Symbol, Text]
  function zeilen(f, jetzt) {
    var l = [], k = f.knapp, x = f.frist[0], wort = f.heute ? 'heute' : 'morgen', mo = tt(plus(jetzt, 1));
    if (k) l.push(['info', k.art === 'stoss' ? zit(k.a) + ' und ' + zit(k.b) + ' überschneiden sich.' : k.luft < 0 ? 'Von ' + zit(k.a) + ' zu ' + zit(k.b) + ' fehlen dir mit Weg und Fertigmachen ' + -k.luft + ' Minuten.' : 'Zwischen ' + zit(k.a) + ' und ' + zit(k.b) + ' bleiben mit Weg nur ' + k.luft + ' Minuten.']);
    if (x) l.push(['uhr', zit(x.text) + ' muss ' + (String(x.bis).slice(0, 10) === tt(jetzt) ? 'heute' : String(x.bis).slice(0, 10) === mo ? 'morgen' : 'übermorgen') + ' fertig sein' + (x.plan && String(x.plan).slice(0, 10) <= String(x.bis).slice(0, 10) ? '.' : ' und hat noch keinen festen Platz.')]);
    var v = f.vor.filter(function (a) { return a !== x; }), w = f.wichtig.filter(function (a) { return a !== x && v.indexOf(a) < 0; }); if (v.length) l.push(['haken', 'Zum Vorbereiten: ' + reihe(v.slice(0, 2).map(function (a) { return a.text; })) + (v.length > 2 ? ' und mehr' : '') + '.']);
    if (w.length) l.push(['haken', 'Dir wichtig: ' + w[0].text + '.']); var rest = f.da.filter(function (a) { return a !== x && v.indexOf(a) < 0 && w.indexOf(a) < 0; }), alt = rest.filter(function (a) { return String(a.plan).slice(0, 10) < f.tag; }).length, r = rest.length - alt;
    if (l.length < 3 && r) l.push(['haken', gross(r === 1 ? 'ein To\u2011do steht' : zahl(r) + ' To\u2011dos stehen') + ' für ' + wort + ' auf dem Plan.']); if (l.length < 3 && alt) l.push(['haken', gross(alt === 1 ? 'ein To\u2011do ist' : zahl(alt) + ' To\u2011dos sind') + ' von vorher noch offen.']); if (l.length < 3 && f.eng && !k) l.push(['info', 'Der Tag ist ziemlich voll. Nimm dir nebenbei nicht zu viel vor.']); return l.slice(0, 3);
  }
  function antwort(o, art, gruss) {
    var f = fakten(o, art === 'heute' ? o.jetzt : plus(o.jetzt, 1)), z = zeilen(f, o.jetzt), text = termine(f, art === 'heute' ? 'Heute' : 'Morgen'), r = { art: art, tag: f.tag, zeilen: z, knopf: '' };
    if (art !== 'abend') { r.text = (gruss ? gruss + ' ' : '') + (text || (art === 'heute' ? o.jetzt.getHours() >= 12 && (o.termine || []).some(function (x) { return !x.nurErinnern && !x.ganz && !x.gemerkt && tt(x.start) === f.tag; }) ? 'Die Termine für heute sind durch.' : 'Heute steht kein Termin im Kalender.' : 'Morgen steht kein Termin im Kalender.') + (z.length ? '' : ' Und sonst drängt nichts.')); r.knopf = art === 'heute' && f.da.concat(f.frist).length > 1 ? 'plan' : ''; return r; }
    var h = tt(o.jetzt), fertig = (o.aufgaben || []).filter(function (a) { return a.erledigt && a.erledigtAm && tt(new Date(a.erledigtAm)) === h; }), offen = (o.aufgaben || []).filter(function (a) { return !a.erledigt && a.plan && String(a.plan).slice(0, 10) <= h; }), e = erster(f), s = [];
    if (fertig.length) s.push('Heute hast du ' + (fertig.length < 4 ? reihe(fertig.map(function (a) { return zit(a.text); })) : zahl(fertig.length) + ' Sachen') + ' geschafft.'); if (offen.length) { s.push(offen.length === 1 ? zit(offen[0].text) + ' ist offen geblieben.' : gross(zahl(offen.length)) + ' Sachen sind offen geblieben.'); r.knopf = 'rest'; }
    s.push(e ? fruehText(e) : text || 'Morgen steht kein Termin im Kalender.'); r.text = s.join(' ') + (gruss ? ' ' + gruss : ''); r.zeilen = z.filter(function (x) { return !/(?:auf dem Plan|von vorher noch offen)\.$/.test(x[1]); }); return r;
  }
  function fruehText(e) { return 'Morgen geht es um ' + uhr(e.start) + ' mit ' + zit(e.titel) + ' los' + (e.start - e.ab > 5 * MIN ? ', fertig machen ab ' + uhr(e.ab) : '') + '.' + (e.frueh ? ' Denk an den Wecker.' : ''); }

  // Lohnt es sich, von selbst etwas zu sagen? → { key, text, knopf } oder null
  function anlass(o) {
    var j = o.jetzt, h = j.getHours(), f, z, e; if (h >= 5 && h < 11) { f = fakten(o, j); z = zeilen(f, j).filter(function (x) { return x[0] !== 'haken'; })[0]; return z && (f.knapp || f.frist.length) ? { key: 'mo:' + f.tag, text: z[1], knopf: f.da.concat(f.frist).length ? 'plan' : '' } : null; }
    if (h >= 20) { f = fakten(o, plus(j, 1)); e = erster(f); z = zeilen(f, j).filter(function (x) { return x[0] !== 'haken'; })[0]; if (f.knapp || f.frist.length) return { key: 'ab:' + f.tag, text: (e && e.frueh ? fruehText(e) + ' ' : 'Für morgen: ') + z[1], knopf: 'morgen' }; return e && e.frueh ? { key: 'ab:' + f.tag, text: fruehText(e), knopf: '' } : null; } return null;
  }
  // Mehrere Sachen mit Uhrzeit sind schon vorbei: ab drei lieber einmal neu sortieren als jede einzeln abfragen (mitdenken.js)
  function verrutscht(aufgaben, j) { if (j.getHours() < 10 || j.getHours() >= 19) return []; var h = tt(j); return (aufgaben || []).filter(function (a) { var p = !a.erledigt && a.plan && String(a.plan).length > 10 && P.lies(a.plan); return p && String(a.plan).slice(0, 10) === h && a.frag !== a.plan && +p.d + ((a.dauer || 30) + 30) * MIN < +j; }); }

  // „Guten Morgen“, „Was ist heute wichtig?“, „Feierabend“, „Wird es morgen stressig?“ → { art, gruss } oder null
  function satz(s) {
    var t = String(s || '').toLowerCase().replace(/[^a-zäöüß0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:hey|hallo|hi|ap|okay|ok|so|und|sag mal|kannst du mir sagen) (?=\S)/, '').replace(/ (?:ap|bitte|alles|denn|eigentlich|so)$/, ''), m; if (!t || t.length > 70) return null;
    if (/^(?:guten morgen|gutn morgen|moin(?: moin)?|morgen ap|guten morgen zusammen)$/.test(t)) return { art: 'heute', gruss: 'Guten Morgen!' };
    if (/^(?:gute nacht|gut nacht|ich gehe? (?:jetzt |dann )?(?:schlafen|ins bett|pennen))$/.test(t)) return { art: 'abend', gruss: 'Schlaf gut!' };
    if (/^(?:feierabend|tagesabschluss|tagesrückblick|rückblick|(?:mach |machen wir )?(?:den )?tagesabschluss|wie war (?:mein|der) tag(?: heute)?|(?:was|wie viel) (?:habe?|hab) ich heute (?:alles |schon )*(?:geschafft|erledigt|gemacht)|den tag abschließen)$/.test(t)) return { art: 'abend' };
    if (/^(?:tagesüberblick|tagesblick|briefing|(?:gib|zeig|mach) mir (?:einen |den |mal )*(?:kurzen )?(?:tages)?(?:überblick|briefing)(?: (?:über|für) (?:heute|den tag|meinen tag))?|mein tag auf einen blick|wie wird (?:mein tag|der tag)(?: heute)?)$/.test(t)) return { art: 'heute' };
    m = /^(?:was ist|was wäre|was wird) (heute|morgen) (?:(?:besonders|am|mir|noch) )*(?:wichtig(?:sten)?|dran|entscheidend)$/.exec(t) || /^was ist (?:das wichtigste|am wichtigsten) (heute|morgen)$/.exec(t) || /^(?:worauf|auf was|woran|an was) (?:muss|soll|sollte) ich (heute|morgen) (?:(?:noch|unbedingt|besonders) )*(?:achten|denken|aufpassen)$/.exec(t) || /^(?:muss|sollte|soll) ich (heute|morgen) (?:noch )?(?:an )?(?:etwas|irgendwas|was)(?: (?:bestimmtes|besonderes|wichtiges))? (?:denken|beachten|vorbereiten)$/.exec(t)
      || /^(?:wird|ist)(?: es| der tag)? (heute|morgen) (?:(?:sehr|so|arg|ziemlich|wieder) )*(?:stressig|voll|eng|knapp|anstrengend|viel|ruhig|entspannt)$/.exec(t) || /^wie (?:wird|voll wird|stressig wird|voll ist|stressig ist)(?: es)? (?:der )?(heute|morgen)$/.exec(t) || /^was (?:muss|soll|sollte|kann) ich (?:noch )?für (morgen) (?:noch )?(?:vorbereiten|machen|tun|bereitlegen)$/.exec(t);
    return m ? { art: m[1] } : null;
  }
  var B = { fakten: fakten, antwort: antwort, anlass: anlass, verrutscht: verrutscht, satz: satz };
  if (knoten) { module.exports = B; return; } wurzel.ApBegleiter = B;

  // ── Anzeige ──
  var G = wurzel.apGespraech; if (!G || !wurzel.apPlan || !wurzel.apMit || !W) return;
  function lage(d) { var j = new Date(), u = wurzel.apGedaechtnis ? apGedaechtnis.umfeld(d.termine, j, 2) : { termine: d.termine }; return { jetzt: j, termine: u.termine, aufgaben: d.aufgaben, gelernt: apPlan.gelernt(), regeln: apMit.zeiten(), schule: wurzel.apSchulPlan ? apSchulPlan() : null }; }
  wurzel.apTagSatz = function (s) { var w = satz(s); return w ? { vorschau: ['uhr', w.art === 'heute' ? 'Ich schaue auf deinen Tag' : 'Ich schaue auf morgen'], holen: function () { return apPlan.holen().then(function (d) { var o = lage(d), r = antwort(o, w.art, w.gruss), t = P.lies(r.tag).d; r.linie = o.termine.filter(function (x) { return !x.ganz && !x.nurErinnern && !x.gemerkt && gleicherTag(x.start, t); }).slice(0, 12).map(function (x) { return [x.id, x.titel, +x.start, +x.ende]; }); return { typ: 'blick', v: r }; }); } } : null; };
  function karte(b, r, alt) {
    var v = r.v, d = P.lies(v.tag).d; G.satz(b, v.text); if (alt === true) return; if (v.linie.length) { var li = apGlas.tageslinie('a-linie'); li.zeige({ tag: d, jetzt: gleicherTag(d, new Date()) ? new Date() : null, termine: v.linie.map(function (x) { return { id: x[0], start: new Date(x[2]), ende: new Date(x[3]), farbe: katFarbe({ titel: x[1] }) }; }) }); b.append(li.e); }
    v.zeilen.forEach(function (z, i) { G.info(b, z[0], z[1], 'blick' + i); }); var k = el('div', 'knoepfe'); if (v.knopf === 'plan') k.append(G.knopf('Plan mir den Tag', function () { haptik(); senden('Plane meinen Tag'); }, 'an')); if (v.knopf === 'rest') k.append(G.knopf('Rest auf morgen', function () { haptik(); senden('Verschieb den Rest auf morgen'); }, 'an')); if (k.firstChild) b.append(k);
  }
  // Auf „Heute“: gerechnet wird nur neu, wenn sich Termine oder Aufgaben geändert haben, und immer mit dem, was schon da ist. Ein Hinweis ist keine eigene Anfrage wert
  var stand = '', fund = null;
  function hinweis(j, m) {
    var h = j.getHours(); if (!(h >= 5 && h < 11 || h >= 20) ) return null; var d = apPlan.stand(); if (!d) return null; var s = tt(j) + (h < 11 ? 'm' : 'a') + HEUTE.termine.map(function (t) { return t.id + t.start; }).join() + apPlan.todos().map(function (x) { return x.id + (x.plan || '') + (x.bis || '') + (x.erledigt ? 1 : 0); }).join();
    if (s !== stand) { stand = s; fund = anlass(lage(d)); } return fund && !(m[fund.key] || {}).aus && (fund.key.indexOf('mo:') === 0) === h < 11 ? fund : null;
  }
  wurzel.apBegleiter = { karte: karte, hinweis: hinweis, verrutscht: verrutscht };
})(typeof window !== 'undefined' ? window : this);
