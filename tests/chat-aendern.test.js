// Ändern, Absagen und Tages-Übersicht über den Chat: TZ=Europe/Berlin node tests/chat-aendern.test.js
const neu = require('./gs-umgebung'); const assert = require('assert');
const h = new Date(); h.setHours(0, 0, 0, 0);
const tag = n => new Date(h.getFullYear(), h.getMonth(), h.getDate() + n);
const at = (n, hh, mm = 0) => new Date(h.getFullYear(), h.getMonth(), h.getDate() + n, hh, mm).toISOString();
const AP = 'Von AP eingetragen: "x"';
function welt() {
  return [
    { iCalUID: 'zahn@google.com', summary: 'Zahnarzt', description: AP, start: { dateTime: at(1, 10) }, end: { dateTime: at(1, 11) }, reminders: { useDefault: true } },
    { iCalUID: 'tr1@google.com', summary: 'Training', description: AP, start: { dateTime: at(1, 18) }, end: { dateTime: at(1, 20) }, reminders: { useDefault: true } },
    { iCalUID: 'tr2@google.com', summary: 'Training', description: AP, start: { dateTime: at(2, 18) }, end: { dateTime: at(2, 20) }, reminders: { useDefault: true } },
    { iCalUID: 'fb@google.com', summary: 'Fußball', description: '', start: { dateTime: at(3, 15) }, end: { dateTime: at(3, 17) }, reminders: { useDefault: true } },
    { iCalUID: 'kino@google.com', summary: 'Kino mit Lisa', description: AP, start: { dateTime: at(3, 20) }, end: { dateTime: at(3, 22) }, reminders: { useDefault: true } },
  ];
}
let ok = 0; const t = (n, f) => { const W = neu({ items: welt() }); f(W); ok++; console.log('✓', n); };
const start = (W, id) => new Date(W.post({ aktion: 'termine', von: h.toISOString(), bis: tag(10).toISOString() }).termine.find(e => e.id === id).start);
const da = (W, id) => W.post({ aktion: 'termine', von: h.toISOString(), bis: tag(10).toISOString() }).termine.some(e => e.id === id);
const sag = (W, text) => W.post({ aktion: 'nachricht', text });

// Tages-Übersicht
t('Was hab ich morgen?', W => { const r = sag(W, 'Was hab ich morgen?'); assert.equal(r.typ, 'liste'); assert.equal(r.eintraege.length, 2); assert(/^Morgen/.test(r.titel), r.titel); });
t('Was steht übermorgen an', W => { const r = sag(W, 'was steht übermorgen an'); assert.equal(r.eintraege.length, 1); assert.equal(r.eintraege[0].titel, 'Training'); });
t('Termine nächste Woche / diese Woche', W => { const r = sag(W, 'Termine diese Woche'); assert.equal(r.typ, 'liste'); assert(r.eintraege.length >= 1); });
t('Bin ich in 5 Tagen frei → nichts eingetragen', W => { const r = sag(W, 'hab ich am ' + tag(6).getDate() + '.' + (tag(6).getMonth() + 1) + '. was vor?'); assert.equal(r.typ, 'text'); assert(/nichts eingetragen/.test(r.text), r.text); });
t('Bin ich morgen frei?', W => { const r = sag(W, 'Bin ich morgen frei?'); assert.equal(r.typ, 'liste'); assert(/^Nicht ganz/.test(r.titel), r.titel); });
t('"Was hab ich morgen Abend vor" ist kein Eintrag', W => { const r = sag(W, 'was steht morgen an?'); assert.notEqual(r.typ, 'eingetragen'); });

// Absagen
t('lösch das Training morgen → nur das von morgen', W => { const r = sag(W, 'lösch das Training morgen'); assert(/abgesagt/.test(r.text), r.text); assert(!da(W, 'tr1@google.com')); assert(da(W, 'tr2@google.com')); });
t('Training übermorgen fällt aus', W => { const r = sag(W, 'Training übermorgen fällt aus'); assert(/abgesagt/.test(r.text), r.text); assert(da(W, 'tr1@google.com')); assert(!da(W, 'tr2@google.com')); });
t('Tippfehler: Zanarzt absagen', W => { const r = sag(W, 'Zanarzt absagen'); assert(/Zahnarzt/.test(r.text), r.text); assert(!da(W, 'zahn@google.com')); });
t('sag den Termin morgen um 10 ab', W => { const r = sag(W, 'sag den Termin morgen um 10 ab'); assert(/Zahnarzt/.test(r.text), r.text); });
t('Termin morgen absagen → mehrere: nachfragen mit Knöpfen', W => { const r = sag(W, 'Termin morgen absagen'); assert(/welchen/.test(r.text)); assert.equal(r.vorschlaege.length, 2);
  const r2 = sag(W, r.vorschlaege[1]); assert(/abgesagt/.test(r2.text), r2.text); assert.equal(+da(W, 'zahn@google.com') + +da(W, 'tr1@google.com'), 1); });
t('fremden Termin nicht löschen', W => { const r = sag(W, 'lösche Fußball'); assert(/selbst eingetragen/.test(r.text)); assert(da(W, 'fb@google.com')); });
t('nichts gefunden mit Tag', W => { const r = sag(W, 'lösch das Kino morgen'); assert(/morgen/.test(r.text) && /Kino/.test(r.text), r.text); assert(da(W, 'kino@google.com')); });

// Verschieben
t('verschieb Zahnarzt auf Freitag (gleiche Uhrzeit)', W => { const r = sag(W, 'verschieb den Zahnarzt auf übermorgen'); assert.equal(r.typ, 'geaendert'); const s = start(W, 'zahn@google.com'); assert.equal(s.getDate(), tag(2).getDate()); assert.equal(s.getHours(), 10); });
t('Zahnarzt auf 14 Uhr verschieben (gleicher Tag)', W => { sag(W, 'Zahnarzt auf 14 Uhr verschieben'); const s = start(W, 'zahn@google.com'); assert.equal(s.getDate(), tag(1).getDate()); assert.equal(s.getHours(), 14); });
t('verschieb Zahnarzt um eine Stunde', W => { const r = sag(W, 'verschieb Zahnarzt um eine Stunde'); assert(/hinten/.test(r.text)); assert.equal(start(W, 'zahn@google.com').getHours(), 11); });
t('Zahnarzt 30 Minuten früher', W => { const r = sag(W, 'Zahnarzt 30 Minuten früher'); assert(/Vorgezogen/.test(r.text)); const s = start(W, 'zahn@google.com'); assert.equal(s.getHours() * 60 + s.getMinutes(), 9 * 60 + 30); });
t('Kino 2 Tage später', W => { sag(W, 'Kino 2 Tage später'); assert.equal(start(W, 'kino@google.com').getDate(), tag(5).getDate()); });
t('Training übermorgen ist jetzt um 19 Uhr', W => { const r = sag(W, 'Training übermorgen ist jetzt um 19 Uhr'); assert.equal(r.typ, 'geaendert', r.text);
  assert.equal(start(W, 'tr2@google.com').getHours(), 19); assert.equal(start(W, 'tr1@google.com').getHours(), 18); });
t('Zahnarzt ist doch am ' + 'Tag+4', W => { const d = tag(4); sag(W, 'Zahnarzt ist doch am ' + d.getDate() + '.' + (d.getMonth() + 1) + '.'); const s = start(W, 'zahn@google.com'); assert.equal(s.getDate(), d.getDate()); assert.equal(s.getHours(), 10); });
t('verschieb Training auf 20 Uhr → der nächste', W => { const r = sag(W, 'verschieb Training auf 20 Uhr'); assert.equal(r.typ, 'geaendert'); assert.equal(start(W, 'tr1@google.com').getHours(), 20); assert.equal(start(W, 'tr2@google.com').getHours(), 18); });
t('verschieb den Termin morgen auf 20 Uhr → mehrere: nachfragen', W => { const r = sag(W, 'verschieb den Termin morgen auf 20 Uhr'); assert(/welchen/.test(r.text), r.text); assert.equal(r.vorschlaege.length, 2);
  const r2 = sag(W, r.vorschlaege[1]); assert.equal(r2.typ, 'geaendert', JSON.stringify(r2)); assert.equal(start(W, 'tr1@google.com').getHours(), 20); assert.equal(start(W, 'zahn@google.com').getHours(), 10); });
t('Umbenennen mit Tag', W => { const r = sag(W, 'Zahnarzt umbenennen in Kieferorthopäde'); assert.equal(r.typ, 'geaendert'); assert.equal(r.termin.titel, 'Kieferorthopäde'); });

// Aus der Code-Prüfung
t('"Morgen ist erst um 10 Uhr Schule" verschiebt nichts', W => { const r = sag(W, 'Morgen ist erst um 10 Uhr Schule'); assert.notEqual(r.typ, 'geaendert'); assert.equal(start(W, 'zahn@google.com').getHours(), 10); assert.equal(start(W, 'tr1@google.com').getHours(), 18); });
t('Termin morgen umbenennen → nachfragen', W => { const r = sag(W, 'Termin morgen umbenennen in Arzt'); assert(/welchen/.test(r.text)); const r2 = sag(W, r.vorschlaege[0]); assert.equal(r2.typ, 'geaendert', JSON.stringify(r2)); assert.equal(r2.termin.titel, 'Arzt'); });
t('"Zahnarzt 1 Stunde früher" ohne passenden Termin ist ein neuer Eintrag', W => { const r = sag(W, 'übermorgen 10 Uhr Physio 1 Stunde früher'); assert.equal(r.typ, 'eingetragen', JSON.stringify(r)); assert.equal(r.titel, 'Physio'); });
t('Morgen fällt Training aus', W => { const r = sag(W, 'Morgen fällt Training aus'); assert(/abgesagt/.test(r.text), r.text); assert(!da(W, 'tr1@google.com')); });

// Kein Befehl: normale Einträge bleiben Einträge
t('"Zahnarzt ist morgen" bleibt ein Eintrag', W => { const r = sag(W, 'Paket abholen morgen 15 Uhr'); assert.equal(r.typ, 'eingetragen'); });
t('Fragen mit Tageszeit sind kein Eintrag', W => { for (const q of ['Was hab ich morgen Abend vor?', 'Bin ich morgen Abend frei?', 'was steht heute nachmittag an?']) assert.notEqual(sag(W, q).typ, 'eingetragen', q); });
console.log(ok, 'Chat-Ändern-Tests ok');
