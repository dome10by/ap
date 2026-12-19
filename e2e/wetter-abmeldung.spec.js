const { test, expect } = require('./fixtures');

for (const fall of ['Abmeldung', 'Kontowechsel', 'anderer Tab', 'aktives Konto']) {
  test('Späte Wetterantwort – ' + fall, async ({ page, ap }) => {
    await ap.oeffnen();
    const ergebnis = await page.evaluate(async (fall) => {
      // Wetter gezielt anhalten, bis sich die Anmeldung geändert hat.
      localStorage.removeItem('ap_wetter');
      const original = window.api;
      let antwort;
      window.api = daten => daten.aktion === 'wetter'
        ? new Promise(resolve => { antwort = resolve; })
        : original(daten);
      document.dispatchEvent(new Event('visibilitychange'));
      if (!antwort) throw new Error('Wetteranfrage fehlt');
      if (fall === 'Abmeldung') {
        K = '';
        localStorage.removeItem('ap_c_konto');
      } else if (fall === 'Kontowechsel') {
        K = 'neuesTestkonto';
        kontoPruefen();
      } else if (fall === 'anderer Tab') {
        localStorage.removeItem('ap_c_konto');
      }
      antwort({ typ: 'wetter', ort: 'Testort', tage: [{ datum: '2026-12-16', max: 8 }] });
      await Promise.resolve();
      window.api = original;
      return localStorage.getItem('ap_wetter');
    }, fall);
    if (fall === 'aktives Konto') expect(JSON.parse(ergebnis).ort).toBe('Testort');
    else expect(ergebnis).toBeNull();
  });
}

test('Beim Start wird der Wetterort eines früheren Kontos gelöscht', async ({ page, ap }) => {
  await page.addInitScript(() => localStorage.setItem('ap_wetter',
    JSON.stringify({ konto: 'altesKonto', ort: 'Alter Ort', zeit: Date.now() })));
  await ap.oeffnen();
  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem('ap_wetter') || 'null')?.ort)).not.toBe('Alter Ort');
});
