// Wettrennen: Antworten kommen in falscher Reihenfolge an (langsames Netz, schnelles Tippen).
// Die App darf dann nie alte Daten über neue malen.
const { test, expect, am } = require('./fixtures');
test.describe.configure({ timeout: 12000 });

test.describe('Überholte Antworten', () => {
  test('schnell im Monat blättern: am Ende stehen die Termine des gewählten Monats', async ({ page, ap, backend }) => {
    backend.termin('Dezember-Termin', am(2, 10));
    backend.termin('Januar-Termin', new Date(2027, 0, 13, 10));
    await ap.oeffnen();
    // Bekannter Fehler im alten Stand (main): die späte Dezember-Antwort malt das Raster neu, unter dem Titel „Januar“.
    // Behoben im Gesamtpaket (PR 7). Erkennungszeichen des Pakets: die 7-Tage-Ansicht. Nach dem Mergen diese Zeile löschen.
    test.fail((await page.locator('#kalWoche').count()) === 0, 'Bekannter Fehler in main, im Gesamtpaket behoben');
    await ap.ansicht('kal');
    await expect(page.locator('#raster .tag.heute')).toBeVisible();
    // Dezember antwortet langsam, Januar schnell
    backend.verzoegerung = (d) => (d.aktion === 'termine' && new Date(d.von).getMonth() === 10 ? 1500 : 50);
    await page.locator('#mNach').click();
    await page.locator('#mVor').click();     // zurück zu Dezember (langsam)
    await page.locator('#mNach').click();    // wieder Januar (schnell)
    await expect(page.locator('#mTitel')).toHaveText('Januar 2027');
    await page.waitForTimeout(2000);         // langsame Dezember-Antwort ist jetzt auch da
    await expect(page.locator('#mTitel')).toHaveText('Januar 2027');
    await page.locator('#raster .tag:not(.fremd)', { hasText: /^13$/ }).click();
    await expect(page.locator('#tagTermine')).toContainText('Januar-Termin');
    // Punkt am 13. Januar muss noch da sein (nicht von Dezember-Daten überschrieben)
    await expect(page.locator('#raster .tag:not(.fremd)', { hasText: /^13$/ }).locator('.pkt')).toHaveCount(1);
  });

  test('zwei Chat-Nachrichten kurz hintereinander landen in der richtigen Blase', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    backend.verzoegerung = (d) => (d.aktion === 'nachricht' && /Zahnarzt/.test(d.text) ? 1200 : 50);
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await ap.schreiben('Morgen 10 Uhr Friseur');
    const blasen = page.locator('#chat .zeile.ap .msg');
    await expect(blasen.filter({ hasText: 'Friseur' })).toHaveCount(1);
    await expect(blasen.filter({ hasText: 'Zahnarzt' })).toHaveCount(1, { timeout: 4000 });
    // Reihenfolge im Chat: erst die Zahnarzt-Antwort, dann Friseur (wie geschrieben)
    const texte = await blasen.allTextContents();
    const iZ = texte.findIndex((t) => t.includes('Zahnarzt')), iF = texte.findIndex((t) => t.includes('Friseur'));
    expect(iZ).toBeLessThan(iF);
  });

  test('Liste: schnell zwei Einträge abhaken, beide bleiben abgehakt', async ({ page, ap, backend }) => {
    backend.eintrag('todo', 'Eins'); backend.eintrag('todo', 'Zwei');
    await ap.oeffnen();
    await ap.ansicht('todo');
    await expect(page.locator('#l-todo .eintrag')).toHaveCount(2);
    let n = 0;
    backend.verzoegerung = (d) => (d.aktion === 'liste_ab' ? (n++ === 0 ? 1200 : 100) : 0);
    await page.locator('#l-todo .eintrag', { hasText: 'Eins' }).locator('.haken').click();
    await page.locator('#l-todo .eintrag', { hasText: 'Zwei' }).locator('.haken').click();
    await expect.poll(() => backend.listen.todo.filter((x) => x.erledigt).length, { timeout: 4000 }).toBe(2);
    await page.waitForTimeout(300);
    await expect(page.locator('#l-todo .eintrag.erledigt')).toHaveCount(2);
  });

  test('Termin im Blatt speichern und gleichzeitig Heute neu laden: neuer Name bleibt', async ({ page, ap, backend }) => {
    backend.termin('Altname', am(0, 15));
    await ap.oeffnen();
    await page.locator('#heuteKarten .hkarte').first().click();
    backend.verzoegerung = (d) => (d.aktion === 'termine' || d.aktion === 'start' ? 900 : 50);
    // ein Neuladen startet (alter Stand), dann wird gespeichert
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.locator('#blattTermin input').first().fill('Neuname');
    await page.locator('#blattTermin').getByRole('button', { name: 'Speichern' }).click();
    await page.waitForTimeout(2200);
    await expect(page.locator('#heuteKarten')).toContainText('Neuname');
    await expect(page.locator('#heuteKarten')).not.toContainText('Altname');
  });
});
