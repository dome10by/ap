// Browser-Tests für die App gegen den echten Google-Teil (in nachgebauter Umgebung).
// Start: TZ=Europe/Berlin node tests/app-sofort.test.js   (braucht Playwright + Chromium)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const neu = require('./gs-umgebung');
const WURZEL = path.join(__dirname, '..');
const API = 'https://script.google.com/macros/s/AAAAAAAAAAAAAAAAAAAAAAAAAAAA/exec';
const API2 = 'https://script.google.com/macros/s/BBBBBBBBBBBBBBBBBBBBBBBBBBBB/exec';
const CODE = 'abcdefghijklmnopqrstuvwxyz12', CODE2 = 'zyxwvutsrqponmlkjihgfedcba98';
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

let neueVersion = false;   // true: sw.js kommt mit höherer VERSION (simuliert ein Update)
function server() {
  return new Promise(ok => {
    const s = http.createServer((q, a) => {
      const f = path.join(WURZEL, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
      if (!f.startsWith(WURZEL) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); }
      if (neueVersion && f.endsWith('sw.js')) { a.writeHead(200, { 'Content-Type': 'text/javascript' }); return a.end(fs.readFileSync(f, 'utf8').replace(/VERSION = '([^']+)'/, "VERSION = '$1-test'")); }
      a.writeHead(200, { 'Content-Type': TYP[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a);
    }).listen(0, () => ok(s));
  });
}
// Google-Teil als Antwort auf die Anfragen der App. alt = Script ohne 'start' (Version 1)
async function verbinde(ctx, S, url, code, opt = {}) {
  await ctx.route(url + '*', async route => {
    if (opt.netzAus && opt.netzAus()) return route.abort('internetdisconnected');
    const d = JSON.parse(route.request().postData());
    if (opt.http500 && opt.http500(d)) return route.fulfill({ status: 500, body: 'Fehler', headers: { 'access-control-allow-origin': '*' } });
    (opt.log || []).push(d);
    let r = d.k !== code ? { typ: 'text', text: 'Kein Zugriff.' }
      : (opt.alt && d.aktion === 'start') ? { typ: 'text', text: 'Das verstehe ich nicht.' }
      : (opt.fehlerBei === d.aktion) ? { typ: 'text', text: 'Da ist bei mir etwas schiefgelaufen.', fehler: true }
      : S.post(Object.assign({}, d, { k: 'x'.repeat(24) }));
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(r) });
  });
}
const warte = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const srv = await server(), BASIS = 'http://localhost:' + srv.address().port + '/index.html';
  const b = await chromium.launch();
  let ok = 0; const t = async (name, fn) => {
    const ctx = await b.newContext(); const p = await ctx.newPage(); const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    try { await fn(ctx, p); assert.deepStrictEqual(fehler, []); ok++; console.log('✓', name); }
    catch (e) { console.log('✗', name, '\n ', e.message); process.exitCode = 1; }
    await ctx.close();
  };
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const termin = (titel, stunde) => ({ iCalUID: titel + '@google.com', summary: titel, description: 'Von AP eingetragen',
    start: { dateTime: new Date(+heute + stunde * 3600e3).toISOString() }, end: { dateTime: new Date(+heute + (stunde + 1) * 3600e3).toISOString() }, reminders: { useDefault: true } });
  const oeffne = (p, url = API, code = CODE) => p.goto(BASIS + '#u=' + encodeURIComponent(url) + '&k=' + code);

  await t('Start: eine Anfrage, danach sofort aus dem Speicher', async (ctx, p) => {
    const S = neu({ items: [termin('Zahnarzt', 23)] }); S.props.AP_LISTE_einkauf = '[{"id":"m","text":"Milch","erledigt":false}]';
    const log = []; await verbinde(ctx, S, API, CODE, { log });
    await oeffne(p); await warte(1500);
    assert.deepStrictEqual(log.map(d => d.aktion), ['pruefen', 'start']);
    assert.match(await p.textContent('#heuteKarten'), /Zahnarzt/);
    await ctx.unroute(API + '*'); await ctx.route(API + '*', r => r.abort());   // jetzt kein Server mehr
    await p.reload(); await warte(400);
    assert.match(await p.textContent('#heuteKarten'), /Zahnarzt/);
    assert.equal((await p.textContent('#z-einkauf')).trim(), '1');
  });

  await t('Liste: Hinzufügen + sofort Abhaken landet richtig beim Server', async (ctx, p) => {
    const S = neu({ items: [] }); S.props.AP_LISTE_einkauf = '[]';
    await verbinde(ctx, S, API, CODE); await oeffne(p); await warte(1000);
    await p.click('nav button[data-v="einkauf"]');
    await p.fill('form[data-liste="einkauf"] input', 'Brot'); await p.press('form[data-liste="einkauf"] input', 'Enter');
    assert.match(await p.textContent('#l-einkauf'), /Brot/);   // sofort da
    await p.click('#l-einkauf .haken'); await warte(1200);
    assert.deepStrictEqual(JSON.parse(S.props.AP_LISTE_einkauf).map(x => [x.text, x.erledigt]), [['Brot', true]]);
  });

  await t('Offline: Änderungen warten, überleben Neuladen und gehen danach raus', async (ctx, p) => {
    const S = neu({ items: [] }); S.props.AP_LISTE_todo = '[]'; let aus = false;
    await verbinde(ctx, S, API, CODE, { netzAus: () => aus }); await oeffne(p); await warte(1000);
    await p.reload(); await warte(800);
    aus = true; await ctx.setOffline(true);
    await p.click('nav button[data-v="todo"]');
    await p.fill('form[data-liste="todo"] input', 'Putzen'); await p.press('form[data-liste="todo"] input', 'Enter');
    await p.click('nav button[data-v="chat"]'); await p.fill('#t', 'übermorgen 9 Uhr Friseur'); await p.press('#t', 'Enter'); await warte(600);
    assert.equal(await p.textContent('#sync'), '📴 2');
    await p.reload(); await warte(600);
    assert.equal(await p.textContent('#sync'), '📴 2');
    aus = false; await ctx.setOffline(false); await warte(2500);
    assert(await p.$eval('#sync', e => e.hidden));
    assert.equal(JSON.parse(S.props.AP_LISTE_todo)[0].text, 'Putzen');
    assert.equal(S.calls.insert, 1);
  });

  await t('„Doch nicht“ nach „+1 Std“ löscht den verschobenen Termin', async (ctx, p) => {
    const S = neu({ items: [] }); await verbinde(ctx, S, API, CODE); await oeffne(p); await warte(1000);
    await p.fill('#t', 'übermorgen 9 Uhr Friseur'); await p.press('#t', 'Enter'); await warte(600);
    await p.click('text=+1 Std'); await warte(400); await p.click('text=Doch nicht'); await warte(600);
    assert.match(await p.textContent('#chat'), /ist wieder raus/);
    assert.equal(S.post({ aktion: 'termine', von: heute.toISOString(), bis: new Date(+heute + 5 * 864e5).toISOString() }).termine.length, 0);
  });

  await t('Anderes Konto per Link sieht nichts vom vorigen', async (ctx, p) => {
    const S = neu({ items: [] }); S.props.AP_LISTE_einkauf = '[{"id":"m","text":"Milch","erledigt":false}]';
    const S2 = neu({ items: [] }); S2.props.AP_LISTE_einkauf = '[]';
    await verbinde(ctx, S, API, CODE); await oeffne(p); await warte(1200);
    assert.equal((await p.textContent('#z-einkauf')).trim(), '1');
    await ctx.route(API2 + '*', async r => { await warte(3000); r.abort(); });   // Konto 2 antwortet (noch) nicht
    await p.goto('about:blank'); await oeffne(p, API2, CODE2); await warte(300);
    assert(await p.$eval('#z-einkauf', e => e.hidden));
  });

  await t('Älteres Script: App lädt einzeln und zeigt Update-Hinweis', async (ctx, p) => {
    const S = neu({ items: [termin('Yoga', 22)] }); const log = [];
    await verbinde(ctx, S, API, CODE, { alt: true, log }); await oeffne(p); await warte(1500);
    assert.match(await p.textContent('#heuteKarten'), /Yoga/);
    assert.match(await p.textContent('#chat'), /nicht mehr ganz aktuell/);
    assert(log.some(d => d.aktion === 'termine') && log.some(d => d.aktion === 'liste'));
  });

  await t('Script-Fehler ohne Liste leert die Liste nicht', async (ctx, p) => {
    const S = neu({ items: [] }); S.props.AP_LISTE_einkauf = '[{"id":"m","text":"Milch","erledigt":false}]';
    await verbinde(ctx, S, API, CODE, { fehlerBei: 'liste_neu' }); await oeffne(p); await warte(1000);
    await p.click('nav button[data-v="einkauf"]'); await warte(800);
    await p.fill('form[data-liste="einkauf"] input', 'Brot'); await p.press('form[data-liste="einkauf"] input', 'Enter'); await warte(800);
    const text = await p.textContent('#l-einkauf');
    assert.match(text, /Milch/); assert.doesNotMatch(text, /Brot/);
  });

  await t('Dauerhafter Server-Fehler (500) blockiert spätere Änderungen nicht', async (ctx, p) => {
    const S = neu({ items: [] }); S.props.AP_LISTE_todo = '[]'; S.props.AP_LISTE_einkauf = '[]';
    await verbinde(ctx, S, API, CODE, { http500: d => d.aktion === 'liste_neu' && d.name === 'todo' }); await oeffne(p); await warte(1000);
    await p.click('nav button[data-v="todo"]');
    await p.fill('form[data-liste="todo"] input', 'Kaputt'); await p.press('form[data-liste="todo"] input', 'Enter');
    await p.click('nav button[data-v="einkauf"]');
    await p.fill('form[data-liste="einkauf"] input', 'Brot'); await p.press('form[data-liste="einkauf"] input', 'Enter');
    await warte(8000);   // 3 Versuche mit 2 s + 4 s Pause
    assert.equal(JSON.parse(S.props.AP_LISTE_einkauf)[0].text, 'Brot');
    assert(await p.$eval('#sync', e => e.hidden));
    assert.doesNotMatch(await p.textContent('#l-todo'), /Kaputt/);
  });

  await t('Neue Version: App lädt sich einmal selbst neu', async (ctx, p) => {
    const S = neu({ items: [] }); await verbinde(ctx, S, API, CODE); await oeffne(p); await warte(1500);
    await p.evaluate(() => { window.__alt = 1; });
    neueVersion = true;
    await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
    await warte(2500); neueVersion = false;
    assert.equal(await p.evaluate(() => window.__alt), undefined);
  });

  await b.close(); srv.close();
  console.log(ok + ' Browser-Tests ok');
})();
