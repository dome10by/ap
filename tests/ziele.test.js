// Gewohnheiten + Wochenrückblick (google/Ziele.gs): TZ=Europe/Berlin node tests/ziele.test.js
const neu = require('./gs-umgebung'); const assert = require('assert');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };
const h = new Date(); h.setHours(0, 0, 0, 0);
const tag = n => { const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const at = (n, hh, mm = 0) => new Date(h.getFullYear(), h.getMonth(), h.getDate() + n, hh, mm).toISOString();

t('Speichern und lesen über die App-Schnittstelle', () => {
  const A = neu();
  const r = A.post({ aktion: 'ziele_speichern', ziele: [{ id: 'g_sport1', name: 'Sport', icon: '🏃', tage: [], erledigt: [tag(0)], geaendert: 5 }] });
  assert.equal(r.typ, 'ziele'); assert.equal(r.ziele.length, 1);
  const l = A.post({ aktion: 'ziele' });
  assert.equal(l.ziele[0].name, 'Sport'); assert.deepStrictEqual(l.ziele[0].erledigt, [tag(0)]);
});

t('Unsauberes wird aufgeräumt: falsche Id, langer Name, kaputte Tage, uralte Häkchen', () => {
  const A = neu();
  const r = A.post({ aktion: 'ziele_speichern', ziele: [
    { id: '../böse', name: 'x' },
    { id: 'g_lang12', name: 'L'.repeat(200), icon: '🔥🔥🔥🔥🔥🔥🔥🔥🔥', tage: [1, 1, 9, -1, 3, 'x'], erledigt: ['quatsch', tag(0), tag(0), '2001-01-01'], geaendert: 1, boese: '<script>' },
    { id: 'g_leer12', name: '   ' },
  ] });
  assert.equal(r.ziele.length, 1);
  const z = r.ziele[0];
  assert.equal(z.name.length, 40); assert.deepStrictEqual(z.tage, [1, 3]); assert.deepStrictEqual(z.erledigt, [tag(0)]);
  assert.equal(z.boese, undefined); assert(z.icon.length <= 8);
});

t('Zwei Geräte: die neuere Änderung pro Gewohnheit gewinnt, Gelöschtes kommt nicht zurück', () => {
  const A = neu(), N = Date.now() - 5000;
  A.post({ aktion: 'ziele_speichern', ziele: [{ id: 'g_aaaa11', name: 'Lesen', erledigt: [tag(0)], geaendert: N + 200 }, { id: 'g_bbbb22', name: 'Sport', geaendert: N + 100 }] });
  // altes Handy schickt veralteten Stand von „Lesen“ und löscht „Sport“
  const r = A.post({ aktion: 'ziele_speichern', ziele: [{ id: 'g_aaaa11', name: 'Lesen', erledigt: [], geaendert: N + 150 }, { id: 'g_bbbb22', weg: true, geaendert: N + 300 }] });
  assert.deepStrictEqual(r.ziele.map(z => z.name), ['Lesen']);
  assert.deepStrictEqual(r.ziele[0].erledigt, [tag(0)]);
  // drittes Gerät kennt „Sport“ noch mit altem Stand → bleibt gelöscht
  assert.equal(A.post({ aktion: 'ziele_speichern', ziele: [{ id: 'g_bbbb22', name: 'Sport', geaendert: N + 100 }] }).ziele.length, 1);
});

t('Höchstens 12 Gewohnheiten', () => {
  const A = neu();
  const viele = Array.from({ length: 13 }, (_, i) => ({ id: 'g_viel' + String(i).padStart(2, '0'), name: 'Ziel ' + i, geaendert: 1 }));
  const r = A.post({ aktion: 'ziele_speichern', ziele: viele });
  assert(r.fehler && /12/.test(r.text)); assert.equal(A.props.AP_ZIELE, undefined);
});

t('Passt immer in die Skripteigenschaft (kürzt notfalls alte Häkchen)', () => {
  const A = neu();
  const alle = Array.from({ length: 120 }, (_, i) => tag(-i));
  const ziele = Array.from({ length: 12 }, (_, i) => ({ id: 'g_voll' + String(i).padStart(2, '0'), name: 'Gewohnheit Nummer ' + i, erledigt: alle, geaendert: 1 }));
  const r = A.post({ aktion: 'ziele_speichern', ziele });
  assert.equal(r.ziele.length, 12); assert(Buffer.byteLength(A.props.AP_ZIELE) < 9216);
  assert(r.ziele[0].erledigt.includes(tag(0)), 'die neuesten Häkchen bleiben');
});

t('Ohne Geheimcode: kein Lesen, kein Schreiben', () => {
  const A = neu();
  A.post({ aktion: 'ziele_speichern', ziele: [{ id: 'g_sport1', name: 'Sport', geaendert: 1 }] });
  assert.throws(() => A.ctx.apZieleLesen()); assert.throws(() => A.ctx.apZieleSpeichern([]));
  const r = JSON.parse(A.ctx.doPost({ postData: { contents: JSON.stringify({ aktion: 'ziele', k: 'falsch' }) } }).s);
  assert.equal(r.text, 'Kein Zugriff.');
});

t('Serie zählt nur fällige Tage (Mo/Mi/Fr-Training: Lücke am Di bricht nichts)', () => {
  const A = neu();
  // Gewohnheit nur an den Wochentagen der letzten 6 Tage, die gerade sind → jeden 2. Tag fällig
  const tage = [], erledigt = [];
  for (let i = 0; i < 14; i += 2) { const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() - i); if (!tage.includes(d.getDay())) tage.push(d.getDay()); }
  for (let i = 0; i < 28; i++) { const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() - i); if (tage.includes(d.getDay())) erledigt.push(tag(-i)); }
  const z = { tage, erledigt };
  const n = A.ctx.apZielSerie_(z, new Date());
  assert.equal(n, erledigt.length);
  assert.equal(A.ctx.apZielSerie_({ tage: [], erledigt: [tag(-1), tag(-2)] }, new Date()), 2, 'heute noch offen: Serie ab gestern');
  assert.equal(A.ctx.apZielSerie_({ tage: [], erledigt: [tag(0), tag(-2)] }, new Date()), 1);
});

t('Wochenmail: Rückblick mit Fokus-Zeit, abgehakt und Gewohnheiten', () => {
  const items = [
    { iCalUID: 'f1@google.com', summary: '🎯 Mathe', description: 'Von AP eingetragen', start: { dateTime: at(-2, 15) }, end: { dateTime: at(-2, 15, 50) }, reminders: { useDefault: true } },
    { iCalUID: 'f2@google.com', summary: '🎯 Englisch', description: 'Von AP eingetragen', start: { dateTime: at(-1, 16) }, end: { dateTime: at(-1, 16, 25) }, reminders: { useDefault: true } },
    { iCalUID: 'z1@google.com', summary: 'Zahnarzt', description: '', start: { dateTime: at(-3, 9) }, end: { dateTime: at(-3, 10) }, reminders: { useDefault: true } },
    { iCalUID: 'n1@google.com', summary: 'Kino', description: '', start: { dateTime: at(3, 20) }, end: { dateTime: at(3, 22) }, reminders: { useDefault: true } },
  ];
  const A = neu({ items });
  A.props.AP_LISTE_todo = JSON.stringify([{ id: 'a', text: 'Steuer', erledigt: true, erledigtAm: Date.now() - 86400000 }, { id: 'b', text: 'Alt', erledigt: true, erledigtAm: Date.now() - 20 * 86400000 }]);
  A.props.AP_ZIELE = JSON.stringify({ stand: 1, ziele: [{ id: 'g_sport1', name: 'Sport', icon: '🏃', tage: [], erledigt: [tag(0), tag(-1), tag(-2)], geaendert: 1 }] });
  const mails = []; A.ctx.MailApp = { sendEmail: o => mails.push(o) }; A.ctx.GmailApp = { sendEmail: (to, b, text, o) => mails.push(Object.assign({ to, subject: b, body: text }, o)) };
  A.ctx.Session.getEffectiveUser = () => ({ getEmail: () => 'ich@example.com' });
  A.ctx.Session.getActiveUser = A.ctx.Session.getEffectiveUser;
  const r = A.ctx.apMitTuer_(() => A.ctx.apWochenRueckblick_(new Date()));
  assert.equal(r.fokusBloecke, 2); assert.equal(r.fokusMin, 75); assert.equal(r.termine, 1); assert.equal(r.abgehakt, 1);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.ziele)), [{ name: 'Sport', icon: '🏃', soll: 7, ist: 3, serie: 3 }]);
  const inhalt = A.ctx.wochenInhalt_([...Array(7)].map((_, i) => ({ von: new Date(h.getTime() + (i + 1) * 864e5), evs: [] })), () => null, [], r);
  assert(/Deine Woche im Rückblick/.test(inhalt.html) && /1,3 Std/.test(inhalt.html) && /🔥 3/.test(inhalt.html));
  assert(/Sport: 3\/7/.test(inhalt.text));
  assert(!/Rückblick/.test(A.ctx.wochenInhalt_([...Array(7)].map((_, i) => ({ von: new Date(h.getTime() + i * 864e5), evs: [] })), () => null, [], null).html), 'ohne Rückblick wie bisher');
});

t('Ohne Ziele.gs: Wochenmail läuft wie vorher, Update-Hinweis nennt die Datei', () => {
  const A = neu();
  A.ctx.apWochenRueckblick_ = undefined;
  assert.deepStrictEqual(Array.from(A.ctx.apDateienFehlen_()), ['Ziele']);
});

console.log(ok + ' Ziele-Tests ok');
