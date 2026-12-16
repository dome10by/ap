// Geteilte Listen (google/Teilen.gs): TZ=Europe/Berlin node tests/teilen.test.js
// Wichtig sind vor allem die Sicherheits-Fälle: Mit dem Teilen-Link kommt man an genau eine Liste, an sonst nichts.
const neu = require('./gs-umgebung'); const assert = require('assert');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };

const A = neu({ items: [{ iCalUID: 'z@google.com', summary: 'Zahnarzt', description: '', start: { dateTime: new Date(Date.now() + 864e5).toISOString() }, end: { dateTime: new Date(Date.now() + 864e5 + 36e5).toISOString() }, reminders: { useDefault: true } }] });
// Freund: ruft dieselbe Web-App auf, aber OHNE Geheimcode
const freund = d => JSON.parse(A.ctx.doPost({ postData: { contents: JSON.stringify(d) } }).s);

A.post({ aktion: 'liste_neu', name: 'todo', text: 'Geheimes To-do' });
A.post({ aktion: 'liste_neu', name: 'einkauf', text: 'Privat-Milch' });
const wg = A.post({ aktion: 'liste_anlegen', titel: 'WG-Einkauf' }).neu;
const anders = A.post({ aktion: 'liste_anlegen', titel: 'Geschenke' }).neu;
A.post({ aktion: 'liste_neu', name: anders, text: 'Überraschung für Lisa' });
A.post({ aktion: 'liste_neu', name: wg, text: 'Klopapier' });
let S;

t('teilen_an gibt einen 40-stelligen Schlüssel, zweimal = derselbe', () => {
  const r = A.post({ aktion: 'teilen_an', name: wg }); assert.equal(r.typ, 'geteilt'); S = r.schluessel;
  assert(/^[a-f0-9]{40}$/.test(S), S);
  assert.equal(A.post({ aktion: 'teilen_an', name: wg }).schluessel, S);
  assert.notEqual(S, A.props.AP_SCHLUESSEL);
});
t('Einkauf und To-dos lassen sich nicht teilen', () => {
  for (const n of ['einkauf', 'todo', 'l_gibtsnicht', '__proto__']) { const r = A.post({ aktion: 'teilen_an', name: n }); assert.equal(r.typ, 'text'); assert(!r.schluessel); }
});
t('Listen-Übersicht markiert geteilte Listen', () => {
  const l = A.post({ aktion: 'listen' }).listen; assert.equal(l.find(x => x.name === wg).geteilt, true); assert(!l.find(x => x.name === anders).geteilt);
});
t('Freund liest die Liste: nur Titel, Einträge, Vorname', () => {
  const r = freund({ aktion: 'geteilt_liste', t: S });
  assert.equal(r.typ, 'geteilt_liste'); assert.equal(r.titel, 'WG-Einkauf'); assert.equal(r.von, 'Lisa');
  assert.deepStrictEqual(r.eintraege.map(x => x.text), ['Klopapier']);
  assert.deepStrictEqual(Object.keys(r).sort(), ['eintraege', 'sprich', 'titel', 'typ', 'von']);
  const s = JSON.stringify(r); for (const g of ['Geheimes', 'Privat-Milch', 'Überraschung', 'Zahnarzt', A.props.AP_SCHLUESSEL]) assert(!s.includes(g), g);
});
t('Freund schreibt dazu (mit Name), doppelt gesendet landet einmal', () => {
  freund({ aktion: 'geteilt_neu', t: S, text: 'Spülmittel', wer: 'Tom', cid: 'c-123456' });
  const r = freund({ aktion: 'geteilt_neu', t: S, text: 'Spülmittel', wer: 'Tom', cid: 'c-123456' });
  assert.deepStrictEqual(r.eintraege.map(x => x.text), ['Klopapier', 'Spülmittel']); assert.equal(r.eintraege[1].wer, 'Tom');
  assert.equal(A.post({ aktion: 'liste', name: wg }).eintraege[1].text, 'Spülmittel', 'Besitzer sieht es auch');
});
t('Freund hakt ab und löscht; Besitzer sieht wer', () => {
  const id = freund({ aktion: 'geteilt_liste', t: S }).eintraege[0].id;
  const r = freund({ aktion: 'geteilt_ab', t: S, id, erledigt: true, wer: 'Tom' }); assert.equal(r.eintraege[0].erledigt, true); assert.equal(r.eintraege[0].abVon, 'Tom');
  assert.equal(freund({ aktion: 'geteilt_ab', t: S, id, erledigt: true }).eintraege[0].erledigt, true, 'doppelt bleibt abgehakt');
  const id2 = r.eintraege[1].id; assert.equal(freund({ aktion: 'geteilt_weg', t: S, id: id2 }).eintraege.length, 1);
  assert.equal(freund({ aktion: 'geteilt_aufraeumen', t: S }).eintraege.length, 0);
});
t('Name des Freundes wird gekürzt und ohne < > gespeichert', () => {
  const r = freund({ aktion: 'geteilt_neu', t: S, text: 'Brot', wer: '<img src=x>' + 'a'.repeat(50), cid: 'c-777777' });
  const w = r.eintraege.find(x => x.text === 'Brot').wer; assert(!/[<>]/.test(w) && w.length <= 20);
});
t('Teilen-Schlüssel öffnet NICHTS anderes', () => {
  const vorher = JSON.stringify(A.props);
  for (const aktion of ['termine', 'liste', 'listen', 'suche', 'nachricht', 'liste_neu', 'liste_loeschen', 'teilen_an', 'teilen_aus', 'pruefen', 'start', 'termin_neu', 'wetter'])
    for (const k of [S, undefined]) {
      const r = freund({ aktion, t: S, k, name: 'todo', text: 'Hack', q: 'Zahn', von: new Date().toISOString(), bis: new Date(Date.now() + 9e8).toISOString() });
      const s = JSON.stringify(r); assert(!/Geheimes|Privat-Milch|Zahnarzt|Überraschung/.test(s), aktion + ': ' + s.slice(0, 80));
      assert(r.text === 'Kein Zugriff.' || r.ok === false, aktion + ': ' + s.slice(0, 80));
    }
  assert.equal(JSON.stringify(A.props), vorher, 'nichts verändert');
});
t('geteilt_* mit falschem, leerem oder fremdem Schlüssel: nichts', () => {
  for (const s of ['', 'x', S.slice(0, 39), S + '0', S.toUpperCase(), '__proto__', 'constructor', A.props.AP_SCHLUESSEL, null, 5, { a: 1 }]) {
    const r = freund({ aktion: 'geteilt_liste', t: s }); assert.equal(r.weg, true, String(s)); assert(!r.eintraege);
  }
  assert.equal(freund({ aktion: 'geteilt_neu', t: S.replace(/.$/, c => c === 'a' ? 'b' : 'a'), text: 'Hack' }).weg, true);
  assert.equal(freund({ aktion: 'geteilt_umbenennen', t: S, titel: 'Hack' }).weg, true, 'unbekannte Aktion');
});
t('Freund kann keine anderen Einträge über id ändern', () => {
  const fremd = A.post({ aktion: 'liste', name: 'todo' }).eintraege[0].id;
  freund({ aktion: 'geteilt_weg', t: S, id: fremd }); freund({ aktion: 'geteilt_ab', t: S, id: fremd });
  assert.equal(A.post({ aktion: 'liste', name: 'todo' }).eintraege[0].erledigt, false);
  assert.equal(A.post({ aktion: 'liste', name: 'todo' }).eintraege.length, 1);
});
t('neuer Link macht den alten ungültig', () => {
  const r = A.post({ aktion: 'teilen_an', name: wg, neu: true }); assert.notEqual(r.schluessel, S);
  assert.equal(freund({ aktion: 'geteilt_liste', t: S }).weg, true);
  S = r.schluessel; assert.equal(freund({ aktion: 'geteilt_liste', t: S }).typ, 'geteilt_liste');
});
t('Teilen beenden: Link geht sofort nicht mehr', () => {
  const r = A.post({ aktion: 'teilen_aus', name: wg }); assert.equal(r.schluessel, '');
  assert.equal(freund({ aktion: 'geteilt_liste', t: S }).weg, true);
  assert.equal(A.post({ aktion: 'teilen_status', name: wg }).schluessel, '');
});
t('Liste gelöscht: Link geht nicht mehr, Schlüssel wird aufgeräumt', () => {
  const s = A.post({ aktion: 'teilen_an', name: anders }).schluessel;
  A.post({ aktion: 'liste_loeschen', name: anders });
  assert.equal(freund({ aktion: 'geteilt_liste', t: s }).weg, true);
  A.post({ aktion: 'teilen_an', name: wg });
  assert(!JSON.parse(A.props.AP_TEILEN)[s], 'aufgeräumt');
});
t('Teilen.gs fehlt: klare Meldung statt Fehler', () => {
  const B = neu({ items: [] }); B.ctx.apTeilenApi_ = undefined; B.ctx.apGeteilt_ = undefined;
  const l = B.post({ aktion: 'liste_anlegen', titel: 'X' }).neu;
  assert(/Teilen/.test(B.post({ aktion: 'teilen_an', name: l }).text));
  assert.equal(JSON.parse(B.ctx.doPost({ postData: { contents: JSON.stringify({ aktion: 'geteilt_liste', t: 'a'.repeat(40) }) } }).s).weg, true);
});
t('Einrichtungsseite (google.script.run) kommt nicht an Teilen-Funktionen', () => {
  for (const f of ['apTeilenApi_', 'apGeteilt_', 'apTeilenLesen_', 'apGeteilteNamen_']) assert(/_$/.test(f));
  assert.throws(() => A.ctx.apTeilenLesen_(), /Geheimcode/);
  assert.equal(A.ctx.AP_TUER, false);
});
console.log(ok + ' Teilen-Tests ok');
