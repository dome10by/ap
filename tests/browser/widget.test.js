// Home-Widget im Farben-Blatt: node tests/browser/widget.test.js  (Bilder: /tmp/ap-widget-*.png)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', '..'), PORT = 8865 + Math.floor(Math.random() * 100);
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(DIR, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, nok = 0; const check = (c, m) => { c ? ok++ : nok++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ123456', ADR = 'https://script.google.com/macros/s/TEST/exec';
(async () => {
  await new Promise(r => srv.listen(PORT, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
  const gesendet = [], fehler = [];
  await ctx.route(/script\.google\.com/, r => { const d = JSON.parse(r.request().postData() || '{}'); gesendet.push(d);
    const res = d.aktion === 'design' ? { ok: true } : d.aktion === 'pruefen' ? { ok: true, v: 3 } : { typ: 'termine', termine: [] };
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(res) }); });
  await ctx.addInitScript(([adr]) => { try { localStorage.setItem('ap_willkommen', '1'); localStorage.setItem('ap_neu', '999'); if (!localStorage.getItem('ap_u')) localStorage.setItem('ap_u', adr); } catch (e) {} }, [ADR]);
  const page = await ctx.newPage();
  page.on('pageerror', e => fehler.push(e.message));
  await page.goto(`http://localhost:${PORT}/#k=${CODE}`); await sleep(800);

  await page.click('#themaKnopf'); await sleep(600);
  check(await page.locator('.widgetvorschau').isVisible(), 'Widget-Vorschau im Farben-Blatt');
  const n0 = gesendet.filter(d => d.aktion === 'design').length;
  await page.locator('#themen .thema', { hasText: 'Aurora' }).click(); await sleep(1500);
  check(gesendet.filter(d => d.aktion === 'design').length === n0, 'ohne eingerichtetes Widget: keine Anfrage beim Farbwechsel');

  await page.locator('#widgetKopieren').scrollIntoViewIfNeeded(); await page.click('#widgetKopieren'); await sleep(600);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check(clip.includes(`const AP_CODE = '${CODE}'`) && /const AP_ADRESSE = 'https:\/\/script\.google\.com\/macros\/s\/[^']+\/exec'/.test(clip) && clip.includes(`AP_APP = 'http://localhost:${PORT}/'`), 'Skript mit Adresse, Code und App-Link kopiert');
  check(!/__AP_/.test(clip), 'keine Platzhalter mehr übrig');
  const d1 = gesendet.filter(d => d.aktion === 'design').pop();
  check(d1 && d1.thema === 'aurora' && d1.k === CODE, 'beim Einrichten gehen die Farben an den Google-Teil');
  check(/Kopiert/.test(await page.textContent('#widgetStatus')), 'Status: kopiert');
  await page.locator('.blatt.an').evaluate(b => b.scrollTop = 0); await sleep(200);
  await page.screenshot({ path: '/tmp/ap-widget-wald.png' });

  const n1 = gesendet.filter(d => d.aktion === 'design').length;
  await page.locator('#themen .thema', { hasText: 'Sonnen' }).click();
  await page.locator('#themen .thema', { hasText: 'Lila' }).click(); await sleep(1700);
  const neu = gesendet.filter(d => d.aktion === 'design').slice(n1);
  check(neu.length === 1 && neu[0].thema === 'lila', 'Farbwechsel: eine gebündelte Anfrage mit dem letzten Thema (' + neu.map(d => d.thema) + ')');
  await page.locator('#modi button[data-modus="hell"]').click(); await sleep(1700);
  check(gesendet.filter(d => d.aktion === 'design').pop().modus === 'hell', 'Modus-Wechsel geht auch ans Widget');
  await page.locator('.widgetvorschau').scrollIntoViewIfNeeded(); await sleep(300);
  await page.screenshot({ path: '/tmp/ap-widget-lila-hell.png' });
  await page.locator('#modi button[data-modus="dunkel"]').click();
  await page.locator('#themen .thema', { hasText: 'Rosé' }).click(); await sleep(500);
  await page.locator('.widgetvorschau').scrollIntoViewIfNeeded(); await sleep(300);
  await page.screenshot({ path: '/tmp/ap-widget-rose.png' });
  check(!fehler.length, 'keine Fehler auf der Seite ' + fehler.join(' | '));
  await browser.close(); srv.close();
  console.log(`\n${ok} ok, ${nok} fehlgeschlagen`); process.exit(nok ? 1 : 0);
})();
