// AP – findet auch Listen und Hausaufgaben, sofort beim Tippen, und behält angefangene Texte.
// Die Suche im Kalender (index.html) bleibt, wie sie war. Alles hier kommt aus dem Gerät, ohne Netz.
(function () {
  'use strict';
  var feld = $('sucheFeld'), ergebnis = $('sucheErgebnis'); if (!feld || !ergebnis) return;
  var hier = el('div'); hier.id = 'sucheHier'; hier.setAttribute('aria-live', 'polite'); ergebnis.parentNode.insertBefore(hier, ergebnis);
  feld.placeholder = 'Termin, Einkauf, To-do …';

  function treffer(q) {
    var aus = [], namen = { einkauf: 'Einkauf', todo: 'To-dos' };
    (window.apListenInfo && window.apListenInfo() || []).forEach(function (l) { if (!namen[l.name]) namen[l.name] = l.titel; });
    Object.keys(namen).forEach(function (n) {
      (LISTEN[n] || BASIS[n] || []).forEach(function (x) { if (x.text.toLowerCase().indexOf(q) >= 0) aus.push({ text: x.text, wo: namen[n], weg: x.erledigt, auf: function () { zeigeAnsicht(n); } }); });
    });
    (window.apHausaufgaben ? window.apHausaufgaben() : []).forEach(function (h) {
      if ((h.text + ' ' + h.fach).toLowerCase().indexOf(q) >= 0) aus.push({ text: h.text, wo: 'Hausaufgabe' + (h.fach ? ' · ' + h.fach : ''), weg: h.erledigt, auf: h.auf });
    });
    return aus.sort(function (a, b) { return (a.weg ? 1 : 0) - (b.weg ? 1 : 0); }).slice(0, 8);
  }
  feld.addEventListener('input', function () {
    var q = feld.value.trim().toLowerCase(); hier.textContent = '';
    if (q.length < 2) return;
    treffer(q).forEach(function (t) {
      var k = el('button', 'suchzeile' + (t.weg ? ' weg' : '')); k.type = 'button';
      k.appendChild(el('span', null, t.text)); k.appendChild(el('small', null, t.wo + (t.weg ? ' · erledigt' : '')));
      k.onclick = function () { blattZu(); t.auf(); };
      hier.appendChild(k);
    });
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
