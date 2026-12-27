// AP – Planer: rechnet aus, wann welche Aufgabe in den Tag passt, und erkennt Sätze wie „Ich hab verschlafen“.
// Nur Rechnen: keine Seite, kein Netz, kein Speicher. planen.js verbindet das mit der App, tests/planer.test.js prüft es mit Zufallstagen.
// Zugesagt ist: nie über einem Termin, nie vor jetzt, nie nach Tagesende, nie zwei Aufgaben zugleich, und jede Aufgabe steht genau einmal in der Antwort.
(function (wurzel) {
  'use strict';
  var MIN = 6e4;
  // Alles, was sich einstellen lässt. Minuten, Uhrzeiten als Minuten seit Mitternacht
  var REGELN = { von: 8 * 60, bis: 21 * 60, luft: 10, zwischen: 5, pauseNach: 90, pause: 15, anteil: .7, hoechstens: 6 };

  // ── Zeit ── örtlich und als Text: „2026-12-25“ oder „2026-12-25T17:20“. So wandert ein Plan bei der Zeitumstellung nicht
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  function tagText(d) { return d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()); }
  function zeitText(d) { return tagText(d) + 'T' + zz(d.getHours()) + ':' + zz(d.getMinutes()); }
  function lies(t) {   // → { d, uhr } oder null. Nur echte Tage: „2026-02-31“ gibt es nicht
    var m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?$/.exec(t || ''); if (!m) return null;
    var d = new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)); return d.getDate() === +m[3] && d.getMonth() === m[2] - 1 && (m[4] === undefined || +m[4] < 24 && +m[5] < 60) ? { d: d, uhr: m[4] !== undefined } : null;
  }
  function tag0(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function plusTage(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function um(tag, minuten) { return new Date(tag.getFullYear(), tag.getMonth(), tag.getDate(), 0, minuten); }
  function rund(d, auf) { var s = (auf || 5) * MIN; return new Date(Math.ceil(d / s) * s); }
  function plus(d, min) { return new Date(+d + min * MIN); }
  function minuten(a, b) { return Math.round((b - a) / MIN); }

  // ── Wie lange dauert das? ── Nur ein Anhaltspunkt, und als solcher gekennzeichnet. Der erste Treffer zählt, darum steht Genaues vor Allgemeinem
  var DAUER = [
    [/müll|tonne|tablette|gelber sack|lüften|aufladen/, 5],
    [/steuer|bewerbung|umzug|entrümpel|ausmisten|renovier|streichen|hausarbeit|referat|präsentation/, 90],
    [/lern|übe[nr]?\b|vokabel|prüfung|klausur|hausaufgabe|training|sport|joggen|fitness|schwimm|wander/, 60],
    [/großeinkauf|wocheneinkauf|einkauf|supermarkt|putz|kochen|backen|rasen|garten|auto wasch|werkstatt|friseur|arzt/, 45],
    [/aufräum|saugen|wischen|bügel|fahrrad|reparier|koffer|packen|vorbereit|recherch|lesen|schreib|brief|paket|post\b|apotheke|bank\b|abholen|besorg|bring/, 30],
    [/wäsche|spülmaschine|geschirr|bad\b|blumen|gieß|hund|gassi|formular|antrag|kündig|buchen|bestell|überweis/, 20],
    [/anruf|telefon|mail|nachricht|antwort|termin (?:machen|ausmachen|vereinbaren)|fragen|melden|zahlen|rechnung/, 10]
  ];
  function schaetze(text, gelernt) {
    var t = String(text || '').toLowerCase(), m = /(\d{1,3})\s*(?:min\b|minuten?\b)/.exec(t) || (/(\d(?:[.,]\d)?)\s*(?:std\b|stunden?\b|h\b)/.exec(t)), n, i;
    if (m) { n = Math.round(parseFloat(m[1].replace(',', '.')) * (/min/.test(m[0]) ? 1 : 60)); if (n >= 5 && n <= 600) return { min: n, sicher: true }; }   // steht im Text, also hast du es gesagt
    var g = gelernt && gelernt[schluessel(t)]; if (g) return { min: g.min || g, sicher: !!g.min };   // { min } hast du selbst gesagt, eine bloße Zahl ist geschätzt
    // allg: für alles Gleichartige gesagt („Für Hausaufgaben brauche ich eine Stunde“). Der genaueste Name zählt
    n = Object.keys(gelernt || {}).filter(function (k) { return gelernt[k] && gelernt[k].allg && (' ' + schluessel(t) + ' ').indexOf(' ' + k + ' ') >= 0; }).sort(function (a, b) { return b.length - a.length; })[0]; if (n) return { min: gelernt[n].min, sicher: true };
    for (i = 0; i < DAUER.length; i++) if (DAUER[i][0].test(t)) return { min: DAUER[i][1], sicher: false };
    return { min: 30, sicher: false };
  }
  // Unter welchem Namen sich AP eine Dauer merkt: „Rasen mähen!“ und „rasen mähen“ sind dasselbe
  function schluessel(t) { return String(t || '').toLowerCase().replace(/[^a-zäöüß0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); }
  function kennt(w) { return DAUER.some(function (d) { return d[0].test(w); }) || /^(?:bericht|projekt|protokoll|meeting|korrektur)/.test(w); }   // ein allgemeines Wort und kein Name (merken.js)
  function schwer(text) { return /lern|steuer|bewerbung|schreib|referat|präsentation|hausarbeit|klausur|prüfung|putz|training|sport|rasen|garten|aufräum|umzug|streichen/i.test(text); }

  // ── Freie Fenster ── der Tag ohne Termine, davor und danach etwas Luft zum Umschalten und Hinkommen
  // Ein Termin kann mehr brauchen: vor = Minuten zum Fertigmachen und Hinkommen, nach = Minuten für den Heimweg. Beides kommt vom Nutzer (merken.js), nie geschätzt
  function vor(t, luft) { return Math.max(t.vor || 0, luft); }
  function nach(t, luft) { return Math.max(t.nach || 0, luft); }
  function los(t) { return t.vor ? zeitText(plus(t.start, -t.vor)) : undefined; }   // wann du dafür anfangen musst
  function fenster(ab, bis, termine, luft) {
    var l = [], z = +ab;
    termine.map(function (t) { return { a: +t.start - vor(t, luft) * MIN, e: +t.ende + nach(t, luft) * MIN }; }).filter(function (b) { return b.e > ab && b.a < bis; }).sort(function (x, y) { return x.a - y.a; })
      .forEach(function (b) { if (b.a > z) l.push({ a: z, e: Math.min(b.a, +bis) }); z = Math.max(z, b.e); });
    if (z < bis) l.push({ a: z, e: +bis });
    return l.map(function (f) { return { a: +rund(new Date(f.a)), e: f.e }; }).filter(function (f) { return f.e - f.a >= 5 * MIN; });
  }
  function belegt(t) { return !t.ganz && !t.nurErinnern && t.ende > t.start; }

  // ── Was zuerst? ──
  function gewicht(a, heute, i) {
    var p = 0, bis = lies(a.bis), tage = bis ? Math.round((tag0(bis.d) - heute) / 864e5) : 99, plan = lies(a.plan);
    if (tage <= 0) p += 1000 + (bis.uhr && !tage ? 200 : 0); else if (tage === 1) p += 400; else if (tage <= 3) p += 200; else if (tage <= 7) p += 100;
    if (a.wichtig) p += 350; if (plan && tag0(plan.d) <= heute) p += 150; if (a.zu) p += 60;
    return p - Math.min(i, 99) / 10;   // sonst gilt die Reihenfolge der Liste
  }
  function muss(a, heute) { var b = lies(a.bis); return !!a.wichtig || !!b && tag0(b.d) <= heute; }

  // d = { jetzt, ab, bis, termine: [{ id, titel, start, ende, ganz, nurErinnern }], aufgaben: [{ id, text, dauer, bis, plan, wichtig, zu, erledigt }],
  //       art: 'normal' | 'ruhig' | 'neu', regeln, gelernt, morgen: [Termine], weg: { id: 1 } heute nicht, dazu: { id: 1 } doch heute, fest: { id: 'JJJJ-MM-TTTHH:MM' } }
  // ruhig: nur was heute sein muss. neu: alles neu verteilen, statt Passendes liegen zu lassen
  function plane(d) {
    var R = Object.assign({}, REGELN, d.regeln), jetzt = d.jetzt, heute = tag0(jetzt), ab = rund(new Date(Math.max(+jetzt, +(d.ab || jetzt), +um(heute, R.von)))), ende = um(heute, R.bis); if (d.bis && d.bis < ende) ende = d.bis;
    var ruhig = d.art === 'ruhig', termine = (d.termine || []).filter(function (t) { return belegt(t) && t.start < plusTage(heute, 1) && t.ende > heute; }), frei = fenster(ab, ende, termine, R.luft), summe = frei.reduce(function (n, f) { return n + (f.e - f.a) / MIN; }, 0);
    var l = (d.aufgaben || []).filter(function (a) { return !a.erledigt; }).map(function (a, i) {
      var s = a.dauer ? { min: a.dauer, sicher: true } : schaetze(a.text, d.gelernt), p = lies(a.plan), m = muss(a, heute) || !!d.dazu && !!d.dazu[a.id];
      return { a: a, id: a.id, text: a.text, min: Math.max(5, Math.min(600, s.min)), sicher: s.sicher, p: gewicht(a, heute, i) + (d.vorrang && d.vorrang(a.text) ? 80 : 0), muss: m, war: p && p.uhr ? p.d : null, heute: !!p && tag0(p.d) <= heute, spaeter: !!p && tag0(p.d) > heute, frist: lies(a.bis) };
    });
    var plan = [], morgen = [], nicht = [], bleibt = [], mehr = 0, kandidaten = l.filter(function (x) {
      if (d.weg && d.weg[x.id]) { (frist(x) ? nicht : morgen).push({ x: x, grund: frist(x) ? 'Die Frist ist heute' : 'Von dir auf morgen gelegt' }); return false; }
      if (x.spaeter && !x.muss) return false;   // für einen anderen Tag gedacht
      if (ruhig && !x.muss && !(d.fest && d.fest[x.id])) { if (x.heute) morgen.push({ x: x, grund: 'Kann warten' }); else mehr++; return false; }
      return true;
    }).sort(function (x, y) { return y.p - x.p; });
    function frist(x) { return !!x.frist && tag0(x.frist.d) <= heute; }
    function endeVon(x) { return x.frist && x.frist.uhr && tag0(x.frist.d) <= heute ? Math.max(+x.frist.d, 0) : Infinity; }
    // Ohne Dringendes und Geplantes genügt eine Handvoll. Der Rest bleibt einfach auf der Liste, statt den Tag zuzustellen
    var pflicht = kandidaten.filter(function (x) { return x.muss || x.heute; }), kuer = kandidaten.filter(function (x) { return !x.muss && !x.heute; }), platzKuer = Math.max(0, R.hoechstens - pflicht.length); if (d.nurGeplantes && pflicht.length) platzKuer = 0;
    mehr += Math.max(0, kuer.length - platzKuer); kuer = kuer.slice(0, platzKuer);
    // Von Hand Gesetztes und Passendes liegt schon. In der Pause zwischendurch darf nichts stehen
    var liegt = [];
    function passt(a, e, hand) { return a >= ab && e <= ende && !termine.some(function (t) { return a < +t.ende + (hand ? 0 : t.nach || 0) * MIN && e > +t.start - (hand ? 0 : t.vor || 0) * MIN; }) && !liegt.some(function (y) { return a < y.e && e > y.a; }); }
    pflicht.concat(kuer).forEach(function (x) {
      var f = d.fest && lies(d.fest[x.id]), s = f && f.uhr ? +f.d : d.art !== 'neu' && x.war ? +x.war : 0; if (!s) return; var e = s + x.min * MIN;
      if (passt(s, e, !!f) && e <= endeVon(x)) { liegt.push({ x: x, a: s, e: e, hand: !!f }); x.da = true; }
    });
    var offen = pflicht.concat(kuer).filter(function (x) { return !x.da; }).sort(function (x, y) { return y.p - x.p; }), lauf, meide = d.meide || [];
    function gemieden(a, e) { return meide.some(function (m) { return a < +m.e && e > +m.a; }); }   // Zeit, die du dir frei hältst. Nur Dringendes darf hinein
    // Was zu einer Tageszeit besser geht, bekommt dort zuerst einen Platz. Ist da keiner, wird es ganz normal verteilt
    if (d.wunsch) offen = offen.filter(function (x) {
      var w = d.wunsch(x.text), s = w && +rund(new Date(Math.max(+ab, +um(heute, w.von)))), z = w && Math.min(+ende, +um(heute, w.bis), endeVon(x)), n = x.min * MIN, luft = R.zwischen * MIN;
      if (!w || !x.muss && liegt.reduce(function (n, y) { return n + (y.x.muss ? 0 : y.x.min); }, 0) + x.min > summe * R.anteil) return true;
      for (; s + n <= z; s += 5 * MIN) if (frei.some(function (f) { return s >= f.a && s + n <= f.e; }) && !liegt.some(function (y) { return s < y.e + luft && s + n > y.a - luft; }) && (x.muss || !gemieden(s, s + n))) { liegt.push({ x: x, a: s, e: s + n, wunsch: w.wort }); return false; } return true;
    });
    do { lauf = verteile(); } while (lauf.fehlt && weiche());
    // Findet Dringendes keinen Platz, räumt das Unwichtigste seinen
    function weiche() { var w = liegt.filter(function (y) { return !y.hand && !y.x.muss; }).sort(function (a, b) { return a.x.p - b.x.p; })[0]; if (!w) return false; liegt.splice(liegt.indexOf(w), 1); offen.push(w.x); offen.sort(function (x, y) { return y.p - x.p; }); return true; }
    function verteile() {
      var neu = [], rest = offen.slice(), fr = fenster(ab, ende, termine, R.luft), luecken = [], freiwillig = liegt.filter(function (y) { return !y.x.muss; }).reduce(function (n, y) { return n + y.x.min; }, 0);
      fr.forEach(function (f) { var z = f.a; liegt.filter(function (y) { return y.a < f.e && y.e > f.a; }).sort(function (a, b) { return a.a - b.a; }).forEach(function (y) { if (y.a - R.zwischen * MIN > z) luecken.push({ a: z, e: y.a - R.zwischen * MIN }); z = Math.max(z, +rund(new Date(y.e + R.zwischen * MIN))); }); if (z < f.e) luecken.push({ a: z, e: f.e }); });
      luecken.forEach(function (f) {
        var z = f.a, am = 0, i, x, e;   // am: Minuten Arbeit am Stück
        while (rest.length) {
          if (am >= R.pauseNach) { z = +rund(new Date(z + R.pause * MIN)); am = 0; }
          for (i = 0; i < rest.length; i++) { x = rest[i]; e = z + x.min * MIN; if (e <= f.e && e <= endeVon(x) && (x.muss || !gemieden(z, e)) && (x.muss || freiwillig + x.min <= summe * R.anteil)) break; }
          if (i === rest.length) { var nach = meide.filter(function (m) { return +m.e > z && +m.e < f.e; }).sort(function (a, b) { return a.e - b.e; })[0]; if (!nach) break; z = +rund(new Date(+nach.e)); am = 0; continue; }   // hinter der freigehaltenen Zeit geht es weiter
          rest.splice(i, 1); neu.push({ x: x, a: z, e: e }); am += x.min; if (!x.muss) freiwillig += x.min; z = +rund(new Date(e + R.zwischen * MIN));
        }
      });
      return { neu: neu, rest: rest, fehlt: rest.some(function (x) { return x.muss; }) };
    }
    liegt.concat(lauf.neu).sort(function (a, b) { return a.a - b.a; }).forEach(function (y) {
      var x = y.x, gleich = x.war && +x.war === y.a, art = gleich ? 'bleibt' : x.war && tag0(x.war) >= heute ? 'verschoben' : 'neu'; if (gleich) bleibt.push(x);
      plan.push({ id: x.id, text: x.text, dauer: x.min, sicher: x.sicher, start: zeitText(new Date(y.a)), ende: zeitText(new Date(y.e)), war: x.a.plan || null, art: art, muss: x.muss, hand: !!y.hand, grund: y.wunsch && !frist(x) ? 'Das geht bei dir ' + y.wunsch + ' am besten' : warum(x, art) });
    });
    lauf.rest.forEach(function (x) { if (x.muss && frist(x)) nicht.push({ x: x, grund: endeVon(x) < Infinity && endeVon(x) - ab < x.min * MIN ? 'Die Frist um ' + uhr(x.frist.d) + ' ist nicht mehr zu schaffen' : x.min > groesstes() ? 'Braucht ' + spanne(x.min) + ' am Stück, frei ' + (groesstes() ? 'sind höchstens ' + spanne(groesstes()) : 'ist nichts mehr') : 'Passt neben dem anderen Dringenden nicht mehr' });
      else if (x.muss || x.heute) morgen.push({ x: x, grund: x.min > groesstes() ? 'Heute ist keine Lücke groß genug' : 'Heute wird es zu voll' }); else mehr++; });
    function groesstes() { return frei.reduce(function (n, f) { return Math.max(n, Math.floor((f.e - f.a) / MIN)); }, 0); }
    function warum(x, art) {
      if (d.fest && d.fest[x.id]) return 'Von dir gesetzt'; if (art === 'bleibt') return 'Passt weiterhin'; if (frist(x)) return x.frist.uhr ? 'Frist um ' + uhr(x.frist.d) : tag0(x.frist.d) < heute ? 'Frist ist schon vorbei' : 'Muss heute fertig werden';
      if (x.a.wichtig) return 'Ist dir wichtig'; if (art !== 'verschoben' && !x.frist && d.vorrang && d.vorrang(x.text)) return 'Geht bei dir vor'; if (x.frist) return 'Frist ' + wannTag(x.frist.d, heute); if (art === 'verschoben') return 'Nächste freie Lücke'; return x.heute ? 'War für heute gedacht' : 'Passt in die freie Zeit';
    }
    function kurz(y) { return { id: y.x.id, text: y.x.text, dauer: y.x.min, sicher: y.x.sicher, war: y.x.a.plan || null, grund: y.grund }; }
    var benutzt = plan.reduce(function (n, p) { return n + p.dauer; }, 0), kommt = termine.filter(function (t) { return t.ende > jetzt; });
    return { art: d.art || 'normal', am: zeitText(jetzt), ab: zeitText(ab), bis: zeitText(ende), plan: plan, morgen: morgen.map(kurz), nicht: nicht.map(kurz), mehr: mehr, frei: Math.max(0, Math.round(summe - benutzt)),
      // Termine rührt AP nicht an. Läuft gerade einer oder beginnt er, bevor du loslegen kannst, sagt AP das dazu
      fest: kommt.map(function (t) { return { id: t.id, titel: t.titel, start: zeitText(t.start), ende: zeitText(t.ende), los: los(t), knapp: t.start < ab && t.ende > jetzt }; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; }) };
  }
  function uhr(d) { return zz(d.getHours()) + ':' + zz(d.getMinutes()); }
  function spanne(min) { var s = Math.floor(min / 60), r = min % 60; return !s ? min + ' Min.' : s + ' Std.' + (r ? ' ' + r + ' Min.' : ''); }
  function wannTag(d, heute) { var n = Math.round((tag0(d) - heute) / 864e5); return n === 0 ? 'heute' : n === 1 ? 'morgen' : n > 1 && n < 7 ? 'am ' + ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][d.getDay()] : 'am ' + d.getDate() + '.' + (d.getMonth() + 1) + '.'; }

  // Verschiedene Pläne für denselben Tag. Gleiches wird nicht zweimal angeboten
  function varianten(d) {
    var da = {}, aus = [];
    (d.art === 'ruhig' ? ['ruhig', 'normal', 'neu'] : ['normal', 'neu', 'ruhig']).forEach(function (art) { var p = plane(Object.assign({}, d, { art: art })), k = JSON.stringify([p.plan.map(function (x) { return [x.id, x.start]; }), p.morgen.map(function (x) { return x.id; }).sort()]); if (!da[k]) { da[k] = 1; aus.push(p); } });
    return aus;
  }

  // ── Was schaffe ich jetzt noch? ── vorschlaege passen zusammen in die Zeit. statt sind Alternativen, die nur für sich allein passen, gross ist das Wichtigste, wofür es nicht reicht
  function jetztNoch(d) {
    var R = Object.assign({}, REGELN, d.regeln), jetzt = d.jetzt, heute = tag0(jetzt), termine = (d.termine || []).filter(belegt), laeuft = termine.filter(function (t) { return t.start <= jetzt && t.ende > jetzt; })[0];
    // Der nächste Termin ist der, für den du zuerst losmusst, nicht der mit der frühesten Uhrzeit
    var naechster = termine.filter(function (t) { return t.start > jetzt; }).sort(function (a, b) { return (a.start - vor(a, R.luft) * MIN) - (b.start - vor(b, R.luft) * MIN); })[0];
    var bisDahin = naechster ? minuten(jetzt, naechster.start) - vor(naechster, R.luft) : Infinity, frei = Math.max(0, Math.min(d.min || Infinity, bisDahin, minuten(jetzt, um(heute, 24 * 60)))), zeigen = !laeuft && frei >= 5;
    var l = (d.aufgaben || []).filter(function (a) { return !a.erledigt; }).map(function (a, i) { var s = a.dauer ? { min: a.dauer, sicher: true } : schaetze(a.text, d.gelernt); return { id: a.id, text: a.text, dauer: s.min, sicher: s.sicher, p: gewicht(a, heute, i) + (d.vorrang && d.vorrang(a.text) ? 80 : 0) + (d.leicht && schwer(a.text) ? -500 : 0), muss: muss(a, heute), bis: lies(a.bis) }; }).sort(function (a, b) { return b.p - a.p; });
    var passt = l.filter(function (x) { return x.dauer <= frei; }), gross = l.filter(function (x) { return x.dauer > frei; }), aus = [], rest = frei;
    passt.forEach(function (x) { if (aus.length < 3 && x.dauer <= rest) { aus.push(x); rest -= x.dauer + R.zwischen; } });   // erst das Wichtigste, danach, was in die übrige Zeit passt
    var statt = passt.filter(function (x) { return aus.indexOf(x) < 0; }).slice(0, 2);
    function zeile(x) { return { id: x.id, text: x.text, dauer: x.dauer, sicher: x.sicher, muss: x.muss, grund: x.muss ? x.bis && tag0(x.bis.d) <= heute ? 'Muss heute fertig werden' : 'Ist dir wichtig' : x.bis ? 'Frist ' + wannTag(x.bis.d, heute) : x.dauer <= 10 ? 'Schnell erledigt' : '' }; }
    return { frei: frei, gewuenscht: d.min || null, laeuft: laeuft ? { titel: laeuft.titel, ende: zeitText(laeuft.ende) } : null, danach: naechster ? { titel: naechster.titel, start: zeitText(naechster.start), vor: naechster.vor || 0, los: los(naechster) } : null,
      pause: !aus.length || frei < 5, offen: l.length, zuGross: gross.length, zusammen: zeigen && aus.length ? frei - rest - R.zwischen : 0, vorschlaege: zeigen ? aus.map(zeile) : [], statt: zeigen ? statt.map(zeile) : [], gross: zeigen ? gross.slice(0, 1).map(zeile) : [] };
  }

  // ── Sätze ── → { was: 'plan' | 'jetzt', art, ab: Date, bis: Date, min, anlass } oder null. Nur was klar gemeint ist, alles andere bleibt bei verstehen.js
  var ZAHL = { ein: 1, eine: 1, einer: 1, einem: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, fünfzehn: 15, zwanzig: 20, dreißig: 30, vierzig: 40, fünfundvierzig: 45, fünfzig: 50, sechzig: 60 };
  var ZW = '(?:\\d{1,3}(?:[.,]\\d)?|' + Object.keys(ZAHL).sort(function (a, b) { return b.length - a.length; }).join('|') + ')';
  var SPANNE = '(?:(?:eine?r?\\s+)?(?:halbe[nr]?|dreiviertel)\\s*stunde|(?:eine?r?\\s+)?viertelstunde|anderthalb\\s+stunden|' + ZW + '\\s*(?:min(?:uten?)?|std|stunden?|h)\\b\\.?(?:\\s+und\\s+' + ZW + '\\s*min(?:uten?)?)?)', UHR = '(\\d{1,2})(?:[:.](\\d\\d))?(?:\\s*uhr(?:\\s+(\\d\\d))?)?';
  function zahl(w) { return ZAHL[w] || parseFloat(String(w).replace(',', '.')) || 0; }
  function inMinuten(t) {
    t = String(t).toLowerCase(); if (/dreiviertel/.test(t)) return 45; if (/viertelstunde/.test(t)) return 15; if (/halbe/.test(t)) return 30; if (/anderthalb/.test(t)) return 90;
    var n = 0; t.replace(new RegExp('(' + ZW + ')\\s*(min|std|stunde|h)', 'g'), function (_, z, e) { n += zahl(z) * (e === 'min' ? 1 : 60); }); return Math.round(n);
  }
  function re(q) { return new RegExp(q, 'i'); }
  var ICH = '(?:(?:oh |ach |mist |hey |hi |ap |also |sorry |hilfe )*(?:ich |und ich )?)', HEUTE = '(?:heute |heut |gerade |grad |leider |total |voll |mal |schon |wieder |jetzt |echt |so |ziemlich |einfach |etwas |ein bisschen |richtig )*';
  function uhrIn(m, i, jetzt) {   // „um 6“ am Nachmittag heißt 18 Uhr
    var h = +m[i], n = +(m[i + 1] || m[i + 2] || 0); if (h > 24 || n > 59) return null; if (h < 12 && h <= jetzt.getHours() && h + 12 > jetzt.getHours()) h += 12; var d = um(tag0(jetzt), h * 60 + n); return d > jetzt ? d : null;
  }
  function satz(s, jetzt) {
    var t = String(s || '').toLowerCase().replace(/[„“"!?.…]+(?=\s|$)/g, ' ').replace(/,/g, ' ').replace(/\bhab'?\b/g, 'habe').replace(/\bbin's\b/g, 'bin').replace(/\s+/g, ' ').trim(), m, a, b, n; jetzt = jetzt || new Date(); if (t.length < 4 || t.length > 160 || /\b(?:gestern|letzte[nrs]?|damals|vorhin noch)\b/.test(t)) return null;
    // Verschlafen, hinterher, später zu Hause
    if (re('^' + ICH + '(?:habe )?' + HEUTE + 'verschlafen(?: (?:und|was|hilf|kannst|plan|jetzt) .*)?$').test(t) || re('^' + ICH + '(?:bin )?' + HEUTE + '(?:zu spät|viel zu spät) (?:aufgewacht|aufgestanden|dran|wach geworden)$').test(t)) return { was: 'plan', anlass: 'verschlafen', art: 'normal', ab: plus(jetzt, 30), notiz: 'Eine halbe Stunde zum Fertigmachen ist eingerechnet.' };
    if (re('^' + ICH + '(?:bin |hänge |liege )?' + HEUTE + '(?:(' + SPANNE + ') )?(?:zurück|hinterher|hinter(?: (?:dem|meinem|den))? (?:zeitplan|plan)|in verzug|im verzug|im rückstand)(?: hinterher)?$').test(t) || re('^' + ICH + '(?:komme|schaffe) (?:heute )?(?:mit )?(?:dem |meinen? |den |das )?(?:zeitplan|plan|alles|tagesplan)?\\s*(?:heute )?(?:nicht hinterher|nicht mehr hinterher|nicht mehr(?: alles)?)$').test(t) || /^(?:mein |der )?(?:tag|plan|tagesplan|zeitplan) (?:ist |geht |läuft )?(?:heute )?(?:völlig |total |komplett )?(?:durcheinander|im eimer|nicht mehr auf|aus dem ruder|gelaufen|hin)$/.test(t)) return { was: 'plan', anlass: 'hinterher', art: 'normal' };
    m = re('^' + ICH + '(?:bin|komme) ' + HEUTE + '(?:erst |doch erst |nicht vor |frühestens |ab )+(?:um |gegen |ab |so gegen )?' + UHR + ' (?:erst )?(?:wieder )?(?:zu ?hause|daheim|nach hause|heim|fertig|da|zurück|frei)$').exec(t); if (m && (a = uhrIn(m, 1, jetzt))) return { was: 'plan', anlass: 'später', art: 'normal', ab: a };
    m = re('^' + ICH + '(?:habe )' + HEUTE + '(?:erst )?ab ' + UHR + ' (?:erst )?(?:wieder )?zeit$').exec(t); if (m && (a = uhrIn(m, 1, jetzt))) return { was: 'plan', anlass: 'später', art: 'normal', ab: a };
    m = re('^(?:es |das |(?:der |die |das |mein |meine )?(?:termin|meeting|besprechung|arbeit|schule|uni|training|arzt|zug|bahn|stau)) (?:dauert|geht|zieht sich|verspätet sich) ' + HEUTE + '(?:noch |doch )?(?:bis |bis um |bis gegen )' + UHR + '$').exec(t); if (m && (a = uhrIn(m, 1, jetzt))) return { was: 'plan', anlass: 'länger', art: 'normal', ab: a };
    m = re('^(?:es |das |(?:der |die |das |mein |meine )?(?:termin|meeting|besprechung|arbeit|schule|uni|training|arzt|zug|bahn)) (?:dauert|geht|hat|verspätet sich)(?: um)? ' + HEUTE + '(?:noch |doch )?(?:etwa |ca |rund |ungefähr )?(' + SPANNE + ') (?:länger|später|verspätung|mehr)$').exec(t); if (m && (n = inMinuten(m[1]))) return { was: 'plan', anlass: 'länger', art: 'normal', ab: plus(jetzt, n) };
    // Keine Kraft: nur das Nötigste
    if (re('^' + ICH + '(?:habe |bin |fühle mich |mir geht es |mir gehts )' + HEUTE + '(?:(?:gar |überhaupt |echt |absolut |so )?(?:keine (?:energie|kraft|lust|nerven|motivation|power)|(?:null|kein|keinen) (?:bock|antrieb|energie|power))(?: mehr)?|kaum (?:energie|kraft)|wenig (?:energie|kraft)|platt|kaputt|erschöpft|k ?o|müde|krank|nicht (?:gut|fit|so gut|so fit)|schlapp|schlecht)(?: heute)?$').test(t) && !/lust|^(?:mir geht)/.test(t)) return { was: 'plan', anlass: 'kraft', art: 'ruhig' };
    if (/^(?:mach|gestalte|halt|plan(?:e|)?) (?:mir )?(?:meinen |den )?(?:tag|heute) (?:heute )?(?:bitte )?(?:leichter|ruhiger|entspannter|einfacher|kürzer)$/.test(t) || /^(?:heute )?nur (?:das nötigste|das wichtigste)(?: heute)?$/.test(t)) return { was: 'plan', anlass: 'kraft', art: 'ruhig' };
    // Nur noch wenig Zeit
    m = re('^' + ICH + '(?:habe )' + HEUTE + 'nur (?:noch )?(?:etwa |ca |rund |ungefähr )?(' + SPANNE + ')(?: zeit| frei)?(?: heute)?$').exec(t); if (m && (n = inMinuten(m[1]))) return n > 60 ? { was: 'plan', anlass: 'wenig', art: 'normal', bis: plus(jetzt, n), min: n } : { was: 'jetzt', min: n };
    m = re('^' + ICH + '(?:muss |will |gehe |möchte )' + HEUTE + '(?:um |schon um |spätestens um )' + UHR + ' (?:weg|los|gehen|ins bett|schlafen|raus|schluss machen)(?: sein)?$').exec(t); if (m && (b = uhrIn(m, 1, jetzt))) return { was: 'plan', anlass: 'wenig', art: 'normal', bis: plus(b, -10) };
    // Ausdrücklich planen
    if (/^(?:kannst du |bitte |ap |hilf mir )*(?:plan(?:e|)?|sortier(?:e|)?|ordne|organisier(?:e|)?|strukturier(?:e|)?|rette)(?: mir)?(?: bitte)?(?: noch)?(?: mal| nochmal)?(?: meinen?| den| mal| das| meine)? (?:rest (?:vom|des|von meinem) )?(?:tag(?:es)?(?:plan|ablauf)?|heute|aufgaben|to-?dos?|nachmittag|abend|vormittag|heutigen tag|tages)(?: für heute| heute)?(?: neu| um| nochmal| bitte| planen| ein| neu ein)*$/.test(t) || /^(?:meinen |den )?(?:tag|heute|tagesplan) (?:bitte )?(?:neu )?(?:planen|umplanen|sortieren|neu planen|retten)$/.test(t) || /^plan(?:e|)?(?: bitte)?(?: alles)? (?:neu|um)$/.test(t) || /^(?:was|wann) (?:soll|mache) ich (?:heute )?(?:am besten )?(?:wann|zuerst)(?: machen| tun)?$/.test(t)) return { was: 'plan', anlass: 'plan', art: /neu|umplan|rette/.test(t) ? 'neu' : 'normal', ab: /nachmittag/.test(t) ? um(tag0(jetzt), 13 * 60) : /abend/.test(t) ? um(tag0(jetzt), 17 * 60) : undefined };
    // Was schaffe ich jetzt noch?
    m = re('(?:^| )(' + SPANNE + ')(?: |$)').exec(t); n = m ? inMinuten(m[1]) : 0;
    if (re('^(?:was|welche aufgaben?) (?:schaffe|kann|könnte|soll|sollte|passt|geht|mache) (?:ich |mir )?(?:denn )?(?:jetzt |heute |noch |gerade |gleich |bis dahin |alles |in |den |der |die |nächsten |' + SPANNE + ' |bis zum nächsten termin |schnell |kurz )*(?:noch |schaffen |machen |tun |erledigen |rein |anfangen )*$').test(t + ' ') && /schaff|erledig|noch|passt|jetzt|minute|stunde/.test(t)) return { was: 'jetzt', min: n || undefined };
    if (n && re('^(?:und |also )?(?:ich )?(?:habe|hätte|hab) (?:ich )?' + HEUTE + '(?:noch |kurz )*(' + SPANNE + ') (?:zeit|frei|luft|leerlauf)(?: (?:was|und)(?: jetzt| nun| (?:kann|soll|könnte|schaffe) ich.*)?)?$').test(t)) return { was: 'jetzt', min: n };
    if (/^(?:mir ist langweilig|ich habe (?:gerade |jetzt )?(?:nichts zu tun|zeit|leerlauf)|was (?:jetzt|nun|kann ich tun|steht als nächstes an zu tun))(?: was (?:kann|soll) ich (?:machen|tun))?$/.test(t)) return { was: 'jetzt' };
    return null;
  }

  var P = { REGELN: REGELN, SPANNE: SPANNE, plane: plane, varianten: varianten, jetztNoch: jetztNoch, schaetze: schaetze, kennt: kennt, schluessel: schluessel, satz: satz, fenster: fenster, lies: lies, belegt: belegt, zeitText: zeitText, tagText: tagText, spanne: spanne, inMinuten: inMinuten };
  if (typeof module !== 'undefined' && module.exports) module.exports = P; else wurzel.ApPlaner = P;
})(typeof window !== 'undefined' ? window : this);
