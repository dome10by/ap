// Heute-Leiste über dem Chat
const { test, expect, am } = require('./fixtures');

test.describe('Heute-Leiste', () => {
  test('zeigt die heutigen Termine mit Uhrzeit und Anzahl', async ({ page, ap, backend }) => {
    backend.termin('Mathe-Klausur', am(0, 11));
    backend.termin('Fußball', am(0, 17, 30));
    backend.termin('Morgen-Termin', am(1, 9));
    await ap.oeffnen();
    const karten = page.locator('#heuteKarten .hkarte');
    await expect(karten).toHaveCount(2);
    await expect(karten.nth(0)).toContainText('11:00');
    await expect(karten.nth(0)).toContainText('Mathe-Klausur');
    await expect(karten.nth(1)).toContainText('Fußball');
    await expect(page.locator('#heuteTitel')).toContainText('2 Termine');
  });

  test('vergangene Termine werden blasser dargestellt', async ({ page, ap, backend }) => {
    backend.termin('Frühstück', am(0, 7));
    backend.termin('Mittag', am(0, 13));
    await ap.oeffnen();
    await expect(page.locator('#heuteKarten .hkarte').filter({ hasText: 'Frühstück' })).toHaveClass(/vorbei/);
    await expect(page.locator('#heuteKarten .hkarte').filter({ hasText: 'Mittag' })).not.toHaveClass(/vorbei/);
  });

  test('ganztägige Termine heißen „Ganztägig“', async ({ page, ap, backend }) => {
    backend.termin('Ferienbeginn', am(0, 0), { ganz: true, ende: am(1, 0).toISOString(), vonAP: false });
    await ap.oeffnen();
    await expect(page.locator('#heuteKarten .hkarte')).toContainText('Ganztägig');
  });

  test('heute frei → zeigt morgen', async ({ page, ap, backend }) => {
    backend.termin('Zahnarzt', am(1, 9));
    await ap.oeffnen();
    await expect(page.locator('#heuteTitel')).toContainText('Morgen');
    await expect(page.locator('#heuteKarten')).toContainText('Zahnarzt');
  });

  test('ganz frei → freundlicher Hinweis', async ({ page, ap }) => {
    await ap.oeffnen();
    await expect(page.locator('#heuteKarten')).toContainText(/nichts eingetragen|frei/i);
  });

  test('Tippen auf eine Karte öffnet das Termin-Blatt', async ({ page, ap, backend }) => {
    backend.termin('Mathe-Klausur', am(0, 11));
    await ap.oeffnen();
    await page.locator('#heuteKarten .hkarte').first().click();
    await expect(page.locator('#blattTermin')).toHaveClass(/an/);
    await expect(page.locator('#blattTermin h2')).toContainText('Mathe-Klausur');
  });

  test('„Kalender ›“ wechselt zur Kalender-Ansicht', async ({ page, ap }) => {
    await ap.oeffnen();
    await page.locator('#zumKalender').click();
    await expect(page.locator('#v-kal')).toBeVisible();
  });
});
