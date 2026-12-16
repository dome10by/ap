// Geteilte Listen: Besitzer teilt eine Liste, Freund öffnet den Link, beide haken ab.
// Hier läuft der ECHTE Google-Teil (google/*.gs in tests/gs-umgebung.js), zwei getrennte Projekte:
// Besitzer und Freund haben je eine eigene Web-App-Adresse.
'use strict';
const { test, expect } = require('@playwright/test');
const neu = require('../tests/gs-umgebung');

const CODE = 'x'.repeat(24);   // gs-umgebung: AP_SCHLUESSEL
const BESITZER = 'https://script.google.com/macros/s/AKfycbBESITZERbesitzer0123456789/exec';
const FREUND = 'https://script.google.com/macros/s/AKfycbFREUNDfreund012345678901/exec';

async function verbinden(context, welten, anfragen) {
  await context.route(/script\.google(usercontent)?\.com/, async (route) => {
    const url = route.request().url().split('?')[0], body = route.request().postData() || '{}';
    const w = welten[url];
    if (!w) return route.fulfill({ status: 404, body: 'nix' });
    anfragen.push({ url, d: JSON.parse(body) });
    const s = w.ctx.doPost({ postData: { contents: body }, parameter: {} }).s;
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: s });
  });
}
async function oeffnen(page, adresse, name, pfad) {
  await page.addInitScript(([u, k, n]) => {
    if (sessionStorage.getItem('ap_test_init')) return;
    sessionStorage.setItem('ap_test_init', '1');
    localStorage.setItem('ap_u', u); localStorage.setItem('ap_k', k); localStorage.setItem('ap_name', n);
    localStorage.setItem('ap_willkommen', '1'); localStorage.setItem('ap_neu', '999');
  }, [adresse, CODE, name]);
  await page.goto(pfad || '/index.html');
}

test('Liste teilen, Freund hakt ab, Teilen beenden', async ({ browser }) => {
  const A = neu({ items: [] }), B = neu({ items: [] });
  A.props.AP_NAME = 'Dominic'; B.props.AP_NAME = 'Tom';
  A.post({ aktion: 'liste_neu', name: 'todo', text: 'Geheimes To-do' });
  const wg = A.post({ aktion: 'liste_anlegen', titel: 'WG-Einkauf' }).neu;
  A.post({ aktion: 'liste_neu', name: wg, text: 'Klopapier' });
  const welten = { [BESITZER]: A, [FREUND]: B }, anfragen = [];

  // ── Besitzer teilt ──
  const ctxA = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  await verbinden(ctxA, welten, anfragen);
  const pa = await ctxA.newPage();
  await pa.addInitScript(() => { try { delete Navigator.prototype.share; } catch (e) {} });   // Link landet in der Zwischenablage
  await oeffnen(pa, BESITZER, 'Dominic');
  await pa.locator('nav button[data-v="todo"]').click();
  await pa.locator('#v-todo .listenwahl button', { hasText: 'WG-Einkauf' }).click();
  await expect(pa.locator('#l-' + wg + ' .eintrag')).toHaveCount(1);
  await pa.locator('#eigenTeilen').click();
  await expect(pa.locator('#blattTeilen')).toContainText('nur diese eine Liste');
  await pa.locator('#blattTeilen button', { hasText: 'Mit Freunden teilen' }).click();
  const link = await pa.locator('#blattTeilen .linkfeld').textContent();
  expect(link).toMatch(/#geteilt\/[A-Za-z0-9_-]+$/);
  expect(link).not.toContain(CODE);
  expect(Buffer.from(link.split('#geteilt/')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString()).not.toContain(CODE);
  await expect(pa.locator('#v-liste .listenwahl button.geteilt', { hasText: 'WG-Einkauf' })).toHaveCount(1);

  // ── Freund öffnet den Link in seinem eigenen AP ──
  const ctxB = await browser.newContext();
  await verbinden(ctxB, welten, anfragen);
  const pb = await ctxB.newPage();
  const fehlerB = []; pb.on('pageerror', (e) => fehlerB.push(e.message));
  await oeffnen(pb, FREUND, 'Tom', '/index.html' + link.slice(link.indexOf('#')));
  await expect(pb.locator('#v-geteilt')).toHaveClass(/an/);
  await expect(pb.locator('#gTitel')).toHaveText('WG-Einkauf');
  await expect(pb.locator('#gVon')).toContainText('Dominic');
  await expect(pb.locator('#g-box .eintrag')).toHaveCount(1);
  expect(await pb.evaluate(() => location.hash)).toBe('');   // Link aus der Adresszeile entfernt
  // Freund schreibt dazu und hakt ab
  await pb.locator('#gForm input').fill('Spülmittel');
  await pb.locator('#gForm input').press('Enter');
  await expect(pb.locator('#g-box .eintrag')).toHaveCount(2);
  await expect.poll(() => A.post({ aktion: 'liste', name: wg }).eintraege.map((x) => x.text).join()).toBe('Klopapier,Spülmittel');
  await pb.locator('#g-box .eintrag', { hasText: 'Klopapier' }).locator('.haken').click();
  await expect.poll(() => A.post({ aktion: 'liste', name: wg }).eintraege[0].erledigt).toBe(true);
  expect(A.post({ aktion: 'liste', name: wg }).eintraege[1].wer).toBe('Tom');
  // Geteilte Liste steht in der Leiste des Freundes
  await pb.locator('nav button[data-v="todo"]').click();
  await expect(pb.locator('#v-todo .listenwahl button.geteilt', { hasText: 'WG-Einkauf' })).toBeVisible();
  await pb.locator('#v-todo .listenwahl button.geteilt').click();
  await expect(pb.locator('#g-box .eintrag')).toHaveCount(2);

  // ── Besitzer sieht es (beim nächsten Laden) mit Namen ──
  await pa.locator('#blattTeilen .knopf.leise', { hasText: 'Nur als Text' }).evaluate((b) => b.closest('.blatt').classList.remove('an'));
  await pa.evaluate((n) => { zeigeAnsicht('todo'); zeigeAnsicht(n); }, wg);
  await expect(pa.locator('#l-' + wg + ' .eintrag', { hasText: 'Spülmittel' }).locator('.werzeichen')).toHaveText('Tom');
  await expect(pa.locator('#l-' + wg + ' .eintrag', { hasText: 'Klopapier' }).locator('.werzeichen')).toHaveText('✓ Tom');

  // ── Sicherheit: Der Freund schickt nie einen Code an den Besitzer, nur den Teilen-Schlüssel ──
  const anA = anfragen.filter((x) => x.url === BESITZER && /^geteilt_/.test(x.d.aktion));
  expect(anA.length).toBeGreaterThan(2);
  for (const x of anA) { expect(x.d.k).toBeUndefined(); expect(x.d.t).toMatch(/^[a-f0-9]{40}$/); }
  expect(JSON.stringify(await pb.evaluate(() => localStorage.getItem('ap_geteilt')))).not.toContain('Geheimes');

  // ── Besitzer beendet das Teilen → Freund sieht den Hinweis ──
  A.post({ aktion: 'teilen_aus', name: wg });
  await pb.evaluate(() => { zeigeAnsicht('todo'); });
  await pb.locator('#v-todo .listenwahl button.geteilt').click();
  await expect(pb.locator('#g-box')).toContainText('Teilen beendet');
  expect(fehlerB).toEqual([]);
  await ctxA.close(); await ctxB.close();
});

test('Teilen-Link im Chat einfügen (iPhone: App vom Home-Bildschirm)', async ({ browser }) => {
  const A = neu({ items: [] }), B = neu({ items: [] });
  A.props.AP_NAME = 'Dominic';
  const wg = A.post({ aktion: 'liste_anlegen', titel: 'Wochenende' }).neu;
  A.post({ aktion: 'liste_neu', name: wg, text: 'Grillen' });
  const s = A.post({ aktion: 'teilen_an', name: wg }).schluessel;
  const nutz = Buffer.from(JSON.stringify({ u: BESITZER, t: s, n: 'Wochenende' })).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const ctx = await browser.newContext(); await verbinden(ctx, { [BESITZER]: A, [FREUND]: B }, []);
  const p = await ctx.newPage();
  await oeffnen(p, FREUND, 'Tom');
  await p.locator('#t').fill('https://dome10by.github.io/ap/#geteilt/' + nutz);
  await p.locator('#t').press('Enter');
  await expect(p.locator('#chat .zeile.ap .msg').last()).toContainText('Wochenende');
  await expect(p.locator('#g-box .eintrag', { hasText: 'Grillen' })).toBeVisible();
  // Kaputter / fremder Link: wird nicht geöffnet
  await p.locator('nav button[data-v="chat"]').click();
  const boese = Buffer.from(JSON.stringify({ u: 'https://boese.example/exec', t: s, n: 'X' })).toString('base64').replace(/=+$/, '');
  await p.locator('#t').fill('#geteilt/' + boese);
  await p.locator('#t').press('Enter');
  await expect(p.locator('#chat .zeile.ap .msg').last()).toContainText('kaputt');
  await ctx.close();
});
