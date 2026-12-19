'use strict';
const { test, expect, am } = require('./fixtures');

test.describe('AP 2.0 Startkarte', () => {
  test('zeigt den nächsten Termin und die offenen Punkte', async ({ ap, backend, page }) => {
    backend.termin('Zahnarzt', am(0, 12, 15));
    backend.eintrag('einkauf', 'Milch'); backend.eintrag('einkauf', 'Brot'); backend.eintrag('todo', 'Paket holen');
    await ap.oeffnen();
    await expect(page.locator('#horizont .hz-titel')).toHaveText('Zahnarzt');
    await expect(page.locator('#horizont .hz-wann')).toContainText('12:15 Uhr · in 2 Std.');
    await expect(page.locator('#horizont .hz-feld b')).toHaveText(['1', '2', '1']);
  });
  test('ohne Termin „Alles ruhig“, Feld öffnet die Liste', async ({ ap, page }) => {
    await ap.oeffnen();
    await expect(page.locator('#horizont .hz-titel')).toHaveText('Alles ruhig');
    await page.locator('#horizont .hz-feld').nth(1).click();
    await expect(page.locator('#v-einkauf')).toHaveClass(/an/);
  });
  test('Termintitel wird als Text angezeigt, nicht als HTML', async ({ ap, backend, page }) => {
    backend.termin('<img src=x onerror=alert(1)>', am(0, 12, 0));
    await ap.oeffnen();
    await expect(page.locator('#horizont .hz-titel')).toHaveText('<img src=x onerror=alert(1)>');
  });
});

test.describe('AP 2.0 Listenkopf', () => {
  test('zählt offene und erledigte Einträge mit', async ({ ap, backend, page }) => {
    backend.eintrag('einkauf', 'Milch'); backend.eintrag('einkauf', 'Brot');
    await ap.oeffnen(); await ap.ansicht('einkauf');
    const stand = page.locator('#v-einkauf .hz-stand span');
    await expect(stand).toHaveText('2 offen · 0 erledigt');
    await page.locator('#l-einkauf .haken').first().click();
    await expect(stand).toHaveText('1 offen · 1 erledigt');
  });
});

test('wer „Wald“ gewählt hatte, bekommt Aurora', async ({ ap, page }) => {
  await page.addInitScript(() => localStorage.setItem('ap_thema', 'wald'));
  await ap.oeffnen();
  await expect(page.locator('html')).toHaveAttribute('data-thema', 'aurora');
  expect(await page.evaluate(() => localStorage.getItem('ap_thema'))).toBe('aurora');
});
