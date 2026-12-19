// Browser-Tests für die App (index.html + extras.js + listen.js + termin.js) mit dem echten Google-Teil aus google/
// als Test-Backend (über gs-umgebung.js). Braucht Playwright mit Chromium:
//   TZ=Europe/Berlin node tests/app-funktionen.test.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const neu = require('./gs-umgebung');

const WURZEL = path.join(__dirname, '..');
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg' };
const server = http.createServer((q, a) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html';
  const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p)) { a.writeHead(404); return a.end(); }
  a.writeHead(200, { 'Content-Type': TYPEN[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(a);
});

const h = new Date(); h.setHours(0, 0, 0, 0);
const um = (tage, std) => new Date(+h + tage * 864e5 + std * 3600e3);
const jetztPlus = min => new Date(Date.now() + min * 60000);
let ok = 0;
async function t(name, f) { await f(); ok++; console.log('✓', name); }

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = 'http://localhost:' + server.address().port + '/';
  const browser = await chromium.launch();
  async function seite(G, opts = {}) {
    const ctx = await browser.newContext({ viewport: opts.pc ? { width: 1280, height: 800 } : { width: 390, height: 844 }, locale: 'de-DE', serviceWorkers: 'block' });
    const gesendet = [];
    await ctx.route('https://script.google.com/**', r => {
      const d = JSON.parse(r.request().postData()); gesendet.push(d.aktion);
      if (opts.alt && /^(listen|liste_anlegen|termin_neu|wetter)$/.test(d.aktion)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ typ: 'text', text: 'Das verstehe ich nicht.' }) });
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(G.post(d)) });
    });
    await ctx.addInitScript(() => { localStorage.setItem('ap_k', 'x'.repeat(24)); localStorage.setItem('ap_willkommen', '1'); localStorage.setItem('ap_neu', '999'); });   // ohne Willkommen- und Was-ist-neu-Blatt (design.js)
    const p = await ctx.newPage(); p.fehler = []; p.gesendet = gesendet;
    p.on('pageerror', e => p.fehler.push(e.message));
    await p.goto(URL + (opts.pfad || '')); await p.waitForTimeout(900);
    return p;
  }
  const z = n => String(n).padStart(2, '0'), ds = d => d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());

  try {
    await t('Nächster Termin in der Heute-Leiste + Wetter-Karte', async () => {
      const s = jetztPlus(25), e = jetztPlus(55);
      const G = neu({ items: [{ iCalUID: 'a@google.com', summary: 'Zahnarzt', description: 'Von AP eingetragen', start: { dateTime: s.toISOString() }, end: { dateTime: e.toISOString() }, reminders: { useDefault: true } }] });
      G.props.AP_ORT = JSON.stringify({ name: 'Berlin', lat: 52.5, lon: 13.4 });
      G.ctx.UrlFetchApp = { fetch: () => ({ getContentText: () => JSON.stringify({ daily: { time: [0, 1, 2].map(i => ds(new Date(+h + i * 864e5))), weather_code: [0, 61, 3], temperature_2m_max: [8, 6, 4], temperature_2m_min: [1, 2, 0], precipitation_probability_max: [0, 80, 10] } }) }) };
      const p = await seite(G); await p.waitForTimeout(1500);
      assert.match(await p.locator('.hkarte', { hasText: 'Zahnarzt' }).innerText(), /Zahnarzt/);
      assert.match(await p.locator('.wetterkarte').innerText(), /8°/);
      assert.deepStrictEqual(p.fehler, []);
    });

    await t('Einkauf: Oft gekauft, Löschen + Rückgängig', async () => {
      const G = neu({ items: [] });
      G.post({ aktion: 'liste_neu', name: 'einkauf', text: 'Milch, Brot' });
      const id = G.post({ aktion: 'liste', name: 'einkauf' }).eintraege[1].id; G.post({ aktion: 'liste_ab', name: 'einkauf', id });
      const p = await seite(G, { pfad: '?v=einkauf' });
      assert.match(await p.locator('#oftLeiste').innerText(), /Brot/);
      const v = p.locator('#l-einkauf .eintrag .vorne', { hasText: 'Milch' }), bb = await v.boundingBox();
      await p.mouse.move(bb.x + 250, bb.y + 20); await p.mouse.down(); await p.mouse.move(bb.x + 40, bb.y + 20, { steps: 8 }); await p.mouse.up();
      await p.waitForTimeout(800);
      assert.match(await p.textContent('#rueck'), /Milch/);
      await p.click('#rueck button'); await p.waitForTimeout(800);
      assert(G.post({ aktion: 'liste', name: 'einkauf' }).eintraege.some(x => x.text === 'Milch'));
      assert.deepStrictEqual(p.fehler, []);
    });

    await t('Eigene Liste anlegen, füllen, per Chat ergänzen, löschen', async () => {
      const G = neu({ items: [] });
      const p = await seite(G, { pfad: '?v=todo' }); await p.waitForTimeout(400);
      await p.click('#v-todo .listenwahl .neu'); await p.fill('#blattListe input', 'Baumarkt'); await p.click('#blattListe .knopf'); await p.waitForTimeout(700);
      assert.equal(await p.textContent('#eigenTitel'), 'Baumarkt');
      await p.fill('#eigenForm input', 'Schrauben und Dübel'); await p.press('#eigenForm input', 'Enter'); await p.waitForTimeout(700);
      assert.deepStrictEqual(await p.locator('#v-liste .eintrag .txt').allInnerTexts(), ['Schrauben', 'Dübel']);
      await p.click('nav button[data-v=chat]'); await p.fill('#t', 'Farbe auf die Baumarkt-Liste'); await p.press('#t', 'Enter'); await p.waitForTimeout(700);
      await p.locator('#chat .zeile.ap').last().locator('.karte').click(); await p.waitForTimeout(600);
      assert.equal(await p.locator('#v-liste .eintrag').count(), 3);
      await p.click('#eigenMehr'); await p.click('#blattListe .knopf.rot'); await p.click('#blattListe .knopf.rot'); await p.waitForTimeout(700);
      assert.equal(await p.evaluate(() => aktiv), 'todo');
      assert.equal(G.post({ aktion: 'listen' }).listen.length, 2);
      assert.deepStrictEqual(p.fehler, []);
    });

    await t('Wiederholen: abhaken → „↻ ab …“, Konfetti', async () => {
      const G = neu({ items: [] }); G.post({ aktion: 'liste_neu', name: 'todo', text: 'Pflanzen gießen' });
      const p = await seite(G, { pfad: '?v=todo' }); await p.waitForTimeout(400);
      await p.click('#l-todo .txt'); await p.click('#blattEintrag .pille:has-text("Wöchentlich")'); await p.click('#blattEintrag .knopf'); await p.waitForTimeout(700);
      await p.click('#l-todo .haken'); await p.waitForTimeout(700);
      assert.match(await p.locator('#l-todo').innerText(), /↻ ab/);
      assert(await p.locator('.konfetti').count() > 0);
      assert.deepStrictEqual(p.fehler, []);
    });

    await t('Termin-Formular: neu und mit altem Google-Teil', async () => {
      const G = neu({ items: [] });
      const p = await seite(G);
      await p.click('#funktionen'); await p.click('#neuTerminTipp'); await p.fill('#blattNeu input', 'Physio');
      await p.locator('#blattNeu .pille', { hasText: 'Wöchentlich' }).click(); await p.click('#blattNeu .knopf'); await p.waitForTimeout(700);
      assert.match(await p.locator('#chat .zeile.ap').last().innerText(), /jede Woche/);
      const p2 = await seite(neu({ items: [] }), { alt: true });
      await p2.click('#funktionen'); await p2.click('#neuTerminTipp'); await p2.fill('#blattNeu input', 'Friseur'); await p2.click('#blattNeu .knopf'); await p2.waitForTimeout(700);
      assert(p2.gesendet.includes('nachricht'));
      assert.match(await p2.locator('#chat .zeile.ap').last().innerText(), /Friseur/);
      assert.equal(await p2.locator('.listenwahl:not([hidden])').count(), 0);   // alter Google-Teil: keine Listen-Leiste
      assert.deepStrictEqual(p.fehler.concat(p2.fehler), []);
    });

    await t('Überblick: 7 Balken, Tag antippen öffnet den Kalender', async () => {
      const items = [[0, 9], [1, 10], [1, 14], [3, 19], [20, 9, '🎂 Mama hat Geburtstag']].map(([d, s, n], i) => ({ iCalUID: 'e' + i + '@google.com', summary: n || 'T' + i, start: { dateTime: um(d, s).toISOString() }, end: { dateTime: um(d, s + 1).toISOString() }, reminders: { useDefault: true } }));
      const p = await seite(neu({ items }));
      await p.click('#zurWoche'); await p.waitForTimeout(800);
      assert.equal(await p.locator('#blattWoche .balken button').count(), 7);
      assert.match(await p.locator('#blattWoche .zahlen').innerText(), /4\s*Termine/);
      assert.match(await p.locator('#blattWoche .zeilen').innerText(), /🎂 Mama\s+in 20 Tagen/);
      await p.locator('#blattWoche .balken button').nth(1).click(); await p.waitForTimeout(600);
      assert.equal(await p.evaluate(() => aktiv), 'kal');
      assert.deepStrictEqual(p.fehler, []);
    });

    await t('PC: Tastaturkürzel', async () => {
      const p = await seite(neu({ items: [] }), { pc: true });
      await p.keyboard.press('3'); assert.equal(await p.evaluate(() => aktiv), 'einkauf');
      await p.keyboard.press('Control+k'); await p.waitForTimeout(300); assert.equal(await p.locator('#blattSuche.an').count(), 1);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300); assert.equal(await p.locator('.blatt.an').count(), 0);
      await p.keyboard.press('t'); await p.waitForTimeout(300); assert.equal(await p.locator('#blattNeu.an').count(), 1);
      assert.deepStrictEqual(p.fehler, []);
    });
    console.log(ok + ' Tests ok');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
