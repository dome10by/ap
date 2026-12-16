// Sicherheit des Google-Teils: TZ=Europe/Berlin node tests/sicherheit.test.js
// Die Einrichtungsseite (doGet) kann jeder öffnen, der die Web-App-Adresse kennt. Von dort ruft
// google.script.run jede Funktion ohne "_" am Ende direkt auf – ohne doPost, ohne Geheimcode, nur mit
// JSON-Argumenten. Dieser Test macht genau das mit ALLEN öffentlichen Funktionen und prüft, dass dabei
// weder Termine noch Listen gelesen oder geändert werden. Neue Funktionen sind automatisch dabei.
const neu = require('./gs-umgebung'); const assert = require('assert'); const fs = require('fs'); const path = require('path');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };
const h = new Date(); h.setHours(0, 0, 0, 0);
const at = (n, hh) => new Date(h.getFullYear(), h.getMonth(), h.getDate() + n, hh).toISOString();
const ds = n => { const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const SCHLUESSEL = 'x'.repeat(24), MAIL = 'besitzer@example.com';
const GEHEIM = ['Geheimes Ziel', 'Zahnarzt', 'Therapie', 'Urlaub', 'Geheimes To-do', 'Milch', 'Bohrmaschine', 'Baumarkt', 'Lisa', 'Mannheim', SCHLUESSEL];

function welt() {
  const items = [
    { iCalUID: 'zahn@google.com', summary: 'Zahnarzt', description: 'Von AP eingetragen: "x"', start: { dateTime: at(0, 23) }, end: { dateTime: at(0, 23) }, reminders: { useDefault: true } },
    { iCalUID: 'th@google.com', summary: 'Therapie', description: '', start: { dateTime: at(1, 10) }, end: { dateTime: at(1, 11) }, reminders: { useDefault: true } },
    { iCalUID: 'url@google.com', summary: 'Urlaub', description: 'Von AP eingetragen', start: { date: ds(2) }, end: { date: ds(4) }, reminders: { useDefault: true } },
  ];
  const W = neu({ items }); W.items = items;
  Object.assign(W.props, {
    AP_LISTE_todo: JSON.stringify([{ id: 't1', text: 'Geheimes To-do', erledigt: false }]),
    AP_LISTE_einkauf: JSON.stringify([{ id: 'e1', text: 'Milch', erledigt: false }]),
    AP_LISTEN_EIGENE: JSON.stringify([{ name: 'l_abc123', titel: 'Baumarkt' }]),
    AP_LISTE_l_abc123: JSON.stringify([{ id: 'b1', text: 'Bohrmaschine', erledigt: false }]),
    AP_ORT: JSON.stringify({ name: 'Mannheim', lat: 49.49, lon: 8.47 }),
    AP_ZIELE: JSON.stringify({ stand: 1, ziele: [{ id: 'g_abcd12', name: 'Geheimes Ziel', icon: '', tage: [], erledigt: [], geaendert: 1 }] }),
  });
  const c = W.ctx;
  c.console.log = () => {};   // meineLinks/updatePruefen schreiben ins Protokoll
  // Was die Test-Umgebung nicht hat, aber die Einrichtung und die Mails brauchen
  W.mails = []; W.seiten = [];
  c.MailApp = { sendEmail: o => W.mails.push(o) };
  c.Session.getEffectiveUser = () => ({ getEmail: () => MAIL });
  c.HtmlService = { createTemplateFromFile: () => { const s = { evaluate: () => { W.seiten.push(s.daten); return { setTitle: () => ({ addMetaTag: () => ({}) }) }; } }; return s; } };
  const kette = { timeBased: () => kette, everyDays: () => kette, atHour: () => kette, nearMinute: () => kette, inTimezone: () => kette, onWeekDay: () => kette, create: () => ({}) };
  Object.assign(c.ScriptApp, { getProjectTriggers: () => [], deleteTrigger: () => {}, newTrigger: () => kette, WeekDay: { SUNDAY: 'SO' }, getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/abc/exec' }) });
  c.CalendarApp.getEventSeriesById = id => { const it = items.find(x => x.iCalUID === id); return it ? { getDescription: () => it.description || '', getTitle: () => it.summary, deleteEventSeries: () => items.splice(items.indexOf(it), 1) } : null; };
  // Mitschreiben, wer an Kalender, Listen, Mails oder Internet geht
  W.zugriffe = [];
  const merk = (was, fn) => function () { W.zugriffe.push(was); return fn.apply(this, arguments); };
  for (const n of ['getDefaultCalendar', 'getEventById', 'getEventSeriesById']) c.CalendarApp[n] = merk('CalendarApp.' + n, c.CalendarApp[n]);
  for (const n of ['list', 'insert']) c.Calendar.Events[n] = merk('Calendar.Events.' + n, c.Calendar.Events[n]);
  c.Calendar.CalendarList.get = merk('Calendar.CalendarList.get', c.Calendar.CalendarList.get);
  c.MailApp.sendEmail = merk('MailApp.sendEmail', c.MailApp.sendEmail);
  c.UrlFetchApp.fetch = merk('UrlFetchApp.fetch', c.UrlFetchApp.fetch);
  const props = c.PropertiesService.getScriptProperties;
  c.PropertiesService.getScriptProperties = () => {
    const p = props();
    return { getProperty: k => { if (k !== 'AP_SCHLUESSEL' && k !== 'AP_SCHLUESSEL_ALT') W.zugriffe.push('liest ' + k); return p.getProperty(k); },
             setProperty: (k, v) => { W.zugriffe.push('schreibt ' + k); return p.setProperty(k, v); },
             setProperties: o => { W.zugriffe.push('schreibt ' + Object.keys(o)); Object.keys(o).forEach(k => p.setProperty(k, o[k])); },
             deleteProperty: k => { W.zugriffe.push('löscht ' + k); return p.deleteProperty(k); } };
  };
  const cache = c.CacheService.getScriptCache;
  c.CacheService.getScriptCache = () => {
    const x = cache();
    return { get: k => { if (/^ap_(t_|wetter)/.test(k)) W.zugriffe.push('Zwischenspeicher ' + k); return x.get(k); }, put: x.put, remove: () => {} };
  };
  // Zwischenspeicher wie nach einem echten Abruf der App
  cache().put('ap_wetter', JSON.stringify({ typ: 'wetter', ort: 'Mannheim', tage: [] }));
  return W;
}

// Alle öffentlichen Funktionen (= für google.script.run sichtbar) aus den .gs-Dateien
const dir = path.join(__dirname, '..', 'google');
const OEFFENTLICH = [];
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.gs')))
  for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/^function\s+([A-Za-z0-9$]+)\s*\(/gm))
    if (!m[1].endsWith('_')) OEFFENTLICH.push(m[1]);

// Diese dürfen etwas tun – aber nur für den Besitzer (Mail an ihn, Auslöser) und ohne Daten zurückzugeben
const NUR_FUER_BESITZER = ['doGet', 'apEinrichten', 'apLinksNochmal', 'meineLinks', 'apMorgenMail', 'apWochenMail', 'apMorgenEinrichten', 'apWocheEinrichten', 'updatePruefen'];

const von = at(-30, 0), bis = at(14, 0);
const ARGUMENTE = [
  [], ['todo'], ['einkauf'], ['l_abc123'], ['was geht'], ['Einkaufsliste'], ['Baumarktliste'], ['such Zahnarzt'], ['lösch Zahnarzt'],
  ['Zahnarzt absagen'], ['Milch auf die Einkaufsliste'], ['morgen 9 Uhr Test'], ['jeden Montag 9 Uhr Test'], ['Mama hat am 3. Mai Geburtstag'],
  ['Zahnarzt', 'Hack'], ['Zahnarzt', 'morgen 9 Uhr'], ['zahn@google.com', at(0, 23)], ['zahn@google.com'],
  ['todo', [{ id: 'x', text: 'überschrieben' }]], [[{ name: 'l_hack', titel: 'Hack' }]], ['todo', 'Hack'],
  [{ aktion: 'termine', von, bis }], [{ aktion: 'suche', q: 'a' }], [{ aktion: 'liste', name: 'todo' }], [{ aktion: 'listen' }], [{ aktion: 'wetter' }],
  [{ aktion: 'aendern', id: 'th@google.com', titel: 'Hack' }], [{ aktion: 'loeschen', id: 'zahn@google.com', start: at(0, 23) }],
  [{ aktion: 'loeschen', id: 'url@google.com', serie: true }], [{ aktion: 'liste_neu', name: 'todo', text: 'Hack' }],
  [{ aktion: 'termin_neu', titel: 'Hack', start: at(3, 9) }], [{ von, bis }], [{ name: 'Hack', stadt: '' }],
  [{ postData: { contents: JSON.stringify({ aktion: 'termine', von, bis, k: 'falsch' }) } }], [{ postData: { contents: 'null' } }], [{ parameter: { k: 'falsch' } }],
  ['Zahnarzt', 1, 'stunde', 'später'], [{ von, bis, name: 'morgen', einTag: true }, von],
];

t('Liste der öffentlichen Funktionen gefunden', () => { assert(OEFFENTLICH.length > 60, OEFFENTLICH.length); assert(OEFFENTLICH.includes('apApi') && OEFFENTLICH.includes('doGet')); });

t('mit Geheimcode geht alles wie bisher, danach ist die Tür wieder zu', () => {
  const W = welt();
  const r = W.post({ aktion: 'termine', von, bis }); assert.equal(r.typ, 'termine'); assert(r.termine.some(e => e.titel === 'Therapie'));
  assert.equal(W.post({ aktion: 'liste', name: 'todo' }).eintraege[0].text, 'Geheimes To-do');
  assert.equal(W.ctx.AP_TUER, false);
});

t('google.script.run ohne Code: keine öffentliche Funktion kommt an Termine, Listen oder Mails', () => {
  const W = welt();
  W.post({ aktion: 'liste', name: 'todo' });   // eine echte Anfrage vorher: die Tür muss danach trotzdem zu sein
  const vorher = JSON.stringify(W.items) + JSON.stringify(W.props);
  const probleme = [];
  for (const fn of OEFFENTLICH.filter(n => !NUR_FUER_BESITZER.includes(n))) {
    for (const args of ARGUMENTE) {
      W.zugriffe.length = 0;
      let antwort = '';
      try { const r = W.ctx[fn](...JSON.parse(JSON.stringify(args))); antwort = JSON.stringify(r === undefined ? null : r) || ''; } catch (e) { antwort = ''; }
      const leck = GEHEIM.find(g => antwort.includes(g) && !JSON.stringify(args).includes(g));   // eigene Eingabe zurück ist kein Leck
      if (W.zugriffe.length || leck) probleme.push(fn + '(' + JSON.stringify(args).slice(1, 60) + ') → ' + (W.zugriffe.join(', ') || 'gibt „' + leck + '“ zurück'));
      if (W.ctx.AP_TUER !== false) probleme.push(fn + ' lässt die Tür offen');
    }
  }
  assert.deepStrictEqual(probleme.slice(0, 15), [], probleme.length + ' Lücken');
  assert.equal(JSON.stringify(W.items) + JSON.stringify(W.props), vorher, 'nichts verändert');
});

t('Funktionen nur für den Besitzer: Mails gehen nur an ihn, zurück kommt nichts Privates', () => {
  const W = welt();
  for (const fn of NUR_FUER_BESITZER) for (const args of [[], [{ parameter: { k: 'falsch' } }], [{ name: 'Hack', stadt: '' }]]) {
    let antwort = '';
    try { const r = W.ctx[fn](...JSON.parse(JSON.stringify(args))); antwort = JSON.stringify(r === undefined ? null : r) || ''; } catch (e) { antwort = String(e.message); }
    const leck = GEHEIM.find(g => antwort.includes(g));
    assert(!leck, fn + ' gibt „' + leck + '“ zurück');
    assert.equal(W.ctx.AP_TUER, false, fn + ' lässt die Tür offen');
  }
  assert(W.mails.length >= 1 && W.mails.every(m => m.to === MAIL), 'Mails nur an den Besitzer');
  assert(W.seiten.every(s => !GEHEIM.some(g => s.includes(g))), 'Einrichtungsseite ohne Code zeigt nichts Privates');
});

t('Morgenmail (Zeitauslöser) kommt weiter durch die Tür: Termine und To-dos drin', () => {
  const W = welt();
  W.ctx.apMorgenMail();
  assert.equal(W.mails.length, 1); assert(/Geheimes To-do/.test(W.mails[0].body), 'To-dos fehlen in der Morgenmail'); assert(/Zahnarzt/.test(W.mails[0].body));
  assert.equal(W.ctx.AP_TUER, false);
});

t('Links nochmal per Mail: höchstens alle 10 Minuten (keine Mailflut über die offene Seite)', () => {
  const W = welt();
  assert.equal(W.ctx.apLinksNochmal(), true);
  assert.throws(() => W.ctx.apLinksNochmal(), /schon unterwegs/);
  assert.equal(W.mails.length, 1); assert.equal(W.mails[0].to, MAIL);
});

t('Einrichtungsseite: ohne Code keine Links, mit Code schon', () => {
  const W = welt();
  W.ctx.doGet({ parameter: { k: 'falsch' } }); assert(/"zustand":"zu"/.test(W.seiten[0]) && !/links":\{/.test(W.seiten[0]));
  W.ctx.doGet({ parameter: { k: SCHLUESSEL } }); assert(/"zustand":"fertig"/.test(W.seiten[1]) && W.seiten[1].includes(SCHLUESSEL));
});

t('falscher Code: wird gezählt, ab 10 Warn-Mail (1x), ab 20 gesperrt – richtiger Code geht trotzdem', () => {
  const W = welt();
  const falsch = () => JSON.parse(W.ctx.doPost({ postData: { contents: JSON.stringify({ aktion: 'termine', von, bis, k: 'f'.repeat(64) }) } }).s);
  for (let i = 0; i < 9; i++) assert.equal(falsch().text, 'Kein Zugriff.');
  assert.equal(W.mails.length, 0);
  falsch(); assert.equal(W.mails.length, 1); assert.equal(W.mails[0].to, MAIL); assert(/falschem Geheimcode/.test(W.mails[0].body));
  for (let i = 0; i < 9; i++) assert(!falsch().gesperrt);
  const r = falsch(); assert.equal(r.gesperrt, true); assert(!GEHEIM.some(g => JSON.stringify(r).includes(g)));
  assert.equal(W.mails.length, 1, 'nur eine Warn-Mail');
  assert.equal(W.post({ aktion: 'termine', von, bis }).typ, 'termine', 'Besitzer kommt trotz Sperre rein');
  W.ctx.doGet({ parameter: { k: SCHLUESSEL } }); assert(/"zustand":"fertig"/.test(W.seiten.at(-1)));
  W.ctx.doGet({ parameter: { k: 'falsch' } }); assert(/"zustand":"zu"/.test(W.seiten.at(-1)));
});

t('ohne Code (leer) zählt nicht als Angriff', () => {
  const W = welt();
  for (let i = 0; i < 30; i++) W.ctx.doPost({ postData: { contents: JSON.stringify({ aktion: 'termine' }) } });
  assert.equal(W.mails.length, 0);
});

t('Code wechseln: neuer Code gilt sofort, alter nicht mehr, Links per Mail, altes Gerät bekommt Hinweis', () => {
  const W = welt();
  const r = W.post({ aktion: 'code_neu' });
  assert.equal(r.ok, true); assert(/^[A-Za-z0-9]{40,}$/.test(r.k), r.k); assert.notEqual(r.k, SCHLUESSEL);
  assert.equal(W.props.AP_SCHLUESSEL, r.k);
  assert.equal(W.mails.length, 1); assert.equal(W.mails[0].to, MAIL); assert(W.mails[0].body.includes(r.k)); assert(/neuer AP-Code/.test(W.mails[0].subject));
  const alt = W.post({ aktion: 'termine', von, bis });   // post() schickt den alten Code
  assert.equal(alt.text, 'Kein Zugriff.'); assert.equal(alt.codeAlt, true);
  const neu = JSON.parse(W.ctx.doPost({ postData: { contents: JSON.stringify({ aktion: 'termine', von, bis, k: r.k }) } }).s);
  assert.equal(neu.typ, 'termine');
  for (let i = 0; i < 30; i++) W.post({ aktion: 'termine', von, bis });   // altes Handy fragt weiter: keine Warn-Mail
  assert.equal(W.mails.length, 1);
});

t('Code wechseln geht nicht ohne Code (auch nicht über die Einrichtungsseite)', () => {
  const W = welt();
  const r = JSON.parse(W.ctx.doPost({ postData: { contents: JSON.stringify({ aktion: 'code_neu', k: 'falsch' }) } }).s);
  assert.equal(r.text, 'Kein Zugriff.'); assert.equal(W.props.AP_SCHLUESSEL, SCHLUESSEL);
  assert.throws(() => W.ctx.neuerCode(), /Besitzer/); assert.equal(W.props.AP_SCHLUESSEL, SCHLUESSEL);
  W.ctx.Session.getActiveUser = () => ({ getEmail: () => 'fremd@example.com' });
  assert.throws(() => W.ctx.neuerCode(), /Besitzer/); assert.equal(W.props.AP_SCHLUESSEL, SCHLUESSEL);
  W.ctx.Session.getActiveUser = () => ({ getEmail: () => MAIL });   // im Editor des Besitzers
  W.ctx.neuerCode(); assert.notEqual(W.props.AP_SCHLUESSEL, SCHLUESSEL);
});

t('Morgen-/Wochenmail über die offene Seite: keine Mailflut', () => {
  const W = welt();
  for (let i = 0; i < 5; i++) { W.ctx.apMorgenMail(); W.ctx.apWochenMail(); }
  assert.equal(W.mails.length, 2, W.mails.length + ' Mails');
});

console.log(ok + ' Sicherheits-Tests ok');
