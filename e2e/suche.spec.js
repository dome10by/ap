// Suche (Lupe oben rechts)
const { test, expect, am } = require('./fixtures');

test.describe('Suche', () => {
  test('findet Termine und öffnet sie', async ({ page, ap, backend }) => {
    backend.termin('Zahnarzt Kontrolle', am(5, 9));
    backend.termin('Training', am(2, 17));
    await ap.oeffnen();
    await page.locator('#sucheKnopf').click();
    await expect(page.locator('#blattSuche')).toHaveClass(/an/);
    await page.locator('#sucheFeld').fill('zahn');
    await page.locator('#sucheFeld').press('Enter');
    const ergebnis = page.locator('#sucheErgebnis');
    await expect(ergebnis).toContainText('Zahnarzt Kontrolle');
    await expect(ergebnis).not.toContainText('Training');
    await ergebnis.getByText('Zahnarzt Kontrolle').click();
    await expect(page.locator('#blattTermin')).toHaveClass(/an/);
    await expect(page.locator('#blattTermin h2')).toContainText('Zahnarzt Kontrolle');
  });

  test('nichts gefunden → freundlicher Hinweis', async ({ page, ap }) => {
    await ap.oeffnen();
    await page.locator('#sucheKnopf').click();
    await page.locator('#sucheFeld').fill('Einhorn');
    await page.locator('#sucheFeld').press('Enter');
    await expect(page.locator('#sucheErgebnis')).toContainText(/finde ich nichts|Nichts gefunden/i);
  });

  test('Fehler bei der Suche stürzt nicht ab', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    backend.kaputt = true;
    await page.locator('#sucheKnopf').click();
    await page.locator('#sucheFeld').fill('Zahnarzt');
    await page.locator('#sucheFeld').press('Enter');
    await expect(page.locator('#sucheErgebnis')).toContainText(/nicht geklappt|online/i);
  });
});
