// Browser-Test für Stundenplan und Hausaufgaben (schule.js): node tests/browser/schule.test.js
// Bildschirmfotos landen im Temp-Ordner (ap-schule-*.png).
const { chromium } = require('playwright');
const makeMock = require('./mock.js');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const DIR = path.join(__dirname, '..', '..'), PORT = 8865 + Math.floor(Math.random() * 100);
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(DIR, p);
  if (!f.startsWith(DIR) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': TYP[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(PORT);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, nok = 0; const fehler = [];
function check(c, msg) { if (c) { ok++; console.log('  ✓ ' + msg); } else { nok++; console.log('  ✗ ' + msg); } }
const foto = n => path.join(os.tmpdir(), 'ap-schule-' + n + '.png');

(async () => {
  const browser = await chromium.launch();
  const mock = makeMock();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: +(process.env.DPR || 1), serviceWorkers: 'block', colorScheme: 'dark', locale: 'de-DE' });
  await ctx.route(/script\.google\.com/, r => { const d = JSON.parse(r.request().postData() || '{}'); const res = mock.handle(d); if (!res) return r.abort(); r.fulfill({ contentType: 'application/json', body: JSON.stringify(res) }); });
  await ctx.addInitScript(() => { try { localStorage.setItem('ap_willkommen', '1'); localStorage.setItem('ap_neu', '999'); } catch (e) {} });
  const page = await ctx.newPage();
  page.on('pageerror', e => fehler.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) fehler.push(m.text()); });
  await page.goto(`http://localhost:${PORT}/#k=ABCDEFGHIJKLMNOPQRSTUVWXYZ123456`); await sleep(900);

  console.log('Erster Start');
  check(await page.locator('#heuteKarten .schulkarte.einrichten').count() === 1, 'Heute-Leiste zeigt „Neu: Schule“');
  await page.locator('#heuteKarten .schulkarte').click(); await sleep(450);
  check(await page.locator('#blattSchule.an #schulPlan:not([hidden])').count() === 1, 'Tippen öffnet das Blatt beim Stundenplan');

  console.log('Stundenplan');
  const heuteW = new Date().getDay(), w = heuteW >= 1 && heuteW <= 5 ? heuteW : 1;
  const tag = page.locator('#schulPlan .plan-tag').nth(w - 1);
  await tag.locator('.plus').click();
  await tag.locator('input').fill('mathe'); await tag.locator('input').press('Enter');
  await tag.locator('.fachvorschlag .pille', { hasText: 'Deutsch' }).click();
  await tag.locator('input').fill('Englisch'); await tag.locator('input').press('Enter'); await sleep(250);
  check((await tag.locator('.fachchip').allTextContents()).join('|') === '1Mathe×|2Deutsch×|3Englisch×', 'Fächer in Reihenfolge, „mathe“ wird groß geschrieben');
  // Jeden Tag Mathe, damit „nächste Stunde“ sicher klappt
  for (let t = 1; t <= 5; t++) if (t !== w) {
    const x = page.locator('#schulPlan .plan-tag').nth(t - 1); await x.locator('.plus').click(); await x.locator('input').fill('Mathe'); await x.locator('input').press('Enter');
    await x.locator('input').fill(t % 2 ? 'Sport' : 'Bio'); await x.locator('input').press('Enter');
  }
  await sleep(300);
  await page.screenshot({ path: foto('stundenplan') });
  check(await page.evaluate(() => JSON.parse(localStorage.getItem('ap_schule'))[kontoKennung()].plan[1].length) === 2 || w === 1, 'Plan ist gespeichert');

  console.log('Hausaufgaben im Blatt');
  await page.locator('#blattSchule .umschalter button', { hasText: 'Hausaufgaben' }).click(); await sleep(200);
  await page.locator('#schulHa textarea').fill('Deutsch Gedicht lernen');
  check(await page.locator('#schulHa .pille.an', { hasText: 'Deutsch' }).count() === 1, 'Fach wird beim Tippen erkannt');
  check(/Nächste Stunde/.test(await page.locator('#schulHa .knoepfe .pille.an').last().textContent()), '„Nächste Stunde“ ist vorgewählt');
  await page.locator('#schulHa .knopf', { hasText: 'Eintragen' }).click(); await sleep(350);
  await page.locator('#schulHa textarea').fill('Mathe S. 42 Nr. 3');
  await page.locator('#schulHa .knoepfe').last().locator('.pille', { hasText: /^(Nächste Stunde · )?[Mm]orgen$/ }).click();
  await page.locator('#schulHa textarea').press('Enter'); await sleep(350);
  const zeilen = await page.locator('#schulHa .ha-zeile .t').allTextContents();
  check(zeilen.includes('Gedicht lernen') && zeilen.includes('S. 42 Nr. 3'), 'Zwei Aufgaben in der Liste: ' + zeilen.join(' | '));
  await page.screenshot({ path: foto('hausaufgaben') });
  await page.locator('#schleier').click({ position: { x: 200, y: 40 } }); await sleep(450);

  console.log('Heute-Leiste');
  const karten = await page.locator('#heuteKarten .hkarte').allTextContents();
  check(karten.some(t => /Schule (heute|morgen|Montag|Dienstag|Mittwoch|Donnerstag|Freitag)/.test(t)), 'Stundenplan-Karte: ' + karten[0]);
  check(karten.some(t => /Bis morgen/.test(t) && /S\. 42/.test(t)), 'Hausaufgabe „bis morgen“ als Karte');
  await page.locator('#heuteKarten').evaluate(e => e.scrollLeft = 0);
  await page.screenshot({ path: foto('heute') });
  await page.locator('#heuteKarten .hakarte .haken').first().click(); await sleep(1000);
  check(await page.locator('#heuteKarten .hakarte').count() === 0, 'Abhaken nimmt die Karte weg');
  check(await page.locator('#rueck.an').count() === 1, 'Rückgängig-Leiste erscheint');
  await page.locator('#rueck button').click(); await sleep(200);
  check(await page.locator('#heuteKarten .hakarte').count() === 1, 'Rückgängig bringt sie zurück');

  console.log('Chat');
  await page.locator('#t').fill('HA Englisch Vokabeln Unit 4 bis übermorgen');
  await sleep(150);
  check(/Hausaufgabe/.test(await page.locator('#vorschau').textContent()), 'Live-Vorschau zeigt „Hausaufgabe“');
  await page.locator('#t').press('Enter'); await sleep(500);
  const letzte = await page.locator('#chat .zeile.ap').last().textContent();
  check(/Hausaufgabe notiert/.test(letzte) && /Vokabeln Unit 4/.test(letzte), 'AP bestätigt im Chat');
  check(!mock.log || !mock.log.includes || !mock.log.filter(a => a === 'nachricht').length, 'Nichts ging an Google');
  await page.screenshot({ path: foto('chat') });
  await page.locator('#t').fill('Hausaufgaben'); await page.locator('#t').press('Enter'); await sleep(700);
  check(await page.locator('#blattSchule.an #schulHa:not([hidden])').count() === 1, '„Hausaufgaben“ im Chat öffnet die Liste');

  console.log('Hell + anderes Thema');
  await page.evaluate(() => { document.documentElement.setAttribute('data-thema', 'sonne'); document.documentElement.setAttribute('data-hell', ''); });
  await sleep(200); await page.screenshot({ path: foto('hell') });

  check(!fehler.length, 'keine JS-Fehler' + (fehler.length ? ': ' + fehler.join(' / ') : ''));
  await browser.close(); srv.close();
  console.log(`\n${ok} ok, ${nok} fehlgeschlagen`);
  process.exit(nok ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
