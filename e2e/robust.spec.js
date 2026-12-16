// Robustheit: Sicherheit (kein HTML aus fremden Daten), Layout auf Handy und PC, kaputte Daten
const { test, expect, am } = require('./fixtures');

const BOESE = '<img src=x onerror="window.__gehackt=1">Party';

test.describe('Sicherheit', () => {
  test('Termintitel mit HTML werden als Text gezeigt, nicht ausgeführt', async ({ page, ap, backend }) => {
    backend.termin(BOESE, am(0, 15));
    backend.eintrag('einkauf', BOESE);
    await ap.oeffnen();
    await expect(page.locator('#heuteKarten')).toContainText('<img');
    await ap.ansicht('einkauf');
    await expect(page.locator('#l-einkauf')).toContainText('<img');
    await ap.ansicht('kal');
    await page.locator('#sucheKnopf').click();
    await page.locator('#sucheFeld').fill('Party');
    await page.locator('#sucheFeld').press('Enter');
    await expect(page.locator('#sucheErgebnis')).toContainText('<img');
    expect(await page.evaluate(() => window.__gehackt)).toBeUndefined();
    await expect(page.locator('main img[src="x"], #blattSuche img[src="x"]')).toHaveCount(0);
  });

  test('Chat-Eingabe mit HTML wird als Text gezeigt', async ({ page, ap }) => {
    await ap.oeffnen();
    await ap.schreiben(BOESE);
    await expect(page.locator('#chat .zeile.ich').last()).toContainText('<img');
    expect(await page.evaluate(() => window.__gehackt)).toBeUndefined();
  });

  test('Geheimcode landet nicht in der Adresszeile', async ({ page, ap }) => {
    await ap.oeffnen();
    expect(page.url()).not.toContain('k=');
  });
});

test.describe('Layout', () => {
  test('keine seitliche Scrollleiste und Leiste unten sichtbar', async ({ page, ap, backend }) => {
    backend.termin('Ein sehr sehr sehr langer Termin-Name, der hoffentlich nichts kaputt macht', am(0, 15));
    for (let i = 0; i < 25; i++) backend.eintrag('einkauf', 'Artikel Nummer ' + i);
    await ap.oeffnen();
    for (const v of ['chat', 'kal', 'einkauf', 'todo']) {
      await ap.ansicht(v);
      await expect(page.locator('#v-' + v)).toBeVisible();
      // Übergangs-Animationen (z. B. Hereinschieben) dürfen kurz breiter sein – gemessen wird danach
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
      const breite = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(breite[0], 'Ansicht ' + v + ' ist breiter als der Bildschirm').toBeLessThanOrEqual(breite[1]);
      await expect(page.locator('nav')).toBeInViewport();
    }
  });

  test('aktiver Reiter ist markiert', async ({ page, ap }) => {
    await ap.oeffnen();
    await ap.ansicht('todo');
    await expect(page.locator('nav button[data-v="todo"]')).toHaveClass(/an/);
    await expect(page.locator('nav button[data-v="chat"]')).not.toHaveClass(/an/);
  });
});

test.describe('Kaputte Daten', () => {
  test('beschädigter Chatverlauf im Speicher lässt die App trotzdem starten', async ({ page, ap }) => {
    await page.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('ap_verlauf', '{kaputt'); } });
    await ap.oeffnen();
    await expect(page.locator('#chat')).toContainText('Schön, dass du da bist');
  });

  test('unerwartete Antwort vom Server bringt die Heute-Leiste nicht zum Absturz', async ({ page, ap, context }) => {
    await context.route(/script\.google/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html>Google Anmeldung</html>' }));
    await ap.oeffnen();
    await expect(page.locator('header')).toBeVisible();
    await ap.schreiben('Hallo');
    await expect(ap.letzteApBlase()).toContainText(/nicht geklappt|online/i);
  });
});

test.describe('Zurück in die App', () => {
  test('beim Zurückkehren werden die Termine neu geladen', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    await expect(page.locator('#heuteKarten')).toContainText(/nichts eingetragen|frei/i);
    backend.termin('Neu vom PC', am(0, 15));
    // AP holt beim Zurückkehren höchstens alle 15 s neu – für den Test die Sperre zurücksetzen
    await page.evaluate(() => { window.zuletztGeholt = 0; document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#heuteKarten')).toContainText('Neu vom PC');
  });
});
