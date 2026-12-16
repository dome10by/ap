// Tests für Stundenplan und Hausaufgaben (reine Logik aus schule.js): node tests/schule.test.js
const S = require('../schule.js'); const assert = require('assert');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };

// Mittwoch, 16.12.2026, 10 Uhr
const MI = new Date(2026, 11, 16, 10, 0);
const plan = { 1: ['Mathe', 'Deutsch'], 2: ['Englisch', 'Sport'], 3: ['Bio', 'Mathe'], 4: ['Deutsch', 'Chemie'], 5: ['Mathe', 'Englisch'] };

t('nächste Stunde: ab morgen, nicht heute', () => {
  assert.equal(S.schluessel(S.naechsteStunde(plan, 'Mathe', MI)), '2026-12-18');   // Fr
  assert.equal(S.schluessel(S.naechsteStunde(plan, 'englisch', MI)), '2026-12-18');
  assert.equal(S.schluessel(S.naechsteStunde(plan, 'Sport', MI)), '2026-12-22');    // Di nächste Woche
  assert.equal(S.naechsteStunde(plan, 'Latein', MI), null);
});
t('Fach wiedererkennen: Groß/klein und Mathematik ≈ Mathe', () => {
  assert(S.fachGleich('mathe', 'Mathe')); assert(S.fachGleich('Mathematik', 'Mathe')); assert(!S.fachGleich('Ma', 'Mathe')); assert(!S.fachGleich('Deutsch', 'Mathe'));
});
t('Schultag: vor 15 Uhr heute, danach der nächste', () => {
  assert.equal(S.schultag(plan, MI).abstand, 0);
  assert.deepEqual(S.schultag(plan, new Date(2026, 11, 16, 16)).faecher, ['Deutsch', 'Chemie']);
  const fr = S.schultag(plan, new Date(2026, 11, 18, 17));   // Fr abends → Montag
  assert.equal(fr.tag.getDay(), 1); assert.equal(fr.abstand, 3);
  assert.equal(S.schultag(S.leerPlan(), MI), null);
});
t('Chat: „HA Mathe S. 42 Nr. 3 bis Freitag“', () => {
  const x = S.verstehe('HA Mathe S. 42 Nr. 3 bis Freitag', plan, MI);
  assert.equal(x.fach, 'Mathe'); assert.equal(x.text, 'S. 42 Nr. 3'); assert.equal(x.bis, '2026-12-18'); assert(x.datum);
});
t('ohne Datum: bis zur nächsten Stunde des Fachs', () => {
  const x = S.verstehe('Hausaufgabe Englisch Vokabeln lernen', plan, MI);
  assert.equal(x.fach, 'Englisch'); assert.equal(x.text, 'Vokabeln lernen'); assert.equal(x.bis, '2026-12-18'); assert(x.stunde); assert(!x.datum);
});
t('„für Deutsch“ mitten im Satz, „morgen“, „zum 8.1.“ (nächstes Jahr)', () => {
  let x = S.verstehe('Hausaufgaben: Aufsatz schreiben für Deutsch bis morgen', plan, MI);
  assert.equal(x.fach, 'Deutsch'); assert.equal(x.text, 'Aufsatz schreiben'); assert.equal(x.bis, '2026-12-17');
  x = S.verstehe('HA Chemie Protokoll zum 8.1.', plan, MI);
  assert.equal(x.bis, '2027-01-08'); assert.equal(x.text, 'Protokoll');
  x = S.verstehe('HA Bio Referat in 2 Wochen', plan, MI);
  assert.equal(x.bis, '2026-12-30');
  x = S.verstehe('HA Mathe nächste Stunde', plan, MI);
  assert.equal(x.bis, '2026-12-18'); assert.equal(x.text, 'Hausaufgabe');
});
t('Fach ohne Stundenplan: bekannte Fächer, sonst morgen', () => {
  const x = S.verstehe('ha physik Aufgabe 5', S.leerPlan(), MI);
  assert.equal(x.fach, 'Physik'); assert.equal(x.text, 'Aufgabe 5'); assert.equal(x.bis, '2026-12-17');
});
t('keine Hausaufgabe: normale Sätze, „ha ha“, „Hausaufgaben anzeigen“', () => {
  assert.equal(S.verstehe('Morgen 15 Uhr Training', plan, MI), null);
  assert.equal(S.verstehe('ha ha sehr witzig', plan, MI), null);
  assert.equal(S.verstehe('Hausaufgaben anzeigen', plan, MI), null);
  assert.equal(S.verstehe('Haare schneiden morgen', plan, MI), null);
  assert.equal(S.verstehe('Hausaufgabe Bild malen', plan, MI).text, 'Bild malen');   // langes Wort reicht
});
t('Heute-Leiste: nur offen und bis morgen (inkl. überfällig), früheste zuerst', () => {
  const a = [
    { id: 1, bis: '2026-12-18' }, { id: 2, bis: '2026-12-17' }, { id: 3, bis: '2026-12-15' },
    { id: 4, bis: '2026-12-16', erledigt: true }, { id: 5, bis: '2026-12-16' }
  ];
  assert.deepEqual(S.faellig(a, MI).map(x => x.id), [3, 5, 2]);
});
t('Gruppen im Blatt', () => {
  const a = [{ id: 1, bis: '2026-12-15' }, { id: 2, bis: '2026-12-16' }, { id: 3, bis: '2026-12-17' }, { id: 4, bis: '2026-12-20' }, { id: 5, bis: '2027-01-10' }, { id: 6, bis: '2026-12-16', erledigt: true }];
  assert.deepEqual(S.gruppen(a, MI).map(g => g[0] + ':' + g[1].map(x => x.id).join()), ['Überfällig:1', 'Heute:2', 'Morgen:3', 'Diese Woche:4', 'Später:5', 'Erledigt:6']);
});
t('Zeitumstellung: Abstand in ganzen Kalendertagen', () => {
  assert.equal(S.abstand('2027-03-29', new Date(2027, 2, 27, 23, 30)), 2);
});
console.log(ok + ' Tests ok');
