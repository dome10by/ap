// AP – Wochenblick: „Plane meine Woche“. Sieben Tageslinien übereinander zeigen, wo es eng wird, darunter steht, was AP wohin legen würde. Gerechnet wird in wochenplan.js.
// Übernommen wird nur, was angehakt ist, und nur der Tag. Die Uhrzeit rechnet der Tagesplan an dem Tag selbst aus, mit dem, was dann wirklich im Kalender steht.
(function () {
  'use strict';
  var W = window.ApWochenplan, P = window.ApPlaner, V = window.ApVorbereiten, G = window.apGespraech; if (!W || !P || !V || !G || !window.apPlan || !window.apMit) return;
  function beginn() { return apMit.regeln().beginn; }
  function speichern() { try { localStorage.setItem('ap_verlauf', JSON.stringify(VERLAUF)); } catch (e) {} }

  function zitat(t) { return '„' + t + '“'; }

  // ── Rechnen ── alles, was AP über die Tage weiß: Termine mit Weg, Arbeitszeit, freie Abende, Schule, Vorbereitungen und Lernpläne
  function rechne(wann) {
    var j = new Date(), s = W.spanne(wann, j, beginn()), ende = plusTage(s.von, s.tage);
    return apPlan.holen(plusTage(ende, 6)).then(function (d) {
      var alle = d.aufgaben, u = window.apGedaechtnis ? apGedaechtnis.umfeld(d.termine, s.von, s.tage) : { termine: d.termine, meide: [] }, vor = [], lernen = [], schule = window.apSchulPlan ? apSchulPlan() : null;
      // Was hat Vorbereitung nötig? Nur, was noch keiner angenommen oder abgelehnt hat, höchstens drei Anlässe
      d.termine.filter(function (t) { return t.start > j && t.start >= s.von && !t.nurErinnern; }).sort(function (a, b) { return a.start - b.start; }).forEach(function (t) {
        if (vor.length + lernen.length > 2) return; var x = apMit.offen({ id: t.id, titel: t.titel, start: t.start.toISOString(), ganz: t.ganz }); if (!x) return; if (x.art === 'pruefung' && window.ApLernplan) lernen.push({ fach: ApLernplan.fachAus(x.titel) || x.titel, am: t.start, zu: x.zu }); else if (!vor.some(function (y) { return y.titel === x.titel; })) vor.push(x);
      });
      var l = lernen.length ? ApLernplan.plan({ pruefungen: lernen, jetzt: s.von > j ? s.von : j, termine: u.termine, meide: u.meide, aufgaben: alle, schule: schule, zeiten: apMit.zeiten() }).liste.map(function (x) { return { text: x.text, tag: x.tag, dauer: x.dauer, bis: x.bis, zu: x.zu, fuer: P.tagText(plusTage(P.lies(x.bis).d, -1)) }; }) : [];
      vor.forEach(function (x) { x.liste.forEach(function (y) { l.push({ text: y.text, tag: y.tag, dauer: y.dauer, zu: x.zu, fuer: x.zu.split('|').pop(), grund: 'Für ' + zitat(x.titel) }); }); });
      l.sort(function (a, b) { return a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0; });
      var r = W.rechne({ jetzt: j, von: s.von, tage: s.tage, name: s.name, termine: u.termine, meide: u.meide, aufgaben: alle, gelernt: apPlan.gelernt(), regeln: apMit.zeiten(), schule: schule, vor: l, wichtig: V.art });
      return { typ: 'woche', am: +j, v: kurz(r) };
    });
  }
  // Nur, was die Anzeige braucht. Der Verlauf liegt im Speicher des Geräts und soll klein bleiben
  function kurz(r) {
    return { text: r.text, name: r.name, eng: r.eng, ruhig: r.ruhig, stoss: r.stoss, nicht: r.nicht, liste: r.liste, tage: r.tage.map(function (t) { return { tag: t.tag, stufe: t.stufe, n: t.termine, ganz: t.ganz.slice(0, 1), fest: t.fest.slice(0, 8).map(function (f) { return [f.id, f.titel, +f.start, +f.ende]; }), da: t.da.length }; }) };
  }
  window.apWochenSatz = function (s) { var w = W.satz(s); return w ? { vorschau: ['kal', 'Ich schaue auf deine Woche'], holen: function () { return rechne(w.wann); } } : null; };

  // ── Zeigen ──
  function karte(b, r, alt) {
    var v = r.v; [].forEach.call(b.querySelectorAll(':scope > .karte, :scope > .knoepfe, :scope > .info, :scope > .wochenlinien'), function (e) { e.remove(); });
    var n = (v.liste || []).filter(function (x) { return !x.aus; }).length; G.satz(b, v.stand === 'gilt' ? (n === 1 ? 'Ist eingeplant.' : 'Alles eingeplant.') + (v.ruhig.length && v.ruhig.length < 5 ? ' ' + reihe(v.ruhig.map(wt)) + (v.ruhig.length > 1 ? ' bleiben' : ' bleibt') + ' ganz frei.' : ' Wann genau, sagt dir dein Tagesplan.') : v.stand === 'nein' ? 'Alles klar, deine Woche bleibt, wie sie ist.' : v.text);
    if (alt === true) return; var linien = tage(v); b.append(linien.e);
    if (v.stand === 'gilt') { G.rueck(b, 'Rückgängig', function () { haptik(); zurueck(r); delete v.stand; speichern(); karte(b, r); }, 'Wochenplan rückgängig machen'); return; } G.rueck(b); if (v.stand) return;
    if (v.stoss) G.info(b, 'info', gross(W.amTag(v.stoss.tag, new Date())) + ' überschneiden sich ' + zitat(v.stoss.a) + ' und ' + zitat(v.stoss.b) + '.', 'stoss');
    (v.nicht || []).slice(0, 1).forEach(function (x) { G.info(b, 'uhr', 'Für ' + zitat(x.text) + ' (' + P.spanne(x.dauer) + ') ist vor der Frist an keinem Tag genug Platz am Stück. Schreib „Teile ' + x.text + ' auf“, dann verteile ich es.', 'nicht'); });
    if (!v.liste.length) return;
    apMit.karte(b, v, { neuesWort: 'Noch etwas diese Woche?', neinText: 'So lassen', neuerStand: function () { linien.neu(); }, ja: function () { uebernehmen(r); speichern(); karte(b, r); }, nein: function () { v.stand = 'nein'; speichern(); karte(b, r); } });
  }
  function wt(t) { return ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][P.lies(t).d.getDay()]; }
  function reihe(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]; }
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  // Sieben Tage, sieben Linien. Volle Punkte stehen fest, offene Punkte sind Vorschläge und wandern mit, wenn du einen Tag änderst oder etwas abwählst
  function tage(v) {
    var box = el('div', 'wochenlinien'), l = v.tage.map(function (t) {
      var z = el('button', 'w-tag ' + t.stufe), d = P.lies(t.tag).d, li = apGlas.tageslinie('w-linie'), w = el('span', 'w-wort'), tg = el('span', 'w-name'); z.type = 'button'; tg.append(el('b', null, wt(t.tag).slice(0, 2)), ' ' + d.getDate() + '.'); z.append(tg, li.e, w); z.onclick = function () { haptik(); apZumTag(d); }; box.append(z);
      return { zeig: function () {
        var neu = v.stand === 'nein' ? [] : v.liste.filter(function (x) { return !x.aus && x.tag && x.tag.slice(0, 10) === t.tag; }), h = +d + 14 * 36e5, n = t.n + (t.ganz.length ? 1 : 0);
        li.zeige({ tag: d, jetzt: gleicherTag(d, new Date()) ? new Date() : null, termine: t.fest.map(function (f) { return { id: f[0], start: new Date(f[2]), ende: new Date(f[3]), farbe: katFarbe({ titel: f[1] }) }; }).concat(neu.map(function (x, i) { var s = x.etwa && P.tagText(new Date(x.etwa)) === t.tag ? x.etwa : h + i * 72e5; return { id: 'n' + (x.id || x.text), start: new Date(s), ende: new Date(s + (x.dauer || 30) * 6e4), flex: true }; })) });
        var s = t.stufe === 'eng' ? 'eng' : n ? n === 1 ? '1 Termin' : n + ' Termine' : t.da + neu.length ? t.da + neu.length === 1 ? '1 To\u2011do' : t.da + neu.length + ' To\u2011dos' : 'frei'; w.textContent = s;
        z.setAttribute('aria-label', wt(t.tag) + ', ' + d.getDate() + '. ' + d.toLocaleDateString('de-DE', { month: 'long' }) + ': ' + (t.stufe === 'eng' ? 'wird eng, ' : '') + (n ? n === 1 ? 'ein Termin' : n + ' Termine' : 'keine Termine') + (neu.length ? ', ' + neu.length + ' Vorschlag' + (neu.length > 1 ? 'e' : '') : '') + '. Im Kalender zeigen');
      } };
    }); function neu() { l.forEach(function (x) { x.zeig(); }); } neu(); return { e: box, neu: neu };
  }

  // ── Übernehmen und zurück ──
  function uebernehmen(r) {
    var v = r.v, werte = {}, da = {}; r.alt = {}; apPlan.todos().forEach(function (x) { da[x.id] = x; });
    v.liste.forEach(function (x) { if (x.aus || !x.id || !da[x.id] || da[x.id].erledigt) return; werte[x.id] = { plan: x.tag }; r.alt[x.id] = { plan: da[x.id].plan || null }; });
    if (Object.keys(werte).length) apPlan.schreiben(werte).catch(function () { delete v.stand; speichern(); toast('Das hat gerade nicht geklappt. Versuch es nochmal.'); });
    var neue = { liste: v.liste.filter(function (x) { return !x.id; }) }, zu = {}; apMit.anlegen(neue); r.neu = neue.neu; neue.liste.forEach(function (x) { if (x.zu) zu[x.zu] = 1; }); Object.keys(zu).forEach(apMit.erledigtFuer); v.stand = 'gilt'; aktualisieren();
  }
  function zurueck(r) { if (Object.keys(r.alt || {}).length) apPlan.schreiben(r.alt).catch(function () { toast('Rückgängig hat nicht ganz geklappt.'); }); apMit.wegnehmen({ neu: r.neu }); delete r.alt; delete r.neu; aktualisieren(); }

  // ── Der Hinweis am Abend davor ── einmal je Woche, und nur wenn es etwas zu sagen gibt. Dreimal abgelehnt heißt: nicht mehr fragen
  var geprueft = {};
  function hinweis(j, m) {
    var w = W.anlass(j, beginn()); if (!w || (m['wo:' + w] || {}).aus) return ''; if (geprueft[w] === undefined) { geprueft[w] = ''; rechne('naechste').then(function (r) { var v = r.v; geprueft[w] = v.eng.length || v.liste.length > 1 || v.stoss ? v.text.replace(/ Ich würde dir das so einplanen:$/, '') : ''; if (geprueft[w]) apMit.bald(); }, function () { delete geprueft[w]; }); }
    return geprueft[w] ? w : '';
  }
  function gesehen(w) { var m = cacheLesen('dran') || {}; m['wo:' + w] = { aus: 1, tag: V.tagText(new Date()) }; cacheSchreiben('dran', m); apMit.bald(); }
  function neins(n) { var z = 0; try { z = n ? (+localStorage.getItem('ap_woche_nein') || 0) + 1 : 0; localStorage.setItem('ap_woche_nein', z); } catch (e) {} return z; }
  function fragen(t, w, wege, text) {
    text(t, '', '', geprueft[w]); wege(t, [['Woche planen', function () { neins(0); gesehen(w); zeigeAnsicht('chat'); senden('Plane nächste Woche'); }, 'an'], ['Diesmal nicht', function () { gesehen(w); if (neins(1) > 2) { neins(0); apMit.setze('woche', false); toast('Ich frage nicht mehr von selbst. „Plane meine Woche“ geht immer.'); } }]]);
  }
  window.apWoche = { karte: karte, rechne: rechne, hinweis: hinweis, fragen: fragen };
})();
