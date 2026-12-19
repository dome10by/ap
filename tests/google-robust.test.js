// Prüfung des Google-Teils (16.12.): TZ=Europe/Berlin node tests/google-robust.test.js
// Ganztägig verschieben, halbes Update, doppelt gesendete Änderungen, Zeitumstellung, kaputte Anfragen.
const neu = require('./gs-umgebung'); const assert = require('assert');
let ok = 0; const t = (n, f) => { f(); ok++; console.log('✓', n); };
const h = new Date(); h.setHours(0, 0, 0, 0);
const tag = n => new Date(h.getFullYear(), h.getMonth(), h.getDate() + n);
const ds = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mitCache = W => {   // echte Apps-Script-Caches können auch löschen
  const roh = {}; W.ctx.CacheService.getScriptCache = () => ({ get: k => (k in roh ? roh[k] : null), put: (k, v) => { roh[k] = v; }, remove: k => { delete roh[k]; } });
  return roh;
};
// Nächster Sonntag der Umstellung auf Sommerzeit (letzter Sonntag im März), mindestens 2 Tage in der Zukunft
const sommerzeit = (() => { for (let j = h.getFullYear(); ; j++) { const d = new Date(j, 2, 31); d.setDate(31 - d.getDay()); if (d > tag(2)) return d; } })();

// ── Ganztägige Termine bleiben ganztägig ──
const ganzWelt = (start, tage) => {
  const items = [{ iCalUID: 'aus@google.com', summary: 'Ausflug', description: 'Von AP eingetragen: "x"', start: { date: ds(start) },
                   end: { date: ds(new Date(start.getFullYear(), start.getMonth(), start.getDate() + tage)) }, reminders: { useDefault: true } }];
  const W = neu({ items }); W.items = items; return W;
};
t('App „+1 Std“ bei ganztägigem Termin: abgelehnt statt 24-Stunden-Termin', () => {
  const W = ganzWelt(tag(3), 1), alt = JSON.stringify(W.items[0]);
  const r = W.post({ aktion: 'aendern', id: 'aus@google.com', start: tag(3).toISOString(), neuStart: new Date(+tag(3) + 3600e3).toISOString() });
  assert.equal(r.typ, 'text'); assert(/ganze Tage/.test(r.text), r.text); assert.equal(JSON.stringify(W.items[0]), alt);
});
t('App „Morgen gleiche Zeit“ bei ganztägigem Termin: ganzer Tag weiter, bleibt ganztägig, Länge bleibt', () => {
  const W = ganzWelt(tag(3), 2);
  const r = W.post({ aktion: 'aendern', id: 'aus@google.com', start: tag(3).toISOString(), neuStart: tag(4).toISOString() });
  assert.equal(r.typ, 'geaendert', r.text); assert(r.termin.ganz);
  assert.deepStrictEqual([W.items[0].start.date, W.items[0].end.date, W.items[0].start.dateTime], [ds(tag(4)), ds(tag(6)), undefined]);
});
t('ganztägig über die Zeitumstellung verschieben (App und Chat): Ende stimmt', () => {
  const vor = new Date(sommerzeit.getFullYear(), 2, sommerzeit.getDate() - 1);
  const W = ganzWelt(vor, 1);
  W.post({ aktion: 'aendern', id: 'aus@google.com', start: vor.toISOString(), neuStart: sommerzeit.toISOString() });
  assert.deepStrictEqual([W.items[0].start.date, W.items[0].end.date], [ds(sommerzeit), ds(new Date(sommerzeit.getFullYear(), 2, sommerzeit.getDate() + 1))]);
  const r = W.post({ aktion: 'nachricht', text: 'Ausflug am ' + sommerzeit.getDate() + '.3.' + sommerzeit.getFullYear() + ' 1 Tag später' });
  assert.equal(r.typ, 'geaendert', r.text);
  assert.deepStrictEqual([W.items[0].start.date, W.items[0].end.date], [ds(new Date(sommerzeit.getFullYear(), 2, sommerzeit.getDate() + 1)), ds(new Date(sommerzeit.getFullYear(), 2, sommerzeit.getDate() + 2))]);
});
t('normale Termine verschieben wie bisher (Dauer bleibt)', () => {
  const s = new Date(+tag(2) + 10 * 3600e3), items = [{ iCalUID: 'z@google.com', summary: 'Zahnarzt', description: 'Von AP eingetragen', start: { dateTime: s.toISOString() }, end: { dateTime: new Date(+s + 5400e3).toISOString() }, reminders: { useDefault: true } }];
  const W = neu({ items }); const r = W.post({ aktion: 'aendern', id: 'z@google.com', start: s.toISOString(), neuStart: new Date(+s + 3600e3).toISOString() });
  assert.equal(r.typ, 'geaendert'); assert.equal(new Date(items[0].end.dateTime) - new Date(items[0].start.dateTime), 5400e3);
});
t('Anzeige ganztägig am Tag der Zeitumstellung: kein „So – Sa“', () => {
  const W = neu({ items: [] }), so = sommerzeit, mo = new Date(so.getFullYear(), 2, so.getDate() + 1), sa = new Date(so.getFullYear(), 2, so.getDate() - 1);
  const w = W.ctx.apWannText(so, mo, true); assert(!/–/.test(w) && /ganztägig/.test(w), w);
  assert(/^Sa .* – So .*ganztägig$/.test(W.ctx.apWannText(sa, mo, true)), W.ctx.apWannText(sa, mo, true));
});

// ── Halbes Update: klare Meldung statt Google-Fehlerseite ──
t('Robust.gs fehlt: Chat sagt welche Datei, Anmelden geht trotzdem', () => {
  const W = neu({ items: [] }); W.ctx.apMitWiederholung = undefined; W.ctx.AP_VERSION = undefined; W.ctx.apFehlerText = undefined;
  const r = W.post({ aktion: 'nachricht', text: 'morgen 9 Uhr Zahnarzt' });
  assert.equal(r.typ, 'text'); assert(/„Robust“/.test(r.text) && /Vorlage/.test(r.text), r.text);
  const p = W.post({ aktion: 'pruefen' }); assert.equal(p.ok, true); assert.equal(p.v, 0);
  const s = W.post({ aktion: 'start' }); assert.equal(s.typ, 'text'); assert(!s.fehler, 'ohne fehler zeigt die App den Update-Hinweis');
});
t('mehrere Dateien alt (Parser + Funktionen): beide genannt', () => {
  const W = neu({ items: [] }); W.ctx.apNormalisieren = undefined; W.ctx.apTerminNeu = undefined;
  assert(/fehlen die Dateien „Funktionen“, „Parser“/.test(W.post({ aktion: 'termine', von: tag(0).toISOString(), bis: tag(1).toISOString() }).text));
});
t('alles da: kein Hinweis, Version 4', () => { const W = neu({ items: [] }); assert.equal(W.ctx.apDateienFehlen_().length, 0); assert.equal(W.post({ aktion: 'pruefen' }).v, 4); });
t('Fehler ohne Robust.gs: trotzdem eine Antwort (kein Absturz)', () => {
  const W = neu({ items: [] }); W.ctx.apFehlerText = undefined; W.ctx.apDateienFehlen_ = () => { throw new Error('x'); };
  const r = W.post({ aktion: 'liste', name: 'todo' }); assert(r.fehler && /schiefgelaufen/.test(r.text));
});
t('kaputte Anfragen ("null", kein Inhalt) bekommen eine Antwort', () => {
  const W = neu({ items: [] });
  assert.equal(JSON.parse(W.ctx.doPost({ postData: { contents: 'null' } }).s).text, 'Kein Zugriff.');
  assert.equal(JSON.parse(W.ctx.doPost({}).s).text, 'Kein Zugriff.');
  assert.equal(JSON.parse(W.ctx.doPost({ postData: { contents: 'null' } }).s).typ, 'text');
});

// ── Doppelt gesendet (Netz weg, App wiederholt): nur einmal ausführen ──
t('gleiche Auftragsnummer zweimal: Termin nur einmal, gleiche Antwort', () => {
  const W = neu({ items: [] }); mitCache(W);
  const d = { aktion: 'nachricht', text: 'übermorgen 9 Uhr Friseur', auftrag: 'mq1x2y3abcd' };
  const r1 = W.post(d), r2 = W.post(d);
  assert.equal(r1.typ, 'eingetragen'); assert.equal(W.calls.insert, 1); assert.deepStrictEqual(r2, r1);
});
t('andere Nummer oder ohne Nummer (Siri, alte App): wie bisher', () => {
  const W = neu({ items: [] }); mitCache(W);
  W.post({ aktion: 'nachricht', text: 'übermorgen 9 Uhr Friseur', auftrag: 'nummer-1' });
  W.post({ aktion: 'nachricht', text: 'übermorgen 9 Uhr Friseur', auftrag: 'nummer-2' });
  W.post({ aktion: 'nachricht', text: 'übermorgen 9 Uhr Friseur' }); W.post({ aktion: 'nachricht', text: 'übermorgen 9 Uhr Friseur' });
  assert.equal(W.calls.insert, 4);
});
t('Listen-Eintrag mit gleicher Nummer zweimal: nur einmal drauf', () => {
  const W = neu({ items: [] }); mitCache(W);
  W.post({ aktion: 'liste_neu', name: 'todo', text: 'Putzen', auftrag: 'abcdef12' }); const r = W.post({ aktion: 'liste_neu', name: 'todo', text: 'Putzen', auftrag: 'abcdef12' });
  assert.equal(r.eintraege.length, 1);
});
t('erster Versuch läuft noch: kein zweiter Termin, freundlicher Hinweis', () => {
  const W = neu({ items: [] }); const roh = mitCache(W); roh['ap_auftrag_nachricht_laeuft01'] = 'laeuft';
  const r = W.post({ aktion: 'nachricht', text: 'übermorgen 9 Uhr Friseur', auftrag: 'laeuft01' });
  assert(/bearbeite ich gerade/.test(r.text)); assert.equal(W.calls.insert, 0);
});
t('erster Versuch scheitert: Wiederholung darf nochmal eintragen', () => {
  const W = neu({ items: [] }); mitCache(W); const ins = W.ctx.Calendar.Events.insert; let n = 0;
  W.ctx.Calendar.Events.insert = function () { if (++n === 1) throw new Error('timed out'); return ins.apply(this, arguments); };
  const d = { aktion: 'nachricht', text: 'übermorgen 9 Uhr Friseur', auftrag: 'wieder-123' };
  assert(W.post(d).fehler); const r = W.post(d); assert.equal(r.typ, 'eingetragen'); assert.equal(n, 2);
});
t('Lese-Aktionen werden nie aus dem Auftrags-Speicher beantwortet', () => {
  const W = neu({ items: [] }); mitCache(W);
  W.post({ aktion: 'liste', name: 'todo', auftrag: 'lesen-123' }); W.post({ aktion: 'liste_neu', name: 'todo', text: 'A' });
  assert.equal(W.post({ aktion: 'liste', name: 'todo', auftrag: 'lesen-123' }).eintraege.length, 1);
});

console.log(ok + ' Robust-Tests ok');
