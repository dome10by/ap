// AP – Suche: Was im Gerät liegt (Termine der nächsten Monate, Listen, Hausaufgaben), steht beim Tippen sofort da.
// Nach einer kurzen Pause oder mit Enter kommt dazu, was sonst noch im ganzen Kalender steht. Es landet unten, damit sich oben nichts verschiebt.
(function () {
  'use strict';
  var feld = $('sucheFeld'), hier = $('sucheHier'), dazu = $('sucheErgebnis'), blatt = $('blattSuche'), lage = $('sucheLage'); if (!feld || !hier || !dazu) return;
  var nr = 0, uhr = 0, gefragt = '', da = [];

  function klein(t) { return String(t || '').toLowerCase(); }
  function markiert(text, q) {   // die Fundstelle bekommt einen Strich in der Lichtfarbe
    var s = document.createDocumentFragment(), i = klein(text).indexOf(q); if (i < 0) { s.appendChild(document.createTextNode(text)); return s; }
    s.appendChild(document.createTextNode(text.slice(0, i))); s.appendChild(el('mark', null, text.slice(i, i + q.length))); s.appendChild(document.createTextNode(text.slice(i + q.length))); return s;
  }
  function zeile(bild, text, wo, weg, klick, q) {
    var k = el('button', 'suchzeile' + (weg ? ' weg' : '')), w = el('span', 'sz-wort'), t = el('span'); k.type = 'button'; t.appendChild(markiert(text, q)); w.appendChild(t); w.appendChild(el('small', null, wo)); k.appendChild(bild); k.appendChild(w); k.onclick = klick; return k;
  }
  function muenze(inhalt) { var f = el('span', 'fassung'); f.appendChild(inhalt); return f; }
  function gruppe(ziel, titel, zeilen) { if (!zeilen.length) return; ziel.appendChild(el('h3', 'sz-titel', titel)); var g = el('div', 'sz-liste'); zeilen.forEach(function (z) { g.appendChild(z); }); ziel.appendChild(g); }

  // ── Termine ── das Nächste zuerst, danach das Vergangene. Von einer Serie steht nur der nächste Tag da
  function schluessel(t) { return t.serie ? t.id : t.id + '|' + +new Date(t.start); }
  function sortiert(l) {
    var h = +tagAnfang(new Date()), aus = {}; l.forEach(function (t) { var k = schluessel(t), s = +new Date(t.start), a = aus[k], b = a && +new Date(a.start); if (!a || (s >= h ? b < h || s < b : b < h && s > b)) aus[k] = t; });
    l = Object.keys(aus).map(function (k) { return aus[k]; }); function zeit(t) { return +new Date(t.start); }
    return l.filter(function (t) { return zeit(t) >= h; }).sort(function (a, b) { return zeit(a) - zeit(b); }).concat(l.filter(function (t) { return zeit(t) < h; }).sort(function (a, b) { return zeit(b) - zeit(a); }));
  }
  function terminZeile(t, q) {
    var s = new Date(t.start), m = el('span', 'sz-tag'), jahr = s.getFullYear() !== new Date().getFullYear() ? ' ' + s.getFullYear() : ''; m.appendChild(el('small', null, TAGE[s.getDay()])); m.appendChild(el('b', null, s.getDate())); m = muenze(m); m.setAttribute('aria-hidden', 'true');
    return zeile(m, t.titel, tagName(s) + jahr + (t.ganz ? '' : ', ' + hhmm(s) + ' Uhr') + (t.serie ? ', wiederholt sich' : ''), s < tagAnfang(new Date()), function () { oeffneTermin(t); }, q);
  }
  function termineHier(q) {
    var l = []; [HEUTE && HEUTE.termine].concat(Object.keys(MONATS_CACHE).map(function (k) { return MONATS_CACHE[k]; })).forEach(function (x) { (x || []).forEach(function (t) { if (klein(t.titel).indexOf(q) >= 0) l.push(t); }); });
    return sortiert(l);
  }

  // ── Listen und Hausaufgaben ──
  function hin(n, id) {   // zur Liste, die Zeile rückt in die Mitte und leuchtet kurz auf
    blattZu(); zeigeAnsicht(n); if (window.apListeBis) apListeBis(n, id);
    setTimeout(function () { var z = [].filter.call(document.querySelectorAll('#l-' + n + ' .eintrag'), function (e) { return e.dataset.id === String(id); })[0]; if (!z || !z.offsetParent) return; z.scrollIntoView({ block: 'center', behavior: apBew.ruhig() ? 'auto' : 'smooth' }); z.classList.add('gefunden'); setTimeout(function () { z.classList.remove('gefunden'); }, 1800); }, 120);
  }
  function listenHier(q) {
    var aus = [], namen = { einkauf: 'Einkauf', todo: 'To-dos' };
    (window.apListenInfo && window.apListenInfo() || []).forEach(function (l) { if (!namen[l.name]) namen[l.name] = l.titel; });
    Object.keys(namen).forEach(function (n) { (LISTEN[n] || BASIS[n] || []).forEach(function (x) { if (klein(x.text).indexOf(q) >= 0) aus.push({ bild: n === 'einkauf' && window.apSymbole ? apSymbole.bild(x.text) : ico(x.erledigt ? 'haken' : 'todo'), text: x.text, wo: namen[n] + (x.erledigt ? ', erledigt' : ''), weg: x.erledigt, auf: function () { hin(n, x.id); } }); }); });
    return ordnen(aus);
  }
  function schuleHier(q) {
    return ordnen((window.apHausaufgaben ? window.apHausaufgaben() : []).filter(function (h) { return klein(h.text + ' ' + h.fach).indexOf(q) >= 0; }).map(function (h) { return { bild: ico('schule'), text: h.text, wo: 'Hausaufgabe' + (h.fach ? ' in ' + h.fach : '') + (h.erledigt ? ', erledigt' : ''), weg: h.erledigt, auf: function () { blattZu(); h.auf(); } }; }));
  }
  function ordnen(l) { return l.sort(function (a, b) { return (a.weg ? 1 : 0) - (b.weg ? 1 : 0); }).slice(0, 8); }

  function suchen() {
    var q = klein(feld.value.trim()); nr++; clearTimeout(uhr); gefragt = ''; hier.textContent = dazu.textContent = lage.textContent = ''; da = []; blatt.classList.toggle('sucht', q.length > 1);
    if (q.length < 2) { hier.appendChild(el('p', 'sz-lage', 'Findet Termine, Einkauf' + (window.apSchuleAn && apSchuleAn() ? ', To-dos und Hausaufgaben.' : ' und To-dos.'))); return; }
    da = termineHier(q); var t = da.slice(0, 6), l = listenHier(q), s = schuleHier(q); da = t.map(schluessel); function bau(x) { return zeile(muenze(x.bild), x.text, x.wo, x.weg, x.auf, q); }
    gruppe(hier, 'Termine', t.map(function (x) { return terminZeile(x, q); })); gruppe(hier, 'Listen', l.map(bau)); gruppe(hier, 'Schule', s.map(bau));
    if (q.length > 2) uhr = setTimeout(function () { ueberall(q); }, 700);
  }
  // Der ganze Kalender: fragt den Server, höchstens einmal je Wort
  function ueberall(q) {
    if (q === gefragt || q.length < 2) return; clearTimeout(uhr); gefragt = q; var meine = ++nr, leer = !hier.querySelector('.suchzeile'), warte = el('p', 'sz-lage laeuft', 'Sucht im ganzen Kalender …'); dazu.textContent = ''; dazu.appendChild(warte);
    function fertig(satz, fehler) { dazu.textContent = ''; if (satz) dazu.appendChild(el(leer ? 'div' : 'p', leer ? 'leerhinweis' : 'sz-lage', satz)); lage.textContent = satz || hier.querySelectorAll('.suchzeile').length + dazu.querySelectorAll('.suchzeile').length + ' Treffer'; if (fehler) gefragt = ''; }
    api({ aktion: 'suche', q: q }).then(function (r) {
      if (meine !== nr) return; var l = r && r.typ === 'liste' && r.eintraege || [], neu = sortiert(l).filter(function (t) { return da.indexOf(schluessel(t)) < 0; }).slice(0, 30);
      if (neu.length) { fertig(''); gruppe(dazu, da.length ? 'Weitere Termine' : 'Termine', neu.map(function (t) { return terminZeile(t, q); })); lage.textContent = hier.querySelectorAll('.suchzeile').length + neu.length + ' Treffer'; }
      else fertig(leer ? (r && r.typ !== 'liste' && r.text || 'Zu „' + feld.value.trim() + '“ finde ich nichts.') : '');
    }, function () { if (meine === nr) fertig(leer ? 'Das hat nicht geklappt. Versuch es gleich nochmal.' : 'Im ganzen Kalender konnte ich gerade nicht suchen. Versuch es nochmal.', true); });
  }
  feld.addEventListener('input', suchen);
  $('sucheForm').onsubmit = function (e) { e.preventDefault(); feld.blur(); ueberall(klein(feld.value.trim())); };
  $('sucheKnopf').onclick = function () { suchen(); blattAuf(blatt); feld.focus({ preventScroll: true }); if (feld.value) feld.select(); };
  blatt.addEventListener('keydown', function (e) {   // mit den Pfeiltasten durch die Treffer
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; var l = [feld].concat([].slice.call(blatt.querySelectorAll('.suchzeile'))), i = l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1); if (l[i]) { e.preventDefault(); l[i].focus(); }
  });

  // ── Angefangene Texte: überstehen Neuladen und Schließen. Liegen im Zwischenspeicher ap_c_, der beim Abmelden und Kontowechsel geleert wird ──
  [['chat', $('t')]].concat([].map.call(document.querySelectorAll('form[data-liste]'), function (f) { return [f.dataset.liste, f.querySelector('input')]; })).forEach(function (p) {
    var f = p[1], n = 'entwurf_' + p[0], uhr = 0; if (!f || !p[0]) return;
    function merken() { clearTimeout(uhr); if ((cacheLesen(n) || '') !== f.value) cacheSchreiben(n, f.value); }
    var alt = cacheLesen(n); if (alt && !f.value) { f.value = alt; f.dispatchEvent(new Event('input', { bubbles: true })); }
    f.addEventListener('input', function () { clearTimeout(uhr); uhr = setTimeout(merken, 300); });
    if (f.form) f.form.addEventListener('submit', function () { setTimeout(merken, 0); });   // abgeschickt: Feld ist leer, Entwurf auch
    document.addEventListener('visibilitychange', function () { if (document.hidden) merken(); });
    window.addEventListener('pagehide', merken);
  });
})();
