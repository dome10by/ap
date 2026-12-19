// Home-Widget (16.12.): TZ=Europe/Berlin node tests/widget.test.js
const neu = require('./gs-umgebung'); const assert = require('assert'); const fs = require('fs'); const path = require('path');
const farbenAusApp = require('./widget-farben');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };
const jetzt = new Date(), inStd = h => new Date(jetzt.getTime() + h * 3600e3).toISOString();
const item = (id, titel, vonH, bisH) => ({ iCalUID: id, summary: titel, start: { dateTime: inStd(vonH) }, end: { dateTime: inStd(bisH) }, reminders: { useDefault: true } });

t('design: gültige Werte werden gemerkt, Termin-Zwischenspeicher bleibt', () => {
  const W = neu({ items: [] });
  const r = W.post({ aktion: 'design', thema: 'aurora', modus: 'hell', akzent: '#FF4D5E' });
  assert.equal(r.ok, true);
  assert.deepStrictEqual(JSON.parse(W.props.AP_DESIGN), { thema: 'aurora', modus: 'hell', akzent: '#ff4d5e' });
});
t('design: Unsinn wird zum Standard, nichts Fremdes landet im Speicher', () => {
  const W = neu({ items: [] });
  W.post({ aktion: 'design', thema: '<script>', modus: 'x', akzent: 'red;}', boese: 'ja' });
  assert.deepStrictEqual(JSON.parse(W.props.AP_DESIGN), { thema: 'mitternacht', modus: 'auto', akzent: '' });
});
t('ohne Geheimcode: kein Widget, kein Design', () => {
  const W = neu({ items: [item('a@g', 'Geheim', 1, 2)] });
  const p = d => JSON.parse(W.ctx.doPost({ postData: { contents: JSON.stringify(d) } }).s);
  assert.equal(p({ aktion: 'widget', k: 'falsch' }).text, 'Kein Zugriff.');
  assert.equal(p({ aktion: 'design', thema: 'aurora', k: '' }).text, 'Kein Zugriff.');
  assert.equal(W.props.AP_DESIGN, undefined);
});
t('Einrichtungsseite (google.script.run) kommt nicht an die Widget-Daten', () => {
  const W = neu({ items: [] });
  assert.throws(() => W.ctx.apWidget_(), /Geheimcode/);
  assert.throws(() => W.ctx.apDesignSpeichern_({ thema: 'aurora' }), /Geheimcode/);
});
t('widget: Farben, nächste Termine (vergangene raus), offene Einträge', () => {
  const W = neu({ items: [item('alt@g', 'Vorbei', -3, -2), item('b@g', 'Training', 2, 3), item('c@g', 'Lernen', 5, 6)] });
  W.post({ aktion: 'design', thema: 'lila', modus: 'dunkel', akzent: '' });
  W.post({ aktion: 'liste_neu', name: 'einkauf', text: 'Milch, Brot' });
  const r = W.post({ aktion: 'widget' });
  assert.equal(r.typ, 'widget');
  assert.equal(r.design.thema, 'lila');
  assert.deepStrictEqual(r.termine.map(x => x.titel), ['Training', 'Lernen']);
  assert.deepStrictEqual(Object.keys(r.termine[0]).sort(), ['ende', 'ganz', 'start', 'titel']);   // keine IDs/Beschreibungen nach draußen
  assert.equal(r.einkauf.anzahl, 2); assert.deepStrictEqual(r.einkauf.erste, ['Milch', 'Brot']);
  assert.equal(r.todo.anzahl, 0);
});
t('widget ohne gespeichertes Design: Standard-Farben', () => {
  const r = neu({ items: [] }).post({ aktion: 'widget' });
  assert.deepStrictEqual(r.design, { thema: 'mitternacht', modus: 'auto', akzent: '' });
});

// Widget-Skript: gleiche Farben wie die App, Platzhalter da, kein Code drin
const skript = fs.readFileSync(path.join(__dirname, '..', 'widget', 'AP-Widget.js'), 'utf8');
t('Widget-Farben = Farben in index.html (nach Farb-Änderung: node tests/widget-farben.js ins Skript übernehmen)', () => {
  const m = skript.match(/const FARBEN = (\{.*\});/);
  assert(m, 'FARBEN fehlt'); assert.deepStrictEqual(JSON.parse(m[1]), farbenAusApp());
});
t('Widget-Skript: nur Platzhalter, kein echter Link oder Code im Repo', () => {
  ['__AP_ADRESSE__', '__AP_CODE__', '__AP_APP__'].forEach(p => assert(skript.includes(`'${p}'`), p));
  assert(!/script\.google\.com\/macros\/s\//.test(skript));
});
t('Widget-Skript ist gültiges JavaScript (Scriptable: await oben erlaubt)', () => {
  new Function('args', 'config', 'return (async () => {' + skript + '})');
});
t('Themen-Liste im Google-Teil = Themen der App', () => {
  const W = neu({ items: [] });
  assert.deepStrictEqual(Array.from(W.ctx.AP_THEMEN), Object.keys(farbenAusApp()));
});
console.log(`\n${ok} Widget-Tests grün`);
