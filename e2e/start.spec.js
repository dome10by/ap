// Start und Einrichtung: Code eingeben, Begrüßung, falscher Code
const { test, expect, CODE, ADRESSE } = require('./fixtures');

test.describe('Einrichtung', () => {
  test('ohne gespeicherten Code erscheint die Einrichtung', async ({ page, ap }) => {
    await ap.oeffnen({ eingerichtet: false });
    await expect(page.locator('body')).toHaveClass(/ohne-code/);
    await expect(page.locator('#einrichten')).toBeVisible();
    await expect(page.locator('#codeFeld')).toBeVisible();
  });

  test('falscher Code wird abgelehnt', async ({ page, ap }) => {
    await ap.oeffnen({ eingerichtet: false });
    await page.locator('#codeFeld').fill(ADRESSE + '?k=FALSCHFALSCHFALSCHFALSCH123');
    await page.locator('#codeOk').click();
    await expect(page.locator('#einrHinweis')).toContainText('stimmt leider nicht');
    await expect(page.locator('body')).toHaveClass(/ohne-code/);
  });

  test('Unsinn im Feld gibt einen freundlichen Hinweis', async ({ page, ap }) => {
    await ap.oeffnen({ eingerichtet: false });
    await page.locator('#codeFeld').fill('hallo');
    await page.locator('#codeFeld').press('Enter');
    await expect(page.locator('#einrHinweis')).toContainText('AP-Link');
  });

  test('richtiger Link richtet AP ein und bleibt nach Neuladen gespeichert', async ({ page, ap, backend }) => {
    await ap.oeffnen({ eingerichtet: false });
    await page.locator('#codeFeld').fill(ADRESSE + '?k=' + CODE);
    await page.locator('#codeOk').click();
    await expect(page.locator('body')).not.toHaveClass(/ohne-code/);
    await expect(page.locator('#gruss')).toContainText('Testi');
    expect(backend.aktionen()).toContain('pruefen');
    expect(await page.evaluate(() => localStorage.getItem('ap_k'))).toBe(CODE);

    await page.reload();
    await expect(page.locator('body')).not.toHaveClass(/ohne-code/);
    await expect(page.locator('#chat')).toContainText('Schön, dass du da bist');
  });

  test('Adresse und Code nacheinander einfügen klappt auch', async ({ page, ap }) => {
    await ap.oeffnen({ eingerichtet: false });
    await page.locator('#codeFeld').fill(ADRESSE);
    await page.locator('#codeOk').click();
    await expect(page.locator('#einrHinweis')).toContainText('Adresse gemerkt');
    await page.locator('#codeFeld').fill(CODE);
    await page.locator('#codeOk').click();
    await expect(page.locator('body')).not.toHaveClass(/ohne-code/);
  });

  test('wenn der Server den Code ablehnt, zurück zur Einrichtung', async ({ page, ap }) => {
    await page.addInitScript(() => { localStorage.setItem('ap_u', 'https://script.google.com/macros/s/AKfycbTESTtestTESTtestTEST0123456789/exec'); localStorage.setItem('ap_k', 'ALTERCODEALTERCODEALTERCODE'); });
    await ap.oeffnen({ eingerichtet: false });
    await expect(page.locator('body')).toHaveClass(/ohne-code/);
  });
});

test.describe('Begrüßung', () => {
  test('begrüßt morgens mit Namen in einer Zeile', async ({ page, ap }) => {
    await ap.oeffnen({ zeit: '2026-12-16T08:00:00+01:00' });
    await expect(page.locator('#gruss')).toHaveText('Guten Morgen, Testi');
    await expect(page.locator('#unter')).toHaveCount(0);
  });

  test('ursprüngliches AP ohne gespeicherten Namen begrüßt Dominic', async ({ page, ap, backend }) => {
    backend.name = 'Dominic';
    await ap.oeffnen({ zeit: '2026-12-16T08:00:00+01:00' });
    await page.evaluate(() => { localStorage.removeItem('ap_name'); localStorage.removeItem('ap_u'); });
    await page.reload();
    await expect(page.locator('#gruss')).toHaveText('Guten Morgen, Dominic');
  });

  test('abends sagt AP Guten Abend', async ({ page, ap }) => {
    await ap.oeffnen({ zeit: '2026-12-16T19:30:00+01:00' });
    await expect(page.locator('#gruss')).toContainText('Guten Abend');
  });

  test('erster Start zeigt die Willkommensnachricht mit Beispielen', async ({ page, ap }) => {
    await ap.oeffnen();
    await expect(page.locator('#chat')).toContainText('Morgen 9 Uhr Zahnarzt');
  });
});
