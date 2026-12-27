// AP – Gedächtnis in der App: Antworten im Chat, die Seite „Gedächtnis“ in den Einstellungen und was der Planer davon wissen muss. Verstanden und gerechnet wird in merken.js.
// Alles liegt nur auf diesem Gerät und gehört zum angemeldeten Konto (ap_merken, je Konto ein Fach). Nichts davon geht an einen Server.
(function () {
  'use strict';
  var M = window.ApMerken, P = window.ApPlaner, G = window.apGespraech; if (!M || !P || !G || !window.apPlan || !window.apMit) return;
  function heute() { return tagSchluessel(new Date()); }
  function liste() { return M.lade(gemerktLesen('merken')); }
  function folgen() { apMit.bald(); apPlan.zeichneHeute(); document.dispatchEvent(new Event('ap-gemerkt')); seite(); }
  function dauerText(g) { return M.wort({ art: 'dauer', name: g.text, min: g.min }); }
  function alle() { var g = apPlan.gelernt(); return liste().concat(Object.keys(g).sort().map(function (k) { return { id: 'dauer|' + k, art: 'dauer', key: k, name: g[k].text, min: g[k].min, am: g[k].am, gefragt: !!g[k].gefragt, text: dauerText(g[k]) }; })); }

  // ── Merken und zurücknehmen ── r weiß, was vorher da war. So nimmt „Rückgängig“ genau diese eine Sache zurück und nichts anderes
  function merke(e) {
    var r = { e: e }, g, l, n; if (e.art === 'dauer') { g = apPlan.gelernt(); r.id = P.schluessel(e.name); r.war = g[r.id] || null; g[r.id] = { min: e.min, text: e.name.slice(0, 60), am: heute(), allg: true }; if (!gemerktSchreiben('gelernt', g)) return null; }
    else if (e.art === 'grenze') { r.id = e.ab ? 'abTag' : 'bisTag'; r.war = apMit.regeln()[r.id]; apMit.setze(r.id, e.ab || e.bis); }
    else { l = liste(); n = M.kennung(e); r.id = n; r.war = l.filter(function (x) { return x.id === n; })[0] || null; if (!gemerktSchreiben('merken', M.dazu(l, e, heute()))) return null; }
    folgen(); return r;
  }
  function zurueck(r) {
    if (r.e.art === 'dauer') { var g = apPlan.gelernt(); if (r.war) g[r.id] = r.war; else delete g[r.id]; gemerktSchreiben('gelernt', g); } else if (r.e.art === 'grenze') apMit.setze(r.id, r.war);
    else gemerktSchreiben('merken', liste().filter(function (x) { return x.id !== r.id; }).concat(r.war ? [r.war] : [])); folgen();
  }
  function loesche(l) {   // Einträge aus alle(). Gibt zurück, wie es sich rückgängig machen lässt
    var ids = l.map(function (x) { return x.id; }), g = apPlan.gelernt(), da = liste(), weg = da.filter(function (x) { return ids.indexOf(x.id) >= 0; }), wegG = {};
    l.forEach(function (x) { if (x.key && g[x.key]) { wegG[x.key] = g[x.key]; delete g[x.key]; } }); gemerktSchreiben('gelernt', g); gemerktSchreiben('merken', da.filter(function (x) { return ids.indexOf(x.id) < 0; })); folgen(); return { merken: weg, gelernt: wegG };
  }
  function vergissAlles() { var w = loesche(alle()); ['spur', 'nein', 'schob', 'ruhe'].forEach(function (k) { gemerktSchreiben(k, null); }); return w; }   // auch Beobachtungen und Zähler. Zurückholen lassen sich nur die Einträge selbst
  function hole(w) { var da = liste(), ids = da.map(function (x) { return x.id; }); gemerktSchreiben('merken', da.concat(M.lade(w.merken).filter(function (x) { return ids.indexOf(x.id) < 0; }))); gemerktSchreiben('gelernt', Object.assign({}, w.gelernt, apPlan.gelernt())); folgen(); }

  // ── Mit der Zeit dazulernen ── nur mit deinem Ja. Was AP dabei notiert, steht in merken.js (beobachte), und bevor es etwas übernimmt, fragt es
  function erlaubt() { return gemerktLesen('erlaubt') || ''; }   // '' noch nicht gefragt, 'ja', 'nein'
  function darfFragen(neu) { var l = gemerktLesen('gefragtam') || [], t = heute(); if (neu && l.indexOf(t) < 0) { l = l.concat(t); gemerktSchreiben('gefragtam', l); } return !erlaubt() && (l.length < 2 || l.length === 2 && l[1] === t); }   // höchstens an zwei Tagen. Keine Antwort heißt: nicht jetzt. Der Schalter steht unter „Gedächtnis“
  function erlaube(w) { gemerktSchreiben('erlaubt', w); if (w !== 'ja') gemerktSchreiben('spur', []); folgen(); }
  function sah(was, text, wert) { if (erlaubt() !== 'ja' || !(wert > 0)) return; var s = gemerktLesen('spur') || [], n = M.beobachte(s, { w: was, text: String(text || ''), wert: wert, am: heute() }); if (n !== s) gemerktSchreiben('spur', n); }
  function vermutung() { return erlaubt() !== 'ja' ? null : M.muster(gemerktLesen('spur') || [], { liste: liste(), gelernt: apPlan.gelernt(), nein: gemerktLesen('nein') || {} }, heute()); }
  function abgelehnt(key, bis) { var n = gemerktLesen('nein') || {}; n[key] = bis || 'nie'; gemerktSchreiben('nein', n); }
  function bestaetigt(v) {   // Ja: ein ganz normaler Eintrag, nur mit der Herkunft „Von dir bestätigt“
    var r = merke(v.e), g, l; if (!r) return null; if (v.e.art === 'dauer') { g = apPlan.gelernt(); g[r.id].gefragt = true; gemerktSchreiben('gelernt', g); } else { l = liste(); l.forEach(function (x) { if (x.id === r.id) x.gefragt = true; }); gemerktSchreiben('merken', l); } seite(); return r;
  }
  // Wie oft wurde etwas auf einen späteren Tag geschoben? Zählt nur Aufgaben, die noch offen auf der Liste stehen
  function verschoben(vorher, werte) {
    var s = gemerktLesen('schob') || {}, da = {}, neu = false; vorher.forEach(function (x) { if (!x.erledigt) da[x.id] = x; }); Object.keys(werte).forEach(function (id) { var x = da[id], a = x && x.plan && String(x.plan).slice(0, 10), b = werte[id].plan && String(werte[id].plan).slice(0, 10); if (!a || !b || a === b) return; s[id] = Math.max(0, (s[id] || 0) + (b > a ? 1 : -1)); neu = true; });
    if (!neu) return; Object.keys(s).forEach(function (id) { if (!da[id] || !s[id]) delete s[id]; }); gemerktSchreiben('schob', s);
  }
  function oftVerschoben(alle) { var s = gemerktLesen('schob') || {}, r = gemerktLesen('ruhe') || {}; return alle.filter(function (x) { return !x.erledigt && s[x.id] >= 3 && s[x.id] >= (r[x.id] || 0) && P && window.ApVorbereiten && ApVorbereiten.anfang(x.text); }).map(function (x) { return { x: x, n: s[x.id] }; })[0] || null; }
  function lassRuhe(id) { var s = gemerktLesen('schob') || {}, r = gemerktLesen('ruhe') || {}, da = {}; apPlan.todos().forEach(function (x) { da[x.id] = 1; }); Object.keys(r).forEach(function (k) { if (!da[k]) delete r[k]; }); r[id] = (s[id] || 0) + 3; gemerktSchreiben('ruhe', r); }

  // ── Was der Planer davon wissen muss ──
  var FREI = /urlaub|ferien|\bfrei\b|krank|feiertag|elternzeit/i;
  // Blöcke für einen Tag: arbeit belegt, meide hält frei. Bei Urlaub, Feiertag oder wenn die Arbeit schon als Termin dasteht, zählt der Kalender
  function tag(d, termine) {
    var l = liste(), t0 = tagAnfang(d), t1 = plusTage(t0, 1), da = (termine || []).filter(function (t) { return new Date(t.start) < t1 && new Date(t.ende || t.start) > t0; });
    var frei = feiertag(t0) || da.some(function (t) { return t.ganz && FREI.test(t.titel); }), a = frei ? [] : M.arbeit(l, t0).filter(function (x) { return !da.some(function (t) { return !t.ganz && /arbeit|schicht|dienst/i.test(t.titel) && !/klassenarbeit|hausarbeit/i.test(t.titel) && new Date(t.start) < x.ende && new Date(t.ende) > x.start; }); });
    return { arbeit: a, meide: M.meide(l, t0) };
  }
  // Wann du dich fertig machen und wann du losmusst. null, wenn AP zu diesem Termin nichts weiß
  function vorlauf(t) {
    if (!t || t.ganz) return null; var x = M.termine([{ titel: t.titel, start: new Date(t.start) }], liste())[0]; if (!x.teile) return null;
    var s = +x.start, weg = x.teile.filter(function (y) { return y[0] === 'Weg'; })[0]; return { vor: x.vor, teile: x.teile, bereit: x.teile.length > (weg ? 2 : 1) ? new Date(s - x.vor * 6e4) : null, los: weg ? new Date(s - (weg[1] + M.RESERVE) * 6e4) : null };
  }
  function wegText(t) { var v = vorlauf(t); return !v ? '' : [v.bereit && 'Fertig machen ab ' + hhmm(v.bereit), v.los && (v.bereit ? 'los' : 'Los') + ' um ' + hhmm(v.los)].filter(Boolean).join(', '); }   // unter dem neuen Termin im Chat
  function losText(t, jetzt) {   // für die große Fläche auf „Heute“: immer nur der nächste Schritt
    var v = vorlauf(t); if (!v || new Date(t.start) <= jetzt) return ''; if (v.bereit && jetzt < v.bereit) return 'fertig machen ab ' + hhmm(v.bereit); if (v.los) return jetzt < v.los ? 'los um ' + hhmm(v.los) : 'jetzt los'; return 'jetzt fertig machen';
  }
  function umfeld(termine, von, n, ohneArbeit) {   // für n Tage ab von: Termine mit Weg und Vorbereitung, dazu Arbeitszeiten und freigehaltene Zeit
    var l = liste(), r = { termine: M.termine(termine, l), meide: [] }, i, t; for (i = 0; i < n; i++) { t = tag(plusTage(tagAnfang(von), i), termine); if (!ohneArbeit) r.termine = r.termine.concat(t.arbeit); r.meide = r.meide.concat(t.meide); }
    r.wunsch = function (x) { return M.wunsch(l, x); }; r.vorrang = function (x) { return M.vorrang(l, x); }; return r;
  }

  // ── Im Chat ── verstehen.js fragt hier vor allem anderen
  window.apMerkSatz = function (satz) {
    var j = new Date(), e = M.lies(satz, j), v, l; function gib(r, art, kurz) { return { vorschau: [art || 'licht', kurz || 'Das merke ich mir'], holen: function () { return Promise.resolve(typeof r === 'function' ? r() : r); } }; }
    if (e && e.art === 'nein') return gib({ typ: 'text', text: e.text }, 'schild', 'Das merke ich mir nicht');
    if (e) return e.offen ? gib({ typ: 'gemerkt', e: e, offen: true, text: 'Soll das jede Woche gelten?' }, 'licht', 'Das merke ich mir') : gib(function () { var m = merke(e); return m ? Object.assign({ typ: 'gemerkt' }, m) : { typ: 'text', text: VOLL }; });
    if (M.wasWeisst(satz)) return gib({ typ: 'gemerkt', alle: true }, 'ich', 'Was ich mir gemerkt habe');
    l = alle(); v = M.vergiss(satz, l); if (v && (l.length || v.treffer)) return gib(function () { return !v.alles && v.treffer.length === 1 ? { typ: 'gemerkt', vergessen: v.treffer, war: loesche(v.treffer) } : { typ: 'gemerkt', welche: v.alles ? 'alles' : v.treffer.map(function (x) { return x.id; }) }; }, 'zu', 'Das vergesse ich wieder');
    v = M.frage(satz, l); return v ? gib({ typ: 'gemerkt', antwort: v.text }, 'licht', 'Das weiß ich noch') : null;
  };
  var VOLL = 'Das konnte ich mir gerade nicht merken. Der Speicher auf diesem Gerät ist voll oder gesperrt.';
  function folge(e) {   // was sich dadurch ändert, in einem Satz
    return e.art === 'weg' ? 'Bei Terminen mit „' + e.name + '“ rechne ich das ab jetzt ein, dazu ' + M.RESERVE + ' Minuten Reserve.' : e.art === 'vor' ? 'Bei Terminen mit „' + e.name + '“ halte ich dir das vorher frei.' : e.art === 'dauer' ? 'Damit rechne ich, wenn ich deinen Tag plane.' : e.art === 'zeit' ? 'Passende Aufgaben bekommen dann zuerst einen Platz.' : e.art === 'frei' ? 'Da lege ich dir nur hin, was wirklich drängt.'
      : e.art === 'arbeit' ? 'In dieser Zeit plane ich dir nichts ein.' : e.art === 'grenze' ? 'Ändern kannst du das in den Einstellungen unter „Mitdenken“.' : e.art === 'wichtig' ? 'Solche Aufgaben kommen in deinem Plan zuerst dran.' : e.art === 'notiz' ? 'Frag mich einfach, wenn du es brauchst.' : '';
  }
  function oeffnen() { haptik(); apEinst('gedaechtnis'); }
  function karte(b, r, alt) {
    var ruhig = alt === true, w; function neu() { [].forEach.call(b.querySelectorAll('.karte, .knoepfe, .info'), function (x) { x.remove(); }); try { localStorage.setItem('ap_verlauf', JSON.stringify(VERLAUF)); } catch (x) {} karte(b, r); }
    function knoepfe(l) { var k = el('div', 'knoepfe'); l.forEach(function (x) { k.append(G.knopf(x[0], function () { if (k.inert) return; haptik(!!x[2]); k.inert = true; x[1](); }, x[2] ? 'an' : '')); }); b.append(k); }
    function zeilen(l) { var k = el('div', 'karte gm-karte'); l.forEach(function (x) { k.append(el('p', null, x.text)); }); b.append(k); }
    if (r.antwort) return void G.satz(b, r.antwort);
    if (r.alle) {
      var l = alle(); G.satz(b, l.length ? l.length === 1 ? 'Eine Sache habe ich mir gemerkt:' : 'Das habe ich mir gemerkt:' : 'Noch nichts. Ich merke mir nur, was du mir ausdrücklich sagst.'); if (ruhig) return; if (l.length) zeilen(l.slice(0, 6)); if (l.length > 6) b.append(el('p', 'neben', 'und ' + (l.length - 6) + ' weitere')); return knoepfe([[l.length ? 'Ansehen und ändern' : 'Beispiele ansehen', function () { b.querySelector('.knoepfe').inert = false; oeffnen(); }]]);
    }
    if (r.welche) {
      if (r.stand === 'nein') return void G.satz(b, 'Alles klar, ich behalte es.'); if (r.war) { G.satz(b, r.stand === 'zurueck' ? 'Ist wieder da.' : 'Alles vergessen.'); if (r.stand !== 'zurueck' && !ruhig) G.rueck(b, 'Rückgängig', function () { haptik(); hole(r.war); r.stand = 'zurueck'; G.rueck(b); neu(); }, 'Wieder merken'); return; }
      if (r.welche === 'alles') { G.satz(b, 'Soll ich alles vergessen, was ich mir gemerkt habe? Termine und Listen bleiben.'); return ruhig ? undefined : knoepfe([['Alles vergessen', function () { r.war = vergissAlles(); neu(); }], ['Behalten', function () { r.stand = 'nein'; neu(); }]]); }
      w = alle().filter(function (x) { return r.welche.indexOf(x.id) >= 0; }); if (!w.length) return void G.satz(b, 'Das hatte ich mir gar nicht gemerkt.'); G.satz(b, 'Was davon soll ich vergessen?'); if (ruhig) return; var a = el('div', 'karte auswahl knoepfe'); w.forEach(function (x) { var k = el('button', 'wahl pille'); k.type = 'button'; k.append(el('span', null, x.text), ico('zu')); k.onclick = function () { haptik(); r.vergessen = [x]; r.war = loesche([x]); delete r.welche; neu(); }; a.append(k); }); b.append(a); return;
    }
    if (r.vergessen) { G.satz(b, r.stand === 'zurueck' ? 'Ist wieder da: ' + r.vergessen[0].text : 'Vergessen: ' + r.vergessen[0].text); if (r.stand === 'zurueck') G.rueck(b); else if (!ruhig) G.rueck(b, 'Rückgängig', function () { haptik(); hole(r.war); r.stand = 'zurueck'; neu(); }, 'Wieder merken'); return; }
    if (r.offen) {
      if (r.stand === 'nein') return void G.satz(b, 'Alles klar, dann ändert sich nichts.'); G.satz(b, r.text); if (ruhig) return; var e = r.e, we = e.tage.length === 2 && e.tage[0] === 0 && e.tage[1] === 6, name = new Date(2026, 1, 1 + e.tage[0]).toLocaleDateString('de-DE', { weekday: 'long' }), eins = e.tage.length === 1, tage = einmal(e.tage), d = P.lies(tage[0]).d;
      return knoepfe([[we ? 'Jedes Wochenende' : eins ? 'Jeden ' + name : 'Jede Woche', function () { fertig({}); }, 1], [we ? 'Nur dieses Wochenende' : eins ? 'Nur am ' + d.getDate() + '.' + (d.getMonth() + 1) + '.' : 'Nur diese Woche', function () { fertig({ nur: tage }); }], ['Doch nicht', function () { r.stand = 'nein'; neu(); }]]);
    }
    G.satz(b, r.stand === 'zurueck' ? 'Ist wieder raus.' : r.war && r.e.art !== 'grenze' && r.war.min !== r.e.min ? 'Geändert.' : 'Gemerkt.'); if (r.stand === 'zurueck') return void G.rueck(b);
    if (ruhig) return void b.append(el('p', 'neben', M.wort(r.e))); w = el('div', 'karte gm-karte'); w.append(el('p', null, M.wort(r.e)), el('small', null, folge(r.e))); b.append(w); G.rueck(b, 'Rückgängig', function () { haptik(); zurueck(r); r.stand = 'zurueck'; neu(); }, 'Wieder vergessen');
    function fertig(mehr) { var n = Object.assign({}, r.e, mehr); delete n.offen; n = merke(n); if (!n) { toast(VOLL); b.querySelector('.knoepfe').inert = false; return; } Object.assign(r, n); delete r.offen; delete r.text; neu(); }
  }
  function einmal(tage) { var j = new Date(), l = tage; if (l.length === 2 && l[0] === 0 && l[1] === 6) { if (j.getDay() === 0) l = [0]; else { var s = M.naechster(j, 6); return [s, P.tagText(plusTage(P.lies(s).d, 1))]; } } return l.map(function (t) { return M.naechster(j, t); }).sort(); }

  // ── Einstellungen „Gedächtnis“ ── jeder Eintrag ein Satz. Antippen ändert ihn, das Kreuz löscht ihn
  var GRUPPEN = [['Wege und Vorbereitung', ['weg', 'vor']], ['Deine Zeiten', ['arbeit', 'frei', 'zeit']], ['Was vorgeht', ['wichtig']], ['Merkzettel', ['notiz']], ['Wie lange etwas dauert', ['dauer']]];
  var BEISPIELE = ['Ich brauche 25 Minuten zur Schule', 'Vor dem Training brauche ich 10 Minuten zum Umziehen', 'Ich lerne lieber morgens', 'Freitagabend möchte ich möglichst frei haben', 'Merk dir, dass der Ersatzschlüssel bei Oma liegt'], offen = '';
  function woher(x) { if (!x.am) return ''; var d = P.lies(x.am).d; return (x.gefragt ? 'Von dir bestätigt am ' : 'Von dir gesagt am ') + d.getDate() + '.' + (d.getMonth() + 1) + '.' + (d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear()); }
  function verstanden(t, alt) { t = t.replace(/^„(.*)“$/, '$1'); var e = M.lies(t) || M.lies('Merk dir: ' + t) || alt && alt.art === 'notiz' && t.length > 2 && { art: 'notiz', satz: t.replace(/[.!]+$/, '') } || null; if (e) delete e.offen; return e; }
  function seite() {
    var s = document.querySelector('.einst-seite[data-seite="gedaechtnis"]'); if (!s) return; var l = alle(), r = apMit.regeln(), form = el('form', 'gm-neu'), f = el('input'), k = el('button', 'knopf', 'Merken'), sage = el('p', 'hinweisleise gm-sage'); s.textContent = '';
    s.append(el('p', 'gm-kopf', 'Das hast du AP gesagt. Es liegt nur auf diesem Gerät, und du kannst alles ändern oder löschen.'));
    f.type = 'text'; f.maxLength = 200; f.placeholder = 'Was soll AP sich merken?'; f.setAttribute('aria-label', 'Was soll AP sich merken?'); f.enterKeyHint = 'done'; f.autocomplete = 'off'; k.type = 'submit'; sage.setAttribute('role', 'status'); form.append(f, k); s.append(form, sage);
    form.onsubmit = function (x) { x.preventDefault(); var t = f.value.trim(), e = t && verstanden(t); if (!t) return f.focus(); if (!e || e.art === 'nein') { sage.textContent = e ? e.text : 'Das verstehe ich so noch nicht. Schreib es als ganzen Satz, zum Beispiel „' + BEISPIELE[0] + '“.'; return; } var m = merke(e); if (!m) { sage.textContent = VOLL; return; } haptik(true); apRueck('Gemerkt', function () { zurueck(m); }); };
    if (!l.length) { var bsp = el('div', 'knoepfe gm-bsp'); BEISPIELE.forEach(function (t) { var p = el('button', 'pille', t); p.type = 'button'; p.onclick = function () { haptik(); f.value = t; f.focus(); }; bsp.append(p); }); s.append(el('h3', 'gruppe', 'Zum Beispiel'), bsp); }
    GRUPPEN.forEach(function (g) { var d = l.filter(function (x) { return g[1].indexOf(x.art) >= 0; }); if (!d.length) return; var box = el('div', 'gemerkt'); d.forEach(function (x) { box.append(zeile(x)); }); s.append(el('h3', 'gruppe', g[0]), box); });
    var sch = el('label', 'schul-schalter'), t = el('span', null, 'Dauern beim Planen merken'), c = el('input'); t.append(el('small', null, 'Änderst du im Tagesplan eine Dauer, gilt sie beim nächsten Mal.')); c.type = 'checkbox'; c.checked = !!r.lernen; c.onchange = function () { haptik(); apMit.setze('lernen', c.checked); }; sch.append(t, c); s.append(el('h3', 'gruppe', 'Lernen'), sch);
    var sch2 = el('label', 'schul-schalter'), t2 = el('span', null, 'Mit der Zeit dazulernen'), c2 = el('input'), n = (gemerktLesen('spur') || []).length; t2.append(el('small', null, 'AP achtet darauf, wie lange du für etwas einplanst und zu welcher Tageszeit. Bevor es sich etwas merkt, fragt es dich.' + (n ? ' Gerade ' + (n === 1 ? 'eine Beobachtung' : n + ' Beobachtungen') + ' aus 60 Tagen. Ausschalten löscht sie.' : ''))); c2.type = 'checkbox'; c2.checked = erlaubt() === 'ja'; c2.onchange = function () { haptik(); erlaube(c2.checked ? 'ja' : 'nein'); }; sch2.append(t2, c2); s.append(sch2);
    if (l.length > 1) { var w = el('button', 'knopf leise', 'Alles vergessen'); w.type = 'button'; w.onclick = function () { haptik(); var war = vergissAlles(); apRueck('Alles vergessen', function () { hole(war); }); }; s.append(w); }
  }
  function zeile(x) {
    var z = el('div', 'gm-zeile'), weg = el('button', 'gm-weg'), t = el(x.key ? 'span' : 'button', 'gm-satz'); weg.type = 'button'; weg.setAttribute('aria-label', (x.key ? x.name : x.text.replace(/\.$/, '')) + ' vergessen'); weg.append(ico('zu')); weg.onclick = function () { haptik(); var war = loesche([x]); apRueck('Vergessen', function () { hole(war); }); };
    t.append(el('b', null, x.key ? x.name : x.text), el('small', null, woher(x))); z.append(t);
    if (x.key) {   // Dauern: gleich hier umstellen
      var f = el('select'); f.setAttribute('aria-label', 'Dauer für ' + x.name); [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240].concat([x.min]).filter(function (m, i, a) { return a.indexOf(m) === i; }).sort(function (a, b) { return a - b; }).forEach(function (m) { var o = el('option', null, P.spanne(m)); o.value = m; o.selected = m === x.min; f.append(o); }); f.onchange = function () { var n = apPlan.gelernt(); if (n[x.key]) { n[x.key].min = +f.value; gemerktSchreiben('gelernt', n); apPlan.zeichneHeute(); } }; z.append(f);
    } else { t.type = 'button'; t.setAttribute('aria-label', x.text + ' Ändern'); t.onclick = function () { haptik(); offen = x.id; z.replaceWith(aendern(x)); }; if (offen === x.id) return aendern(x); }
    z.append(weg); return z;
  }
  function aendern(x) {
    var z = el('form', 'gm-neu gm-aendern'), f = el('input'), k = el('button', 'knopf', 'Fertig'), s = el('p', 'hinweisleise gm-sage'); f.type = 'text'; f.maxLength = 200; f.value = x.text; f.setAttribute('aria-label', 'Satz ändern'); k.type = 'submit'; s.setAttribute('role', 'status'); z.append(f, k, s); setTimeout(function () { f.focus(); }, 0);
    f.onkeydown = function (e) { if (e.key === 'Escape') { e.stopPropagation(); offen = ''; seite(); } };
    z.onsubmit = function (ev) { ev.preventDefault(); var t = f.value.trim(), e = verstanden(t, x); offen = ''; if (!t || t === x.text) return seite(); if (!e || e.art === 'nein') { offen = x.id; s.textContent = e ? e.text : 'So verstehe ich es nicht. Ändere am besten nur die Zahl oder den Namen.'; return; } var war = loesche([x]), m = merke(e); if (!m) { hole(war); toast(VOLL); return; } haptik(true); apRueck('Geändert', function () { zurueck(m); hole(war); }); }; return z;
  }

  // ── Datensicherung und Kontowechsel ──
  function paket() { return { merken: liste(), gelernt: apPlan.gelernt() }; }
  window.apGedaechtnis = { darfFragen: darfFragen, erlaubt: erlaubt, erlaube: erlaube, sah: sah, vermutung: vermutung, abgelehnt: abgelehnt, bestaetigt: bestaetigt, verschoben: verschoben, oftVerschoben: oftVerschoben, lassRuhe: lassRuhe, liste: liste, alle: alle, umfeld: umfeld, feierabend: function (d) { var l = M.arbeit(liste(), d); return l.length ? l[0].ende : null; }, tag: tag, vorlauf: vorlauf, los: losText, wegText: wegText, merke: merke, zurueck: zurueck, karte: karte, seite: seite, paket: paket, hole: hole, gross: function () { return alle().length; } };
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-seite-auf="gedaechtnis"]')) { offen = ''; seite(); } }, true); seite();
})();
