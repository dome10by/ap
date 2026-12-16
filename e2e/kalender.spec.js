// Kalender und Termin-Blatt: Monat, Tage, bearbeiten, löschen
const { test, expect, am } = require('./fixtures');

test.describe('Kalender', () => {
  test('zeigt den aktuellen Monat und markiert heute', async ({ page, ap }) => {
    await ap.oeffnen();
    await ap.ansicht('kal');
    await expect(page.locator('#mTitel')).toHaveText('Dezember 2026');
    await expect(page.locator('#raster .tag.heute')).toHaveText('16');
  });

  test('Tage mit Terminen haben einen Punkt, Tippen zeigt die Termine', async ({ page, ap, backend }) => {
    backend.termin('Weihnachtsfeier', am(2, 18));
    await ap.oeffnen();
    await ap.ansicht('kal');
    const tag18 = page.locator('#raster .tag:not(.fremd)', { hasText: /^18$/ });
    await expect(tag18.locator('.pkt')).toHaveCount(1);
    await tag18.click();
    await expect(page.locator('#tagTermine')).toContainText('Weihnachtsfeier');
    await expect(page.locator('#tagTermine')).toContainText('18:00');
  });

  test('leerer Tag zeigt „Nichts eingetragen“', async ({ page, ap }) => {
    await ap.oeffnen();
    await ap.ansicht('kal');
    await expect(page.locator('#tagTermine')).toContainText('Nichts eingetragen');
  });

  test('Vor- und Zurückblättern wechselt den Monat', async ({ page, ap, backend }) => {
    backend.termin('Silvester-Party', new Date(2027, 0, 1, 0, 30));
    await ap.oeffnen();
    await ap.ansicht('kal');
    await page.locator('#mNach').click();
    await expect(page.locator('#mTitel')).toHaveText('Januar 2027');
    await page.locator('#mVor').click();
    await page.locator('#mVor').click();
    await expect(page.locator('#mTitel')).toHaveText('November 2026');
  });

  test('Termin umbenennen und speichern', async ({ page, ap, backend }) => {
    backend.termin('Zahnrzt', am(2, 9));
    await ap.oeffnen();
    await ap.ansicht('kal');
    await page.locator('#raster .tag:not(.fremd)', { hasText: /^18$/ }).click();
    await page.locator('#tagTermine').getByText('Zahnrzt').click();
    const blatt = page.locator('#blattTermin');
    await expect(blatt).toHaveClass(/an/);
    await blatt.locator('input').first().fill('Zahnarzt');
    await blatt.getByRole('button', { name: 'Speichern' }).click();
    await expect(blatt).not.toHaveClass(/an/);
    expect(backend.termine[0].titel).toBe('Zahnarzt');
    await expect(page.locator('#tagTermine')).toContainText('Zahnarzt');
  });

  test('„+1 Tag“ im Blatt verschiebt den Termin', async ({ page, ap, backend }) => {
    backend.termin('Training', am(2, 17));
    await ap.oeffnen();
    await ap.ansicht('kal');
    await page.locator('#raster .tag:not(.fremd)', { hasText: /^18$/ }).click();
    await page.locator('#tagTermine').getByText('Training').click();
    const blatt = page.locator('#blattTermin');
    await blatt.getByRole('button', { name: '+1 Tag' }).click();
    await blatt.getByRole('button', { name: 'Speichern' }).click();
    await expect.poll(() => new Date(backend.termine[0].start).getDate()).toBe(19);
  });

  test('Erinnerungen im Blatt ändern wird gespeichert', async ({ page, ap, backend }) => {
    backend.termin('Training', am(0, 17), { vorher: [0, 30] });
    await ap.oeffnen();
    await page.locator('#heuteKarten .hkarte').first().click();
    const blatt = page.locator('#blattTermin');
    await blatt.getByRole('button', { name: '30 Min', exact: true }).click();   // aus
    await blatt.getByRole('button', { name: '1 Tag', exact: true }).click();    // an
    await blatt.getByRole('button', { name: 'Speichern' }).click();
    await expect.poll(() => backend.termine[0].vorher.slice().sort((a, b) => a - b)).toEqual([0, 1440]);
  });

  test('Termin von AP löschen', async ({ page, ap, backend }) => {
    backend.termin('Zahnarzt', am(0, 15));
    await ap.oeffnen();
    await page.locator('#heuteKarten .hkarte').first().click();
    await page.locator('#blattTermin').getByRole('button', { name: 'Löschen' }).click();
    await expect(page.locator('#toast')).toContainText('wieder raus');
    expect(backend.termine).toHaveLength(0);
    await expect(page.locator('#heuteKarten')).not.toContainText('Zahnarzt');
  });

  test('selbst eingetragene Termine kann AP nicht löschen', async ({ page, ap, backend }) => {
    backend.termin('Geburtstag Oma', am(0, 15), { vonAP: false });
    await ap.oeffnen();
    await page.locator('#heuteKarten .hkarte').first().click();
    const blatt = page.locator('#blattTermin');
    await expect(blatt.getByRole('button', { name: 'Löschen' })).toHaveCount(0);
    await expect(blatt).toContainText('selbst eingetragen');
  });

  test('Serie: „Nur diesen Tag“ und „Alle Wiederholungen“ löschen', async ({ page, ap, backend }) => {
    backend.termin('Müll', am(0, 19), { serie: true });
    await ap.oeffnen();
    await page.locator('#heuteKarten .hkarte').first().click();
    const blatt = page.locator('#blattTermin');
    await expect(blatt.getByRole('button', { name: /Nur diesen Tag/ })).toBeVisible();
    await blatt.getByRole('button', { name: /Alle Wiederholungen/ }).click();
    await expect.poll(() => backend.anfragen.filter((a) => a.aktion === 'loeschen').map((a) => a.serie)).toEqual([true]);
  });

  test('Tippen auf den Schleier schließt das Blatt', async ({ page, ap, backend }) => {
    backend.termin('Zahnarzt', am(0, 15));
    await ap.oeffnen();
    await page.locator('#heuteKarten .hkarte').first().click();
    await expect(page.locator('#blattTermin')).toHaveClass(/an/);
    await page.locator('#schleier').click({ position: { x: 10, y: 10 } });
    await expect(page.locator('#blattTermin')).not.toHaveClass(/an/);
  });
});
