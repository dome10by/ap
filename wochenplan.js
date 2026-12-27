// AP – Wochenplan: Wie voll wird die Woche, was ist wichtig, und an welchem Tag hätte was Platz? Reine Rechnung ohne Anzeige und Netz (tests/wochenplan.test.js).
// Grundsatz: AP legt nie die ganze Woche voll. Enge Tage bekommen nichts dazu, kein Tag mehr als zwei neue Sachen, die Woche höchstens sieben. Vergeben wird nur der Tag, die Uhrzeit rechnet der Tagesplan an dem Tag selbst aus.
(function (wurzel) {
  'use strict';
  var P = typeof module !== 'undefined' && module.exports ? require('./planer.js') : wurzel.ApPlaner, MIN = 6e4, AB_SCHULE = 15 * 60 + 30;
  var GRENZE = { woche: 7, amTag: 2, ohneFrist: 2, frei: 120, gut: 90, voll: 45 };
  var WT = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  function tag0(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function abstand(a, b) { return Math.round((tag0(b) - tag0(a)) / 864e5); }
  function minuten(l) { return l.reduce(function (n, f) { return n + (f.e - f.a) / MIN; }, 0); }
  var tt = P.tagText;

  // Welche Woche ist gemeint? beginn: 1 Montag, 0 Sonntag, 6 Samstag. „Meine Woche“ am letzten oder vorletzten Tag meint schon die nächste
  function spanne(wann, jetzt, beginn) {
    var h = tag0(jetzt), b = beginn === undefined ? 1 : beginn, schon = (h.getDay() - b + 7) % 7, rest = 7 - schon, naechste = wann === 'naechste' || wann !== 'diese' && rest <= 2;
    return naechste ? { von: plus(h, rest), tage: 7, name: 'Nächste Woche' } : { von: h, tage: rest, name: rest > 2 ? 'Diese Woche' : 'Der Rest der Woche' };
  }

  // Ein Tag: was steht fest, was ist schon geplant, wie viel bleibt? termine kommen mit Weg und Vorbereitung (gedaechtnis.js), Arbeitszeiten sind darin als „gemerkt“ markiert
  function tagBild(d, o) {
    var R = Object.assign({}, P.REGELN, o.regeln), e = plus(d, 1), heute = +d === +tag0(o.jetzt), schule = (o.schule || {})[d.getDay()], frueh = schule && schule.length ? Math.max(AB_SCHULE, R.von) : R.von;
    var ab = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, frueh), bis = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, R.bis), voll = { a: +ab, e: +bis }; if (heute && o.jetzt > ab) ab = o.jetzt > bis ? bis : o.jetzt;
    var am = (o.termine || []).filter(function (t) { return !t.nurErinnern && t.start < e && t.ende > d; }), fest = am.filter(P.belegt).sort(function (a, b) { return a.start - b.start; }), echte = fest.filter(function (t) { return !t.gemerkt; });
    var f = P.fenster(ab, bis, fest, R.luft), ganzer = minuten(P.fenster(new Date(voll.a), bis, fest, R.luft)), tag = tt(d), da = (o.aufgaben || []).filter(function (a) { return !a.erledigt && a.plan && String(a.plan).slice(0, 10) === tag; });
    var geplant = da.reduce(function (n, a) { return n + dauer(a, o).min; }, 0), frei = Math.max(0, minuten(f) - geplant), stoss = null;
    echte.forEach(function (t, i) { var n = echte[i + 1]; if (n && !stoss && n.start < t.ende && t.ende - n.start >= 5 * MIN) stoss = [t.titel, n.titel]; });
    var summe = (bis - voll.a) / MIN, anteil = summe > 0 ? Math.max(0, ganzer - geplant) / summe : 0, zuTun = echte.length + da.length;
    var stufe = !zuTun && !am.length && !fest.length ? 'frei' : zuTun && (anteil < .28 || echte.length > 4) || heute && zuTun > 1 && frei < 45 ? 'eng' : anteil < .5 ? 'voll' : 'gut';
    return { tag: tag, d: d, heute: heute, stufe: stufe, frei: Math.round(frei), termine: echte.length, ganz: am.filter(function (t) { return t.ganz; }).map(function (t) { return t.titel; }), fest: echte.map(function (t) { return { id: t.id, titel: t.titel, start: t.start, ende: t.ende }; }),
      da: da.map(function (a) { return { id: a.id, text: a.text, dauer: dauer(a, o).min, plan: a.plan }; }), stoss: stoss, luecken: f, platz: stufe === 'eng' ? 0 : Math.max(0, Math.min(GRENZE[stufe] - geplant, frei * .6)), neu: 0, feierabend: heute && o.jetzt.getHours() >= 18 };
  }
  function dauer(a, o) { return a.dauer ? { min: a.dauer, sicher: true } : P.schaetze(a.text, o.gelernt); }

  // o: { jetzt, von, tage, name, termine, meide, aufgaben, gelernt, regeln, schule, vor: [{ text, tag, dauer, bis, zu, fuer }], wichtig: fn(titel) → Art oder '' }
  function rechne(o) {
    var tage = [], h = tag0(o.jetzt), i; for (i = 0; i < o.tage; i++) tage.push(tagBild(plus(o.von, i), o)); var von = tage[0].tag, bis = tage[tage.length - 1].tag, liste = [], nicht = [], offen = (o.aufgaben || []).filter(function (a) { return !a.erledigt; });
    function frist(a) { var b = P.lies(a.bis); return b ? tt(b.d) : ''; }
    function geplant(a) { return a.plan ? String(a.plan).slice(0, 10) : ''; }
    function gemieden(t, n) {   // bleibt genug übrig, wenn die freigehaltene Zeit wirklich frei bleibt?
      return !t.luecken.some(function (f) { var z = f.a; (o.meide || []).filter(function (m) { return +m.a < f.e && +m.e > f.a; }).sort(function (a, b) { return a.a - b.a; }).concat([{ a: f.e, e: f.e }]).some(function (m) { if (Math.min(+m.a, f.e) - z >= n * MIN) { z = -1; return true; } z = Math.max(z, +m.e); return false; }); return z === -1; });
    }
    // Der beste Tag: bei einer Frist möglichst mit einem Tag Reserve, sonst der luftigste. muss: darf auch auf einen vollen Tag, wenn sonst keiner bleibt
    function suche(n, ab, spaetestens, muss, wunsch, meiden, eilt) {
      var best = null, preis = Infinity; tage.forEach(function (t, i) {
        if (t.tag < ab || spaetestens && t.tag > spaetestens || t.tag === meiden || t.neu >= GRENZE.amTag || t.feierabend && !(muss && spaetestens === t.tag)) return; var passt = t.platz >= n && !gemieden(t, n); if (!passt && !(muss && t.stufe !== 'eng' && t.frei >= n + 30)) return;
        var k = (passt ? 0 : 6) + t.neu * 1.6 + (t.stufe === 'voll' ? 1.5 : 0) + (t.d.getDay() === 0 ? 1.5 : 0) + i * (eilt ? 1.5 : .35) + (wunsch ? Math.abs(abstand(P.lies(wunsch).d, t.d)) * 1.2 : 0) + (spaetestens === t.tag && t.tag !== ab ? 2 : 0) - Math.min(t.frei, 480) / 480; if (k < preis) { preis = k; best = t; }
      }); return best;
    }
    function lege(x, t) { t.neu++; t.platz -= x.dauer; t.frei -= x.dauer; var f = t.luecken.filter(function (f) { return f.e - f.a >= x.dauer * MIN; })[0]; x.tag = t.tag; if (f) { x.etwa = f.a; f.a += (x.dauer + 5) * MIN; } liste.push(x); }
    function voll() { return liste.length >= GRENZE.woche; }

    // 1. Vorbereitungen und Lernzeit. Fällt eine auf einen engen Tag, rückt sie nach vorne
    (o.vor || []).filter(function (v) { return v.tag <= bis; }).forEach(function (v) {
      if (voll()) return; var spaet = v.fuer && v.fuer < bis ? v.fuer : bis, t = suche(v.dauer, von, spaet, false, v.tag < von ? von : v.tag); if (!t) return; lege({ text: v.text, dauer: v.dauer, sicher: true, bis: v.bis, zu: v.zu, neu: true, grund: v.grund || '' }, t);
    });
    // 2. Fristen in dieser Woche und kurz danach, für die noch kein Tag feststeht
    var puffer = tt(plus(P.lies(bis).d, 2)); offen.filter(function (a) { var f = frist(a), p = geplant(a); return f && f <= puffer && (!p || p < tt(h) || p > f); }).sort(function (a, b) { return frist(a) < frist(b) ? -1 : 1; }).forEach(function (a) {
      if (voll()) return; var n = dauer(a, o), f = frist(a), rueck = f < von, t = suche(n.min, von, rueck ? null : f > bis ? bis : f, true, '', '', rueck); if (t) lege({ id: a.id, text: a.text, dauer: n.min, sicher: n.sicher, war: a.plan || null, grund: rueck ? 'Frist ist schon vorbei' : 'Frist am ' + wort(P.lies(f).d) }, t); else nicht.push({ id: a.id, text: a.text, dauer: n.min, frist: f });
    });
    // 3. Von engen Tagen weg, was warten oder früher sein kann. Uhrzeiten hast du selbst gesetzt oder schon bestätigt, die bleiben
    tage.filter(function (t) { return t.stufe === 'eng'; }).forEach(function (t) { t.da.slice().sort(function (a, b) { return b.dauer - a.dauer; }).forEach(function (x) {
      var a = offen.filter(function (y) { return y.id === x.id; })[0]; if (!a || voll() || String(x.plan).length > 10 || frist(a) === t.tag) return; var z = suche(x.dauer, von, frist(a) && frist(a) < bis ? frist(a) : null, false, t.tag, t.tag); if (z) lege({ id: x.id, text: x.text, dauer: x.dauer, sicher: true, war: a.plan, grund: wort(t.d) + ' wird es eng' }, z);
    }); });
    // 4. Wichtiges ohne Tag, dann Liegengebliebenes, zuletzt höchstens zwei Sachen ohne jede Angabe
    function rest(l, grund, hoechstens) { l.forEach(function (a) { if (voll() || hoechstens-- <= 0) return; var n = dauer(a, o), t = suche(n.min, von, null, false); if (t) lege({ id: a.id, text: a.text, dauer: n.min, sicher: n.sicher, war: a.plan || null, grund: grund }, t); }); }
    function frei_(a) { return !frist(a) && !liste.some(function (x) { return x.id === a.id; }); }
    rest(offen.filter(function (a) { return a.wichtig && !a.plan && frei_(a); }), 'Ist dir wichtig', 4); rest(offen.filter(function (a) { return a.plan && geplant(a) < tt(h) && frei_(a); }), 'Ist liegen geblieben', 3);
    rest(offen.filter(function (a) { return !a.wichtig && !a.plan && !a.zu && frei_(a); }), 'Hier wäre Platz', liste.length > 3 ? 0 : GRENZE.ohneFrist);
    liste.sort(function (a, b) { return a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : (a.etwa || 0) - (b.etwa || 0); });

    var wichtig = []; (o.termine || []).filter(function (t) { return !t.nurErinnern && !t.gemerkt && t.start >= o.von && t.start < plus(o.von, o.tage) && t.start >= h; }).sort(function (a, b) { return a.start - b.start; }).forEach(function (t) { var art = o.wichtig ? o.wichtig(t.titel) : ''; if (/^(?:pruefung|bewerbung|gespraech|vortrag|umzug|reise|feier|geburtstag|abgabe)$/.test(art) && !wichtig.some(function (w) { return w.titel === t.titel; })) wichtig.push({ titel: t.titel, tag: tt(t.start), art: art }); });
    wichtig.sort(function (a, b) { return rang(a.art) - rang(b.art) || (a.tag < b.tag ? -1 : 1); }); function rang(a) { return ['pruefung', 'gespraech', 'bewerbung', 'vortrag', 'abgabe', 'umzug', 'reise', 'feier', 'geburtstag'].indexOf(a); }
    var r = { name: o.name || 'Diese Woche', von: von, bis: bis, tage: tage, liste: liste, wichtig: wichtig.slice(0, 2), eng: tage.filter(function (t) { return t.stufe === 'eng'; }).map(function (t) { return t.tag; }), nicht: nicht.slice(0, 2), stoss: tage.filter(function (t) { return t.stoss; }).map(function (t) { return { tag: t.tag, a: t.stoss[0], b: t.stoss[1] }; })[0] || null };
    r.ruhig = tage.filter(function (t) { return t.stufe === 'frei' && !t.neu && !t.heute; }).map(function (t) { return t.tag; }); r.text = text(r, o.jetzt); return r;
  }
  function wort(d) { return WT[d.getDay()]; }
  function amTag(t, jetzt) { var d = P.lies(t).d, n = abstand(jetzt, d); return n === 0 ? 'heute' : n === 1 ? 'morgen' : 'am ' + wort(d); }
  function reihe(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]; }
  function zitat(t) { return '„' + t + '“'; }
  // Höchstens drei kurze Sätze: wie wird es, was ist wichtig, was schlage ich vor
  function text(r, jetzt) {
    var leer = r.tage.every(function (t) { return t.stufe === 'frei'; }), viele = r.tage.filter(function (t) { return t.stufe === 'voll' || t.stufe === 'eng'; }).length, s = [], n = r.eng.length;
    s.push(n > 3 ? r.name + ' ist ziemlich voll.' : n ? r.name + ' wird es ' + reihe(r.eng.map(function (t) { return amTag(t, jetzt); })).replace(/ und am /g, ' und ').replace(/, am /g, ', ') + ' eng.' : leer ? r.name + ' ist noch alles offen.' : viele > 3 ? r.name + ' ist gut gefüllt, aber machbar.' : r.name + ' sieht entspannt aus.');
    if (r.wichtig.length) s.push(gross(amTag(r.wichtig[0].tag, jetzt)) + ' steht ' + zitat(r.wichtig[0].titel) + ' an' + (r.wichtig[1] ? ', ' + amTag(r.wichtig[1].tag, jetzt) + ' ' + zitat(r.wichtig[1].titel) : '') + '.');
    if (r.liste.length) s.push('Ich würde dir das so einplanen:'); return s.join(' ');
  }
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  // „Plane meine Woche“, „Wie wird nächste Woche?“, „Was kommt nächste Woche auf mich zu?“ → { wann } oder null. „Was steht diese Woche an?“ bleibt die Terminliste
  function satz(s) {
    var t = String(s || '').toLowerCase().replace(/[„“"!?.…,]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').replace(/^ ?(?:(?:hey|hallo|hi|ap|bitte|kannst du|könntest du|und|okay|ok|hilf mir(?: bitte)?(?: (?:bei|mit))?|ich (?:will|möchte|muss)) )+/, '').trim(), W = '(?:(?:meine|die|unsere|eine) )?(?:(diese|dieser|nächste|nächster|kommende|kommender|meine|die|der|neue) )?(?:ganze )?woche'; if (t.length < 5 || t.length > 90 || /\d/.test(t)) return null;
    var m = new RegExp('^(?:plan(?:e|en|st)?|organisier(?:e|en)?|strukturier(?:e|en)?|sortier(?:e|en)?|ordne)(?: (?:mir|mal|bitte|für mich|mit mir))* ' + W + '(?: (?:planen|bitte|mal|für mich|organisieren|durch))*$').exec(t) || new RegExp('^' + W + ' (?:planen|organisieren|durchplanen|strukturieren)(?: bitte)?$').exec(t)
      || new RegExp('^wie (?:voll |stressig |anstrengend |eng |schlimm )?(?:wird|ist)(?: (?:es|denn|mein kalender|bei mir))* ' + W + '(?: (?:so|denn|bei mir|werden))*$').exec(t) || new RegExp('^(?:wird|ist) ' + W + ' (?:sehr |so |arg |ziemlich )*(?:voll|stressig|anstrengend|eng|schlimm|ruhig|entspannt|viel)$').exec(t)
      || new RegExp('^was (?:erwartet mich ' + W + '|kommt ' + W + '(?: (?:alles|so|noch))* auf mich zu)$').exec(t) || new RegExp('^(?:gib mir |zeig mir |mach mir )?(?:einen |den |meinen )?(?:wochenplan|wochenblick|wochenüberblick|wochenvorschau|wochenübersicht|überblick (?:über|für) ' + W + ')(?: (?:für (?:die |)(nächste|diese|kommende) woche|bitte|machen))*$').exec(t) || /^(?:wochenplanung|wochenplan|wochenblick)$/.exec(t);
    return m ? { wann: /nächste|kommende|neue/.test(t) ? 'naechste' : /diese/.test(t) ? 'diese' : 'auto' } : null;
  }
  // Lohnt sich abends vor der neuen Woche ein Hinweis? Nur am letzten Tag ab 17 Uhr, und nur, wenn es wirklich etwas zu sagen gibt
  function anlass(jetzt, beginn) { var s = spanne('diese', jetzt, beginn); return s.tage === 1 && jetzt.getHours() >= 17 && jetzt.getHours() < 22 ? tt(plus(jetzt, 1)) : ''; }
  function lohnt(r) { return r.eng.length > 0 || r.liste.length > 1 || r.wichtig.length > 0 || !!r.stoss; }

  var W = { GRENZE: GRENZE, spanne: spanne, rechne: rechne, tagBild: tagBild, satz: satz, anlass: anlass, lohnt: lohnt, amTag: amTag };
  if (typeof module !== 'undefined' && module.exports) module.exports = W; else wurzel.ApWochenplan = W;
})(typeof window !== 'undefined' ? window : this);
