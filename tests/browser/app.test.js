const { chromium } = require('playwright');
const makeMock = require('./mock.js');
const DIR = process.argv[2] || require('path').join(__dirname, '..', '..'), PORT = 8765 + Math.floor(Math.random()*100);
const http = require('http'), fs = require('fs'), path = require('path');
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(DIR, p);
  if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } const ext = path.extname(f); s.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }[ext] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(PORT);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fehler = [], ok = 0, nok = 0;
function check(c, msg) { if (c) { ok++; console.log('  ✓ ' + msg); } else { nok++; console.log('  ✗ ' + msg); } }
(async () => {
  const browser = await chromium.launch();
  async function neu(opts) {
    const mock = makeMock(opts);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', hasTouch: false, colorScheme: 'dark' });
    await ctx.route(/script\.google\.com/, async r => { const d = JSON.parse(r.request().postData() || '{}'); if (opts && opts.delay) await sleep(opts.delay);
      const res = mock.handle(d); if (!res) return r.abort(); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(res) }); });
    // Willkommen-Screen nur zeigen, wenn der Test ihn ausdrücklich will
    if (!(opts && opts.willkommen)) await ctx.addInitScript(() => { try { localStorage.setItem('ap_willkommen', '1'); localStorage.setItem('ap_neu', '999'); } catch (e) {} });
    const page = await ctx.newPage();
    page.on('pageerror', e => fehler.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) fehler.push('console: ' + m.text()); });
    return { ctx, page, mock };
  }
  const URL0 = `http://localhost:${PORT}/#k=ABCDEFGHIJKLMNOPQRSTUVWXYZ123456`;
  // 1 Start + Heute
  console.log('Start/Heute');
  let { ctx, page, mock } = await neu({ delay: 400, willkommen: true });
  await page.goto(URL0); await sleep(50);
  check(await page.locator('#heuteKarten .platz').count() > 0, 'Platzhalter beim ersten Laden');
  await sleep(600);
  const heute = await page.locator('#heuteKarten .hkarte').allTextContents();
  check(heute.some(t => t.includes('Zahnarzt')) && heute.some(t => t.includes('Training')), 'Heute-Leiste zeigt Termine: ' + heute.join(' | '));
  // Willkommen beim ersten Start
  check(await page.locator('#willkommen').isVisible(), 'Willkommen-Screen beim ersten Start');
  await page.click('#willkommen .weiter'); await sleep(500);
  check(await page.locator('#willkommen .w-punkte i.an').evaluate(e => Array.prototype.indexOf.call(e.parentNode.children, e)) === 1, 'Weiter blättert zur 2. Seite');
  await page.click('#willkommen .w-oben button'); await sleep(450);
  check(!(await page.locator('#willkommen').count()) && await page.evaluate(() => localStorage.getItem('ap_willkommen') === '1'), 'Überspringen schließt und merkt es sich');
  await page.screenshot({ path: require('os').tmpdir() + '/ap-shot-chat.png' });
  // 2 Kalender Monat
  console.log('Kalender');
  await page.click('nav button[data-v="kal"]'); await sleep(600);
  check((await page.locator('#raster .tag').count()) >= 35, 'Monatsraster gezeichnet');
  check((await page.locator('#tagTermine .tkarte').count()) >= 1, 'Tagesliste hat Termine');
  await page.screenshot({ path: require('os').tmpdir() + '/ap-shot-monat.png' });
  await page.click('#mNach'); await sleep(500); await page.click('#mVor'); await sleep(500);
  check(!(await page.locator('#tagTermine .platz').count()), 'Nach Blättern keine hängenden Platzhalter');
  // 3 Woche
  console.log('Woche');
  await page.click('[data-kal="woche"]'); await sleep(600);
  check(!(await page.locator('#kalWoche').isHidden()), 'Wochenansicht sichtbar');
  const wt = await page.locator('#woche .wtag').count(); check(wt === 7, '7 Tage: ' + wt);
  const wtext = await page.locator('#woche').textContent();
  check(wtext.includes('Kino mit Lea') && wtext.includes('Oma Geburtstag') && !wtext.includes('Fahrstunde'), 'Woche zeigt richtige Termine');
  await page.screenshot({ path: require('os').tmpdir() + '/ap-shot-woche.png' });
  // Wischen: Kino +1 Tag
  const karte = page.locator('#woche .eintrag', { hasText: 'Kino mit Lea' }).locator('.vorne');
  const bb = await karte.boundingBox();
  await page.mouse.move(bb.x + 40, bb.y + bb.height/2); await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(bb.x + 40 + i*14, bb.y + bb.height/2); await sleep(16); }
  await page.mouse.up(); await sleep(700);
  const kino = mock.termine.find(t => t.titel === 'Kino mit Lea');
  const erw = new Date(); erw.setHours(0,0,0,0); erw.setDate(erw.getDate() + 4);
  check(new Date(kino.start).getDate() === erw.getDate(), 'Backend: Kino um 1 Tag verschoben');
  const tag4 = await page.locator('#woche .wtag').nth(4).textContent();
  check(tag4.includes('Kino mit Lea'), 'Woche zeigt Kino am neuen Tag');
  check(await page.locator('#rueck button').count() === 1, 'Rückgängig-Leiste');
  await page.locator('#rueck button').click(); await sleep(700);
  const erw3 = new Date(); erw3.setHours(0,0,0,0); erw3.setDate(erw3.getDate() + 3);
  check(new Date(kino.start).getDate() === erw3.getDate(), 'Rückgängig verschiebt zurück');
  check((await page.locator('#woche .wtag').nth(3).textContent()).includes('Kino'), 'Woche zeigt Kino wieder am alten Tag');
  // Klick öffnet Termin
  await page.locator('#woche .eintrag', { hasText: 'Mathe-Test' }).locator('.vorne').click(); await sleep(400);
  check(await page.locator('.blatt.an').count() === 1, 'Klick auf Wochenkarte öffnet Termin-Blatt');
  await page.screenshot({ path: require('os').tmpdir() + '/ap-shot-blatt.png' });
  // Titel ändern
  const nameFeld = page.locator('#blattTermin input').first();
  if (await nameFeld.count()) { await nameFeld.fill('Mathe-Klausur'); await page.locator('.blatt.an .knopf', { hasText: 'Speichern' }).click(); await sleep(50);
    check((await page.locator('#woche').textContent()).includes('Mathe-Klausur'), 'Titeländerung sofort in Woche sichtbar');
    await sleep(500); check(mock.termine.some(t => t.titel === 'Mathe-Klausur'), 'Titeländerung beim Backend'); }
  else check(false, 'Namensfeld im Blatt gefunden');
  // Löschen
  await page.locator('#woche .eintrag', { hasText: 'Zahnarzt' }).locator('.vorne').click(); await sleep(400);
  await page.locator('.blatt.an .knopf.rot').first().click(); await sleep(50);
  check(!(await page.locator('#woche').textContent()).includes('Zahnarzt'), 'Löschen sofort weg (Woche)');
  check(!(await page.locator('#heuteKarten').textContent()).includes('Zahnarzt'), 'Löschen sofort weg (Heute)');
  await sleep(500);
  // Modus gemerkt nach Neuladen + Cache
  await page.reload(); await sleep(50);
  await page.click('nav button[data-v="kal"]'); await sleep(30);
  check(!(await page.locator('#kalWoche').isHidden()), 'Wochen-Modus nach Neuladen gemerkt');
  check((await page.locator('#woche .wtag').count()) === 7 && !(await page.locator('#woche .platz').count()), 'Woche sofort aus Gerätespeicher');
  await sleep(500);
  // 4 Listen
  console.log('Listen');
  await page.click('nav button[data-v="einkauf"]'); await sleep(400);
  const lt = await page.locator('#l-einkauf').textContent(); check(lt.includes('Milch'), 'Einkaufsliste');
  const ef = page.locator('#v-einkauf input').first();
  await ef.fill('Eier'); await ef.press('Enter'); await sleep(30);
  check((await page.locator('#l-einkauf').textContent()).includes('Eier'), 'Neuer Eintrag sofort sichtbar');
  await sleep(500); check(mock.listen.einkauf.some(x => x.text === 'Eier'), 'Eintrag beim Backend');
  await page.locator('#l-einkauf .eintrag', { hasText: 'Eier' }).locator('.haken').click(); await sleep(900);
  check(mock.listen.einkauf.find(x => x.text === 'Eier').erledigt === true, 'Haken: Eier erledigt beim Backend');
  check(await page.locator('#l-einkauf .eintrag.erledigt', { hasText: 'Eier' }).count() === 1, 'Haken: Eier als erledigt angezeigt');
  await page.screenshot({ path: require('os').tmpdir() + '/ap-shot-liste.png' });
  // 5 Chat
  console.log('Chat');
  await page.click('nav button[data-v="chat"]'); await sleep(200);
  await page.fill('#t', 'Morgen 10 Uhr Friseur'); await page.press('#t', 'Enter'); await sleep(700);
  check((await page.locator('#chat').textContent()).includes('Morgen 10 Uhr Friseur'), 'Chat-Antwort mit Karte');
  // 6 Suche
  await page.click('#sucheKnopf'); await sleep(300); await page.fill('#sucheFeld', 'Kino'); await page.press('#sucheFeld', 'Enter'); await sleep(500);
  check((await page.locator('#sucheErgebnis .tkarte').count()) === 1, 'Suche findet Kino');
  await page.keyboard.press('Escape'); await page.mouse.click(195, 20); await sleep(300);
  // 7 Themen
  console.log('Themen');
  await page.click('#themaKnopf'); await sleep(400);
  await page.screenshot({ path: require('os').tmpdir() + '/ap-shot-thema.png' });
  const tb = page.locator('#blattThema button'); const n = await tb.count(); check(n >= 5, 'Themen-Knöpfe: ' + n);
  const sonne = page.locator('#blattThema [data-thema="sonne"], #blattThema button', { hasText: 'Sonnenuntergang' }).first();
  await sonne.click(); await sleep(400);
  check(await page.evaluate(() => document.documentElement.getAttribute('data-thema')) === 'sonne', 'Thema Sonne gesetzt');
  const hell = page.locator('#blattThema button', { hasText: 'Hell' }).first(); await hell.click(); await sleep(400);
  check(await page.evaluate(() => document.documentElement.hasAttribute('data-hell')), 'Hell gesetzt');
  await page.mouse.click(195, 20); await sleep(300);
  await page.click('nav button[data-v="kal"]'); await sleep(400);
  await page.screenshot({ path: require('os').tmpdir() + '/ap-shot-woche-sonne-hell.png' });
  await ctx.close();
  // 8 Offline/Fehler
  console.log('Offline');
  ({ ctx, page, mock } = await neu({ fail: d => d.aktion !== 'pruefen' }));
  await page.goto(URL0); await sleep(600);
  check((await page.locator('#heuteKarten').textContent()).includes('keine Verbindung'), 'Offline-Hinweis in Heute-Leiste');
  await page.click('nav button[data-v="kal"]'); await sleep(500);
  check(!(await page.locator('#woche .platz, #tagTermine .platz').count()), 'Offline: keine hängenden Platzhalter im Kalender');
  await page.click('nav button[data-v="einkauf"]'); await sleep(500);
  const offL = await page.locator('#l-einkauf .platz').count(); check(!offL, 'Offline: keine hängenden Platzhalter in Liste (' + offL + ')');
  await ctx.close();
  // 10 Extras + alter Google-Teil
  console.log('Extras / alter Google-Teil');
  ({ ctx, page, mock } = await neu({ alt: true }));
  await page.goto(URL0); await sleep(800);
  check(mock.log.includes('start') && mock.log.includes('termine') && mock.log.includes('liste'), 'Alter Google-Teil: Rückfall auf Einzelabrufe');
  const heuteAlt = await page.locator('#heuteKarten').innerText();
  check(/Training|Zahnarzt|Mathe/.test(heuteAlt), 'Nächster Termin in der Heute-Leiste: ' + heuteAlt);
  await page.click('nav button[data-v="todo"]'); await sleep(400);
  await page.locator('#l-todo .haken').first().click(); await sleep(900);
  check(await page.locator('.konfetti').count() > 0, 'Konfetti wenn alle To-dos erledigt');
  await page.click('nav button[data-v="einkauf"]'); await sleep(300);
  const milch = page.locator('#l-einkauf .eintrag', { hasText: 'Milch' }).locator('.vorne'); const mb = await milch.boundingBox();
  await page.mouse.move(mb.x + 200, mb.y + mb.height/2); await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(mb.x + 200 - i*14, mb.y + mb.height/2); await sleep(16); }
  await page.mouse.up(); await sleep(900);
  check(!mock.listen.einkauf.some(x => x.text === 'Milch'), 'Wischen löscht Milch');
  check(await page.locator('#rueck.an').count() === 1, 'Rückgängig-Leiste nach Löschen');
  if (await page.locator('#rueck.an').count()) { await page.locator('#rueck button').click(); await sleep(800); check(mock.listen.einkauf.some(x => x.text === 'Milch'), 'Rückgängig holt Milch zurück'); }
  await page.screenshot({ path: require('os').tmpdir() + '/ap-shot-extras.png' });
  // Woche: Rückgängig nutzt dieselbe Leiste
  await page.click('nav button[data-v="kal"]'); await sleep(200); await page.click('[data-kal="woche"]'); await sleep(500);
  const k2 = page.locator('#woche .eintrag', { hasText: 'Kino mit Lea' }).locator('.vorne'); const b2 = await k2.boundingBox();
  await page.mouse.move(b2.x + 40, b2.y + b2.height/2); await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(b2.x + 40 + i*14, b2.y + b2.height/2); await sleep(16); }
  await page.mouse.up(); await sleep(800);
  check(await page.locator('#rueck.an').count() === 1, 'Woche: Rückgängig-Leiste nach Verschieben');
  await page.click('#wNach'); await sleep(500);
  check((await page.locator('#woche').textContent()).includes('Fahrstunde'), 'Woche blättern zeigt nächste Woche');
  await ctx.close();
  // 11 Offline senden: Nachricht bleibt im Feld
  ({ ctx, page, mock } = await neu({ fail: d => d.aktion === 'nachricht' }));
  await page.goto(URL0); await sleep(500);
  await page.fill('#t', 'Test offline'); await page.press('#t', 'Enter'); await sleep(600);
  check((await page.locator('#chat').textContent()).includes('offline') && await page.locator('#sync:not([hidden])').count() === 1, 'Offline: Nachricht wartet, Sync-Knopf sichtbar');
  await ctx.close();
  // 12 Offline-Warteschlange: Änderung offline, Neuladen, wieder online → wird gesendet
  console.log('Offline-Warteschlange');
  let netzWeg = false;
  ({ ctx, page, mock } = await neu({ fail: d => netzWeg }));
  await page.goto(URL0); await sleep(600);
  netzWeg = true;
  await page.click('nav button[data-v="einkauf"]'); await sleep(300);
  await page.locator('#v-einkauf input').first().fill('Butter'); await page.locator('#v-einkauf input').first().press('Enter'); await sleep(500);
  check((await page.locator('#l-einkauf').textContent()).includes('Butter'), 'Offline: Butter sofort in der Liste');
  await page.reload(); await sleep(600);
  await page.click('nav button[data-v="einkauf"]'); await sleep(300);
  check((await page.locator('#l-einkauf').textContent()).includes('Butter'), 'Offline + Neuladen: Butter noch da');
  netzWeg = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(1200);
  check(mock.listen.einkauf.filter(x => x.text === 'Butter').length === 1, 'Wieder online: Butter genau einmal beim Backend');
  await ctx.close();
  // 9 PC
  ({ ctx, page, mock } = await neu({}));
  await page.setViewportSize({ width: 1280, height: 800 }); await page.goto(URL0); await sleep(600);
  await page.click('nav button[data-v="kal"]'); await sleep(500);
  await page.screenshot({ path: require('os').tmpdir() + '/ap-shot-pc.png' });
  await ctx.close();
  console.log('\nFehler auf der Seite:', fehler.length ? '\n' + fehler.join('\n') : 'keine');
  console.log(`\n${ok} ok, ${nok} fehlgeschlagen`);
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
