// AP – In den Beispielen: sechs Momente aus dem Alltag zum Antippen. Lädt nur dort (heute.js), beim normalen Start kostet es nichts.
// Jeder Tipp schickt einen ganz normalen Satz ab. Geantwortet wird mit denselben Teilen wie im eigenen AP.
(function () {
  'use strict';
  var kacheln = document.querySelector('.g-kacheln'), chat = document.getElementById('v-chat'); if (!kacheln || !chat || document.getElementById('probieren')) return;
  var BRIEF = 'Liebe Eltern,\nam Donnerstag, den {a} um 19:30 Uhr ist Elternabend.\nDer Wandertag ist am {b} von 8:15 bis 13:00 Uhr.\nBitte bis zum {c} den Zettel unterschreiben.';
  var LAGEN = [['uhr', 'Verschlafen', 'Ich hab verschlafen'], ['akku', 'Keine Kraft', 'Ich hab heute keine Kraft'], ['sanduhr', '30 Minuten Zeit', 'Was schaffe ich in 30 Minuten?'], ['stift', 'Matheklausur', 'Ich habe nächste Woche Mittwoch eine Matheklausur'], ['kuchen', 'Mama hat Geburtstag', 'Mama hat am Samstag Geburtstag'], ['handy', 'Screenshot', null]];
  var war = {}; try { war = JSON.parse(sessionStorage.getItem('ap_probiert') || '{}'); } catch (e) {}
  function brief() {   // Tage immer in der Zukunft, damit das Beispiel an jedem Tag stimmt
    var h = new Date(), d = function (n) { var x = new Date(h.getFullYear(), h.getMonth(), h.getDate() + n); return ('0' + x.getDate()).slice(-2) + '.' + ('0' + (x.getMonth() + 1)).slice(-2) + '.' + x.getFullYear(); }, don = (4 - h.getDay() + 7) % 7 + 7; return BRIEF.replace('{a}', d(don)).replace('{b}', d(don + 5)).replace('{c}', d(don + 1));
  }
  function tun(i) {
    var x = LAGEN[i]; haptik(); war[i] = 1; try { sessionStorage.setItem('ap_probiert', JSON.stringify(war)); } catch (e) {} stand();
    if (x[2]) { zeigeAnsicht('chat'); senden(x[2]); return; } apLesen.auf(brief(), true); document.querySelector('#blattLesen .b-innen').prepend(el('p', 'b-hilfe', 'Beispiel: So sieht es aus, wenn AP den Screenshot eines Elternbriefs gelesen hat.'));
  }
  function reihe(kl) {
    var r = el('div', kl); LAGEN.forEach(function (x, i) { var k = el('button', 'lage'); k.type = 'button'; k.append(ico(x[0]), el('span', null, x[1])); k.dataset.i = i; k.setAttribute('aria-label', x[2] ? 'Ausprobieren: ' + x[2] : 'Ausprobieren: Ein Screenshot mit mehreren Terminen'); k.onclick = function () { tun(i); }; r.append(k); }); return r;
  }
  function stand() {   // in der Leiste rückt nach hinten, was schon ausprobiert ist: Das Nächste steht immer vorn
    document.querySelectorAll('.lage').forEach(function (k) { k.classList.toggle('war', !!war[k.dataset.i]); }); var l = document.getElementById('probeLeiste'); if (!l) return;
    [].slice.call(l.children).sort(function (a, b) { return !!war[a.dataset.i] - !!war[b.dataset.i] || a.dataset.i - b.dataset.i; }).forEach(function (k) { l.append(k); }); l.scrollLeft = 0;
  }
  var box = el('section'), kopf = el('div', 'abschnitt'); box.id = 'probieren'; kopf.append(el('h2', null, 'Was ist bei dir los?')); box.append(kopf, reihe('lagen')); kacheln.before(box);
  var leiste = reihe('lagen-leiste'); leiste.id = 'probeLeiste'; leiste.setAttribute('role', 'group'); leiste.setAttribute('aria-label', 'Noch mehr ausprobieren'); document.getElementById('f').before(leiste); document.body.classList.add('mit-probe'); stand();
  if (window.gestartet === 2 && !apBew.ruhig()) apBew.spiel(box, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 300);
})();
