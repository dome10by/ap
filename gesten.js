// AP – Gesten zum Nachschlagen (Einstellungen, Hilfe und Support). Lädt erst, wenn jemand die Übersicht öffnet.
// Jede Geste hat einen gleichwertigen Weg ohne sie (e2e/gesten.spec.js geht ihn). Die kleinen Bilder macht der Lichtpunkt vor: einmal beim Öffnen, nochmal beim Antippen.
// Mit der Maus steht nur da, was mit der Maus auch geht: Seitlich blättern gibt es dort nicht.
(function () {
  'use strict';
  var B = window.apBew, blatt = null, dran = 0, maus = !!window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  function neu(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function nach(x, y, mehr) { return Object.assign({ transform: 'translate(' + x + 'px,' + (y || 0) + 'px)' }, mehr); }
  function am(offset, bild) { return Object.assign({ offset: offset }, bild); }

  // [Bild, Name, was der Finger tut, wie es ohne geht]
  var GESTEN = maus ? [
    ['linie', 'Durch den Tag ziehen', 'Die Linie unter der großen Uhrzeit anfassen und ziehen. Du siehst jeden Termin und jede freie Zeit.', 'Linie auswählen, dann die Pfeiltasten'],
    ['frei', 'Freie Zeit nutzen', 'Auf einer freien Stelle loslassen, dann die Uhrzeit anklicken und eintragen.', 'einfach schreiben, zum Beispiel „Heute 15 Uhr Kaffee mit Lisa“'],
    ['halten', 'Termin verschieben', 'Im Kalender unter „Tag“ einen Termin anfassen und ziehen.', 'Umschalt und Pfeil hoch oder runter'],
    ['haken', 'Abhaken', 'Auf das Bild oder den Kreis klicken.', 'die Zeile nach rechts ziehen'],
    ['weg', 'Löschen', 'Die Zeile nach links ziehen.', 'Eintrag anklicken, dann „Löschen“'],
    ['leiste', 'Schnell wechseln', 'Auf die Leiste mit den vier Symbolen drücken und hinüberziehen.', 'die Tasten 1 bis 4'],
    ['blatt', 'Etwas schließen', 'Oben anfassen und nach unten ziehen.', 'daneben klicken oder Esc']
  ] : [
    ['linie', 'Durch den Tag ziehen', 'Finger auf die Linie unter der großen Uhrzeit. Du siehst jeden Termin und jede freie Zeit.', 'im Kalender auf „Tag“ tippen'],
    ['frei', 'Freie Zeit nutzen', 'Auf einer freien Stelle loslassen, dann die Uhrzeit antippen und eintragen.', 'einfach schreiben, zum Beispiel „Heute 15 Uhr Kaffee mit Lisa“'],
    ['halten', 'Termin verschieben', 'Im Kalender unter „Tag“ einen Termin halten und ziehen.', 'Termin antippen und die Uhrzeit ändern'],
    ['blaettern', 'Weiterblättern', 'Monat oder Tag zur Seite wischen.', 'die Pfeile daneben'],
    ['haken', 'Abhaken', 'Auf das Bild oder den Kreis tippen.', 'nach rechts wischen'],
    ['weg', 'Löschen', 'Den Eintrag nach links wischen.', 'Eintrag antippen, dann „Löschen“'],
    ['leiste', 'Schnell wechseln', 'Finger unten auf die Leiste und hinüberziehen.', 'antippen'],
    ['blatt', 'Etwas schließen', 'Oben anfassen und nach unten ziehen.', 'daneben tippen']
  ];

  // Ein Bild ist ein Kasten mit ein paar Teilen und einer Rolle für jedes Teil. Am Ende steht alles wieder am Anfang
  function kasten(art) {
    var k = neu('span', 'gst-bild gst-' + art), rollen = []; k.setAttribute('aria-hidden', 'true');
    function teil(klasse, rolle, inhalt) { var e = neu('i', klasse); if (inhalt) e.appendChild(inhalt); k.appendChild(e); if (rolle) rollen.push([e, rolle]); return e; }
    if (art === 'linie') { teil('gst-spur'); teil('gst-punkt a', [{ scale: '1' }, am(.3, { scale: '1' }), am(.36, { scale: '1.7' }), am(.5, { scale: '1' }), { scale: '1' }]); teil('gst-punkt b', [{ scale: '1' }, am(.58, { scale: '1' }), am(.64, { scale: '1.7' }), am(.78, { scale: '1' }), { scale: '1' }]); teil('gst-finger', [nach(0), am(.34, nach(17)), am(.42, nach(17)), am(.62, nach(37)), am(.72, nach(37)), nach(0)]); }
    if (art === 'frei') { teil('gst-spur'); teil('gst-punkt a'); teil('gst-plus', [{ opacity: 0, scale: '.4' }, am(.5, { opacity: 0, scale: '.4' }), am(.64, { opacity: 1, scale: '1' }), am(.9, { opacity: 1, scale: '1' }), { opacity: 0, scale: '.8' }], ico('plus')); teil('gst-finger', [nach(0), am(.44, nach(33)), am(.9, nach(33)), nach(0)]); }
    if (art === 'halten') { [12, 28, 44].forEach(function (y) { teil('gst-stunde').style.top = y + 'px'; }); teil('gst-termin', [nach(0, 0), am(.18, nach(0, 0, { scale: '1' })), am(.3, nach(0, 0, { scale: '1.06' })), am(.66, nach(0, 16, { scale: '1.06' })), am(.78, nach(0, 16, { scale: '1' })), nach(0, 0)]); teil('gst-finger', [nach(0, 0), am(.3, nach(0, 0)), am(.66, nach(0, 16)), am(.78, nach(0, 16)), nach(0, 0)]); }
    if (art === 'blaettern') { teil('gst-karte', [nach(0), am(.2, nach(0)), am(.6, nach(-52)), am(.601, nach(-52, 0, { opacity: 0 })), am(.602, nach(0, 0, { opacity: 0 })), am(.8, nach(0, 0, { opacity: 0 })), nach(0, 0, { opacity: 1 })]); teil('gst-karte zwei', [nach(0), am(.2, nach(0)), am(.6, nach(-52)), am(.9, nach(-52)), nach(-52, 0, { opacity: 0 })]); teil('gst-finger', [nach(0), am(.2, nach(0)), am(.6, nach(-34)), nach(0)]); }
    if (art === 'haken') { teil('gst-ware', [{ scale: '1' }, am(.28, { scale: '.86' }), am(.42, { scale: '1.06' }), am(.52, { scale: '1' }), { scale: '1' }], apSymbole.bild('Apfel')); teil('gst-ok', [{ opacity: 0, scale: '.3' }, am(.32, { opacity: 0, scale: '.3' }), am(.46, { opacity: 1, scale: '1.15' }), am(.56, { opacity: 1, scale: '1' }), am(.9, { opacity: 1, scale: '1' }), { opacity: 0, scale: '.8' }], ico('haken')); teil('gst-finger', [nach(10, 10, { opacity: 0 }), am(.24, nach(0, 0, { opacity: 1 })), am(.34, nach(0, 0, { opacity: 1 })), am(.5, nach(6, 8, { opacity: 0 })), nach(10, 10, { opacity: 0 })]); }
    if (art === 'weg') { teil('gst-eimer', [{ opacity: 0 }, am(.3, { opacity: 0 }), am(.5, { opacity: 1 }), am(.8, { opacity: 1 }), { opacity: 0 }], ico('muell')); teil('gst-zeile', [nach(0), am(.2, nach(0)), am(.55, nach(-26)), am(.75, nach(-26)), nach(0)]); teil('gst-finger', [nach(0), am(.2, nach(0)), am(.55, nach(-26)), am(.75, nach(-26)), nach(0)]); }
    if (art === 'leiste') { var l = teil('gst-riegel'); [0, 1, 2, 3].forEach(function () { l.appendChild(neu('i')); }); teil('gst-linse', [nach(0), am(.15, nach(0)), am(.6, nach(28)), am(.8, nach(28)), nach(0)]); teil('gst-finger', [nach(0), am(.15, nach(0)), am(.6, nach(28)), am(.8, nach(28)), nach(0)]); }
    if (art === 'blatt') { teil('gst-bogen', [nach(0, 0), am(.2, nach(0, 0)), am(.62, nach(0, 34)), am(.78, nach(0, 34)), nach(0, 0)]); teil('gst-finger', [nach(0, 0), am(.2, nach(0, 0)), am(.62, nach(0, 28)), am(.78, nach(0, 28)), nach(0, 0)]); }
    k.apSpiele = function () { rollen.forEach(function (r) { B.spiel(r[0], r[1], 2300, 'cubic-bezier(.45,0,.4,1)'); }); };
    return k;
  }

  window.apGestenZeigen = function () {
    if (!blatt) {
      blatt = neu('div', 'blatt'); blatt.id = 'blattGesten'; blatt.hidden = true; blatt.setAttribute('role', 'dialog'); blatt.setAttribute('aria-modal', 'true'); blatt.setAttribute('aria-labelledby', 'gestenTitel');
      var kopf = neu('div', 'blattkopf'), h = neu('h2', null, maus ? 'Was deine Maus kann' : 'Was deine Finger können'), l = neu('ul', 'flaeche gst'); h.id = 'gestenTitel'; kopf.append(neu('div', 'griff'), h);
      GESTEN.forEach(function (g) {
        var li = neu('li'), t = neu('div'), b = kasten(g[0]); t.append(neu('b', null, g[1]), neu('span', null, g[2]), neu('small', null, 'Geht auch: ' + g[3])); li.append(b, t); li.onclick = function () { b.apSpiele(); }; l.appendChild(li);
      });
      blatt.append(kopf, neu('p', 'gst-vor', 'Nichts davon musst du dir merken. Es gibt immer auch einen zweiten Weg.'), l); document.body.appendChild(blatt);
    }
    blattAuf(blatt); var nr = ++dran;   // nacheinander, damit nicht alles gleichzeitig wackelt
    [].forEach.call(blatt.querySelectorAll('.gst-bild'), function (b, i) { setTimeout(function () { if (nr === dran && blatt.classList.contains('an')) b.apSpiele(); }, 500 + i * 900); });
  };
})();
