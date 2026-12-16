// Spracheingabe im Chat: Mikrofon antippen, sprechen, AP trägt ein. Die Spracherkennung des Browsers wird hier nachgestellt.
const { test, expect, am } = require('./fixtures');

// Nachgebaute Web-Speech-API: der Test „spricht“ über window.__sag(...)
async function falscheErkennung(page, opt) {
  await page.addInitScript((o) => {
    if (o && o.ohne) { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; return; }
    function Erk() { window.__erk = this; this.gestartet = false; }
    Erk.prototype.start = function () { this.gestartet = true; const s = this; if (o && o.fehler) setTimeout(() => { s.onerror && s.onerror({ error: o.fehler }); s.onend && s.onend(); }, 20); };
    Erk.prototype.stop = function () { const s = this; setTimeout(() => s.onend && s.onend(), 10); };
    Erk.prototype.abort = Erk.prototype.stop;
    window.webkitSpeechRecognition = Erk; window.SpeechRecognition = undefined;
    // stuecke: Liste von [text, final]
    window.__sag = function (stuecke) {
      const r = stuecke.map(([t, f]) => { const x = [{ transcript: t }]; x.isFinal = !!f; return x; });
      window.__erk.onresult({ results: r, resultIndex: 0 });
    };
  }, opt || {});
}

test.describe('Spracheingabe', () => {
  test('„Morgen 15 Uhr Training“ sagen trägt den Termin nach kurzer Pause ein', async ({ page, ap, backend }) => {
    await falscheErkennung(page);
    await ap.oeffnen();
    await page.locator('#mikro').click();
    await expect(page.locator('#mikro')).toHaveClass(/hoert/);
    await expect(page.locator('#t')).toHaveAttribute('placeholder', 'Ich höre zu …');
    await page.evaluate(() => window.__sag([['morgen 15 Uhr', false]]));
    await expect(page.locator('#t')).toHaveValue('morgen 15 Uhr');
    await page.evaluate(() => window.__sag([['morgen 15:00 Uhr Training.', true]]));
    await expect(page.locator('#vorschau')).toContainText('15:00');   // Live-Vorschau schon beim Sprechen
    await expect(page.locator('#chat .zeile.ich').last()).toContainText('Morgen 15:00 Uhr Training', { timeout: 5000 });
    await expect(ap.letzteApBlase().locator('.karte')).toContainText('Training');
    expect(backend.termine).toHaveLength(1);
    expect(new Date(backend.termine[0].start).getTime()).toBe(am(1, 15).getTime());
    await expect(page.locator('#mikro')).not.toHaveClass(/hoert/);
    await expect(page.locator('#t')).toHaveValue('');
  });

  test('Safari-Wiederholungen werden nicht doppelt geschrieben', async ({ page, ap }) => {
    await falscheErkennung(page);
    await ap.oeffnen();
    const t = await page.evaluate(() => window.apSprache.zusammensetzen([[{ transcript: 'Morgen' }], [{ transcript: 'Morgen 15 Uhr' }], [{ transcript: 'Morgen 15 Uhr Training' }]]));
    expect(t).toBe('Morgen 15 Uhr Training');
    const t2 = await page.evaluate(() => window.apSprache.zusammensetzen([[{ transcript: 'Morgen 15 Uhr' }], [{ transcript: ' Training' }]]));
    expect(t2).toBe('Morgen 15 Uhr Training');
  });

  test('Senden-Knopf schickt sofort ab, ohne auf die Pause zu warten', async ({ page, ap, backend }) => {
    await falscheErkennung(page);
    await ap.oeffnen();
    await page.locator('#mikro').click();
    await page.evaluate(() => window.__sag([['Heute 18 Uhr Kino', false]]));
    await page.getByRole('button', { name: 'Senden' }).click();
    await expect(ap.letzteApBlase().locator('.karte')).toContainText('Kino');
    expect(backend.termine).toHaveLength(1);
  });

  test('ins Feld tippen bricht ab und lässt den Text zum Verbessern stehen', async ({ page, ap, backend }) => {
    await falscheErkennung(page);
    await ap.oeffnen();
    await page.locator('#mikro').click();
    await page.evaluate(() => window.__sag([['Morgen 15 Uhr Trainig', false]]));
    await page.locator('#t').click();
    await expect(page.locator('#mikro')).not.toHaveClass(/hoert/);
    await expect(page.locator('#t')).toHaveValue('Morgen 15 Uhr Trainig');
    await page.waitForTimeout(2000);
    expect(backend.termine).toHaveLength(0);
    await expect(page.locator('#chat .zeile.ich')).toHaveCount(0);
  });

  test('gesperrtes Mikrofon: Hinweis auf die Tastatur, danach direkt Tastatur', async ({ page, ap }) => {
    await falscheErkennung(page, { fehler: 'service-not-allowed' });
    await ap.oeffnen();
    await page.locator('#mikro').click();
    await expect(page.locator('#toast')).toContainText('Tastatur');
    await expect(page.locator('#mikro')).not.toHaveClass(/hoert/);
    await page.locator('#mikro').click();
    await expect(page.locator('#t')).toBeFocused();
    expect(await page.evaluate(() => window.apSprache.laeuft())).toBe(false);
  });

  test('ohne Spracherkennung im Browser: Feld wird aktiv, Hinweis auf Diktieren', async ({ page, ap }) => {
    await falscheErkennung(page, { ohne: true });
    await ap.oeffnen();
    await page.locator('#mikro').click();
    await expect(page.locator('#t')).toBeFocused();
    await expect(page.locator('#toast')).toContainText('🎙️');
  });

  test('nichts gesagt: kein leerer Eintrag', async ({ page, ap, backend }) => {
    await falscheErkennung(page, { fehler: 'no-speech' });
    await ap.oeffnen();
    await page.locator('#mikro').click();
    await expect(page.locator('#toast')).toContainText('nichts gehört');
    await expect(page.locator('#chat .zeile.ich')).toHaveCount(0);
    expect(backend.termine).toHaveLength(0);
  });
});
