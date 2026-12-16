// Messung: wie schnell reagiert AP, wenn Google so langsam antwortet wie in echt (~1,2 s pro Anfrage)?
// Läuft nur auf Wunsch:  MESSEN=1 npx playwright test messung --project=handy --workers=1
// Ergebnis steht unten in der Ausgabe und in test-results/messung.json.
'use strict';
const fs = require('fs');
const path = require('path');
const { test, expect, am } = require('./fixtures');

const GOOGLE_MS = 1200;   // typische Antwortzeit einer Apps-Script-Web-App (Kaltstart + Weiterleitung)
test.skip(!process.env.MESSEN, 'nur mit MESSEN=1');
test.describe.configure({ mode: 'serial', timeout: 60000 });

const ERGEBNIS = {};
const http = (backend) => backend.anfragen.filter((a) => !a.imStapel);   // echte Anfragen (ohne Einzelteile eines Stapels)
function merke(name, wert) { ERGEBNIS[name] = wert; console.log('  ⏱  ' + name + ': ' + wert); }
test.afterAll(() => {
  const datei = path.join(__dirname, '..', 'test-results', 'messung.json');
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(datei, JSON.stringify(ERGEBNIS, null, 2));
});

async function zeitBis(page, fn) {
  const t0 = Date.now();
  await fn();
  return Date.now() - t0;
}

test('Chat: Termin eintragen', async ({ page, ap, backend }) => {
  backend.termin('Mathe', am(0, 8));
  await ap.oeffnen();
  await expect(page.locator('#heuteKarten')).toContainText('Mathe');
  await page.waitForTimeout(300);
  backend.verzoegerung = GOOGLE_MS;
  const vorher = http(backend).length;
  const t0 = Date.now();
  await ap.schreiben('Heute 15 Uhr Training');
  await expect(page.locator('#chat .zeile.ap .msg').last()).toContainText('Training', { timeout: 10000 });
  const karte = Date.now() - t0;
  await expect(page.locator('#heuteKarten')).toContainText('Training', { timeout: 10000 });
  const leiste = Date.now() - t0;
  await page.waitForTimeout(GOOGLE_MS * 3);
  merke('chat_bestaetigung_ms', karte);
  merke('chat_heute_leiste_ms', leiste);
  merke('chat_anfragen', http(backend).length - vorher);
  merke('chat_aktionen', http(backend).slice(vorher).map((a) => a.aktion).join(','));
});

test('Liste: 6 Dinge schnell abhaken', async ({ page, ap, backend }) => {
  for (const x of ['Milch', 'Brot', 'Eier', 'Käse', 'Äpfel', 'Nudeln']) backend.eintrag('einkauf', x);
  await ap.oeffnen();
  await ap.ansicht('einkauf');
  await expect(page.locator('#l-einkauf .eintrag')).toHaveCount(6);
  await page.waitForTimeout(300);
  backend.verzoegerung = GOOGLE_MS;
  const vorher = http(backend).length;
  const t0 = Date.now();
  for (const x of ['Milch', 'Brot', 'Eier', 'Käse', 'Äpfel', 'Nudeln']) {
    await page.locator('#l-einkauf .eintrag', { hasText: x }).locator('.haken').click();
  }
  const klicks = Date.now() - t0;
  await expect.poll(() => backend.listen.einkauf.filter((x) => x.erledigt).length, { timeout: 30000, intervals: [50] }).toBe(6);
  const gespeichert = Date.now() - t0;
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem('ap_c_schlange') || '[]')).length), { timeout: 30000 }).toBe(0);
  merke('liste_6_haken_klicks_ms', klicks);
  merke('liste_6_haken_bei_google_ms', gespeichert);
  merke('liste_6_haken_anfragen', http(backend).length - vorher);
});

test('Kalender öffnen', async ({ page, ap, backend }) => {
  backend.termin('Physio', am(1, 9));
  backend.verzoegerung = GOOGLE_MS;
  await ap.oeffnen();
  await expect(page.locator('#heuteKarten')).toContainText(/Physio|frei/, { timeout: 10000 });
  await page.waitForTimeout(3000);   // man schaut erst kurz auf den Chat, dann in den Kalender
  const t0 = Date.now();
  await ap.ansicht('kal');
  await page.locator('#raster .tag:not(.fremd)', { hasText: /^17$/ }).click();
  await expect(page.locator('#tagTermine')).toContainText('Physio', { timeout: 10000 });
  merke('kalender_erstes_oeffnen_ms', Date.now() - t0);
});

test('Start: erster Bildschirm mit Daten', async ({ page, ap, backend }) => {
  backend.termin('Mathe', am(0, 11));
  backend.eintrag('einkauf', 'Milch');
  backend.verzoegerung = GOOGLE_MS;
  const t0 = Date.now();
  await ap.oeffnen();
  await expect(page.locator('#heuteKarten')).toContainText('Mathe', { timeout: 10000 });
  merke('start_erstmals_heute_ms', Date.now() - t0);
  await page.waitForTimeout(GOOGLE_MS * 2);
  merke('start_anfragen', http(backend).length);
  // Zweites Öffnen: aus dem Gerät
  const vorher = http(backend).length;
  const t1 = Date.now();
  await page.reload();
  await expect(page.locator('#heuteKarten')).toContainText('Mathe', { timeout: 10000 });
  merke('start_wieder_heute_ms', Date.now() - t1);
  await page.waitForTimeout(GOOGLE_MS * 2);
  merke('start_wieder_anfragen', http(backend).length - vorher);
});
