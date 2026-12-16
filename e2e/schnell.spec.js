// Schnell: Chat zeigt neue Termine sofort, Haken gehen gebündelt raus, Heute kommt mit der Antwort.
const { test, expect } = require('./fixtures');

test('Chat: neuer Termin steht sofort da, Google bestätigt danach', async ({ page, ap, backend }) => {
  await ap.oeffnen();
  await page.waitForTimeout(300);
  backend.verzoegerung = 1500;
  await ap.schreiben('Heute 15 Uhr Training');
  await expect(page.locator('#heuteKarten .hkarte.vorlaeufig')).toContainText('Training', { timeout: 500 });
  await expect(ap.letzteApBlase().locator('.karte.vorlaeufig')).toContainText('Training');
  await expect(page.locator('#heuteKarten .hkarte:not(.vorlaeufig)')).toContainText('Training', { timeout: 4000 });
  await expect(page.locator('#heuteKarten .hkarte')).toHaveCount(1);
  expect(backend.termine.filter((t) => t.titel === 'Training')).toHaveLength(1);
  const n = backend.anfragen.filter((a) => a.aktion === 'nachricht');
  expect(n[0].heute).toBeTruthy();   // Heute-Leiste kommt mit der Antwort
  expect(n[0].vorschau).toBeUndefined();   // nur lokal
});

test('Chat: kein Termin (Frage) wird nicht vorläufig gezeigt', async ({ page, ap }) => {
  await ap.oeffnen();
  await ap.schreiben('Was steht morgen an?');
  await expect(page.locator('.vorlaeufig')).toHaveCount(0);
});

test('Liste: schnelle Haken gehen gebündelt raus', async ({ page, ap, backend }) => {
  for (const x of ['A1', 'B2', 'C3', 'D4']) backend.eintrag('einkauf', x);
  await ap.oeffnen();
  await ap.ansicht('einkauf');
  await expect(page.locator('#l-einkauf .eintrag')).toHaveCount(4);
  await page.waitForTimeout(300);
  backend.verzoegerung = 600;
  for (const x of ['A1', 'B2', 'C3', 'D4']) await page.locator('#l-einkauf .eintrag', { hasText: x }).locator('.haken').click();
  await expect.poll(() => backend.listen.einkauf.filter((x) => x.erledigt).length, { timeout: 6000 }).toBe(4);
  expect(backend.aktionen()).toContain('stapel');
});

test('Liste: älterer Google-Teil (Version 2) bekommt Haken einzeln', async ({ page, ap, backend }) => {
  backend.version = 2;
  for (const x of ['A1', 'B2', 'C3']) backend.eintrag('einkauf', x);
  await ap.oeffnen();
  await ap.ansicht('einkauf');
  await expect(page.locator('#l-einkauf .eintrag')).toHaveCount(3);
  await page.waitForTimeout(300);
  backend.verzoegerung = 400;
  for (const x of ['A1', 'B2', 'C3']) await page.locator('#l-einkauf .eintrag', { hasText: x }).locator('.haken').click();
  await expect.poll(() => backend.listen.einkauf.filter((x) => x.erledigt).length, { timeout: 6000 }).toBe(3);
  expect(backend.aktionen()).not.toContain('stapel');
});
