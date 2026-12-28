// AP – Mitdenken: schlägt Vorbereitungen vor, fragt nach, was liegen blieb, und zeigt, was es sich gemerkt hat.
// Regeln stehen in vorbereiten.js. Hier ist nur die Anzeige. Grundsatz: höchstens EIN Hinweis auf „Heute“, alles lässt sich ablehnen und in den Einstellungen abschalten.
// Fragen erscheinen nur, wenn AP offen ist. Mitteilungen bei geschlossener App verspricht hier niemand.
(function () {
  'use strict';
  var V = window.ApVorbereiten, P = window.ApPlaner, G = window.apGespraech; if (!V || !G || !window.apPlan) return;
  var VOR = { voraus: true, dran: true, warten: 60, amTag: 3, von: 8, bis: 21, was: 'alles', lernen: true, abTag: 8, bisTag: 21, woche: true, beginn: 1, tag: true };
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
    v.liste.forEach(zeile_); var mehr = el('label', 'p-zeile p-mit p-neu'), feld = el('input'); feld.placeholder = o.neuesWort || 'Noch etwas?'; feld.maxLength = 120; feld.enterKeyHint = 'done'; feld.setAttribute('aria-label', 'Eigene Aufgabe ergänzen'); mehr.append(ico('plus'), feld); box.append(mehr);
    function dazu() { var t = feld.value.trim(); if (!t) return; var letzte = v.liste[v.liste.length - 1]; feld.value = ''; (o.neu ? o.neu(t) : [{ text: t, tag: letzte ? letzte.tag : V.tagText(new Date()), dauer: null }]).forEach(function (x) { v.liste.push(x); var z = zeile_(x); if (!apBew.ruhig()) apBew.spiel(z, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], 220); }); stand(); }
    feld.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); dazu(); } }; feld.onblur = dazu;
    ja = G.knopf('', function () { if (kn.inert) return; dazu(); haptik(true); kn.inert = true; o.ja(v); }, 'an'); kn.append(ja, G.knopf(o.neinText || 'Nein danke', function () { haptik(); o.nein(v); }, 'leise')); wo.append(box, kn); stand();
    function stand() { var n = v.liste.filter(function (x) { return !x.aus; }).length; ja.textContent = n === v.liste.length && n > 1 ? 'Alle übernehmen' : n < 2 ? 'Übernehmen' : zahl(n) + ' übernehmen'; ja.disabled = !n; }
    function zeile_(x) {
      var z = el('div', 'p-zeile p-mit' + (x.aus ? ' aus' : ' erledigt')), h = el('button', 'haken'), w = el('span', 'p-was'), t = el('button', 'p-text', x.text), tag = el('label', 'p-tag'), wort = el('span', null, wannText(x)), d = el('input');
      h.type = t.type = 'button'; h.append(ico('haken')); h.setAttribute('role', 'checkbox'); h.setAttribute('aria-label', x.text); h.setAttribute('aria-checked', x.aus ? 'false' : 'true');
      h.onclick = function () { haptik(); x.aus = !x.aus; z.classList.toggle('erledigt', !x.aus); z.classList.toggle('aus', !!x.aus); h.setAttribute('aria-checked', x.aus ? 'false' : 'true'); stand(); };
      t.setAttribute('aria-label', x.text + ' ändern'); t.onclick = function () { var f = el('input', 'p-text'); f.value = x.text; f.maxLength = 120; f.enterKeyHint = 'done'; f.onkeydown = function (e) { if (e.key === 'Enter') f.blur(); }; f.onblur = function () { x.text = f.value.trim() || x.text; t.textContent = x.text; h.setAttribute('aria-label', x.text); f.replaceWith(t); }; t.replaceWith(f); f.focus(); };
      d.type = 'date'; d.min = V.tagText(new Date()); d.value = String(x.tag || x.bis || '').slice(0, 10); d.setAttribute('aria-label', 'Tag für ' + x.text); d.onchange = function () { if (!d.value) return; x[x.bis && !x.tag ? 'bis' : 'tag'] = d.value < d.min ? d.min : d.value; wort.textContent = wannText(x); }; d.onclick = function () { try { d.showPicker(); } catch (e) {} };
      if (x.art === 'termin' || x.art === 'einkauf') { tag = el('span', 'p-tag fest'); if (x.art === 'einkauf') x.text.split(', ').slice(0, 3).forEach(function (y) { if (apSymbole.name(y)) tag.append(apSymbole.bild(y)); }); if (!tag.firstChild) tag.append(wort); } else tag.append(wort, d);
      if (x.id) { t = el('span', 'p-text p-steht', x.text); }   // gibt es schon: hier wird nur der Tag vorgeschlagen, der Name bleibt
      w.append(t); if (x.grund) w.append(el('small', null, x.grund)); z.append(h, w, tag); if (o.neuerStand) h.addEventListener('click', o.neuerStand), d.addEventListener('change', o.neuerStand); if (mehr) mehr.before(z); else box.append(z); return z;
    }
    return box;
  }
  function wannText(x) { var s = x.start && new Date(x.start); return x.art === 'termin' ? tagWort(V.tagText(s)) + (x.ganz ? '' : ' ' + hhmm(s)) : x.art === 'einkauf' ? 'Einkauf' : x.bis && !x.tag ? 'bis ' + tagWort(x.bis) : x.tag ? tagWort(x.tag) + (x.tag.length > 10 ? ' ' + x.tag.slice(11) : '') : 'ohne Tag'; }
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
  // Aufgabe mit Frist aus dem Chat (zuhoeren.js): Ein Tipp hält Zeit dafür frei
  function fristDazu(b, r) {
    if (!regeln().voraus || r.vorb) return; var kn = el('div', 'knoepfe'); function finde() { return apPlan.todos().filter(function (x) { return !x.erledigt && x.text === r.frist; })[0]; }
    function fertig(t) { r.vorb = 1; speichern(); kn.remove(); G.info(b, 'uhr', t, 'fertig'); if (G.steht) G.steht(b); }
    kn.append(G.knopf('Zeit dafür freihalten', function () {
      if (kn.inert) return; haptik(); kn.inert = true; var x = finde(), w = {}; if (!x || /^neu-/.test(x.id)) { kn.inert = false; toast('Einen Moment noch, ich speichere gerade.'); return; } if (x.plan) { fertig('Dafür ist schon Zeit eingeplant.'); return; }
      apPlan.platz(x.id).then(function (s) { if (!s) { fertig('Heute und morgen ist keine Lücke groß genug. Schreib „Plane meine Woche“, dann suche ich weiter.'); return; } var d = P.lies(s).d; w[x.id] = { plan: s }; return apPlan.schreiben(w).then(function () { fertig((gleicherTag(d, new Date()) ? 'Heute' : 'Morgen') + ' um ' + hhmm(d) + ' freigehalten, ' + P.spanne(x.dauer || apPlan.schaetze(x.text, apPlan.gelernt())) + '.'); apRueck('Zeit freigehalten', function () { w[x.id] = { plan: null }; apPlan.schreiben(w); }); }); }).catch(function () { kn.inert = false; toast('Das hat gerade nicht geklappt.'); });
    }, 'an')); b.append(kn);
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
  function weg(alt) { var n = document.querySelector('.g-kacheln'), v = n && alt.dataset.art === 'voll' ? n.getBoundingClientRect().top : 0; alt.remove(); if (v) apBew.spiel(n, [{ transform: 'translateY(' + (v - n.getBoundingClientRect().top).toFixed(1) + 'px)' }, { transform: 'none' }], 300, 'cubic-bezier(.2,.9,.25,1)'); }   // die Kacheln rücken nach, statt zu springen
  function zeig(key, bau) {
    if (jetztDran === key) return; jetztDran = key; if (teil) { var alt = teil; teil = null; if (key || apBew.ruhig() || !alt.offsetParent) alt.remove(); else { alt.inert = true; apBew.spiel(alt, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.97)' }], 180); setTimeout(function () { weg(alt); }, 170); } } if (!key) return;
    var nach = document.querySelector('.g-kacheln'); if (!nach) { jetztDran = ''; return; } teil = el('section', 'flaeche hinweis'); teil.setAttribute('aria-label', 'Hinweis von AP'); bau(teil); var vorn = teil.classList.contains('morgen') && teil.dataset.art === 'voll', von = nach.getBoundingClientRect().top; if (vorn) nach.before(teil); else nach.after(teil); if (apBew.ruhig() || !teil.offsetParent) return; apBew.spiel(teil, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 320);
    if (vorn) { var hier = teil; von -= nach.getBoundingClientRect().top; if (von) apBew.spiel(nach, [{ transform: 'translateY(' + von.toFixed(1) + 'px)' }, { transform: 'none' }], 320, 'cubic-bezier(.2,.9,.25,1)'); hier.inert = true; setTimeout(function () { hier.inert = false; }, 340); }   // rückt sanft dazwischen, und wer gerade auf eine Kachel tippt, trifft nicht aus Versehen einen Knopf
  }
  function text(t, vor, stark, nach) { var p = el('p', 'hi-text'); p.append(vor || '', el('b', null, stark), nach || ''); t.append(p); }
  function wege(t, l) { var k = el('div', 'knoepfe'); l.filter(Boolean).forEach(function (x) { k.append(G.knopf(x[0], function () { if (k.inert) return; haptik(x[2] === 'an'); k.inert = true; x[1](); }, x[2])); }); t.append(k); }
  function schauen() {
    if (window.apNach && !apNach.da) return;   // die Hinweise anderer Dateien laden noch, danach schaut AP einmal richtig nach
    var da = document.querySelector('.g-kacheln'); if (!da || !da.offsetParent || document.hidden || document.getElementById('heim') || document.querySelector('.flaeche.hinweis :focus')) return; var r = regeln(), j = new Date(), alle = apPlan.todos(), m = merk(), l = bekannte(), g = null; if (jetztDran.indexOf('n:') === 0 && teil && alle.some(function (a) { return !a.erledigt && jetztDran.indexOf('n:' + a.zu + '>') === 0; }) && !(m[jetztDran] || {}).aus) return;   // steht schon da
    V.nachziehen(alle, l, j).some(function (x) { var y = sicherer(x, alle, l, j); if (y && !(m['n:' + y.zu + '>' + y.neu] || {}).aus) g = y; return !!g; });
    if (g) { zeig('n:' + g.zu + '>' + g.neu, function (t) { passt(t, g); }); return; }
    var ruf = gerufen ? aufRuf(alle, j) : null; if (ruf) { zeig(mitTag(ruf) + '!', function (t) { frage(t, ruf); }); return; }
    var rest = r.dran ? abends(alle, j, m) : null, ruhe = !!(m['a:' + V.tagText(j)] || {}).aus;   // abends eine Frage für alles, und danach ist für heute Ruhe
    if (rest) { zeig('a:' + V.tagText(j), function (t) { abend_(t, rest, j); }); return; }
    var rutsch = r.tag && !ruhe && window.apBegleiter && !(m['r:' + V.tagText(j)] || {}).aus ? apBegleiter.verrutscht(alle, j) : []; if (rutsch.length > 2) { zeig('r:' + V.tagText(j) + rutsch.length, function (t) { rutsch_(t, rutsch, j); }); return; }
    var tb = window.apBegleiter ? apBegleiter.hinweis(j, m) : null; if (tb) { zeig(tb.key + (tb.morgen ? tb.art + JSON.stringify([tb.art === 'voll' ? tb.r.satz : '', tb.zeilen]) : tb.text), function (t) { (tb.morgen ? morgen_ : tag_)(t, tb); }); return; }
    var um = window.apMelden ? apMelden.hinweis() : null; if (um) { zeig(um.key, function (t) { t.append(el('p', 'hi-text', um.text)); wege(t, [[um.wege[0][0], um.wege[0][1], 'an'], um.wege[1]]); }); return; }
    var q = ruhe ? null : V.dran({ aufgaben: alle, termine: heutige(), jetzt: j, merk: m, regeln: { an: r.dran, warten: r.warten, amTag: r.amTag, von: r.von, bis: r.bis, was: r.was } }); if (q) { if (jetztDran.split('>')[0] !== q.key) cacheSchreiben('dran', V.gefragt(m, q, j)); zeig(mitTag(q), function (t) { frage(t, q); }); return; }
    var oft = r.dran && !ruhe && window.apGedaechtnis ? apGedaechtnis.oftVerschoben(alle) : null; if (oft) { zeig('s:' + oft.x.id, function (t) { zuGross(t, oft, j); }); return; }
    var da_ = r.voraus && !ruhe ? alle.map(function (x) { return V.danach(x, +j); }).filter(function (x) { return x && !(m[x.key] || {}).aus && !alle.some(function (y) { return y.text === x.text; }); })[0] : null; if (da_) { zeig(da_.key, function (t) { danach_(t, da_); }); return; }
    var wo = r.woche && !ruhe && window.apWoche ? apWoche.hinweis(j, m) : null; if (wo) { zeig('wo:' + wo, function (t) { apWoche.fragen(t, wo, wege, text); }); return; }
    var luecke = r.voraus ? frei(alle, j) : 0; if (luecke) { zeig('l:' + luecke.key, function (t) { luecke_(t, luecke); }); return; }
    var v = r.voraus ? l.sort(function (a, b) { return new Date(a.start) - new Date(b.start); }).filter(function (t) { var n = (new Date(t.start) - j) / 864e5; return n > 0 && n < 8 && (!t.serie || /geb/i.test(t.titel)); }).map(function (t) { var x = V.fuer({ termin: t, jetzt: j, aufgaben: alle }); return x && !(m['v:' + x.zu] || {}).aus && !alle.some(function (a) { return a.zu === x.zu; }) ? Object.assign(x, { wann: t.start }) : null; }).filter(Boolean)[0] : null;
    if (v) { zeig('v:' + v.zu, function (t) { voraus(t, v); }); return; }
    var w = window.apGedaechtnis ? apGedaechtnis.vermutung() : null; if (w && !heuteGefragt(m, j, w.key)) { zeig('w:' + w.key, function (t) { lernfrage(t, w, j); }); return; }
    if (window.apGedaechtnis && apGedaechtnis.darfFragen() && apGedaechtnis.gross() > 1 && !heuteGefragt(m, j, 'erlaubnis')) { zeig('w:erlaubnis', function (t) { erlaubnis(t); }); return; } zeig('');
  }
  // ── Lernen mit Nachfrage ── höchstens eine solche Frage in zwei Tagen, und immer als Letztes
  function heuteGefragt(m, j, key) { var x = m['w:zuletzt']; return !!x && x.key !== key && x.tag > V.tagText(plusTage(j, -2)); }
  function gefragt(key) { var m = merk(); m['w:zuletzt'] = { key: key, tag: V.tagText(new Date()) }; cacheSchreiben('dran', m); }
  function lernfrage(t, w, j) {
    gefragt(w.key); t.append(el('p', 'hi-text', w.text)); wege(t, [['Ja', function () { var r = apGedaechtnis.bestaetigt(w); schauenBald(); if (r) apRueck('Gemerkt', function () { apGedaechtnis.zurueck(r); apGedaechtnis.abgelehnt(w.key); }); }, 'an'], ['Nein', function () { apGedaechtnis.abgelehnt(w.key); schauenBald(); }], ['Diesmal anders', function () { apGedaechtnis.abgelehnt(w.key, V.tagText(plusTage(j, 14))); schauenBald(); }, 'leise']]);
  }
  function erlaubnis(t) { gefragt('erlaubnis'); apGedaechtnis.darfFragen(true); text(t, '', 'Soll ich mit der Zeit dazulernen?', ' Ich achte dann darauf, wie lange du für etwas einplanst und zu welcher Tageszeit. Das bleibt auf diesem Gerät, und bevor ich mir etwas merke, frage ich dich.'); wege(t, [['Ja, gern', function () { apGedaechtnis.erlaube('ja'); toast('Mach ich. Abschalten geht unter „Gedächtnis“.'); schauenBald(); }, 'an'], ['Nein danke', function () { apGedaechtnis.erlaube('nein'); schauenBald(); }, 'leise']]); }
  // Dreimal verschoben heißt meistens: zu groß oder zu unklar. Dann lieber ein erster Schritt von zehn Minuten als ein viertes „morgen“
  function zuGross(t, o, j) {
    var x = o.x, schritt = V.anfang(x.text), was = schritt.slice(schritt.lastIndexOf(': ') + 2), spaet = j.getHours() >= regeln().bisTag - 1, heute = V.tagText(j), morgen = V.tagText(plusTage(tagAnfang(j), 1)), dann = V.tagText(plusTage(tagAnfang(j), spaet ? 2 : 1)); text(t, '', x.text, ' hast du jetzt ' + (o.n === 3 ? 'dreimal' : zahl(o.n).toLowerCase() + ' Mal') + ' verschoben. Fang klein an: ' + was.charAt(0).toUpperCase() + was.slice(1) + ', zehn Minuten.');
    wege(t, [[spaet ? 'Morgen anfangen' : 'Heute anfangen', function () { var war = { plan: x.plan || null }, w = {}, id = apPlan.neu(schritt, { dauer: 10, plan: spaet ? morgen : heute }); apGedaechtnis.lassRuhe(x.id); if (!x.bis || String(x.bis).slice(0, 10) >= dann) { w[x.id] = { plan: dann }; apPlan.schreiben(w); } apRueck('Erster Schritt steht auf der Liste', function () { var a = {}; a[x.id] = war; apPlan.schreiben(a); var y = apPlan.todos().filter(function (z) { return z.id === id || z.cid === id || z.text === schritt && !z.erledigt; })[0]; if (y) listeAktion({ aktion: 'liste_weg', name: 'todo', id: y.id, still: true }); }); schauenBald(); }, 'an'],
      ['Streichen', function () { var f = {}; ['dauer', 'bis', 'plan', 'wichtig', 'zu'].forEach(function (k) { if (x[k] !== undefined) f[k] = x[k]; }); listeAktion({ aktion: 'liste_weg', name: 'todo', id: x.id, still: true }); apRueck('Gestrichen. Eine Sache weniger', function () { apPlan.neu(x.text, f); }); schauenBald(); }], ['So lassen', function () { apGedaechtnis.lassRuhe(x.id); schauenBald(); }, 'leise']]);
  }
  // Abends auf einmal aufräumen, statt nach jeder Kleinigkeit einzeln zu fragen
  function abends(alle, j, m) { if (j.getHours() < 19 || (m['a:' + V.tagText(j)] || {}).aus) return null; var tag = V.tagText(j), l = alle.filter(function (x) { return !x.erledigt && x.plan && String(x.plan).slice(0, 10) <= tag && (String(x.plan).length === 10 || P.lies(x.plan).d < j); }); return l.length > 1 ? l : null; }
  function abend_(t, l, j) {
    var tag = V.tagText(j), morgen = V.tagText(plusTage(tagAnfang(j), 1)); function gesehen() { var m = merk(); m['a:' + tag] = { aus: 1, tag: tag }; cacheSchreiben('dran', m); schauenBald(); }
    text(t, '', zahl(l.length) + ' Sachen', (l.every(function (x) { return String(x.plan).slice(0, 10) === tag; }) ? ' sind heute' : ' sind') + ' liegen geblieben. Kein Stress: Soll ich sie auf morgen legen?'); wege(t, [['Auf morgen', function () { var w = {}, alt = {}; l.forEach(function (x) { w[x.id] = { plan: morgen }; alt[x.id] = { plan: x.plan }; }); apPlan.schreiben(w).then(function () { gesehen(); apRueck('Alles auf morgen gelegt', function () { apPlan.schreiben(alt); }); }, geht); }, 'an'], ['Zeig mal', function () { gesehen(); zeigeAnsicht('todo'); }], ['So lassen', gesehen, 'leise']]);
  }
  // Fällt heute ein Termin aus oder rückt er weg, ist auf einmal Zeit. AP merkt sich dafür nur, was heute noch kommen sollte
  var vorhin = null, lueckeDa = null;
  function frei(alle, j) {
    if (!HEUTE || !HEUTE.termine || HEUTE.tag !== tagSchluessel(j)) return null; var jetzt = {}; alsT(HEUTE.termine).forEach(function (t, i) { if (!t.ganz && !t.nurErinnern && t.start > j) jetzt[HEUTE.termine[i].id] = { a: +t.start, e: +t.ende, titel: HEUTE.termine[i].titel }; });
    if (vorhin && vorhin.tag === HEUTE.tag) Object.keys(vorhin.l).forEach(function (id) { var w = vorhin.l[id]; if ((!jetzt[id] || Math.abs(jetzt[id].a - w.a) >= 18e5) && w.a > +j && w.e - w.a >= 18e5 && !Object.keys(jetzt).some(function (x) { return jetzt[x].a < w.e && jetzt[x].e > w.a; })) lueckeDa = { key: id + w.a, a: w.a, e: w.e, titel: w.titel, seit: +j }; });
    vorhin = { tag: HEUTE.tag, l: jetzt }; if (lueckeDa && (lueckeDa.e < +j || +j - lueckeDa.seit > 36e5)) lueckeDa = null; return lueckeDa && alle.some(function (x) { return !x.erledigt; }) ? lueckeDa : null;
  }
  // Der Tag läuft anders als geplant: eine Frage für alles statt vieler einzelner
  function rutsch_(t, l, j) {
    function gesehen() { var m = merk(); m['r:' + V.tagText(j)] = { aus: 1, tag: V.tagText(j) }; cacheSchreiben('dran', m); schauenBald(); } text(t, '', zahl(l.length) + ' Sachen', ' sind heute schon überfällig. Passiert. Soll ich den Rest vom Tag neu sortieren?');
    wege(t, [['Neu sortieren', function () { gesehen(); zeigeAnsicht('chat'); senden('Mein Tag ist durcheinander'); }, 'an'], ['Zeig mal', function () { gesehen(); zeigeAnsicht('todo'); }], ['So lassen', gesehen, 'leise']]);
  }
  // Das Morgenbriefing. Begrüßt wird oben schon, hier steht nur, was zählt. art: 'voll' einmal am Morgen, 'kurz' was noch drängt, 'neu' was seitdem dazugekommen ist (briefing.js entscheidet)
  function morgen_(t, x) {
    var r = x.r, tag = V.tagText(new Date()); function merke(w) { var m = merk(); m[x.key] = Object.assign({}, m[x.key], { tag: tag, g: ((m[x.key] || {}).g || []).concat(r.gruende).filter(function (g, i, l) { return l.indexOf(g) === i; }).slice(-12) }, w); if (!w.bis) delete m[x.key].bis; cacheSchreiben('dran', m); } function weg(w) { merke(w); schauenBald(); }
    t.classList.add('morgen'); t.dataset.art = x.art; t.setAttribute('aria-label', 'Dein Morgen'); if (x.art === 'voll') { if (r.zeit.length || r.ganz.length || r.unklar || !x.zeilen.length) t.append(el('p', 'hi-text', r.satz)); if (!(merk()[x.key] || {}).seit) merke({ seit: Date.now() }); apBegleiter.gezeigt(x); if (window.apGesehen) apGesehen('morgen'); } else if (x.art === 'neu') t.append(el('p', 'hi-vor', 'Neu seit heute früh'));
    if (x.zeilen.length) { var l = el('ul', 'hi-zeilen'); x.zeilen.forEach(function (z) { var p = el('li'); p.append(ico(z[0]), el('span', null, z[1])); l.append(p); }); t.append(l); }
    var haupt = r.stoss ? ['Konflikt ansehen', function () { weg({ aus: 1 }); apZumTag(new Date()); }, 'an'] : r.knopf === 'plan' || x.zeilen.some(function (z) { return / noch keinen festen Platz\.$| noch Platz\.$/.test(z[1]); }) ? ['Tag planen', function () { weg({ aus: 1 }); zeigeAnsicht('chat'); senden('Plane meinen Tag'); }, 'an'] : null;
    wege(t, [haupt, haupt && ['Später', function () { weg({ bis: Date.now() + 72e5, seit: 0 }); }], ['Alles klar', function () { weg({ aus: 1 }); }, haupt ? 'leise' : 'an']]);
  }
  function tag_(t, x) {   // abends, nur wenn es sich lohnt (begleiter.js)
    function gesehen() { var m = merk(); m[x.key] = { aus: 1, tag: V.tagText(new Date()) }; cacheSchreiben('dran', m); schauenBald(); } t.append(el('p', 'hi-text', x.text));
    wege(t, [x.knopf === 'morgen' ? ['Zeig mir morgen', function () { gesehen(); zeigeAnsicht('chat'); senden('Was ist morgen wichtig?'); }, 'an'] : null, ['Alles klar', gesehen, x.knopf ? 'leise' : 'an']]);
  }
  // Bewerbung raus, Retoure weg, Antrag gestellt: Jetzt sind andere dran. AP merkt sich, wann man nachhaken sollte
  function danach_(t, x) {
    function gesehen() { var m = merk(); m[x.key] = { aus: 1, tag: V.tagText(new Date()) }; cacheSchreiben('dran', m); schauenBald(); } var wann = x.wochen === 1 ? 'einer Woche' : zahl(x.wochen).toLowerCase() + ' Wochen';
    text(t, '', x.satz, ' Falls sich niemand meldet: Soll ich dich in ' + wann + ' ans Nachfragen erinnern?'); wege(t, [['Ja, in ' + wann, function () { var v = { liste: [{ text: x.text, tag: x.tag, dauer: 10 }] }; anlegen(v); gesehen(); apRueck('Steht am ' + tagWort(x.tag).replace(/\.$/, '') + '. auf deiner Liste', function () { wegnehmen(v); }); }, 'an'], ['Nicht nötig', gesehen, 'leise']]);
  }
  function luecke_(t, x) { text(t, '', hhmm(new Date(x.a)) + ' bis ' + hhmm(new Date(x.e)), ' ist jetzt frei. Magst du etwas dorthin legen?'); wege(t, [['Zeig mal', function () { lueckeDa = null; zeigeAnsicht('chat'); senden('Ich habe heute von ' + hhmm(new Date(x.a)) + ' bis ' + hhmm(new Date(x.e)) + ' Uhr Zeit. Plane meine Aufgaben ein.'); }, 'an'], ['Frei lassen', function () { lueckeDa = null; schauenBald(); }, 'leise']]); }
  function heutige() { return HEUTE && HEUTE.termine ? HEUTE.termine.map(function (t) { return { id: t.id, titel: t.titel, start: t.start, nurErinnern: !!window.apNurErinnern && apNurErinnern(t) }; }) : []; }
  function alsT(l) { return l.map(function (t) { return { start: new Date(t.start), ende: new Date(t.ende || t.start), ganz: !!t.ganz, nurErinnern: !!window.apNurErinnern && apNurErinnern(t) }; }); }
  function passt(t, g) {
    function gesehen() { var m = merk(); m['n:' + g.zu + '>' + g.neu] = { aus: 1, tag: V.tagText(new Date()) }; cacheSchreiben('dran', m); } var n = g.aufgaben.length, was = n === 1 ? 'Eine Vorbereitung hängt daran.' : zahl(n) + ' Vorbereitungen hängen daran.';
    if (g.art === 'verschoben') { text(t, '', g.titel, ' ist jetzt ' + (/^(heute|morgen)$/.test(tagWort(g.neu)) ? '' : 'am ') + tagWort(g.neu).replace(/\.$/, '') + '. ' + was); wege(t, [['Mitverschieben', function () { var alt = {}; apPlan.todos().forEach(function (x) { if (g.werte[x.id]) alt[x.id] = { zu: x.zu, plan: x.plan || null, bis: x.bis || null }; }); apPlan.schreiben(g.werte).then(function () { apRueck('Vorbereitungen mitverschoben', function () { apPlan.schreiben(alt); }); }, geht); schauenBald(); }, 'an'], ['So lassen', function () { gesehen(); schauenBald(); }, 'leise']]); return; }
    text(t, 'Am ' + V.lies(g.alt).getDate() + '.' + (V.lies(g.alt).getMonth() + 1) + '. steht der Termin nicht mehr im Kalender. Brauchst du das noch? ', g.aufgaben.map(function (a) { return a.text; }).join(', ')); wege(t, [['Nicht mehr nötig', function () { var ids = g.aufgaben.map(function (a) { return a.id; }), l = apPlan.todos().filter(function (x) { return ids.indexOf(x.id) >= 0; }); l.forEach(function (x) { listeAktion({ aktion: 'liste_weg', name: 'todo', id: x.id, still: true }); }); gesehen(); apRueck(l.length === 1 ? 'Aufgabe entfernt' : l.length + ' Aufgaben entfernt', function () { l.forEach(function (x) { var f = {}; ['dauer', 'bis', 'plan', 'wichtig', 'zu'].forEach(function (k) { if (x[k] !== undefined) f[k] = x[k]; }); apPlan.neu(x.text, f); }); }); schauenBald(); }, 'an'], ['Behalten', function () { gesehen(); schauenBald(); }, 'leise']]);
  }
  // Von einer Mitteilung aus geöffnet: genau diese Aufgabe steht dann vorn, auch wenn AP sonst gerade nicht fragen würde
  var gerufen = null;
  function rufen(id) { gerufen = { id: id, bis: Date.now() + 3e5 }; if (window.zeigeAnsicht) zeigeAnsicht('heute'); if (!LISTEN.todo) ladeListe('todo'); jetztDran = ''; schauenBald(60); }
  function aufRuf(alle, j) {
    if (Date.now() > gerufen.bis) { gerufen = null; return null; } var x = alle.filter(function (y) { return y.id === gerufen.id; })[0], p = x && P.lies(x.plan); if (!x) return null;   // Liste noch unterwegs
    if (x.erledigt) { gerufen = null; toast('„' + x.text + '“ ist schon erledigt'); return null; }
    if (p && p.uhr && p.d > j) { gerufen = null; toast('„' + x.text + '“ ist für ' + (gleicherTag(p.d, j) ? hhmm(p.d) : tagWort(V.tagText(p.d))) + ' geplant'); return null; }
    return p && p.uhr ? { art: 'aufgabe', key: 'p:' + x.id + '|' + x.plan, id: x.id, titel: x.text, war: p.d } : { art: 'frist', key: 'b:' + x.id + '|' + (x.bis || ''), id: x.id, titel: x.text, war: j };
  }
  function abhaken(q) { var x = (LISTEN.todo || []).filter(function (y) { return y.id === q.id; })[0]; if (x && !x.erledigt) listeAktion({ aktion: 'liste_ab', name: 'todo', id: q.id }); gerufen = null; }
  function lassGut(q, feld) { var x = apPlan.todos().filter(function (y) { return y.id === q.id; })[0], w = {}; if (x && x[feld]) { w[q.id] = { frag: x[feld] }; apPlan.schreiben(w).catch(function () {}); } gerufen = null; }   // gilt auf allen Geräten und auch für Mitteilungen
  function fristFrage(t, q, vergiss) {
    var x = apPlan.todos().filter(function (y) { return y.id === q.id; })[0] || {}, wann = x.bis ? tagWort(V.tagText(V.lies(x.bis))) : ''; text(t, '', q.titel, wann ? ' muss ' + (/^(heute|morgen)$/.test(wann) ? wann : 'bis ' + wann) + ' fertig sein und hat noch keinen Platz im Tag.' : ' hat noch keinen Platz im Tag.');
    wege(t, [['Zeit freihalten', function () {
      apPlan.platz(q.id).then(function (s) { if (!s) { t.textContent = ''; text(t, 'Heute und morgen finde ich keine Lücke für ', q.titel, '. Soll ich den Tag neu sortieren?'); wege(t, [['Ja, zeig mal', function () { gerufen = null; vergiss({ aus: 1 }); zeigeAnsicht('chat'); senden('Plane meinen Tag'); schauenBald(); }, 'an'], ['Lass gut sein', function () { gerufen = null; vergiss({ aus: 1 }); schauenBald(); }, 'leise']]); return; }
        var w = {}, d = P.lies(s).d, min = x.dauer || apPlan.schaetze(q.titel, apPlan.gelernt()); w[q.id] = { plan: s }; gerufen = null; return apPlan.schreiben(w).then(function () { vergiss({ aus: 1 }); schauenBald(); apRueck((gleicherTag(d, new Date()) ? 'Heute' : 'Morgen') + ' um ' + hhmm(d) + ' freigehalten, ' + P.spanne(min), function () { w[q.id] = { plan: x.plan || null }; apPlan.schreiben(w); }); }); }).catch(geht);
    }, 'an'], ['Schon erledigt', function () { abhaken(q); schauenBald(); }], ['Nicht mehr fragen', function () { vergiss({ aus: 1 }); lassGut(q, 'bis'); schauenBald(); }, 'leise']]);
  }
  // Verpasste Lerneinheit: der nächste Tag, an dem sie wirklich hineinpasst. Er gehört zum Schlüssel: Kommt der Kalender später als die Aufgaben, wird die Frage mit dem richtigen Tag neu gezeichnet
  function ausweg(q) { return q.art === 'aufgabe' && window.apLernen && apLernen.ausweich(q.id, alsT(bekannte())) || null; }
  function mitTag(q) { var a = ausweg(q); return q.key + (a ? '>' + a.tag : ''); }
  function frage(t, q) {
    var j = new Date(), heute = gleicherTag(q.war, j), abend = new Date(j.getFullYear(), j.getMonth(), j.getDate(), 19), bald = new Date(Math.ceil((+j + 18e5) / 3e5) * 3e5), morgen = plusTage(tagAnfang(j), 1);
    function vergiss(fest) { var m = merk(); m[q.key] = Object.assign({}, m[q.key], { tag: V.tagText(j) }, fest); cacheSchreiben('dran', m); }
    function auf(d, ohneZeit) {
      gerufen = null;
      if (q.art === 'aufgabe') { var w = {}, alt = {}, x = apPlan.todos().filter(function (y) { return y.id === q.id; })[0]; w[q.id] = { plan: ohneZeit ? V.tagText(d) : P.zeitText(d) }; alt[q.id] = { plan: x ? x.plan : null }; apPlan.schreiben(w).then(function () { apRueck('Verschoben auf ' + (ohneZeit ? tagWort(V.tagText(d)) : hhmm(d)), function () { apPlan.schreiben(alt); }); }, geht); }
      else { var s = ohneZeit ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), q.war.getHours(), q.war.getMinutes()) : d; einreihen({ aktion: 'aendern', id: q.id, start: q.start, neuStart: s.toISOString() }, { ok: function (r) { if (r && r.typ === 'geaendert') toast('Erinnerung verschoben auf ' + (ohneZeit ? 'morgen, ' : '') + hhmm(s)); else geht(); aktualisieren(); }, fehler: geht }); vergiss({ aus: 1 }); }
      schauenBald();
    }
    if (q.art === 'frist') { fristFrage(t, q, vergiss); return; }
    var lern = ausweg(q), wann = lern && tagWort(lern.tag); if (lern) morgen = V.lies(lern.tag);
    text(t, '', q.titel, (heute ? ' war um ' + hhmm(q.war) + ' dran.' : ' war ' + (gleicherTag(q.war, plusTage(j, -1)) ? 'gestern' : 'am ' + q.war.toLocaleDateString('de-DE', { weekday: 'long' })) + ' dran.') + ' Geschafft?' + (lern && wann !== 'heute' ? ' Sonst ist ' + (/^morgen$/.test(wann) ? wann : 'am ' + wann.replace(/\.$/, '')) + (lern.schule ? ' nach der Schule' : '') + ' Platz.' : ''));
    wege(t, [['Erledigt', function () { if (q.art === 'aufgabe') abhaken(q); else vergiss({ aus: 1 }); schauenBald(); }, 'an'], ['In 30 Min.', function () { auf(bald); }], abend - j > 36e5 && ['Heute Abend', function () { auf(abend); }], [wann && wann !== 'heute' ? wann.charAt(0).toUpperCase() + wann.slice(1) : 'Morgen', function () { auf(wann === 'heute' ? plusTage(tagAnfang(j), 1) : morgen, true); }], ['Nicht mehr fragen', function () { vergiss({ aus: 1 }); if (q.art === 'aufgabe') lassGut(q, 'plan'); schauenBald(); }, 'leise']]);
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

  // ── Einstellungen „Mitdenken“ ── was AP sich merkt, hat seine eigene Seite (gedaechtnis.js)
  function seite() {
    var s = document.querySelector('.einst-seite[data-seite="mitdenken"]'); if (!s) return; s.textContent = ''; var r = regeln();
    function wahl(k, name, l) { var w = el('label', null, name), f = el('select'); f.id = 'mit-' + k; w.htmlFor = f.id; l.forEach(function (x) { var o = el('option', null, x[1]); o.value = x[0]; if (String(x[0]) === String(r[k])) o.selected = true; f.append(o); }); f.onchange = function () { setze(k, isNaN(f.value) ? f.value : +f.value); jetztDran = ''; schauenBald(); regelnMelden(); }; s.append(w, f); }
    function uhr(von, bis) { var l = []; for (var h = von; h <= bis; h++) l.push([h, h + ':00']); return l; }
    wahl('beginn', 'Meine Woche beginnt am', [[1, 'Montag'], [0, 'Sonntag'], [6, 'Samstag']]);
    wahl('abTag', 'Nichts planen vor', uhr(5, 12)); wahl('bisTag', 'Nichts planen nach', uhr(16, 23));
    if (window.apEinst) { var m = el('button', 'einst-link'); m.type = 'button'; m.append(ico('glocke'), el('span', null, 'Worüber AP sich meldet')); m.onclick = function () { haptik(); apEinst('mitteilungen'); if (window.apMelden) { apMelden.neu(); apMelden.holen(); } }; s.append(m); }
    if (window.apEinst && window.apGedaechtnis) { var g = el('button', 'einst-link'); g.type = 'button'; g.append(ico('ich'), el('span', null, 'Was AP sich gemerkt hat')); g.onclick = function () { haptik(); apEinst('gedaechtnis'); }; s.append(g); }
  }

  function regelnMelden() { if (window.apFragen) apFragen.melden(); }   // dieselben Regeln gelten auch für Mitteilungen (push.js)
  function vonDraussen() { var m = /^#frage=([^&]{1,60})$/.exec(location.hash); if (!m) return; history.replaceState(history.state, '', location.pathname + location.search); try { rufen(decodeURIComponent(m[1])); } catch (e) {} }
  if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.ap === 'frage') rufen(String(e.data.id || '')); if (e.data && e.data.ap === 'abgleich' && window.apKonto) apKonto.sync(); });
  window.addEventListener('hashchange', vonDraussen); vonDraussen();
  function offenFuer(t) { var x = V.fuer({ termin: t, jetzt: new Date(), aufgaben: apPlan.todos() }); return x && !(merk()['v:' + x.zu] || {}).aus && !apPlan.todos().some(function (a) { return a.zu === x.zu; }) ? Object.assign(x, { wann: t.start }) : null; }   // Gibt es dafür Vorschläge, die noch keiner angenommen oder abgelehnt hat?
  window.apMit = { fristDazu: fristDazu, karte: karte, tagWort: tagWort, offen: offenFuer, anlegen: function (v) { var n = anlegen(v); erledigtFuer(v.zu); return steht(n); }, lass: function (v) { erledigtFuer(v.zu); }, rufen: rufen, regeln: regeln, setze: function (k, w) { setze(k, w); seite(); }, zeiten: zeiten, anbieten: anbieten, antwort: antwort, seite: seite, schauen: schauen, bald: schauenBald, morgen: function () { var m = merk(), k = 'mo:' + V.tagText(new Date()); if (m[k]) { delete m[k]; cacheSchreiben('dran', m); } jetztDran = jetztDran.indexOf('mo:') === 0 ? '' : jetztDran; schauenBald(); }, karte: karte, anlegen: anlegen, wegnehmen: wegnehmen, steht: steht, erledigtFuer: erledigtFuer };
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-seite-auf="mitdenken"]')) seite(); }, true); seite();
  document.addEventListener('ap-monate', function () { schauenBald(); }); document.addEventListener('visibilitychange', function () { if (!document.hidden) schauenBald(); }); document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('nav')) schauenBald(500); }); setInterval(schauen, 60000);
  schauenBald(1500);   // erst steht „Heute“, dann denkt AP mit
})();
