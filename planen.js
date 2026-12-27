// AP – Planen: verbindet den Planer (planer.js) mit der App. Sätze wie „Ich hab verschlafen“ bekommen eine Karte mit dem neuen Tag,
// gespeichert wird erst nach „Plan übernehmen“, und „Rückgängig“ stellt die alten Werte wieder her. Termine fasst hier nichts an.
// Dauer, Frist und geplante Zeit hängen als Zusatzfelder am To-do (Aktion liste_plan). Der Google-Teil kennt sie ab Version 7. Bei älteren bleiben sie auf dem Gerät und ziehen um, sobald er erneuert ist.
(function () {
  'use strict';
  var P = window.ApPlaner, G = window.apGespraech; if (!P || !G || typeof LISTEN === 'undefined') return;
  var FELDER = ['dauer', 'bis', 'plan', 'wichtig', 'zu', 'frag'];   // frag: „Nicht mehr fragen“ gilt genau für diesen Plan oder diese Frist, auf allen Geräten

  // ── Daten ──
  function ganz() { return GAST || typeof SERVER_V === 'number' && SERVER_V >= 7; }   // der Speicher selbst kennt die Zusatzfelder
  function daneben() { var s = GAST ? null : cacheLesen('plan'); return ganz() ? s && Object.keys(s).length ? s : null : s || {}; }   // nur mit AP-Link
  // Google-Teil erneuert: Was bisher nur auf diesem Gerät stand, geht einmal hinüber. Was dort schon steht (anderes Gerät), gilt
  var zieht = false;
  function hinueber() {
    var s = !GAST && ganz() && !zieht && LISTEN.todo && daneben(); if (!s) return; umziehen(s); var w = {}, n = 0;
    LISTEN.todo.forEach(function (x) { var f = {}, da = s[x.id]; if (da) { FELDER.forEach(function (k) { if (da[k] !== undefined && x[k] === undefined) f[k] = da[k]; }); if (Object.keys(f).length) { w[x.id] = f; n++; } } });
    if (!n) { cacheSchreiben('plan', {}); return; } zieht = true;
    einreihen({ aktion: 'liste_plan', name: 'todo', werte: w }, { ok: function (r) { zieht = false; if (r && r.eintraege) { cacheSchreiben('plan', {}); neuBerechnen('todo'); } }, fehler: function () { zieht = false; } });
  }
  // Frisch angelegt heißt ein Eintrag noch „neu-…“. Sobald Google ihm eine Nummer gegeben hat, ziehen seine Felder dorthin um
  function umziehen(s) { var neu = false; (LISTEN.todo || []).forEach(function (x) { var alt = x.cid || ECHT[x.id]; if (alt && alt !== x.id && s[alt]) { s[x.id] = Object.assign({}, s[alt], s[x.id]); delete s[alt]; neu = true; } }); return neu; }
  function todos() { var s = daneben(); if (s && umziehen(s)) cacheSchreiben('plan', s); return (LISTEN.todo || []).map(function (x) { return s && s[x.id] ? Object.assign({}, x, s[x.id]) : x; }); }
  function felderVon(x) { var f = {}; FELDER.forEach(function (k) { if (x[k] !== undefined) f[k] = x[k]; }); return f; }
  function schreiben(werte) { if (window.apGedaechtnis) apGedaechtnis.verschoben(todos(), werte); return ablegen(werte); }
  function ablegen(werte) {   // { id: { feld: wert oder null } } → Promise
    return new Promise(function (ok, nein) {
      if (ganz()) { var rest = daneben(); if (rest) { Object.keys(werte).forEach(function (id) { if (rest[id]) Object.keys(werte[id]).forEach(function (k) { delete rest[id][k]; }); }); cacheSchreiben('plan', rest); } einreihen({ aktion: 'liste_plan', name: 'todo', werte: werte }, { ok: function (r) { if (r && r.eintraege) ok(); else nein(r); }, fehler: nein }); neuBerechnen('todo'); return; }
      var s = daneben(), da = {}; umziehen(s); (LISTEN.todo || []).forEach(function (x) { da[x.id] = 1; });
      Object.keys(werte).forEach(function (id) { s[id] = Object.assign({}, s[id], werte[id]); Object.keys(s[id]).forEach(function (k) { if (s[id][k] === null) delete s[id][k]; }); });
      Object.keys(s).forEach(function (id) { if (LISTEN.todo && !da[id] || !Object.keys(s[id]).length) delete s[id]; }); cacheSchreiben('plan', s); neuBerechnen('todo'); ok();
    });
  }
  function neu(text, felder) {   // To-do anlegen und gleich einplanen. Gibt die Nummer zurück, unter der es sich wiederfindet (id oder cid)
    var d = { aktion: 'liste_neu', name: 'todo', text: text, genau: true }, w = {}; listeAktion(d); if (ganz()) { einreihen({ aktion: 'liste_plan', name: 'todo', id: d.tmp, felder: felder }); neuBerechnen('todo'); } else { w[d.tmp] = felder; schreiben(w); } return d.tmp;
  }
  // Der nächste freie Platz für eine einzelne Aufgabe: heute, sonst morgen, spätestens am Tag der Frist. → Promise mit „2026-12-16T16:20“ oder null
  function platz(id) {
    return holen(plusTage(new Date(), 1)).then(function (d) {
      var x = d.aufgaben.filter(function (a) { return a.id === id; })[0]; if (!x) return null; var j = new Date(), frist = x.bis && P.lies(x.bis), fest = d.aufgaben.filter(function (a) { return a.id !== id && !a.erledigt && (P.lies(a.plan) || {}).uhr; }).map(function (a) { var s = P.lies(a.plan).d; return { id: a.id, titel: a.text, start: s, ende: new Date(+s + (a.dauer || P.schaetze(a.text, gelernt())) * 6e4) }; });
      for (var i = 0; i < 2; i++) {
        var tag = plusTage(tagAnfang(j), i); if (i && frist && tag > frist.d) return null; var u = umfeld(d.termine, i ? tag : j, 2);
        var p = P.plane({ jetzt: i ? tag : j, termine: u.termine.concat(fest), meide: u.meide, wunsch: u.wunsch, gelernt: gelernt(), regeln: window.apMit ? apMit.zeiten() : null, aufgaben: [Object.assign({}, x, { plan: undefined })] }), da = p.plan.filter(function (y) { return y.id === id; })[0]; if (da) return da.start;
      } return null;
    });
  }
  function gelernt() { return gemerktLesen('gelernt') || {}; }
  function mitnehmen(name, x, nummer) { var f = felderVon(x); if (ganz() && Object.keys(f).length) einreihen({ aktion: 'liste_plan', name: name, id: nummer, felder: f }); }   // gelöscht und zurückgeholt (extras.js)
  function alsTermine(l) { return (l || []).map(function (t) { return { id: t.id, titel: t.titel, start: new Date(t.start), ende: new Date(t.ende || t.start), ganz: !!t.ganz, nurErinnern: !!window.apNurErinnern && apNurErinnern(t), farbe: katFarbe(t) }; }); }
  function holen(am) {   // am: Tag, um den es geht. Ohne Angabe heute und morgen
    var h = tagAnfang(new Date()), n = am ? Math.max(2, Math.min(44, Math.round((tagAnfang(am) - h) / 864e5) + 2)) : 2;
    return Promise.all([
      api({ aktion: 'termine', von: h.toISOString(), bis: plusTage(h, n).toISOString() }).then(function (r) { if (!r || !Array.isArray(r.termine)) throw new Error('termine'); return r.termine; }).catch(function (e) { if (n === 2 && HEUTE && HEUTE.tag === tagSchluessel(h)) return HEUTE.termine; throw e; }),   // ohne Netz zählt der letzte Stand
      LISTEN.todo ? null : ladeListe('todo')
    ]).then(function (x) { return { termine: alsTermine(x[0]), aufgaben: todos().filter(function (a) { return !/^neu-/.test(a.id); }) }; });
  }
  function stand() { return LISTEN.todo && HEUTE && HEUTE.tag === tagSchluessel(tagAnfang(new Date())) ? { termine: alsTermine(HEUTE.termine), aufgaben: todos().filter(function (a) { return !/^neu-/.test(a.id); }) } : null; }   // heute und morgen, wie es gerade auf dem Schirm steht
  function umfeld(termine, von, n, ohneArbeit) { return window.apGedaechtnis ? apGedaechtnis.umfeld(termine, von, n, ohneArbeit) : { termine: termine }; }   // Wege, Vorbereitung, Arbeitszeit, freie Abende (gedaechtnis.js)
  function eingabe(r, d) {
    var w = r.w, h = r.hand, dauern = h.dauer || {};
    var ab = w.ab ? P.lies(w.ab).d : undefined, bis = w.bis ? P.lies(w.bis).d : null, j = new Date(), tag = bis || ab; if (tag && tagAnfang(tag) > j) j = ab && gleicherTag(ab, tag) ? ab : tagAnfang(tag);   // geht es um einen anderen Tag, rechnet der Planer von dort aus
    var u = umfeld(d.termine, j, 2, w.krank);
    return { jetzt: j, ab: ab, bis: w.bis ? P.lies(w.bis).d : undefined, termine: u.termine, meide: u.meide, wunsch: u.wunsch, vorrang: u.vorrang, gelernt: gelernt(), regeln: window.apMit ? apMit.zeiten() : null, fest: h.fest, weg: h.weg, dazu: h.dazu,
      aufgaben: d.aufgaben.map(function (a) { return dauern[a.id] ? Object.assign({}, a, { dauer: dauern[a.id] }) : a; }) };
  }

  // ── Sätze ── verstehen.js fragt hier zuerst. Gibt es nichts zu planen, bleibt „Ich bin krank“ ein ganz normaler Satz
  window.apPlanSatz = function (s) {
    var j = new Date(), a = window.ApAuftrag && window.ApVorbereiten ? ApAuftrag.lies(s, j, { eintrag: parseEintrag, plan: P, vor: ApVorbereiten }) : null, w = a && a.plan || !a && P.satz(s, j), offen;
    if (a && a.text) return { text: a.text };
    if (a && a.teile) return { teile: a.teile, vorschau: ['licht', a.teile.length + ' Sachen', a.teile.join(' · ')] };
    if (a && a.karte) return { vorschau: ['kal', 'Ich mache dir einen Vorschlag'], holen: function () { return Promise.resolve(LISTEN.todo ? 0 : ladeListe('todo')).then(function () { return a.karte.lern && window.apLernen ? apLernen.mehrere(a.karte) : 0; }).then(function () { return { typ: 'vorschlag', text: a.karte.text, notiz: a.karte.notiz || '', v: a.karte.v }; }); } };
    if (!w) return null; offen = todos().some(function (a) { return !a.erledigt; });
    if (!offen && LISTEN.todo && window.apKopfFrage && /^(verschlafen|kraft|plan)$/.test(w.anlass || '') && !(w.bis || w.ab && w.anlass === 'plan') && !heuteNoch()) return apKopfFrage(/krank/i.test(s) ? 'krank' : w.anlass);   // AP kennt noch nichts vom Tag: erst fragen, dann planen
    if (w.was === 'plan' && w.anlass !== 'plan' && !offen && !(HEUTE && HEUTE.termine.some(function (t) { return !t.ganz && new Date(t.ende || t.start) > new Date() && gleicherTag(new Date(t.start), new Date()); }))) return null;
    if (w.was === 'jetzt') return { vorschau: ['uhr', 'Ich schaue, was jetzt passt'], holen: function () { return jetztAntwort(w.min); } };
    return { vorschau: ['kal', 'Ich plane deinen Tag'], holen: function () {
      return holen(w.bis || w.ab).then(function (d) {
        var r = { typ: 'plan', w: { anlass: w.anlass, art: w.art, ab: w.ab && P.zeitText(w.ab), bis: w.bis && P.zeitText(w.bis), notiz: w.notiz, krank: /krank/i.test(s) || undefined }, hand: {}, i: 0 };
        rechne(r, d); return r;
      });
    } };
  };
  function heuteNoch() { return !!HEUTE && HEUTE.termine.some(function (t) { return !t.ganz && new Date(t.ende || t.start) > new Date() && gleicherTag(new Date(t.start), new Date()); }); }
  function rechne(r, d) { r.v = P.varianten(Object.assign(eingabe(r, d), { art: r.w.art })); r.i = Math.min(r.i, r.v.length - 1); r.am = Date.now(); r.text = kopf(r); }
  function aendert(p) { return p.nicht.length > 0 || p.morgen.length > 0 || p.plan.some(function (x) { return x.art !== 'bleibt'; }); }
  function kopf(r) {
    var p = r.v[r.i], a = r.w.anlass, spaet = P.lies(p.ab).d >= P.lies(p.bis).d, n = p.nicht.length;
    if (!p.plan.length && !p.morgen.length && !n) return a === 'kraft' ? (r.w.krank ? 'Gute Besserung. ' : '') + 'Heute muss nichts mehr sein. Ruh dich aus.' : p.mehr ? spaet ? 'Für heute ist Schluss. Morgen ist auch noch ein Tag.' : 'Heute ist keine Lücke mehr frei.' : 'Auf deiner To\u2011do-Liste ist nichts offen. ' + (p.fest.length ? 'Heute steht nur noch das hier fest.' : 'Der Tag gehört dir.');
    if (!aendert(p)) return 'Dein Plan passt noch. Du musst nichts ändern.';
    var t = spaet || !p.plan.length ? { kraft: 'Heute muss nichts mehr sein. Das hier kann warten.' }[a] || (a === 'schieben' ? 'Heute muss nichts mehr sein. Das hier kommt morgen dran.' : 'Heute passt nichts mehr rein. Das hier kann morgen weitergehen.') : { verschlafen: 'Kein Stress. So geht dein Tag trotzdem auf.', hinterher: 'Durchatmen. So holst du den Tag wieder ein.', 'später': 'Alles klar. Ab ' + p.ab.slice(11) + ' geht es so weiter.', 'länger': 'Okay. Ab ' + p.ab.slice(11) + ' geht es so weiter.', kraft: 'Dann heute nur das Nötigste.', wenig: 'Bis ' + p.bis.slice(11) + ' passt das hier rein.', schieben: 'Heute bleibt nur das Nötigste. Der Rest kommt morgen dran.', fenster: 'Von ' + p.ab.slice(11) + ' bis ' + p.bis.slice(11) + ' passt das hier rein.' }[a] || 'So könnte dein Tag aussehen.';
    if (r.w.krank) t = 'Gute Besserung. ' + t; return t + (n ? n === 1 ? ' Eins ist nicht mehr zu schaffen.' : ' ' + zahl(n) + ' Sachen sind nicht mehr zu schaffen.' : '');
  }

  // ── Die Karte ──
  var NAME = { normal: 'So wenig ändern wie möglich', neu: 'Alles neu verteilt', ruhig: 'Nur das Nötigste' };
  function zahl(n) { return ['', '', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn', 'Elf', 'Zwölf'][n] || String(n); }   // steht am Satzanfang
  function hinweis(x) { return x.sicher ? P.spanne(x.dauer) : 'etwa ' + P.spanne(x.dauer); }
  function vorher(x) { var a = P.lies(x.war); return !a ? '' : a.uhr ? 'vorher ' + (gleicherTag(a.d, new Date()) ? '' : a.d.getDate() + '.' + (a.d.getMonth() + 1) + '. ') + x.war.slice(11) : ''; }
  function speichern() { try { localStorage.setItem('ap_verlauf', JSON.stringify(VERLAUF)); } catch (e) {} }
  function karte(b, r, alt) {
    var p = r.v && r.v[r.i]; if (!p || r.stand === 'gelassen') { G.satz(b, r.stand === 'gelassen' ? 'Alles bleibt, wie es war.' : r.text); return; }
    if (alt) { G.satz(b, r.stand === 'gilt' ? 'Plan übernommen.' : r.text); if (alt !== 'voll') { b.append(el('p', 'neben', p.plan.length ? p.plan.map(function (x) { return x.start.slice(11) + ' ' + x.text; }).join(', ') : 'Nichts geplant')); return; } }
    zeichne(b, r);
  }
  function zeichne(b, r) {
    var p = r.v[r.i], fertig = r.stand === 'gilt', box = el('div', 'karte plan'), l, tag = tagAnfang(P.lies(p.am).d);
    [].forEach.call(b.querySelectorAll(':scope > .karte, :scope > .knoepfe, :scope > .info'), function (e) { e.remove(); }); G.satz(b, fertig ? 'Steht. Dein Tag ist geplant.' : r.stand === 'zurueck' ? 'Ist wieder wie vorher.' : r.text);
    if (r.w.notiz && !fertig && p.plan.length) G.info(b, 'info', r.w.notiz, 'annahme');
    l = p.fest.map(function (t) { return { fest: true, x: t, s: P.lies(t.start).d, e: P.lies(t.ende).d }; }).concat(p.plan.map(function (x) { return { x: x, s: P.lies(x.start).d, e: P.lies(x.ende).d }; })).sort(function (a, c) { return a.s - c.s; });
    if (r.v.length > 1 && !fertig) { var art = el('div', 'p-art'); art.append(el('b', null, NAME[p.art] || NAME.normal), el('span', null, (r.i + 1) + ' von ' + r.v.length)); box.append(art); }
    if (l.length && window.apGlas) { var li = apGlas.tageslinie('a-linie'); li.zeige({ tag: tag, termine: l.map(function (z) { return { id: z.x.id, start: z.s, ende: z.e, farbe: z.fest ? katFarbe(z.x) : null, flex: !z.fest }; }), jetzt: gleicherTag(tag, new Date()) ? new Date() : null }); box.append(li.e); }
    l.forEach(function (z) { box.append(z.fest ? festeZeile(z.x) : zeile_(b, r, z.x)); });
    teil('Kommt auf morgen', p.morgen, 'morgen'); teil('Heute nicht mehr zu schaffen', p.nicht, 'nicht');
    function teil(name, liste, art) { if (!liste.length) return; box.append(el('div', 'p-kopf', name)); liste.forEach(function (x) { box.append(zeile_(b, r, x, art)); }); }
    var fuss = [p.plan.length && p.frei >= 30 ? 'Danach bleiben etwa ' + P.spanne(Math.round(p.frei / 15) * 15) + ' frei.' : '', p.mehr ? (p.mehr === 1 ? 'Ein weiteres To\u2011do bleibt' : zahl(p.mehr) + ' weitere To\u2011dos bleiben') + ' einfach auf der Liste.' : ''].filter(Boolean).join(' '); if (fuss) box.append(el('div', 'p-fuss', fuss));
    if (box.children.length) b.append(box); knoepfe(b, r);
  }
  function festeZeile(t) {
    var z = el('div', 'p-zeile p-fest'), w = el('span', 'p-was'), f = katFarbe(t), jetzt = P.zeitText(new Date()); if (f) z.style.setProperty('--kat', f);
    var los = t.start > jetzt && window.apGedaechtnis ? apGedaechtnis.wegText({ titel: t.titel, start: P.lies(t.start).d }) : '';   // der Weg ist eingerechnet, also steht auch da, wann man los muss
    w.append(el('b', null, t.titel), el('small', null, t.start <= jetzt ? 'läuft gerade, bis ' + t.ende.slice(11) : (t.knapp ? 'beginnt schon vorher, ' : 'bleibt, ') + 'bis ' + t.ende.slice(11) + (los ? ' · ' + los : ''))); z.append(el('span', 'wann', t.start.slice(11)), w); return z;
  }
  function zeile_(b, r, x, art) {
    var fertig = r.stand === 'gilt', z = el(fertig ? 'div' : 'button', 'p-zeile' + (art ? ' p-' + art : '')), w = el('span', 'p-was'), war = art || x.art === 'bleibt' ? '' : vorher(x), klein = el('small'), warum = /^(Passt in die freie Zeit|Nächste freie Lücke|War für heute gedacht)$/.test(x.grund) ? '' : x.grund;   // Selbstverständliches bleibt weg
    klein.append(el('span', 'p-dauer', hinweis(x)), [war, warum].filter(Boolean).map(function (t) { return ' · ' + t; }).join('')); w.append(el('b', null, x.text), klein); z.append(el('span', 'wann', art ? '' : x.start.slice(11)), w); if (fertig) return z;
    z.type = 'button'; z.setAttribute('aria-expanded', 'false'); z.onclick = function () {
      haptik(); var da = z.nextElementSibling; if (da && da.classList.contains('p-griff')) { da.remove(); z.setAttribute('aria-expanded', 'false'); return; }
      [].forEach.call(b.querySelectorAll('.p-griff'), function (e) { e.previousElementSibling.setAttribute('aria-expanded', 'false'); e.remove(); });
      var g = griff(b, r, x, art); z.after(g); z.setAttribute('aria-expanded', 'true'); if (!apBew.ruhig()) apBew.spiel(g, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], 220);
    }; return z;
  }
  // Eine Aufgabe von Hand anpassen: Der Rest des Tages rechnet sich darum herum neu
  function griff(b, r, x, art) {
    var g = el('div', 'p-griff knoepfe'), h = r.hand;
    function neu(tun) { return function () { haptik(); g.inert = true; tun(); h.id = x.id; auffrischen(b, r); }; }
    function setze(k, wert) { ['fest', 'weg', 'dazu'].forEach(function (n) { if (h[n]) delete h[n][x.id]; }); if (k) (h[k] = h[k] || {})[x.id] = wert; }
    function rueck(min) { return neu(function () { h.schieb = { id: x.id, min: min }; }); }
    if (!art) g.append(G.knopf('Früher', rueck(-15)), G.knopf('Später', rueck(15)), G.knopf('Heute nicht', neu(function () { setze('weg', 1); })));
    else g.append(G.knopf('Doch heute', neu(function () { setze('dazu', 1); })));
    var d = el('div', 'p-dauern'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Wie lange dauert das?'); [10, 15, 30, 45, 60, 90, 120].forEach(function (n) { var k = G.knopf(n < 60 ? n + ' Min.' : P.spanne(n), neu(function () { (h.dauer = h.dauer || {})[x.id] = n; }), n === x.dauer ? 'an' : ''); k.setAttribute('aria-pressed', n === x.dauer ? 'true' : 'false'); d.append(k); }); g.append(d); return g;
  }
  function auffrischen(b, r, hinweisText) {
    return holen(r.w.bis ? P.lies(r.w.bis).d : r.w.ab ? P.lies(r.w.ab).d : null).then(function (d) {
      var h = r.hand, s = h.schieb, p = r.v[r.i], art = p.art; delete h.schieb;
      if (s) {   // in Viertelstunden weiter, bis wirklich Platz ist. Findet sich keiner, bleibt alles, wie es war
        var x = p.plan.filter(function (y) { return y.id === s.id; })[0], z = x && P.lies(x.start).d, vorher_ = h.fest && h.fest[s.id], da = false;
        for (var i = 1; x && i < 60 && !da; i++) {
          var t = P.zeitText(new Date(+z + s.min * i * 6e4)), probe = Object.assign({}, h.fest); probe[s.id] = t; if (t.slice(0, 10) !== x.start.slice(0, 10)) break;
          var q = P.plane(Object.assign(eingabe(r, d), { art: art, fest: probe })); if (q.plan.some(function (y) { return y.id === s.id && y.start === t && y.hand; })) { h.fest = probe; da = true; }
        }
        if (!da) { toast(s.min < 0 ? 'Früher ist kein Platz mehr.' : 'Später ist heute kein Platz mehr.'); if (vorher_) h.fest[s.id] = vorher_; }
      }
      rechne(r, d); var i2 = r.v.map(function (v) { return v.art; }).indexOf(art); r.i = i2 < 0 ? 0 : i2; r.text = hinweisText || kopf(r); speichern(); zeichne(b, r); aufrollen(b);
    }, function () { toast('Das hat gerade nicht geklappt. Versuch es nochmal.'); zeichne(b, r); });
  }
  function aufrollen(b) { var id = null; [].forEach.call(b.querySelectorAll('.karte.plan'), function (k) { if (!apBew.ruhig()) apBew.spiel(k, [{ opacity: .4 }, { opacity: 1 }], 200); }); return id; }
  function knoepfe(b, r) {
    var p = r.v[r.i], kn = el('div', 'knoepfe'); if (r.stand === 'gilt') { G.rueck(b, 'Rückgängig', function () { zurueck(b, r); }, 'Plan rückgängig machen'); return; } G.rueck(b);
    if (aendert(p) && (p.plan.length || p.morgen.length)) kn.append(G.knopf(r.stand === 'zurueck' ? 'Doch übernehmen' : 'Plan übernehmen', function () { uebernehmen(b, r); }, 'an'));
    if (r.v.length > 1) kn.append(G.knopf('Andere Variante', function () { haptik(); r.i = (r.i + 1) % r.v.length; r.text = kopf(r); delete r.stand; speichern(); zeichne(b, r); aufrollen(b); }));
    if (kn.children.length && r.stand !== 'zurueck') kn.append(G.knopf('So lassen', function () { haptik(); r.stand = 'gelassen'; speichern(); [].forEach.call(b.querySelectorAll('.karte, .knoepfe, .info'), function (e) { e.remove(); }); G.satz(b, 'Alles bleibt, wie es war.'); }, 'leise'));
    if (kn.children.length) b.append(kn);
  }
  function uebernehmen(b, r) {
    if (Date.now() - r.am > 6e5) { haptik(); auffrischen(b, r, 'Es ist Zeit vergangen, deshalb hab ich neu gerechnet. Passt das so?'); return; }   // sonst läge der Plan schon in der Vergangenheit
    var p = r.v[r.i], werte = {}, alt = {}, morgen = P.tagText(plusTage(P.lies(p.am).d, 1)), da = {}; todos().forEach(function (x) { da[x.id] = x; });
    function setze(id, f) { var x = da[id]; if (!x || x.erledigt) return; Object.keys(f).forEach(function (k) { var war = x[k] === undefined ? null : x[k]; if (war === f[k]) return; (werte[id] = werte[id] || {})[k] = f[k]; (alt[id] = alt[id] || {})[k] = war; }); }
    p.plan.forEach(function (x) { setze(x.id, { plan: x.start }); }); p.morgen.forEach(function (x) { setze(x.id, { plan: morgen }); }); Object.keys(r.hand.dauer || {}).forEach(function (id) { setze(id, { dauer: r.hand.dauer[id] }); lerne(da[id], r.hand.dauer[id]); });
    if (window.apGedaechtnis) p.plan.forEach(function (x) { if (x.hand && da[x.id]) { var d = P.lies(x.start).d; apGedaechtnis.sah('zeit', x.text, d.getHours() * 60 + d.getMinutes()); } });   // nur, was du selbst dorthin gelegt hast
    sperre(b, true); haptik(true); r.alt = alt; r.stand = 'gilt'; zeichne(b, r); speichern(); G.welle(b);
    schreiben(werte).catch(function (e) { delete r.stand; speichern(); zeichne(b, r); toast(e && e.text ? G.rein(e.text) : 'Das hat nicht geklappt. Es ist alles wie vorher.'); });
  }
  function zurueck(b, r) { haptik(); r.stand = 'zurueck'; speichern(); zeichne(b, r); schreiben(r.alt || {}).catch(function () { r.stand = 'gilt'; speichern(); zeichne(b, r); toast('Das hat nicht geklappt. Der Plan gilt noch.'); }); }
  function sperre(b, an) { [].forEach.call(b.querySelectorAll('.knoepfe'), function (k) { k.inert = an; }); }
  function lerne(x, min) { if (x && window.apGedaechtnis) apGedaechtnis.sah('dauer', x.text, min); if (!x || window.apMit && !apMit.regeln().lernen) return; var g = gelernt(), k = P.schluessel(x.text); if (!k) return; g[k] = { min: min, text: x.text.slice(0, 60), am: tagSchluessel(new Date()) }; gemerktSchreiben('gelernt', g); }   // nur, was du selbst gesagt hast

  // ── Was schaffe ich jetzt noch? ──
  function jetztAntwort(min) { return holen().then(function (d) { return Object.assign({ typ: 'jetzt', min: min || null, am: Date.now() }, jetztRechne(d, min)); }); }
  function jetztRechne(d, min) {
    var tag = P.tagText(new Date()), u = umfeld(d.termine, new Date(), 2), j = P.jetztNoch({ jetzt: new Date(), min: min, vorrang: u.vorrang, termine: u.termine.filter(function (t) { return !t.gemerkt || t.start > new Date(); }), aufgaben: d.aufgaben, gelernt: gelernt(), regeln: window.apMit ? apMit.zeiten() : null }), n = j.danach && j.danach.start.slice(0, 10) === tag ? j.danach : null, v = j.vorschlaege, zeit = j.frei < 240 ? P.spanne(j.frei) : '';
    var nah = n && zeit && (!min || j.frei < min), bis = nah ? 'Bis ' + (n.los || n.start).slice(11) + ' hast du ' + zeit + (n.los ? ' Dann machst du dich für „' + n.titel + '“ fertig.' : '') : 'Du hast ' + zeit;
    j.text = j.laeuft ? 'Gerade läuft ' + j.laeuft.titel + '. Frei bist du ab ' + j.laeuft.ende.slice(11) + '.' : j.frei < 5 ? n ? n.los ? 'Um ' + n.start.slice(11) + ' ist ' + n.titel + '. Mach dich jetzt fertig.' : 'Gleich um ' + n.start.slice(11) + ' ist ' + n.titel + '. Da lohnt nichts Neues mehr.' : 'Für heute reicht es. Mach Feierabend.'
      : !j.offen ? 'Auf deiner Liste ist nichts offen. Mach Pause, die hast du dir verdient.' : !v.length ? 'In ' + zeit + ' passt keins von deinen To\u2011dos. Mach lieber eine Pause.' : (zeit ? bis + ' ' : '') + empfehlung(v);
    return j;
  }
  // Eine Empfehlung statt einer Auswahl: womit anfangen, was danach noch passt
  function empfehlung(v) {
    var e = '„' + v[0].text + '“', rest = v.slice(1).map(function (x) { return '„' + x.text + '“'; });
    return rest.length ? 'Fang mit ' + e + ' an. Danach ' + (rest.length > 1 ? 'passen noch ' : 'passt noch ') + rest.join(' und ') + '.' : 'Nimm dir ' + e + ' vor.';
  }
  function jetztKarte(b, r, alt) {
    G.satz(b, r.text); if (alt === true) { if (r.vorschlaege.length) b.append(el('p', 'neben', r.vorschlaege.map(function (x) { return x.text; }).join(', '))); return; }
    var stand = {}, box = el('div', 'karte plan'); todos().forEach(function (x) { stand[x.id] = x; });
    r.vorschlaege.forEach(zeile); if ((r.statt || []).length) { box.append(el('div', 'p-kopf', 'Oder stattdessen')); r.statt.forEach(zeile); }
    function zeile(x) {
      var z = el('div', 'p-zeile p-mit' + (stand[x.id] && stand[x.id].erledigt ? ' erledigt' : '')), h = el('button', 'haken'), w = el('span', 'p-was'); h.type = 'button'; h.append(ico('haken')); h.setAttribute('role', 'checkbox'); h.setAttribute('aria-label', x.text); h.setAttribute('aria-checked', z.classList.contains('erledigt'));
      h.onclick = function () { var an = !z.classList.contains('erledigt'); haptik(an); z.classList.toggle('erledigt', an); h.setAttribute('aria-checked', an); listeAktion({ aktion: 'liste_ab', name: 'todo', id: x.id }); };
      w.append(el('b', null, x.text), el('small', null, hinweis(x) + (x.grund ? ' · ' + x.grund : ''))); z.append(h, w); box.append(z);
    }
    (r.gross || []).forEach(function (x) { if (box.children.length) box.append(el('div', 'p-fuss', 'Dafür reicht es gerade nicht: ' + x.text + ' (' + hinweis(x) + ')')); });
    if (box.children.length) b.append(box);
    if (r.laeuft || !r.offen || r.frei !== null && r.frei < 5) return;
    var kn = el('div', 'knoepfe p-zeiten'); kn.setAttribute('role', 'group'); kn.setAttribute('aria-label', 'Wie viel Zeit hast du?');
    [5, 10, 15, 30, 60].forEach(function (n) { var k = G.knopf(n + ' Min.', function () { haptik(); holen().then(function (d) { Object.assign(r, { min: n }, jetztRechne(d, n)); speichern(); [].forEach.call(b.querySelectorAll('.karte, .knoepfe'), function (e) { e.remove(); }); jetztKarte(b, r); }, function () { toast('Das hat gerade nicht geklappt. Versuch es nochmal.'); }); }, r.min === n ? 'an' : ''); k.setAttribute('aria-pressed', r.min === n ? 'true' : 'false'); kn.append(k); }); b.append(kn);
  }

  // ── Dauer, Frist, wichtig im Blatt eines To-dos ── zugeklappt eine Zeile, damit das Blatt so kurz bleibt wie bisher
  function felder(x) {
    x = todos().filter(function (y) { return y.id === x.id; })[0] || x;
    var e = el('div', 'p-felder'), kopfzeile = el('button', 'p-auf'), t = el('span'), innen = el('div'), n = { dauer: x.dauer || null, bis: x.bis || null, wichtig: x.wichtig === true || null, plan: x.plan || null };
    function kurz() { var f = P.lies(n.bis), p = P.lies(n.plan); return [n.dauer ? P.spanne(n.dauer) : '', f ? 'bis ' + f.d.getDate() + '.' + (f.d.getMonth() + 1) + '.' : '', n.wichtig ? 'wichtig' : '', p ? 'geplant ' + (gleicherTag(p.d, new Date()) ? 'heute' : p.d.getDate() + '.' + (p.d.getMonth() + 1) + '.') + (p.uhr ? ' ' + n.plan.slice(11) : '') : ''].filter(Boolean).join(', ') || 'Dauer, Frist, wichtig'; }
    function zeig() { t.textContent = kurz(); }
    kopfzeile.type = 'button'; kopfzeile.setAttribute('aria-expanded', 'false'); kopfzeile.append(el('b', null, 'Planung'), t, ico('rechts')); innen.hidden = true;
    kopfzeile.onclick = function () { haptik(); if (!innen.firstChild) bau(); innen.hidden = !innen.hidden; kopfzeile.setAttribute('aria-expanded', innen.hidden ? 'false' : 'true'); };
    function bau() {
    innen.append(el('label', null, 'Wie lange dauert es?')); var kn = el('div', 'knoepfe'), schaetzung = P.schaetze(x.text).min;
    [null, 10, 15, 30, 45, 60, 90, 120].concat(n.dauer && [10, 15, 30, 45, 60, 90, 120].indexOf(n.dauer) < 0 ? [n.dauer] : []).forEach(function (m) { var k = G.knopf(m ? P.spanne(m) : 'AP schätzt (' + P.spanne(schaetzung) + ')', function () { haptik(); n.dauer = m; zeig(); [].forEach.call(kn.children, function (q) { q.classList.toggle('an', q === k); q.setAttribute('aria-pressed', q === k ? 'true' : 'false'); }); }, m === n.dauer ? 'an' : ''); k.setAttribute('aria-pressed', m === n.dauer ? 'true' : 'false'); kn.append(k); });
    var fl = el('label', null, 'Fertig bis'), f = el('input'); f.type = 'date'; f.id = 'feldFrist'; fl.htmlFor = f.id; f.max = '9999-12-31'; f.value = n.bis ? n.bis.slice(0, 10) : ''; f.onchange = function () { n.bis = !f.value ? null : x.bis && x.bis.slice(0, 10) === f.value ? x.bis : f.value; zeig(); };
    var wl = el('label', 'zschalter', 'Ist mir wichtig'), w = el('input'); w.type = 'checkbox'; w.checked = !!n.wichtig; w.onchange = function () { haptik(); n.wichtig = w.checked || null; zeig(); }; wl.append(w); innen.append(kn, fl, f, wl);
    if (n.plan) { var raus = G.knopf('Aus dem Plan nehmen', function () { haptik(); n.plan = null; raus.remove(); zeig(); }); innen.append(raus); }
    }
    zeig(); e.append(kopfzeile, innen);
    return { e: e, werte: function () { var r = {}; ['dauer', 'bis', 'wichtig', 'plan'].forEach(function (k) { if (n[k] !== (x[k] === undefined ? null : x[k])) r[k] = n[k]; }); return Object.keys(r).length ? r : null; } };
  }

  // ── Dein Plan auf „Heute“ ── erscheint erst, wenn etwas geplant ist
  var teil = null, bild = '';
  function heutige() {
    var tag = P.tagText(new Date()), jetzt = new Date(), termine = alsTermine(HEUTE && HEUTE.termine).filter(P.belegt);
    var l = todos().map(function (x) { var p = P.lies(x.plan); if (!p || P.tagText(p.d) > tag || x.erledigt && P.tagText(p.d) !== tag) return null; var min = x.dauer || P.schaetze(x.text).min; return { x: x, s: p.uhr && P.tagText(p.d) === tag ? p.d : null, e: new Date(+p.d + min * 6e4), min: min, liegt: !x.erledigt && (P.tagText(p.d) < tag || p.uhr && new Date(+p.d + min * 6e4) < jetzt) }; }).filter(Boolean);
    l.forEach(function (y) { if (y.s && !y.x.erledigt && !y.liegt) y.stoss = termine.filter(function (t) { return t.start < y.e && t.ende > y.s; })[0] || null; });   // ein Termin, der erst nach dem Planen dazukam
    return l.sort(function (a, b) { return !!b.liegt - !!a.liegt || (a.s ? +a.s : Infinity) - (b.s ? +b.s : Infinity) || 0; });
  }
  function punkte() { return heutige().filter(function (y) { return y.s && !y.x.erledigt && !y.liegt; }).map(function (y) { return { id: 'p' + y.x.id, start: y.s, ende: y.e, farbe: null, flex: true }; }); }
  function heuteZeigen() {
    var nach = document.querySelector('.g-kacheln'); if (!nach) return; var l = heutige(), offen = l.filter(function (y) { return !y.x.erledigt; }), stau = l.filter(function (y) { return y.liegt || y.stoss; }).length, neu = offen.length ? JSON.stringify([tagSchluessel(new Date()), l.map(function (y) { return [y.x.id, y.x.text, y.x.plan, y.x.erledigt, y.liegt, y.stoss && y.stoss.titel]; })]) : '';
    if (neu === bild) return; bild = neu; document.dispatchEvent(new Event('ap-monate')); /* die Tageslinie zeichnet ihre Punkte neu */ if (!neu) { if (teil) teil.remove(); teil = null; return; }
    if (!teil) { teil = el('section'); teil.id = 'plan'; nach.after(teil); } teil.textContent = '';
    var k = el('div', 'abschnitt'), knopf = el('button', null, stau ? 'Neu planen' : 'Anpassen'), box = el('div', 'flaeche'); knopf.type = 'button'; knopf.onclick = function () { haptik(); zeigeAnsicht('chat'); senden(stau ? 'Plane meinen Tag' : 'Plane meinen Tag neu'); };
    var teilen = el('button', 'p-teilen'); teilen.type = 'button'; teilen.setAttribute('aria-label', 'Plan teilen'); teilen.append(ico('teilen')); teilen.onclick = function () { haptik(); var t = 'Mein Plan für heute\n' + offen.map(function (y) { return (y.s && !y.liegt ? hhmm(y.s) + ' ' : '• ') + y.x.text; }).join('\n'); if (navigator.share) navigator.share({ text: t }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Plan kopiert'); }, function () { toast('Kopieren hat nicht geklappt.'); }); };
    k.append(el('h2', null, 'Dein Plan'), teilen, knopf); teil.append(k, box);
    l.filter(function (y) { return !y.x.erledigt; }).slice(0, 5).forEach(function (y) {
      var z = el('div', 'gk-zeile'), h = el('button', 'haken'), t = el('span', 'txt'), w = el('span', 'p-um', y.liegt ? 'liegt noch' : y.s ? hhmm(y.s) : 'heute'); z.dataset.id = y.x.id; h.type = 'button'; h.append(ico('haken')); h.setAttribute('role', 'checkbox'); h.setAttribute('aria-label', y.x.text); h.setAttribute('aria-checked', 'false');
      h.onclick = function () { haptik(true); z.classList.add('erledigt'); h.setAttribute('aria-checked', 'true'); setTimeout(function () { listeAktion({ aktion: 'liste_ab', name: 'todo', id: y.x.id }); }, apBew.ruhig() ? 0 : 260); };
      t.append(el('span', null, y.x.text)); if (y.stoss) { t.append(el('small', 'p-stoss', 'Zur gleichen Zeit: ' + y.stoss.titel)); } z.append(h, t, w); box.append(z);
    });
    var rest = offen.length - 5; if (rest > 0) { var m = el('button', 'l-fuss'); m.type = 'button'; m.append(el('span', null, 'Noch ' + rest + (rest === 1 ? ' weiteres' : ' weitere')), el('b', null, 'Öffnen')); m.onclick = function () { zeigeAnsicht('todo'); }; box.append(m); }
  }
  var geplant = false; function bald() { if (geplant) return; geplant = true; requestAnimationFrame(function () { geplant = false; heuteZeigen(); }); }
  setTimeout(hinueber, 1500);   // die Antwort vom Start kann vor dieser Datei da gewesen sein
  var altZahlen = window.zahlen; window.zahlen = zahlen = function (name) { var r = altZahlen.apply(this, arguments); if (name === 'todo') { if (!GAST) { todos(); hinueber(); } bald(); if (window.apMit) apMit.bald(); } return r; };
  document.addEventListener('ap-monate', bald);   // ein neuer oder verschobener Termin kann auf eine geplante Aufgabe fallen
  setInterval(function () { if (!document.hidden) heuteZeigen(); }, 60000); document.addEventListener('visibilitychange', function () { if (!document.hidden) bald(); });

  window.apPlan = { stand: stand, fristen: ganz, jetztAntwort: function () { return jetztAntwort(); }, platz: platz, neu: neu, gelernt: gelernt, holen: holen, zeichneHeute: function () { bild = ''; bald(); }, karte: karte, felder: felder, jetzt: jetztKarte, punkte: punkte, todos: todos, schreiben: schreiben, mitnehmen: mitnehmen, spanne: P.spanne, schaetze: P.schaetze };
  bald(); [].forEach.call(document.querySelectorAll('#chat .msg'), function (b) { if (b.apSpaeter) b.apSpaeter(); });   // der Verlauf stand schon, bevor diese Datei da war
})();
