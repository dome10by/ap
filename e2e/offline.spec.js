// Offline: Die App startet auch ohne Netz (Service Worker), Fehler sind freundlich.
const { test, expect } = require('./fixtures');

test.describe('Offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('nach dem ersten Besuch startet AP auch ohne Internet', async ({ page, context, ap, backend }) => {
    await ap.oeffnen();
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await expect(ap.letzteApBlase().locator('.karte')).toBeVisible();
    // warten, bis der Service Worker die Seite kontrolliert
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    await context.setOffline(true);
    backend.offline = true;
    await page.reload();
    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('nav')).toBeVisible();
    // Chatverlauf ist lokal gespeichert und erscheint auch offline
    await expect(page.locator('#chat')).toContainText('Morgen 9 Uhr Zahnarzt');
    await expect(page.locator('body')).not.toHaveClass(/ohne-code/);
    await context.setOffline(false);
  });

  test('Service Worker speichert keine Google-Antworten', async ({ page, ap }) => {
    await ap.oeffnen();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await expect(ap.letzteApBlase().locator('.karte')).toBeVisible();
    const urls = await page.evaluate(async () => {
      const alle = [];
      for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) alle.push(r.url);
      return alle;
    });
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((u) => /script\.google/.test(u))).toEqual([]);
  });

  test('wenn das Netz zurückkommt, klappt Senden wieder', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    backend.offline = true;
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await expect(ap.letzteApBlase()).toContainText(/online|nicht geklappt|offline/i);
    backend.offline = false;
    await ap.schreiben('Morgen 10 Uhr Friseur');
    await expect(page.locator('#chat .karte').filter({ hasText: 'Friseur' })).toBeVisible();
  });
});
