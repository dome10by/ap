// AP 2.0 – Startkarte „Horizont“: nächster Termin und offene Punkte auf einen Blick.
// Liest nur, was die App schon im Gerät gespeichert hat: keine zusätzliche Anfrage, sofort da.
(function () {
  'use strict';
  var heute = document.getElementById('heute'), nav = document.querySelector('nav');
  if (!heute || !nav) return;

  function neu(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function oeffne(ansicht) { var b = nav.querySelector('button[data-v="' + ansicht + '"]'); if (b) b.click(); }

  var karte = neu('div'); karte.id = 'horizont';
  var haupt = neu('button', 'hz-haupt'); haupt.type = 'button';
  var datum = neu('span', 'hz-datum'), titel = neu('span', 'hz-titel'), wann = neu('span', 'hz-wann');
  haupt.append(datum, titel, wann);
  haupt.onclick = function () { oeffne('kal'); };
  var reihe = neu('div', 'hz-reihe');
  var felder = [['kal', 'Termine'], ['einkauf', 'Einkauf'], ['todo', 'To-dos']].map(function (p) {
    var b = neu('button', 'hz-feld'); b.type = 'button';
    var zahl = neu('b', null, '0');
    b.append(zahl, neu('span', null, p[1]));
    b.onclick = function () { oeffne(p[0]); };
    reihe.appendChild(b);
    return { ansicht: p[0], name: p[1], zahl: zahl, knopf: b };
  });
  karte.append(haupt, reihe);
  heute.parentNode.insertBefore(karte, heute);

  function termine() {
    try { var c = JSON.parse(localStorage.getItem('ap_c_heute') || 'null'); return c && c.termine ? c.termine : []; } catch (e) { return []; }
  }
  function badge(ansicht) {
    var z = nav.querySelector('button[data-v="' + ansicht + '"] .zahl');
    return z && !z.hidden ? parseInt(z.textContent, 10) || 0 : 0;
  }
  function uhrzeit(d) { return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
  function abstand(ms) {
    var min = Math.max(1, Math.round(ms / 60000));
    if (min < 60) return 'in ' + min + ' Min.';
    var std = Math.floor(min / 60), rest = min % 60;
    return 'in ' + std + ' Std.' + (rest ? ' ' + rest + ' Min.' : '');
  }
  function setze(e, text) { if (e.textContent !== text) e.textContent = text; }

  function zeichne() {
    var jetzt = new Date();
    var tag0 = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
    var tag1 = new Date(tag0); tag1.setDate(tag1.getDate() + 1);
    var tag2 = new Date(tag1); tag2.setDate(tag2.getDate() + 1);
    var alle = termine().map(function (t) { return { titel: t.titel, ganz: t.ganz, start: new Date(t.start), ende: new Date(t.ende || t.start) }; });
    var heutige = alle.filter(function (t) { return t.start < tag1 && (t.ende > tag0 || t.start >= tag0); });
    var naechster = alle.filter(function (t) { return !t.ganz && t.ende > jetzt && t.start < tag2; })
      .sort(function (a, b) { return a.start - b.start; })[0];

    setze(datum, jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }));
    if (naechster) {
      setze(titel, naechster.titel);
      setze(wann, naechster.start <= jetzt ? 'Läuft gerade bis ' + uhrzeit(naechster.ende)
        : naechster.start < tag1 ? uhrzeit(naechster.start) + ' Uhr · ' + abstand(naechster.start - jetzt)
        : 'Morgen um ' + uhrzeit(naechster.start) + ' Uhr');
    } else if (heutige.length) {
      setze(titel, heutige[0].titel); setze(wann, 'Heute');
    } else if (localStorage.getItem('ap_c_heute') === null) {
      setze(titel, 'Dein Tag'); setze(wann, 'Termine werden geladen …');
    } else {
      setze(titel, 'Alles ruhig');
      setze(wann, 'Kein Termin in Sicht. Schreib mir, was ansteht.');
    }
    felder.forEach(function (f) {
      var n = f.ansicht === 'kal' ? heutige.length : badge(f.ansicht);
      setze(f.zahl, String(n));
      f.knopf.setAttribute('aria-label', n + ' ' + (f.ansicht === 'kal' ? 'Termine heute' : f.name + ' offen'));
    });
  }

  var geplant = false;
  function bald() { if (geplant) return; geplant = true; requestAnimationFrame(function () { geplant = false; zeichne(); }); }
  var waechter = new MutationObserver(bald);
  waechter.observe(document.getElementById('heuteKarten'), { childList: true });
  waechter.observe(nav, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) zeichne(); });
  setInterval(zeichne, 30000);
  zeichne();

  // ── Listen: Fortschritt im Kopf (zählt nur, was schon auf dem Schirm steht) ──
  function fortschritt(kopf) {
    var box = kopf.parentNode, stand = neu('div', 'hz-stand'), text = neu('span'), spur = neu('i'), balken = neu('i');
    spur.appendChild(balken); stand.append(text, spur); kopf.appendChild(stand);
    function zaehle() {
      var alle = box.querySelectorAll('.eintrag:not(.platz):not(.weg)').length, fertig = box.querySelectorAll('.eintrag.erledigt:not(.weg)').length;
      setze(text, !alle ? 'Noch nichts drauf' : fertig === alle ? 'Alles erledigt ✓' : (alle - fertig) + ' offen · ' + fertig + ' erledigt');
      balken.style.width = (alle ? Math.round(fertig / alle * 100) : 0) + '%';
    }
    new MutationObserver(function (m) {
      if (m.some(function (x) { return !stand.contains(x.target); })) zaehle();
    }).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    zaehle();
  }
  document.querySelectorAll('.listenkopf').forEach(fortschritt);
})();
