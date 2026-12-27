// AP – Aus einer Nachricht oder einem Bild übernehmen: prüfen, korrigieren, übernehmen. Text aus Bildern holt bild.js, verstanden wird er in lesen.js.
// Bild und Text bleiben auf dem Gerät. Der Text kommt nicht in den Chatverlauf, wird nicht gespeichert und nie als Befehl verstanden. Eingetragen wird erst nach deinem Ja.
(function () {
  'use strict';
  var L = window.ApLesen, G = window.apGespraech; if (!L || !G || !window.apPlan) return;
  var blatt = null, innen, wahl, r = null, roh = '', lauf = 0, liest = null, TIPPT = window.matchMedia && matchMedia('(pointer: coarse)').matches;   // am Handy keine Tastatur ungefragt, dort ist das Bild der kürzere Weg
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  function tt(d) { return d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()); }
  function parser(s) { var e = parseEintrag(s, new Date()); return e && e.titel; }
  function zahl(n) { return ['', 'Einen Eintrag', 'Zwei Einträge', 'Drei Einträge', 'Vier Einträge', 'Fünf Einträge', 'Sechs Einträge'][n] || n + ' Einträge'; }
  function bau() {
    if (blatt) return; blatt = el('div', 'blatt'); blatt.id = 'blattLesen'; blatt.hidden = true; blatt.setAttribute('role', 'dialog'); blatt.setAttribute('aria-modal', 'true'); blatt.setAttribute('aria-labelledby', 'lesenTitel');
    var h = el('h2', null, 'Aus Nachricht oder Bild'); h.id = 'lesenTitel'; innen = el('div', 'b-innen'); wahl = el('input'); wahl.type = 'file'; wahl.accept = 'image/*'; wahl.hidden = true; wahl.id = 'bildDatei'; wahl.onchange = function () { var d = wahl.files[0]; if (d) lesenBild(d); wahl.value = ''; }; blatt.append(el('div', 'griff'), h, innen, wahl); $('blattTermin').after(blatt);
  }
  function auf(text, vomChat) { bau(); if (liest) liest.stopp(); liest = null; r = null; roh = ''; if (text) lesen(text, vomChat); else eingabe(''); blattAuf(blatt); if (!text && !TIPPT) { var f = innen.querySelector('textarea'); if (f) f.focus({ preventScroll: true }); } }

  // ── 1. Text einfügen ──
  function eingabe(text) {
    innen.textContent = ''; var f = el('textarea', 'b-text'), kn = el('div', 'knoepfe'), los = G.knopf('Lesen', function () { haptik(); lesen(f.value); }, 'an'); f.rows = 5; f.maxLength = 12000; f.placeholder = 'Nachricht, Einladung oder Dienstplan hier einfügen'; f.setAttribute('aria-label', 'Text der Nachricht'); f.value = text; var foto = window.apBild && bildKnopf('Bild auswählen');
    function stand() { var leer = !f.value.trim(); los.disabled = leer; los.hidden = leer && !!foto; if (foto) { foto.classList.toggle('an', leer); foto.classList.toggle('leise', !leer); } } stand(); f.oninput = stand; f.addEventListener('paste', function (e) { var d = bildAus(e.clipboardData); if (d) { e.preventDefault(); lesenBild(d); return; } setTimeout(function () { if (f.value.trim().length > 20) lesen(f.value); }, 0); });
    kn.append(los); if (foto) kn.append(foto); if (navigator.clipboard && (navigator.clipboard.read && window.apBild || navigator.clipboard.readText)) kn.append(G.knopf('Einfügen', function () { haptik(); einsetzen(f); }, 'leise')); innen.append(el('p', 'b-hilfe', window.apBild ? 'Nimm einen Screenshot oder füge den Text ein. Ich suche Termine, Fristen und Einkäufe heraus.' : HILFE), f, kn, el('p', 'b-privat', PRIVAT));
  }

  // Ein Tipp statt langem Drücken: nimmt, was gerade kopiert ist, Bild oder Text. Das Gerät fragt dabei selbst noch einmal nach
  function einsetzen(f) {
    var z = navigator.clipboard, hand = function () { toast('Tippe lange ins Feld und wähle „Einsetzen“.'); f.focus(); }; function alsText(t) { if (!t || !t.trim()) { toast('Die Zwischenablage ist leer. Kopiere erst ein Bild oder einen Text.'); return; } lesen(t.slice(0, 12000)); }
    if (!z.read || !window.apBild) { z.readText().then(alsText, hand); return; }
    z.read().then(function (l) { var b = null, t = null; [].forEach.call(l, function (x) { x.types.forEach(function (y) { if (!b && /^image\//.test(y)) b = [x, y]; if (!t && y === 'text/plain') t = [x, y]; }); }); if (b) return b[0].getType(b[1]).then(lesenBild); if (t) return t[0].getType(t[1]).then(function (x) { return x.text(); }).then(alsText); alsText(''); }).catch(hand);
  }

  // ── Text aus einem Bild ── wird auf dem Gerät gelesen (bild.js) und danach vergessen
  var PRIVAT = 'Bild und Text bleiben auf deinem Gerät und werden nicht gespeichert.', HILFE = 'So geht es auf dem iPhone immer: Bild in Fotos öffnen, Text gedrückt halten, „Alles auswählen“, „Kopieren“ und hier einfügen.';
  function bildAus(d) { return window.apBild && d && [].filter.call(d.files || [], function (x) { return /^image\//.test(x.type); })[0] || null; }
  function bildKnopf(text) { return G.knopf(text, function () { haptik(); wahl.click(); }, 'an'); }
  function lesenBild(datei) {
    if (liest) liest.stopp(); innen.textContent = ''; var box = el('div', 'b-bild'), b = el('img'), u = URL.createObjectURL(datei), t = el('p', 'b-hilfe', 'Ich lese das Bild …'), balken = el('div', 'l-balken'), i = el('i'), kn = el('div', 'knoepfe'), ich;
    b.src = u; b.alt = 'Dein Bild'; t.setAttribute('role', 'status'); balken.append(i); box.append(b); kn.append(G.knopf('Abbrechen', function () { haptik(); ich.stopp(); eingabe(''); }, 'leise')); innen.append(box, t, balken, kn, el('p', 'b-privat', PRIVAT)); haptik();
    ich = liest = apBild.lies(datei, function (was, n) { if (blatt.hidden) { ich.stopp(); return; } t.textContent = was === 'laden' ? 'Ich mache mich bereit. Beim ersten Mal lädt AP dafür etwa 4 MB.' : 'Ich lese das Bild …'; i.style.width = Math.round(n * 100) + '%'; });
    ich.fertig.then(function (e) { ende(); if (liest !== ich || blatt.hidden) return; liest = null; if (!e.klar) { schade('Auf dem Bild habe ich keinen Text gefunden.'); return; } lesen(e.text, false, e.schwach); }, function (e) {
      ende(); if (liest !== ich || e.art === 'stopp' || blatt.hidden) return; liest = null; schade(e.art === 'laden' ? 'Das Leseprogramm konnte nicht laden. Dafür brauchst du einmal Internet, danach geht es auch ohne.' : e.art === 'bild' ? 'Dieses Bild kann ich nicht öffnen.' : 'Das Lesen hat auf diesem Gerät nicht geklappt.', true);
    });
    function ende() { URL.revokeObjectURL(u); }
  }
  function schade(text, hilfe) { innen.textContent = ''; var kn = el('div', 'knoepfe'); kn.append(bildKnopf('Anderes Bild'), G.knopf('Text einfügen', function () { haptik(); eingabe(''); }, 'leise')); innen.append(el('p', 'b-hilfe', text)); if (hilfe) innen.append(el('p', 'b-privat', HILFE)); innen.append(kn); }

  // ── 2. Prüfen ──
  function lesen(text, vomChat, schwach) { roh = text; r = L.lies(text, new Date(), { titel: parser, schwach: schwach }); r.chat = !!vomChat; r.bild = !!schwach; unklar(text, schwach); r.termine.forEach(function (t) { if (t.ort) t.titel = t.titel + ', ' + t.ort.replace(/^(?:am|im|in der|bei)\s+/i, function (x) { return x; }); t.aus = !!(t.aus || t.vorbei || !t.tag); }); r.einkauf = r.einkauf.map(function (x) { return { text: x }; }); r.absagen.forEach(function (a) { a.aus = true; }); zeigen(); pruefen(); }
  // War schon das Leseprogramm bei einem Wort unsicher und steht es im Namen, sagt AP das dazu
  function unklar(text, schwach) { var w = (schwach || []).map(function (x) { return text.slice(x[0], x[1]).replace(/^[^\wäöüß]+|[^\wäöüß]+$/gi, ''); }).filter(function (x) { return x.length > 2; }); if (w.length) r.termine.concat(r.aufgaben).forEach(function (x) { var t = x.titel || x.text; if (w.some(function (n) { return t.indexOf(n) >= 0; })) x.pruefen.push('Name war schlecht lesbar'); }); }
  function menge() { var n = 0; ['termine', 'aufgaben', 'einkauf', 'absagen'].forEach(function (k) { r[k].forEach(function (x) { if (!x.aus) n++; }); }); return n; }
  function zeigen() {
    innen.textContent = ''; var alle = r.termine.length + r.aufgaben.length + r.einkauf.length + r.absagen.length, kn = el('div', 'knoepfe'), ja;
    if (!alle) { innen.append(el('p', 'b-hilfe', (r.bild ? 'Auf dem Bild' : 'Darin') + ' habe ich keinen Termin, keine Frist und keine Einkaufsliste gefunden.')); kn.append(G.knopf('Text ansehen', function () { haptik(); eingabe(roh); }, 'an')); innen.append(kn); return; }
    function stand() { var n = menge(); ja.textContent = n ? zahl(n) + ' übernehmen' : 'Nichts ausgewählt'; ja.disabled = !n; }
    ja = G.knopf('', function () { haptik(true); uebernehmen(); }, 'an'); if (r.bild) innen.append(el('p', 'b-hilfe', 'Das steht für mich auf dem Bild. Schau kurz drüber, bevor du es übernimmst.'));
    abschnitt('Fällt aus', r.absagen, function (a) { return absage(a, stand); }); abschnitt('Termine', r.termine, function (t) { return termin(t, stand); }); abschnitt('Zu erledigen', r.aufgaben, function (a) { return aufgabe(a, stand); }); abschnitt('Einkaufsliste', r.einkauf, function (e) { return aufgabe(e, stand, true); });
    kn.append(ja); kn.append(r.chat ? G.knopf('Nur einfügen', function () { haptik(); var f = $('t'); blattZu(); f.value = roh; f.dispatchEvent(new Event('input', { bubbles: true })); f.focus(); }, 'leise') : G.knopf(r.bild ? 'Gelesenen Text ansehen' : 'Anderer Text', function () { haptik(); eingabe(roh); }, 'leise')); innen.append(kn, el('p', 'b-privat', r.bild ? PRIVAT : 'Der Text bleibt auf deinem Gerät und wird nicht gespeichert.')); stand();
  }
  function abschnitt(name, l, zeile) { if (!l.length) return; var f = el('div', 'flaeche b-liste'); innen.append(el('h3', null, name)); l.forEach(function (x) { f.append(zeile(x)); }); innen.append(f); }
  function grund(x, stand) {
    var z = el('div', 'b-zeile'), h = el('button', 'haken'), mitte = el('div', 'b-mitte'), f = el('input', 'b-titel'); h.type = 'button'; h.append(ico('haken')); h.setAttribute('role', 'checkbox'); f.maxLength = 200; f.enterKeyHint = 'done'; f.autocomplete = 'off'; f.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); f.blur(); } };
    z.setze = function (aus) { x.aus = aus; h.setAttribute('aria-checked', aus ? 'false' : 'true'); z.classList.toggle('aus', aus); z.classList.toggle('erledigt', !aus); stand && z.isConnected && stand(); }; z.name = function (t) { h.setAttribute('aria-label', t || 'Eintrag'); };
    h.onclick = function () { haptik(); if (x.aus && x.termin && !x.tag) { var d = z.querySelector('input[type="date"]'); d.focus(); try { d.showPicker(); } catch (e) {} return; } z.setze(!x.aus); }; mitte.append(f); z.append(h, mitte); z.feld = f; z.mitte = mitte; return z;
  }
  function hinweise(x) { var l = x.pruefen.slice(); if (x.doppelt) l.unshift('Steht vielleicht schon im Kalender: ' + x.doppelt); if (x.vorbei) l.unshift('Liegt schon zurück'); return l.map(function (p) { return p === 'Uhrzeit fehlt' || p === 'Uhrzeit nicht lesbar' ? p + ', ohne wird es ganztägig' : p; }); }
  function pruefzeile(z, x) { var alt = z.mitte.querySelector('.b-pruef'), l = hinweise(x); if (alt) alt.remove(); if (l.length) { var p = el('div', 'b-pruef'); p.append(ico('info'), el('span', null, l.join('. '))); z.mitte.append(p); } }
  function ohne(x, muster) { x.pruefen = x.pruefen.filter(function (p) { return !muster.test(p); }); }
  function termin(t, stand) {
    t.termin = true; var z = grund(t, stand), w = el('div', 'b-wann'), d = el('input'), u = el('input'), nach = el('span', 'b-nach'); z.feld.value = t.titel; z.feld.setAttribute('aria-label', 'Name des Termins'); d.type = 'date'; d.max = '9999-12-31'; d.value = t.tag; d.setAttribute('aria-label', 'Tag'); u.type = 'time'; u.value = t.uhr; u.setAttribute('aria-label', 'Beginn, leer heißt ganztägig'); t.zeile = z;
    function kurz() { nach.textContent = t.bisTag ? 'bis ' + new Date(t.bisTag + 'T00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) : t.uhr && t.ende ? 'bis ' + t.ende : ''; }
    z.feld.oninput = function () { t.titel = z.feld.value; z.name(t.titel); ohne(t, /^Worum|^Name war/); pruefzeile(z, t); }; d.onchange = function () { var ohneTag = !t.tag; t.tag = d.value; t.vorbei = !!t.tag && t.tag < tt(new Date()); if (t.bisTag && t.bisTag <= t.tag) t.bisTag = ''; ohne(t, /Tag|Datum|Woche/); if (!t.tag) t.pruefen.push('Tag fehlt'); z.setze(t.tag ? ohneTag ? false : t.aus : true); kurz(); pruefzeile(z, t); pruefen(); };
    u.onchange = function () { t.uhr = u.value; ohne(t, /^Uhrzeit/); if (!t.uhr) t.ende = ''; kurz(); pruefzeile(z, t); pruefen(); }; w.append(d, u, nach); z.mitte.append(w); if (t.auch.length) z.mitte.append(el('div', 'b-auch', t.auch.join(' · '))); kurz(); z.name(t.titel); z.setze(!!t.aus); pruefzeile(z, t); return z;
  }
  function aufgabe(a, stand, ohneTag) {
    a.pruefen = a.pruefen || []; var z = grund(a, stand); z.feld.value = a.text; z.feld.setAttribute('aria-label', ohneTag ? 'Name' : 'Aufgabe'); z.feld.oninput = function () { a.text = z.feld.value; z.name(a.text); ohne(a, /^Worum|^Name war/); pruefzeile(z, a); };
    if (!ohneTag) { var w = el('div', 'b-wann'), d = el('input'); d.type = 'date'; d.max = '9999-12-31'; d.value = a.bis || ''; d.setAttribute('aria-label', 'Fertig bis'); d.onchange = function () { a.bis = d.value; ohne(a, /Tag|Datum|Woche/); pruefzeile(z, a); }; w.append(el('span', 'b-vor', 'bis'), d); z.mitte.append(w); }
    z.name(a.text); z.setze(!!a.aus); pruefzeile(z, a); return z;
  }
  // Fällt etwas aus, das im Kalender steht, nimmt AP es auf Wunsch heraus. Von allein bleibt das Häkchen leer, gelöscht wird nur, was du antippst
  function absage(a, stand) {
    var z = grund(a, stand), h = z.querySelector('.haken'), tag = new Date(a.tag + 'T' + (a.uhr || '12:00')); a.zeile = z; z.feld.remove(); z.classList.add('b-ausfall'); var name = el('div', 'b-titel'), sagt = el('div', 'b-auch'); z.mitte.append(name, sagt);
    z.finde = function (v) {
      a.treffer = v || null; var s = v ? new Date(v.start) : tag; name.textContent = v ? v.titel : a.titel; sagt.textContent = s.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) + (v && !v.ganz ? ', ' + hhmm(s) : a.uhr ? ', ' + a.uhr : '') + (v ? '. Antippen, dann nehme ich es aus dem Kalender.' : v === null ? '. In deinem Kalender steht dazu nichts.' : ''); h.hidden = !v; if (!v && !a.aus) z.setze(true); z.name((v ? v.titel : a.titel) + ' aus dem Kalender nehmen');
    }; z.finde(); z.setze(true); return z;
  }
  // Steht etwas davon schon im Kalender? Höchstens 45 Tage je Abfrage (Grenze im Google-Teil)
  function pruefen() {
    var n = ++lauf, tage = r.termine.concat(r.absagen).map(function (t) { return t.tag; }).filter(Boolean).sort(), teile = [], alt = innen.querySelector('.b-ungeprueft'); if (alt) alt.remove(); if (!tage.length) return;
    tage.forEach(function (t) { var d = new Date(t + 'T00:00'), l = teile[teile.length - 1]; if (!l || d >= plusTage(l, 44)) teile.push(d); });
    Promise.all(teile.slice(0, 6).map(function (d) { return api({ aktion: 'termine', von: d.toISOString(), bis: plusTage(d, 44).toISOString() }).then(function (x) { if (!x || !Array.isArray(x.termine)) throw 0; return x.termine; }); })).then(function (l) {
      if (n !== lauf || !r) return; var alle = [].concat.apply([], l); r.absagen.forEach(function (a) { a.zeile.finde(L.doppelt(a, alle)); }); r.termine.forEach(function (t) { var v = t.tag && L.doppelt(t, alle), neu = v ? v.titel + (v.ganz ? '' : ', ' + hhmm(new Date(v.start))) : ''; if (neu === (t.doppelt || '')) return; t.doppelt = neu; if (neu) t.zeile.setze(true); pruefzeile(t.zeile, t); });
    }).catch(function () { if (n !== lauf || !innen.querySelector('.b-privat')) return; innen.querySelector('.b-privat').before(el('p', 'b-privat b-ungeprueft', 'Ob etwas davon schon im Kalender steht, konnte ich gerade nicht prüfen.')); });
  }

  // ── 3. Übernehmen ── mit Rückgängig für alles auf einmal
  function uebernehmen() {
    if (!r) return;   // schon übernommen, zweimal schnell getippt
    var e = r, x; r = null; lauf++; x = eintragen(e); blattZu(); aktualisieren(); var n = x.n, raus = x.raus;
    rueck(raus.length === n ? (n === 1 ? '„' + raus[0].titel + '“ ist raus' : n + ' Termine sind raus') : (n === 1 ? 'Ein Eintrag' : zahl(n)) + ' übernommen', x.zurueck);
  }
  // Alles auf einmal eintragen, auch für kopf.js. Gibt zurück, wie viel es war und wie man alles wieder zurücknimmt
  function eintragen(e, drin) {   // drin(termin): steht jetzt wirklich im Kalender
    var weg = false, termine = [], punkte = [], raus = [], n = 0;
    e.termine.forEach(function (t) {
      if (t.aus || !t.tag) return; n++; var ganz = !t.uhr, s = new Date(t.tag + 'T' + (t.uhr || '12:00')), d = { aktion: 'termin_neu', titel: t.titel.trim() || 'Termin', start: s.toISOString(), ganz: ganz }, x = { d: d }; if (t.wieder) d.wieder = t.wieder;   // ganztägig: mittags, damit der Tag in jeder Zeitzone stimmt
      if (ganz) d.dauer = 1440 * (t.bisTag ? Math.round((new Date(t.bisTag + 'T12:00') - s) / 864e5) + 1 : 1); else if (t.ende) { var bis = new Date(t.tag + 'T' + t.ende); if (bis <= s) bis = plusTage(bis, 1), bis.setHours(+t.ende.slice(0, 2), +t.ende.slice(3)); d.dauer = Math.round((bis - s) / 6e4); }
      termine.push(x); einreihen(d, { ok: function (a) { if (!a || a.typ !== 'eingetragen') { schade(d.titel); return; } x.id = a.id; x.start = a.start; if (weg) loeschen(x); else if (drin) drin({ id: a.id, titel: a.titel || d.titel, start: a.start, ende: a.ende || new Date(+new Date(a.start) + (d.dauer || 30) * 6e4).toISOString(), ganz: ganz, serie: !!t.wieder }); aktualisieren(); }, fehler: function () { schade(d.titel); } });
    });
    e.aufgaben.forEach(function (a) { if (a.aus || !a.text.trim()) return; n++; var f = {}; ['bis', 'plan', 'dauer', 'wichtig'].forEach(function (k) { if (a[k]) f[k] = a[k]; }); punkte.push(['todo', apPlan.neu(a.text.trim(), f)]); });
    e.einkauf.forEach(function (a) { if (a.aus || !a.text.trim()) return; n++; var d = { aktion: 'liste_neu', name: 'einkauf', text: a.text.trim(), genau: true }; listeAktion(d); punkte.push(['einkauf', d.tmp]); });
    e.absagen.forEach(function (a) { var t = a.treffer; if (a.aus || !t) return; n++; raus.push(t); terminLokalWeg(t.id, t.start); einreihen({ aktion: 'loeschen', id: t.id, start: t.start }, { ok: function (x) { if (x.fehler) toast('„' + t.titel + '“ steht noch im Kalender.'); aktualisieren(); }, fehler: function () { toast('„' + t.titel + '“ steht noch im Kalender.'); aktualisieren(); } }); });
    return { n: n, raus: raus, zurueck: function () {
      weg = true; raus.forEach(function (t) { einreihen({ aktion: 'termin_neu', titel: t.titel, start: t.start, ganz: !!t.ganz, dauer: Math.max(5, Math.round((new Date(t.ende || +new Date(t.start) + 18e5) - new Date(t.start)) / 6e4)), vorher: t.vorher || [] }, { ok: function () { aktualisieren(); }, fehler: function () { toast('„' + t.titel + '“ konnte ich nicht wieder eintragen.'); } }); }); termine.forEach(function (x) { if (x.id) loeschen(x); else SCHLANGE = SCHLANGE.filter(function (q) { return q !== x.d || q.laeuft; }); });
      punkte.forEach(function (p) { (LISTEN[p[0]] || []).filter(function (y) { return y.id === p[1] || y.cid === p[1] || ECHT[y.id] === p[1]; }).forEach(function (y) { listeAktion({ aktion: 'liste_weg', name: p[0], id: y.id, still: true }); }); });
    } };
    function schade(t) { toast('„' + t + '“ ist nicht eingetragen. Versuch es nochmal.'); }
    function loeschen(x) { if (x.fort) return; x.fort = true; terminLokalWeg(x.id, x.start); einreihen({ aktion: 'loeschen', id: x.id, start: x.start }, { ok: function () { aktualisieren(); }, fehler: function () { toast('Rückgängig hat bei „' + x.d.titel + '“ nicht geklappt.'); } }); }
  }
  function rueck(text, zurueck) { if (window.apRueck) apRueck(text, zurueck); else toast(text); }

  // ── Einstiege ── das Menü über der Eingabe, und eine längere Nachricht direkt in den leeren Chat eingefügt
  var vor = $('erinnKnopf'); if (vor) { var k = el('button'); k.type = 'button'; k.id = 'lesenTipp'; k.append(ico('ablage'), document.createTextNode('Aus Nachricht oder Bild')); k.onclick = function () { auf(''); }; vor.before(k); }
  var chat = $('t'); if (chat) chat.addEventListener('paste', function (e) { var foto = bildAus(e.clipboardData); if (foto && !e.clipboardData.getData('text')) { e.preventDefault(); auf(''); lesenBild(foto); return; } var t = e.clipboardData && e.clipboardData.getData('text') || '', x; if (chat.value.trim() || t.length < 60 || !/\n/.test(t.trim()) && t.length < 140 || /#mit=[01]/.test(t)) return; try { x = L.lies(t, new Date(), { titel: parser }); } catch (f) { return; } if (!x.termine.length && !x.aufgaben.length && !x.absagen.length) return; e.preventDefault(); auf(t, true); });
  window.apLesen = { eintragen: eintragen, auf: auf, bild: function (d) { auf(''); lesenBild(d); } };
  // „Teilen an AP“ (sw.js hat es abgelegt): abholen, sofort löschen, lesen
  function abholen() {
    if (!window.caches) return; caches.open('ap-geteilt').then(function (c) { return Promise.all([c.match('bild'), c.match('text')]).then(function (l) { return Promise.all([l[0] && l[0].blob(), l[1] && l[1].text()]); }); }).then(function (x) { return caches.delete('ap-geteilt').then(function () { if (x[0] && window.apBild) apLesen.bild(x[0]); else if (x[1] && x[1].trim()) auf(x[1]); }); }).catch(function () {});
  }
  if (/[?&]geteilt=1\b/.test(location.search)) { try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) {} if (K) { if (document.readyState === 'complete') abholen(); else window.addEventListener('load', abholen); } else if (window.caches) caches.delete('ap-geteilt').catch(function () {}); }   // noch nicht eingerichtet: nichts liegen lassen
})();
