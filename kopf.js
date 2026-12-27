// AP – Kopf leeren: Alles auf einmal schreiben, AP sortiert es. Und „Hab ich was vergessen?“
// Gerechnet wird in sortieren.js, gespeichert über apLesen.eintragen (uebernehmen.js), die Karte ist dieselbe wie bei den Vorbereitungen (mitdenken.js).
// Eingetragen wird erst nach dem Tippen auf „Alle übernehmen“, und alles zusammen lässt sich zurücknehmen.
(function () {
  'use strict';
  var A = window.ApSortieren, G = window.apGespraech, V = window.ApVorbereiten; if (!A || !G || !V || !window.apPlan || !window.apMit || !window.apLesen) return;
  var h = { eintrag: function (t, j) { return parseEintrag(t, j); }, kauf: function (t) { return apKaufArtikel(t); }, geburt: function (t) { return apGeburt(t); }, ware: function (t) { return !!apSymbole.name(t); } };
  var ZEHN = 6e5, wartet = { bis: 0 }, feld = $('t'), wort = feld ? feld.placeholder : '';
  function offenes() { return apPlan.todos().filter(function (x) { return !x.erledigt; }); }
  function speichern() { try { localStorage.setItem('ap_verlauf', JSON.stringify(VERLAUF)); } catch (e) {} }
  function zahl(n) { return ['Nichts', 'Eine Sache', 'Zwei Sachen', 'Drei Sachen', 'Vier Sachen', 'Fünf Sachen', 'Sechs Sachen', 'Sieben Sachen', 'Acht Sachen', 'Neun Sachen', 'Zehn Sachen', 'Elf Sachen', 'Zwölf Sachen'][n] || n + ' Sachen'; }
  // AP hat gefragt, was alles ansteht. Zehn Minuten lang genügen dann zwei Sachen, und das Feld sagt es auch
  function warte(anlass) { wartet = { bis: Date.now() + ZEHN, anlass: anlass || '' }; if (feld) { feld.placeholder = 'Alles, was dir einfällt'; clearTimeout(warte.uhr); warte.uhr = setTimeout(fertig, ZEHN); } }
  function fertig() { wartet = { bis: 0 }; if (feld) feld.placeholder = wort; }

  // ── Sätze ── fragt apVerstehen (verstehen.js) zuallererst
  var FRAGE = { voll: 'Dann raus damit. Schreib mir alles hintereinander, egal wie durcheinander. Ich sortiere es.', anfang: 'Noch weiß ich nicht, was bei dir ansteht. Schreib mir alles hintereinander, dann sage ich dir, womit du anfängst.',
    verschlafen: 'Kein Stress. Was muss heute trotzdem noch klappen? Schreib alles hintereinander, ich mache einen Plan daraus.', kraft: 'Ist okay. Gibt es etwas, das heute trotzdem sein muss? Schreib mir nur das. Alles andere hat Zeit.', krank: 'Gute Besserung. Gibt es etwas, das heute trotzdem sein muss? Schreib mir nur das. Alles andere hat Zeit.', plan: 'Gern. Was steht heute an? Schreib alles hintereinander, ich baue deinen Tag daraus.' };
  function frage(anlass) { return { vorschau: ['stift', 'Ich höre zu'], holen: function () { return Promise.resolve({ typ: 'kopf', art: anlass, text: FRAGE[anlass] || FRAGE.plan }); } }; }
  window.apKopfSatz = function (satz) {
    var j = new Date(), l = A.lage(satz), an = wartet.bis > Date.now(), v;
    if (l === 'vergessen') return { vorschau: ['licht', 'Ich sehe für dich nach'], holen: nachsehen };
    if (l === 'anfang') return offenes().length || !LISTEN.todo ? { vorschau: ['uhr', 'Ich suche dir den besten Anfang'], holen: function () { return Promise.resolve(LISTEN.todo ? 0 : ladeListe('todo')).then(function () { return offenes().length ? apPlan.jetztAntwort() : frage('anfang').holen(); }); } } : frage('anfang');
    if (l === 'voll') return frage('voll');
    v = A.sortiere(satz, j, h, an); if (!v || !v.vorrede && (an && v.liste.length < 2 || v.liste.every(function (x) { return x.art === 'einkauf'; }))) return null;   // nur Einkäufe: Die trägt AP ohnehin sofort ein
    if (!v.vorrede && (/^(?:verschieb|verleg|lösch|streich|nenn|erinner|plan)\S*\s/i.test(satz) && v.liste.length < 3 || v.liste.length < 4 && window.apBescheid && apBescheid.lies(satz, {}) || window.apMerkSatz && apMerkSatz(satz))) return null;   // ein klarer Auftrag, „Sag Lena, dass …“ oder „Merk dir, dass …“ bleibt es auch, während AP zuhört
    var n = v.liste.length, anlass = an ? wartet.anlass : '';
    return { vorschau: ['licht', zahl(n)], holen: function () { return Promise.resolve({ typ: 'sortiert', anlass: anlass, v: { liste: buendeln(v.liste) } }); } };
  };
  window.apKopfFrage = frage;   // planen.js: „Ich hab verschlafen“, und AP kennt noch nichts von deinem Tag
  function buendeln(l) { var k = l.filter(function (x) { return x.art === 'einkauf'; }); l = l.filter(function (x) { return x.art !== 'einkauf'; }).map(function (x) { if (x.art === 'termin') x.text = x.titel; return x; }); if (k.length) l.push({ art: 'einkauf', text: k.map(function (x) { return x.text; }).join(', ') }); return l; }   // Einkäufe stehen in einer Zeile, sonst wird die Karte lang

  // ── Antworten im Chat ──
  function karte(b, r, alt) {
    if (r.typ === 'kopf') { G.satz(b, r.text); if (alt) return; warte(r.art); if (r.art === 'voll' || r.art === 'anfang') G.info(b, 'stift', 'Zum Beispiel: Müll raus, Mama anrufen, bis Freitag Bewerbung, 18 Uhr Training', 'annahme'); return; }
    if (r.typ === 'vergessen') { gefunden(b, r, alt); return; }
    var v = r.v; if (v.stand) { G.satz(b, v.stand === 'gilt' ? 'Steht alles drin. Dein Kopf ist wieder frei.' : v.stand === 'zurueck' ? 'Alles wieder zurückgenommen.' : 'Alles klar, ich trage nichts ein.'); if (alt !== true && v.stand === 'gilt') danach(b, r); return; }
    G.satz(b, zahl(v.liste.length) + '. Schau kurz drüber, dann trage ich sie ein.'); if (alt === true) return;
    apMit.karte(b, v, { neuesWort: 'Noch was im Kopf?', neu: function (t) { var x = A.sortiere(t.length < 6 ? t + ' erledigen' : t, new Date(), h, true); return x ? buendeln(x.liste) : [{ art: 'todo', text: t }]; }, neinText: 'Lieber nicht',
      ja: function () { eintragen(r); neu(); }, nein: function () { v.stand = 'nein'; neu(); } }); fertig();
    function neu() { [].forEach.call(b.querySelectorAll('.karte, .knoepfe'), function (e) { e.remove(); }); speichern(); karte(b, r); }
  }
  var zurueck = null;   // gilt nur, solange AP offen ist: Danach nimmt man Einzelnes in Kalender und Listen zurück
  function eintragen(r) {
    var e = { termine: [], aufgaben: [], einkauf: [], absagen: [] }; r.v.liste.forEach(function (x) {
      if (x.aus || !x.text.trim()) return; var s = x.start && new Date(x.start);
      if (x.art === 'termin') e.termine.push({ titel: x.text, tag: V.tagText(s), uhr: x.ganz ? '' : hhmm(s), ende: x.ende ? hhmm(new Date(x.ende)) : '', wieder: x.wieder }); else if (x.art === 'einkauf') apRegale.posten(x.text).forEach(function (y) { e.einkauf.push({ text: y }); });
      else e.aufgaben.push({ text: x.text, bis: x.bis, plan: x.tag, dauer: x.dauer, wichtig: x.wichtig });
    });
    r.drin = []; zurueck = { r: r, fn: apLesen.eintragen(e, function (t) { r.drin.push(t); speichern(); }).zurueck };   // damit „Mach daraus 18 Uhr“ danach weiß, was gemeint ist
    r.v.stand = 'gilt'; aktualisieren();
  }
  function danach(b, r) {   // nach dem Sortieren der eine nächste Schritt, nicht die ganze Liste
    var k = el('div', 'knoepfe'), plan = r.anlass && r.anlass !== 'voll' && r.anlass !== 'anfang', wort = { verschlafen: 'Ich hab verschlafen', kraft: 'Ich hab heute keine Kraft', krank: 'Ich bin krank' }[r.anlass] || 'Plane meinen Tag';
    function sag(text, art, name) { return G.knopf(name, function () { if (k.inert) return; haptik(); k.inert = true; senden(text); }, art); }
    if (r.v.liste.some(function (x) { return x.art === 'todo' && !x.aus; })) k.append(plan ? sag(wort, 'an', 'Plan machen') : sag('Womit soll ich anfangen?', 'an', 'Womit fange ich an?'), plan ? '' : sag('Plane meinen Tag', '', 'Tag planen'));
    if (zurueck && zurueck.r === r) k.append(G.knopf('Rückgängig', function () { if (k.inert) return; haptik(); k.inert = true; zurueck.fn(); zurueck = null; r.v.stand = 'zurueck'; speichern(); [].forEach.call(b.querySelectorAll('.knoepfe'), function (e) { e.remove(); }); karte(b, r); }, 'leise')); if (k.firstChild) b.append(k);
  }

  // ── Hab ich was vergessen? ──
  function nachsehen() {
    var j = new Date(), t0 = tagAnfang(j);
    return Promise.all([api({ aktion: 'termine', von: t0.toISOString(), bis: plusTage(t0, 8).toISOString() }).then(function (r) { if (!r || !Array.isArray(r.termine)) throw new Error('termine'); return r.termine; }).catch(function () { return null; }), LISTEN.todo ? 0 : ladeListe('todo'), LISTEN.einkauf ? 0 : ladeListe('einkauf')]).then(function (x) {
      var t = (x[0] || HEUTE && HEUTE.termine || []).filter(function (y) { return !(window.apNurErinnern && apNurErinnern(y)); }), p = A.pruefe({ jetzt: j, aufgaben: apPlan.todos(), termine: t, einkauf: (LISTEN.einkauf || []).filter(function (y) { return !y.erledigt; }), vorbereitet: function (y) { return !apMit.offen(y); } }), morgen = t.filter(function (y) { return gleicherTag(new Date(y.start), plusTage(j, 1)); });
      if (x[0] && !t.length && !apPlan.todos().length && !p.einkauf) return { typ: 'kopf', art: 'voll', text: 'Von mir aus nicht, aber du hast mir auch noch nichts erzählt. Schreib mir alles, woran du gerade denkst. Ich sortiere es und behalte es für dich im Blick.' };
      return { typ: 'vergessen', am: +j, unsicher: !x[0], einkauf: p.einkauf, mehr: p.mehr, morgen: morgen.slice(0, 3).map(function (y) { return (y.ganz ? '' : hhmm(new Date(y.start)) + ' ') + y.titel; }), liste: p.liste.map(function (y) { return { art: y.art, id: (y.a || y.t).id, text: y.a ? y.a.text : y.t.titel, wann: y.wann, start: y.t && y.t.start, ganz: y.t && !!y.t.ganz }; }) };
    });
  }
  function tagWort(t) { return apMit.tagWort(t.slice(0, 10)); }
  function am(t) { var w = tagWort(t); return /^(heute|morgen)$/.test(w) ? w : 'am ' + w; }
  function warum(x) {
    if (x.art === 'vorbei') return 'Sollte ' + (V.abstand(V.lies(x.wann), new Date()) === 1 ? 'gestern' : am(x.wann)) + ' fertig sein.'; if (x.art === 'frist') return 'Muss ' + (tagWort(x.wann) === 'heute' || tagWort(x.wann) === 'morgen' ? tagWort(x.wann) : 'bis ' + tagWort(x.wann)) + ' fertig sein und hat noch keinen Platz.';
    if (x.art === 'liegt') return V.abstand(V.lies(x.wann), new Date()) === 0 ? 'War für ' + x.wann.slice(11) + ' geplant.' : V.abstand(V.lies(x.wann), new Date()) === 1 ? 'War für gestern geplant.' : 'War ' + am(x.wann) + ' geplant.'; if (x.art === 'früh') return 'Morgen schon um ' + hhmm(new Date(x.start)) + '. Denk an den Wecker.';
    return x.art === 'wichtig' ? 'Ist dir wichtig, hat aber noch keinen Tag.' : (am(x.wann).charAt(0).toUpperCase() + am(x.wann).slice(1)) + ', und noch ist nichts vorbereitet.';
  }
  function gefunden(b, r, alt) {
    var n = r.liste.length, spaet = new Date(r.am).getHours() >= 20 || new Date(r.am).getHours() < 4;
    G.satz(b, n ? 'Ich hab nachgesehen. ' + (n === 1 ? 'Eine Sache ist' : zahl(n) + ' sind') + ' mir aufgefallen.' : r.unsicher ? 'In deinen Listen fällt mir nichts auf. Den Kalender konnte ich gerade nicht ganz prüfen.' : 'Ich hab nachgesehen. Von dem, was du mir gesagt hast, ist nichts liegen geblieben.'); if (alt === true) return;
    if (n) {
      var box = el('div', 'karte plan gefunden'); r.liste.forEach(function (x) { box.append(zeile(x, box, b, r)); }); b.append(box);
    }
    if (r.morgen.length) G.info(b, 'kal', 'Morgen steht an: ' + r.morgen.join(', ') + '.', 'morgen'); else if (!r.unsicher && !n) G.info(b, 'kal', 'Morgen steht nichts im Kalender.', 'morgen');
    if (n && r.unsicher) G.info(b, 'info', 'Den Kalender konnte ich gerade nicht ganz prüfen.', 'unsicher');
    G.info(b, 'stift', (r.mehr || n ? 'Sonst drängt nichts. ' : '') + 'Fällt dir noch etwas ein? Schreib es mir, dann musst du nicht mehr daran denken.' + (spaet && !r.liste.some(function (x) { return x.art === 'vorbei' || x.art === 'frist'; }) ? ' Schlaf gut.' : ''), 'annahme'); if (alt !== 'voll') warte('');
  }
  function zeile(x, box, b, r) {
    var z = el('div', 'p-zeile f-zeile'), w = el('span', 'p-was'), klein = el('small', null, x.getan || warum(x)), k = null; w.append(el('b', null, x.text), klein); z.append(w); if (x.getan) { z.classList.add('getan'); return z; }
    function fertigMit(text) { x.getan = text; speichern(); apBew.text(klein, text); z.classList.add('getan'); if (k) k.remove(); }
    if (x.art === 'früh') return z;
    if (x.art === 'vor') k = G.knopf('Zeig mal', function () { var v = apMit.offen({ id: x.id, titel: x.text, start: x.start, ganz: x.ganz }); haptik(); if (!v) { fertigMit('Dafür ist schon alles notiert.'); return; } k.disabled = true; delete v.kopf; var teil = el('div', 'voraus'); box.after(teil); apMit.karte(teil, v, { ja: function () { fertigMit(apMit.anlegen(v)); teil.remove(); }, nein: function () { apMit.lass(v); teil.remove(); fertigMit('Okay, ohne Vorbereitung.'); } }); if (!apBew.ruhig()) apBew.spiel(teil, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 260); });
    else k = G.knopf('Einplanen', function () { haptik(true); k.disabled = true; var a = offenes().filter(function (y) { return y.id === x.id; })[0]; if (!a) { fertigMit('Ist schon erledigt.'); return; } apPlan.platz(x.id).then(function (s) {
      if (!s) { k.disabled = false; toast('Heute und morgen finde ich keine Lücke dafür.'); return; } var q = {}, alt = a.plan || null; q[x.id] = { plan: s }; return apPlan.schreiben(q).then(function () { var text = (s.slice(0, 10) === V.tagText(new Date()) ? 'Heute' : 'Morgen') + ' um ' + s.slice(11) + ' eingeplant.'; fertigMit(text); if (window.apRueck) apRueck(text.replace(/\.$/, ''), function () { q[x.id] = { plan: alt }; apPlan.schreiben(q); delete x.getan; speichern(); z.replaceWith(zeile(x, box, b, r)); }); });
    }).catch(function () { k.disabled = false; toast('Das hat gerade nicht geklappt. Versuch es nochmal.'); }); });
    k.setAttribute('aria-label', k.textContent + ': ' + x.text); z.append(k); return z;
  }
  window.apKopf = { karte: karte, fertig: fertig };
})();
