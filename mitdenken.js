// AP – Mitdenken: schlägt Vorbereitungen vor, fragt nach, was liegen blieb, und zeigt, was es sich gemerkt hat.
// Regeln stehen in vorbereiten.js. Hier ist nur die Anzeige. Grundsatz: höchstens EIN Hinweis auf „Heute“, alles lässt sich ablehnen und in den Einstellungen abschalten.
// Fragen erscheinen nur, wenn AP offen ist. Mitteilungen bei geschlossener App verspricht hier niemand.
(function () {
  'use strict';
  var V = window.ApVorbereiten, P = window.ApPlaner, G = window.apGespraech; if (!V || !G || !window.apPlan) return;
  var VOR = { voraus: true, dran: true, warten: 60, amTag: 3, von: 8, bis: 21, was: 'alles', lernen: true, abTag: 8, bisTag: 21 };
  function regeln() { var r; try { r = JSON.parse(localStorage.getItem('ap_mit') || '{}'); } catch (e) { r = {}; } return Object.assign({}, VOR, r); }
  function setze(k, w) { var r = regeln(), n = {}; r[k] = w; Object.keys(VOR).forEach(function (x) { if (r[x] !== VOR[x]) n[x] = r[x]; }); try { localStorage.setItem('ap_mit', JSON.stringify(n)); } catch (e) {} }
  function zeiten() { var r = regeln(); return { von: r.abTag * 60, bis: r.bisTag * 60 }; }   // wann der Planer etwas hinlegen darf
  function merk() { return cacheLesen('dran') || {}; }
  function zahl(n) { return ['', 'Eine', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn', 'Elf', 'Zwölf'][n] || String(n); }
  function tagWort(t) { var d = V.lies(t), n = Math.round((d - tagAnfang(new Date())) / 864e5); return n === 0 ? 'heute' : n === 1 ? 'morgen' : d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '') + ' ' + d.getDate() + '.' + (d.getMonth() + 1) + '.'; }
  function speichern() { try { localStorage.setItem('ap_verlauf', JSON.stringify(VERLAUF)); } catch (e) {} }

  // ── Die Vorschlagskarte ── v: { zu, kopf, liste: [{ text, tag, dauer, aus }], neu: [Nummern], stand }. Antippen wählt ab, Text und Tag lassen sich ändern
  function karte(wo, v, o) {
    var box = el('div', 'karte plan vorschlag'), kn = el('div', 'knoepfe'), ja; if (v.kopf) { var k = el('div', 'p-art'); k.append(el('b', null, v.kopf)); box.append(k); }
    v.liste.forEach(zeile_); var mehr = el('label', 'p-zeile p-mit p-neu'), feld = el('input'); feld.placeholder = 'Noch etwas?'; feld.maxLength = 120; feld.enterKeyHint = 'done'; feld.setAttribute('aria-label', 'Eigene Aufgabe ergänzen'); mehr.append(ico('plus'), feld); box.append(mehr);
    function dazu() { var t = feld.value.trim(); if (!t) return; var letzte = v.liste[v.liste.length - 1], x = { text: t, tag: letzte ? letzte.tag : V.tagText(new Date()), dauer: null }; v.liste.push(x); feld.value = ''; var z = zeile_(x); if (!apBew.ruhig()) apBew.spiel(z, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], 220); stand(); }
    feld.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); dazu(); } }; feld.onblur = dazu;
    ja = G.knopf('', function () { if (kn.inert) return; dazu(); haptik(true); kn.inert = true; o.ja(v); }, 'an'); kn.append(ja, G.knopf(o.neinText || 'Nein danke', function () { haptik(); o.nein(v); }, 'leise')); wo.append(box, kn); stand();
    function stand() { var n = v.liste.filter(function (x) { return !x.aus; }).length; ja.textContent = n === v.liste.length && n > 1 ? 'Alle übernehmen' : n < 2 ? 'Übernehmen' : zahl(n) + ' übernehmen'; ja.disabled = !n; }
    function zeile_(x) {
      var z = el('div', 'p-zeile p-mit' + (x.aus ? ' aus' : ' erledigt')), h = el('button', 'haken'), w = el('span', 'p-was'), t = el('button', 'p-text', x.text), tag = el('label', 'p-tag'), wort = el('span', null, tagWort(x.tag)), d = el('input');
      h.type = t.type = 'button'; h.append(ico('haken')); h.setAttribute('role', 'checkbox'); h.setAttribute('aria-label', x.text); h.setAttribute('aria-checked', x.aus ? 'false' : 'true');
      h.onclick = function () { haptik(); x.aus = !x.aus; z.classList.toggle('erledigt', !x.aus); z.classList.toggle('aus', !!x.aus); h.setAttribute('aria-checked', x.aus ? 'false' : 'true'); stand(); };
      t.setAttribute('aria-label', x.text + ' ändern'); t.onclick = function () { var f = el('input', 'p-text'); f.value = x.text; f.maxLength = 120; f.enterKeyHint = 'done'; f.onkeydown = function (e) { if (e.key === 'Enter') f.blur(); }; f.onblur = function () { x.text = f.value.trim() || x.text; t.textContent = x.text; h.setAttribute('aria-label', x.text); f.replaceWith(t); }; t.replaceWith(f); f.focus(); };
      d.type = 'date'; d.min = V.tagText(new Date()); d.value = x.tag; d.setAttribute('aria-label', 'Tag für ' + x.text); d.onchange = function () { if (!d.value) return; x.tag = d.value < d.min ? d.min : d.value; wort.textContent = tagWort(x.tag); }; d.onclick = function () { try { d.showPicker(); } catch (e) {} };
      tag.append(wort, d); w.append(t); z.append(h, w, tag); if (mehr) mehr.before(z); else box.append(z); return z;
    }
    return box;
  }
  function anlegen(v) { v.neu = v.liste.filter(function (x) { return !x.aus && x.text.trim(); }).map(function (x) { var f = { plan: x.tag }; if (x.dauer) f.dauer = x.dauer; if (x.bis) f.bis = x.bis; if (x.zu || v.zu) f.zu = x.zu || v.zu; return apPlan.neu(x.text.trim(), f); }); v.stand = 'gilt'; return v.neu.length; }
  function wegnehmen(v) { (LISTEN.todo || []).filter(function (x) { return (v.neu || []).some(function (n) { return x.id === n || x.cid === n; }); }).forEach(function (x) { listeAktion({ aktion: 'liste_weg', name: 'todo', id: x.id, still: true }); }); v.stand = 'zurueck'; }
  function steht(n) { return n === 1 ? 'Steht auf deiner To\u2011do-Liste.' : zahl(n) + ' Aufgaben stehen auf deiner To\u2011do-Liste.'; }

  // ── AP denkt voraus: direkt nach dem Eintragen im Chat ──
  function erledigtFuer(zu) { var m = merk(); m['v:' + zu] = { aus: 1, tag: V.tagText(new Date()) }; cacheSchreiben('dran', m); }
  function anbieten(b, r) {
    if (!regeln().voraus || r.vorb || b.closest('.mehrere') || !r.id) return; if (!LISTEN.todo) { if (!b.apListe) { b.apListe = 1; Promise.resolve(ladeListe('todo')).then(function () { if (LISTEN.todo) anbieten(b, r); }, function () {}); } return; }   // erst wissen, was schon auf der Liste steht
    var v = V.fuer({ termin: { id: r.id, titel: r.titel, start: r.start, ganz: r.ganz }, jetzt: new Date(), aufgaben: apPlan.todos() }) || frist(b, r); if (!v) return;
    if (v.art === 'pruefung' && window.apLernen) { apLernen.fuer(v, r).then(function () { zeigen(); }); return; } zeigen();
    function zeigen() { setTimeout(function () {
      if (!b.isConnected || b.closest('.mehrere') || b.querySelector('.held.weg')) return; r.vorb = 1; speichern(); var teil = el('div', 'voraus'); v.kopf = v.kopf || 'Soll ich dir bei der Vorbereitung helfen?'; if (v.notiz) G.info(teil, 'info', v.notiz, 'annahme');
      karte(teil, v, { ja: function () { var n = anlegen(v); erledigtFuer(v.zu); nein(0); teil.textContent = ''; G.info(teil, 'haken', steht(n), 'fertig'); var k = el('div', 'knoepfe'); k.append(G.knopf('Rückgängig', function () { haptik(); wegnehmen(v); teil.textContent = ''; G.info(teil, 'info', 'Die Vorbereitungen sind wieder weg.', 'fertig'); }, 'leise')); teil.append(k); },
        nein: function () { erledigtFuer(v.zu); teil.textContent = ''; if (nein(1) < 3) return; G.info(teil, 'info', 'Soll ich mit solchen Vorschlägen ganz aufhören?', 'fertig'); var k = el('div', 'knoepfe'); k.append(G.knopf('Ja, aufhören', function () { haptik(); setze('voraus', false); nein(0); teil.textContent = ''; G.info(teil, 'info', 'Okay. Wieder einschalten kannst du es in den Einstellungen unter „Mitdenken“.', 'fertig'); }), G.knopf('Nein, weiter so', function () { haptik(); nein(0); teil.remove(); }, 'leise')); teil.append(k); } });
      G.still(b, function () { b.append(teil); }); if (!apBew.ruhig()) apBew.spiel(teil, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 360); if (G.steht) G.steht(b);
    }, Math.max(0, (b.apBis || 0) - performance.now()) + 500); }
  }
  // „Ich muss bis Freitag die Bewerbung schreiben“: Die Erinnerung steht, die Zeit dafür noch nicht
  function frist(b, r) {
    var s = G.frageZu(b), am = new Date(r.start), j = new Date(), g; if (!/\bbis\s+(?:spätestens\s+|zum\s+)?(?:morgen|übermorgen|(?:nächsten?\s+)?(?:mo|di|mi|do|fr|sa|so)[a-z]*tag|mittwoch|sonnabend|\d{1,2}\.)/i.test(s) || /\bvon\b|\d\s*uhr|\burlaub|\bkrank|\bfrei\b|\bferien/i.test(s) || r.serie) return null;
    if (am <= plusTage(tagAnfang(j), 1)) return null; g = P.schaetze(r.titel, apPlan.gelernt()); return { zu: r.id + '|' + V.tagText(am), kopf: 'Soll ich Zeit dafür einplanen?', liste: V.verteilen({ text: V.rein(r.titel), min: g.min, jetzt: j, von: j.getHours() >= 18 ? plusTage(tagAnfang(j), 1) : j, bis: plusTage(tagAnfang(am), -1) }) };
  }
  function nein(n) { var z = 0; try { z = n ? (+localStorage.getItem('ap_mit_nein') || 0) + 1 : 0; localStorage.setItem('ap_mit_nein', z); } catch (e) {} return z; }

  // ── Ein Vorschlag als eigene Antwort ── „Verteile das auf die nächsten Tage“ (planen.js fragt, hier steht die Karte)
  function antwort(b, r, alt) {
    var v = r.v; G.satz(b, v.stand === 'gilt' ? steht(v.neu.length) : v.stand === 'nein' ? 'Alles klar, ich trage nichts ein.' : r.text); if (v.stand === 'gilt') { G.rueck(b, 'Rückgängig', function () { haptik(); wegnehmen(v); delete v.stand; neu(); }, 'Aufgaben wieder entfernen'); return; } G.rueck(b); if (v.stand || alt === true) return; if (r.notiz) G.info(b, 'info', r.notiz, 'annahme');
    function neu() { [].forEach.call(b.querySelectorAll('.karte, .knoepfe'), function (e) { e.remove(); }); speichern(); antwort(b, r); }
    karte(b, v, { ja: function () { anlegen(v); neu(); }, nein: function () { v.stand = 'nein'; neu(); }, neinText: 'Lieber nicht' });
  }

  // ── Der eine Hinweis auf „Heute“ ── Reihenfolge: Vorbereitung passt nicht mehr zum Termin, dann eine Nachfrage, dann ein Vorschlag für die nächsten Tage
  var teil = null, jetztDran = '', geprueft = {};
  function zeig(key, bau) {
    if (jetztDran === key) return; jetztDran = key; if (teil) { var alt = teil; teil = null; if (key || apBew.ruhig() || !alt.offsetParent) alt.remove(); else { alt.inert = true; apBew.spiel(alt, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.97)' }], 180); setTimeout(function () { alt.remove(); }, 170); } } if (!key) return;
    var nach = document.querySelector('.g-kacheln'); if (!nach) { jetztDran = ''; return; } teil = el('section', 'flaeche hinweis'); teil.setAttribute('aria-label', 'Hinweis von AP'); bau(teil); nach.after(teil); if (!apBew.ruhig() && teil.offsetParent) apBew.spiel(teil, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 320);
  }
  function text(t, vor, stark, nach) { var p = el('p', 'hi-text'); p.append(vor || '', el('b', null, stark), nach || ''); t.append(p); }
  function wege(t, l) { var k = el('div', 'knoepfe'); l.filter(Boolean).forEach(function (x) { k.append(G.knopf(x[0], function () { if (k.inert) return; haptik(x[2] === 'an'); k.inert = true; x[1](); }, x[2])); }); t.append(k); }
  function schauen() {
    var da = document.querySelector('.g-kacheln'); if (!da || !da.offsetParent || document.hidden || document.getElementById('heim') || document.querySelector('.flaeche.hinweis :focus')) return; var r = regeln(), j = new Date(), alle = apPlan.todos(), m = merk(), l = bekannte(), g = null; if (jetztDran.indexOf('n:') === 0 && teil && alle.some(function (a) { return !a.erledigt && jetztDran.indexOf('n:' + a.zu + '>') === 0; }) && !(m[jetztDran] || {}).aus) return;   // steht schon da
    V.nachziehen(alle, l, j).some(function (x) { var y = sicherer(x, alle, l, j); if (y && !(m['n:' + y.zu + '>' + y.neu] || {}).aus) g = y; return !!g; });
    if (g) { zeig('n:' + g.zu + '>' + g.neu, function (t) { passt(t, g); }); return; }
    var rest = r.dran ? abends(alle, j, m) : null, ruhe = !!(m['a:' + V.tagText(j)] || {}).aus;   // abends eine Frage für alles, und danach ist für heute Ruhe
    if (rest) { zeig('a:' + V.tagText(j), function (t) { abend_(t, rest, j); }); return; }
    var q = ruhe ? null : V.dran({ aufgaben: alle, termine: heutige(), jetzt: j, merk: m, regeln: { an: r.dran, warten: r.warten, amTag: r.amTag, von: r.von, bis: r.bis, was: r.was } }); if (q) { if (jetztDran !== q.key) cacheSchreiben('dran', V.gefragt(m, q, j)); zeig(q.key, function (t) { frage(t, q); }); return; }
    var luecke = r.voraus ? frei(alle, j) : 0; if (luecke) { zeig('l:' + luecke.key, function (t) { luecke_(t, luecke); }); return; }
    var v = r.voraus ? l.sort(function (a, b) { return new Date(a.start) - new Date(b.start); }).filter(function (t) { var n = (new Date(t.start) - j) / 864e5; return n > 0 && n < 8 && (!t.serie || /geb/i.test(t.titel)); }).map(function (t) { var x = V.fuer({ termin: t, jetzt: j, aufgaben: alle }); return x && !(m['v:' + x.zu] || {}).aus && !alle.some(function (a) { return a.zu === x.zu; }) ? Object.assign(x, { wann: t.start }) : null; }).filter(Boolean)[0] : null;
    if (v) { zeig('v:' + v.zu, function (t) { voraus(t, v); }); return; } zeig('');
  }
  // Abends auf einmal aufräumen, statt nach jeder Kleinigkeit einzeln zu fragen
  function abends(alle, j, m) { if (j.getHours() < 19 || (m['a:' + V.tagText(j)] || {}).aus) return null; var tag = V.tagText(j), l = alle.filter(function (x) { return !x.erledigt && x.plan && String(x.plan).slice(0, 10) <= tag && (String(x.plan).length === 10 || P.lies(x.plan).d < j); }); return l.length > 1 ? l : null; }
  function abend_(t, l, j) {
    var tag = V.tagText(j), morgen = V.tagText(plusTage(tagAnfang(j), 1)); function gesehen() { var m = merk(); m['a:' + tag] = { aus: 1, tag: tag }; cacheSchreiben('dran', m); schauenBald(); }
    text(t, '', zahl(l.length) + ' Sachen', ' sind heute liegen geblieben. Kein Stress: Soll ich sie auf morgen legen?'); wege(t, [['Auf morgen', function () { var w = {}, alt = {}; l.forEach(function (x) { w[x.id] = { plan: morgen }; alt[x.id] = { plan: x.plan }; }); apPlan.schreiben(w).then(function () { gesehen(); apRueck('Alles auf morgen gelegt', function () { apPlan.schreiben(alt); }); }, geht); }, 'an'], ['Zeig mal', function () { gesehen(); zeigeAnsicht('todo'); }], ['So lassen', gesehen, 'leise']]);
  }
  // Fällt heute ein Termin aus oder rückt er weg, ist auf einmal Zeit. AP merkt sich dafür nur, was heute noch kommen sollte
  var vorhin = null, lueckeDa = null;
  function frei(alle, j) {
    if (!HEUTE || !HEUTE.termine || HEUTE.tag !== tagSchluessel(j)) return null; var jetzt = {}; alsT(HEUTE.termine).forEach(function (t, i) { if (!t.ganz && !t.nurErinnern && t.start > j) jetzt[HEUTE.termine[i].id] = { a: +t.start, e: +t.ende, titel: HEUTE.termine[i].titel }; });
    if (vorhin && vorhin.tag === HEUTE.tag) Object.keys(vorhin.l).forEach(function (id) { var w = vorhin.l[id]; if ((!jetzt[id] || Math.abs(jetzt[id].a - w.a) >= 18e5) && w.a > +j && w.e - w.a >= 18e5 && !Object.keys(jetzt).some(function (x) { return jetzt[x].a < w.e && jetzt[x].e > w.a; })) lueckeDa = { key: id + w.a, a: w.a, e: w.e, titel: w.titel, seit: +j }; });
    vorhin = { tag: HEUTE.tag, l: jetzt }; if (lueckeDa && (lueckeDa.e < +j || +j - lueckeDa.seit > 36e5)) lueckeDa = null; return lueckeDa && alle.some(function (x) { return !x.erledigt; }) ? lueckeDa : null;
  }
  function luecke_(t, x) { text(t, '', hhmm(new Date(x.a)) + ' bis ' + hhmm(new Date(x.e)), ' ist jetzt frei. Magst du etwas dorthin legen?'); wege(t, [['Zeig mal', function () { lueckeDa = null; zeigeAnsicht('chat'); senden('Ich habe heute von ' + hhmm(new Date(x.a)) + ' bis ' + hhmm(new Date(x.e)) + ' Uhr Zeit. Plane meine Aufgaben ein.'); }, 'an'], ['Frei lassen', function () { lueckeDa = null; schauenBald(); }, 'leise']]); }
  function heutige() { return HEUTE && HEUTE.termine ? HEUTE.termine.map(function (t) { return { id: t.id, titel: t.titel, start: t.start, nurErinnern: !!window.apNurErinnern && apNurErinnern(t) }; }) : []; }
  function alsT(l) { return l.map(function (t) { return { start: new Date(t.start), ende: new Date(t.ende || t.start), ganz: !!t.ganz, nurErinnern: !!window.apNurErinnern && apNurErinnern(t) }; }); }
  function passt(t, g) {
    function gesehen() { var m = merk(); m['n:' + g.zu + '>' + g.neu] = { aus: 1, tag: V.tagText(new Date()) }; cacheSchreiben('dran', m); } var n = g.aufgaben.length, was = n === 1 ? 'Eine Vorbereitung hängt daran.' : zahl(n) + ' Vorbereitungen hängen daran.';
    if (g.art === 'verschoben') { text(t, '', g.titel, ' ist jetzt ' + (/^(heute|morgen)$/.test(tagWort(g.neu)) ? '' : 'am ') + tagWort(g.neu).replace(/\.$/, '') + '. ' + was); wege(t, [['Mitverschieben', function () { var alt = {}; apPlan.todos().forEach(function (x) { if (g.werte[x.id]) alt[x.id] = { zu: x.zu, plan: x.plan || null }; }); apPlan.schreiben(g.werte).then(function () { apRueck('Vorbereitungen mitverschoben', function () { apPlan.schreiben(alt); }); }, geht); schauenBald(); }, 'an'], ['So lassen', function () { gesehen(); schauenBald(); }, 'leise']]); return; }
    text(t, 'Am ' + V.lies(g.alt).getDate() + '.' + (V.lies(g.alt).getMonth() + 1) + '. steht der Termin nicht mehr im Kalender. Brauchst du das noch? ', g.aufgaben.map(function (a) { return a.text; }).join(', ')); wege(t, [['Nicht mehr nötig', function () { var ids = g.aufgaben.map(function (a) { return a.id; }), l = apPlan.todos().filter(function (x) { return ids.indexOf(x.id) >= 0; }); l.forEach(function (x) { listeAktion({ aktion: 'liste_weg', name: 'todo', id: x.id, still: true }); }); gesehen(); apRueck(l.length === 1 ? 'Aufgabe entfernt' : l.length + ' Aufgaben entfernt', function () { l.forEach(function (x) { var f = {}; ['dauer', 'bis', 'plan', 'wichtig', 'zu'].forEach(function (k) { if (x[k] !== undefined) f[k] = x[k]; }); apPlan.neu(x.text, f); }); }); schauenBald(); }, 'an'], ['Behalten', function () { gesehen(); schauenBald(); }, 'leise']]);
  }
  function frage(t, q) {
    var j = new Date(), heute = gleicherTag(q.war, j), abend = new Date(j.getFullYear(), j.getMonth(), j.getDate(), 19), bald = new Date(Math.ceil((+j + 18e5) / 3e5) * 3e5), morgen = plusTage(tagAnfang(j), 1);
    function vergiss(fest) { var m = merk(); m[q.key] = Object.assign({}, m[q.key], { tag: V.tagText(j) }, fest); cacheSchreiben('dran', m); }
    function auf(d, ohneZeit) {
      if (q.art === 'aufgabe') { var w = {}, alt = {}, x = apPlan.todos().filter(function (y) { return y.id === q.id; })[0]; w[q.id] = { plan: ohneZeit ? V.tagText(d) : P.zeitText(d) }; alt[q.id] = { plan: x ? x.plan : null }; apPlan.schreiben(w).then(function () { apRueck('Verschoben auf ' + (ohneZeit ? tagWort(V.tagText(d)) : hhmm(d)), function () { apPlan.schreiben(alt); }); }, geht); }
      else { var s = ohneZeit ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), q.war.getHours(), q.war.getMinutes()) : d; einreihen({ aktion: 'aendern', id: q.id, start: q.start, neuStart: s.toISOString() }, { ok: function (r) { if (r && r.typ === 'geaendert') toast('Erinnerung verschoben auf ' + (ohneZeit ? 'morgen, ' : '') + hhmm(s)); else geht(); aktualisieren(); }, fehler: geht }); vergiss({ aus: 1 }); }
      schauenBald();
    }
    var lern = q.art === 'aufgabe' && window.apLernen && apLernen.ausweich(q.id, alsT(bekannte())), wann = lern && tagWort(lern.tag); if (lern) morgen = V.lies(lern.tag);   // verpasste Lerneinheit: der nächste Tag, an dem sie wirklich hineinpasst
    text(t, '', q.titel, (heute ? ' war um ' + hhmm(q.war) + ' dran.' : ' war ' + (gleicherTag(q.war, plusTage(j, -1)) ? 'gestern' : 'am ' + q.war.toLocaleDateString('de-DE', { weekday: 'long' })) + ' dran.') + ' Geschafft?' + (lern && wann !== 'heute' ? ' Sonst ist ' + (/^morgen$/.test(wann) ? wann : 'am ' + wann.replace(/\.$/, '')) + (lern.schule ? ' nach der Schule' : '') + ' Platz.' : ''));
    wege(t, [['Erledigt', function () { if (q.art === 'aufgabe') { var x = (LISTEN.todo || []).filter(function (y) { return y.id === q.id; })[0]; if (x && !x.erledigt) listeAktion({ aktion: 'liste_ab', name: 'todo', id: q.id }); } else vergiss({ aus: 1 }); schauenBald(); }, 'an'], ['In 30 Min.', function () { auf(bald); }], abend - j > 36e5 && ['Heute Abend', function () { auf(abend); }], [wann && wann !== 'heute' ? wann.charAt(0).toUpperCase() + wann.slice(1) : 'Morgen', function () { auf(wann === 'heute' ? plusTage(tagAnfang(j), 1) : morgen, true); }], ['Nicht mehr fragen', function () { vergiss({ aus: 1 }); schauenBald(); }, 'leise']]);
  }
  function voraus(t, v) {
    var tag = tagWort(V.tagText(new Date(v.wann))); text(t, (/^(heute|morgen)$/.test(tag) ? tag.charAt(0).toUpperCase() + tag.slice(1) : 'Am ' + tag) + ': ', v.titel, '. Soll ich dir bei der Vorbereitung helfen?');
    wege(t, [['Zeig mal', function () { if (v.art === 'pruefung' && window.apLernen && !v.gerechnet) { v.gerechnet = 1; apLernen.fuer(v, { titel: v.titel, start: v.wann }).then(zeigen); } else zeigen(); function zeigen() { t.textContent = ''; if (v.notiz) G.info(t, 'info', v.notiz, 'annahme'); delete v.kopf; karte(t, v, { ja: function () { var n = anlegen(v); erledigtFuer(v.zu); nein(0); schauenBald(); apRueck(steht(n).replace(/\.$/, ''), function () { wegnehmen(v); }); }, nein: function () { erledigtFuer(v.zu); nein(1); schauenBald(); } }); t.classList.add('auf'); } }, 'an'], ['Nein danke', function () { erledigtFuer(v.zu); nein(1); schauenBald(); }, 'leise']]);
  }
  function geht() { toast('Das hat gerade nicht geklappt. Versuch es nochmal.'); jetztDran = ''; schauenBald(); }
  // Was AP ohnehin schon geladen hat (heute und die Monate): kein Aufruf extra beim Start
  function bekannte() { var l = [], da = {}; [HEUTE && HEUTE.termine].concat(Object.keys(MONATS_CACHE).map(function (k) { return MONATS_CACHE[k]; })).forEach(function (x) { (x || []).forEach(function (t) { var k = t.id + t.start; if (!da[k]) { da[k] = 1; l.push(t); } }); }); return l; }
  // Scheint ein Termin zu fehlen oder woanders zu liegen, fragt AP erst frisch nach. Der Speicher könnte alt sein, und „steht nicht mehr im Kalender“ muss stimmen
  function sicherer(g, alle, l, j) {
    var p = geprueft[g.zu]; if (p && Date.now() - p.am < 6e4) { if (!p || !p.l) return null; var alt = p.l.concat(l.filter(function (t) { return t.id === g.id && V.tagText(new Date(t.start)) !== g.alt; })); return V.nachziehen(alle.filter(function (a) { return a.zu === g.zu; }), alt, j)[0] || null; }
    var von = plusTage(V.lies(g.alt), -21), h = tagAnfang(j); if (von < h) von = h; geprueft[g.zu] = { am: Date.now() }; api({ aktion: 'termine', von: von.toISOString(), bis: plusTage(von, 44).toISOString() }).then(function (r) { if (r && Array.isArray(r.termine)) { geprueft[g.zu] = { am: Date.now(), l: r.termine }; schauenBald(); } }, function () {}); return null;
  }
  var warte = 0; function schauenBald(ms) { clearTimeout(warte); warte = setTimeout(schauen, ms || 260); }

  // ── Einstellungen „Mitdenken“ und das Gedächtnis ──
  function seite() {
    var s = document.querySelector('.einst-seite[data-seite="mitdenken"]'); if (!s) return; s.textContent = ''; var r = regeln();
    function schalter(k, name, klein, nach) { var l = el('label', 'schul-schalter'), t = el('span', null, name), c = el('input'); t.append(el('small', null, klein)); c.type = 'checkbox'; c.checked = !!r[k]; c.onchange = function () { haptik(); setze(k, c.checked); seite(); jetztDran = ''; if (teil) teil.remove(); teil = null; schauenBald(); if (nach) nach(); }; l.append(t, c); s.append(l); }
    function wahl(k, name, l) { var w = el('label', null, name), f = el('select'); f.id = 'mit-' + k; w.htmlFor = f.id; l.forEach(function (x) { var o = el('option', null, x[1]); o.value = x[0]; if (String(x[0]) === String(r[k])) o.selected = true; f.append(o); }); f.onchange = function () { setze(k, isNaN(f.value) ? f.value : +f.value); jetztDran = ''; schauenBald(); }; s.append(w, f); }
    function uhr(von, bis) { var l = []; for (var h = von; h <= bis; h++) l.push([h, h + ':00']); return l; }
    schalter('voraus', 'Vorbereitungen vorschlagen', 'Zum Beispiel vor einem Geburtstag oder einer Reise. Eingetragen wird nur, was du übernimmst.');
    schalter('dran', 'Nachfragen, was liegen blieb', 'Auf „Heute“, wenn du AP öffnest. Es kommt keine zusätzliche Mitteilung.');
    if (r.dran) { wahl('warten', 'Frühestens danach', [[30, '30 Minuten'], [60, '1 Stunde'], [120, '2 Stunden'], [240, '4 Stunden']]); wahl('amTag', 'Höchstens am Tag', [[1, 'Eine Frage'], [2, 'Zwei Fragen'], [3, 'Drei Fragen'], [6, 'Sechs Fragen']]); wahl('was', 'Wonach', [['alles', 'Erinnerungen und geplante To\u2011dos'], ['termine', 'Nur Erinnerungen'], ['aufgaben', 'Nur geplante To\u2011dos']]); wahl('von', 'Ruhe bis', uhr(5, 12)); wahl('bis', 'Ruhe ab', uhr(16, 23)); }
    s.append(el('h3', 'gruppe', 'Tagesplan')); wahl('abTag', 'Nichts planen vor', uhr(5, 12)); wahl('bisTag', 'Nichts planen nach', uhr(16, 23));
    s.append(el('h3', 'gruppe', 'Was AP sich merkt')); schalter('lernen', 'Dauern merken', 'Sagst du einmal, wie lange etwas dauert, rechnet AP beim nächsten Mal damit. Das bleibt auf diesem Gerät.');
    var g = apPlan.gelernt(), k = Object.keys(g); if (!k.length) { s.append(el('div', 'hinweisleise', 'Noch nichts. AP merkt sich nur, was du ihm ausdrücklich sagst.')); return; }
    var box = el('div', 'gemerkt'); k.sort(function (a, b) { return a < b ? -1 : 1; }).forEach(function (x) {
      var z = el('div', 'gm-zeile'), f = el('select'), weg = el('button', 'gm-weg'); f.setAttribute('aria-label', 'Dauer für ' + g[x].text); [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240].concat([g[x].min]).filter(function (m, i, a) { return a.indexOf(m) === i; }).sort(function (a, b) { return a - b; }).forEach(function (m) { var o = el('option', null, P.spanne(m)); o.value = m; o.selected = m === g[x].min; f.append(o); });
      f.onchange = function () { var n = apPlan.gelernt(); if (n[x]) { n[x].min = +f.value; cacheSchreiben('gelernt', n); } }; weg.type = 'button'; weg.setAttribute('aria-label', g[x].text + ' vergessen'); weg.append(ico('zu')); weg.onclick = function () { haptik(); var n = apPlan.gelernt(), war = n[x]; delete n[x]; cacheSchreiben('gelernt', n); seite(); apRueck('Vergessen', function () { var m = apPlan.gelernt(); m[x] = war; cacheSchreiben('gelernt', m); seite(); }); };
      z.append(el('span', null, g[x].text), f, weg); box.append(z);
    }); s.append(box); if (k.length > 1) { var alles = el('button', 'knopf leise', 'Alles vergessen'); alles.type = 'button'; alles.onclick = function () { haptik(); var war = apPlan.gelernt(); cacheSchreiben('gelernt', {}); seite(); apRueck('Alles vergessen', function () { cacheSchreiben('gelernt', war); seite(); }); }; s.append(alles); }
  }

  window.apMit = { regeln: regeln, zeiten: zeiten, anbieten: anbieten, antwort: antwort, seite: seite, schauen: schauen, bald: schauenBald, karte: karte, anlegen: anlegen, wegnehmen: wegnehmen, steht: steht, erledigtFuer: erledigtFuer };
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-seite-auf="mitdenken"]')) seite(); }, true); seite();
  document.addEventListener('ap-monate', function () { schauenBald(); }); document.addEventListener('visibilitychange', function () { if (!document.hidden) schauenBald(); }); document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('nav')) schauenBald(500); }); setInterval(schauen, 60000);
  schauenBald(1500);   // erst steht „Heute“, dann denkt AP mit
})();
