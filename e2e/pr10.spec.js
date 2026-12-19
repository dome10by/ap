// PR 10: Chat versteht mehr. Die Live-Vorschau nutzt denselben Parser wie der Google-Teil (parser.js = google/Parser.gs),
// deshalb prüfen diese Tests den echten Parser im Browser. Feste Uhr: Mi 16.12.2026, 10:00.
const { test, expect } = require('./fixtures');

test.describe('Live-Vorschau beim Tippen', () => {
  test.beforeEach(async ({ page, ap }) => {
    await ap.oeffnen();
    test.skip(!(await page.locator('#vorschau').count()), 'Live-Vorschau gibt es in diesem Stand noch nicht');
  });

  const FAELLE = [
    ['Morgen 9 Uhr Zahnarzt', /Morgen · 09:00.*Zahnarzt/],
    ['Freitag 14-16 Uhr Meeting', /14:00–16:00.*Meeting/],
    ['nächste Woche Mittwoch 18 Uhr Elternabend', /Mi 23\.12\. · 18:00.*Elternabend/],
    ['Vom 23. bis 27.12. Urlaub', /23\.12\..*27\.12\..*ganztägig.*Urlaub/],
    ['in 20 Minuten Pizza aus dem Ofen', /Heute · 10:20.*Pizza aus dem Ofen/],
    ['Jeden Montag 19 Uhr Training', /Training.*wiederholt sich.*Mo 21\.12\. · 19:00/],
    ['Morgen 9 Uhr Zahnarzt, 1 Stunde vorher erinnern', /Morgen · 09:00.*Zahnarzt[\s\S]*1 Stunde vorher/],
    ['morgn 9 uhr Zahnarzt', /Morgen · 09:00.*Zahnarzt/],   // Tippfehler
    ['Milch auf die Einkaufsliste', /Einkaufsliste/],
    ['Milch und Nudeln einkaufen', /Einkaufsliste/],
    ['Morgen 9 Uhr Milch einkaufen', /Morgen · 09:00.*Milch einkaufen/],
    ['Zahnarzt auf 10 Uhr verschieben', /verschieben/i]
  ];
  for (const [eingabe, erwartet] of FAELLE) {
    test('„' + eingabe + '“', async ({ page }) => {
      await page.locator('#t').fill(eingabe);
      await expect(page.locator('#vorschau')).toHaveClass(/an/);
      await expect(page.locator('#vorschau')).toHaveText(erwartet);
    });
  }

  test('ohne Zeit (nur „Zahnarzt“) bleibt die Vorschau zu', async ({ page }) => {
    await page.locator('#t').fill('Zahnarzt');
    await page.waitForTimeout(200);
    await expect(page.locator('#vorschau')).not.toHaveClass(/an/);
  });

  test('„Gestern 9 Uhr Sport“ wird nicht zu „Morgen: Gestern Sport“', async ({ page }) => {
    await page.locator('#t').fill('Gestern 9 Uhr Sport');
    await page.waitForTimeout(200);
    const text = await page.locator('#vorschau').innerText();
    expect(text, 'Vergangenheit sollte erkannt werden, nicht als Titel landen').not.toMatch(/Gestern Sport/);
  });

  test('HTML im Titel wird in der Vorschau nicht ausgeführt', async ({ page }) => {
    await page.locator('#t').fill('Morgen 9 Uhr <img src=x onerror="window.__gehackt=1">');
    await expect(page.locator('#vorschau')).toHaveClass(/an/);
    await expect(page.locator('#vorschau img')).toHaveCount(0);
    expect(await page.evaluate(() => window.__gehackt)).toBeUndefined();
  });

  test('nach dem Senden verschwindet die Vorschau', async ({ page, ap }) => {
    await page.locator('#t').fill('Morgen 9 Uhr Zahnarzt');
    await expect(page.locator('#vorschau')).toHaveClass(/an/);
    await page.locator('#t').press('Enter');
    await expect(page.locator('#vorschau')).not.toHaveClass(/an/);
  });
});

test.describe('Antworten mit Rückfrage, Annahme und Warnung', () => {
  test.beforeEach(async ({ page, ap }) => {
    await ap.oeffnen();
    test.skip(!(await page.locator('#vorschau').count()), 'gibt es in diesem Stand noch nicht');
  });

  test('Rückfrage mit Vorschlägen: Antippen sendet den Vorschlag', async ({ page, ap, backend }) => {
    const alt = backend.antwort.bind(backend);
    backend.antwort = (d) => (d.aktion === 'nachricht' && d.text === 'Zahnarzt'
      ? { typ: 'text', text: 'Wann denn? Schreib zum Beispiel: „Morgen 9 Uhr Zahnarzt“', vorschlaege: ['Morgen 9 Uhr Zahnarzt', 'Freitag 15 Uhr Zahnarzt'], ergaenzen: 'Zahnarzt ' }
      : alt(d));
    await ap.schreiben('Zahnarzt');
    const blase = ap.letzteApBlase();
    await expect(blase).toContainText('Wann denn?');
    await expect(blase).not.toContainText('zum Beispiel');   // Beispiel steht jetzt als Knopf da
    await blase.getByRole('button', { name: 'Morgen 9 Uhr Zahnarzt' }).click();
    await expect.poll(() => backend.termine.map((t) => t.titel)).toEqual(['Zahnarzt']);
    await expect(blase.locator('.vorschlaege')).toHaveCount(0);   // Knöpfe weg nach dem Tippen
  });

  test('„✏️ ergänzen“ schreibt den Anfang ins Feld', async ({ page, ap, backend }) => {
    const alt = backend.antwort.bind(backend);
    backend.antwort = (d) => (d.aktion === 'nachricht' && d.text === 'Zahnarzt' ? { typ: 'text', text: 'Wann denn?', ergaenzen: 'Zahnarzt ' } : alt(d));
    await ap.schreiben('Zahnarzt');
    await ap.letzteApBlase().getByRole('button', { name: /✏️/ }).click();
    await expect(page.locator('#t')).toHaveValue('Zahnarzt ');
    await expect(page.locator('#t')).toBeFocused();
  });

  test('Annahme und Überschneidung stehen auf der Karte', async ({ page, ap, backend }) => {
    const alt = backend.antwort.bind(backend);
    backend.antwort = (d) => {
      const r = alt(d);
      if (d.aktion === 'nachricht' && r.typ === 'eingetragen') { r.annahme = '9 Uhr morgens angenommen'; r.warnung = 'Überschneidet sich mit „Mathe“'; }
      return r;
    };
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    const karte = ap.letzteApBlase().locator('.karte');
    await expect(karte.locator('.annahme')).toContainText('9 Uhr morgens');
    await expect(karte.locator('.warnung')).toContainText('Mathe');
  });

  test('häufige Einträge werden als Tipp angeboten', async ({ page, ap }) => {
    for (let i = 0; i < 2; i++) {
      await ap.schreiben('Morgen ' + (9 + i) + ' Uhr Gitarre');
      await expect(page.locator('#chat .karte').filter({ hasText: 'Gitarre' })).toHaveCount(i + 1);
    }
    await page.reload();
    await page.locator('#funktionen').click();
    const tipp = page.locator('#tipps button[data-oft]', { hasText: 'Gitarre' });
    await expect(tipp).toBeVisible();
    await tipp.click();
    await expect(page.locator('#t')).toHaveValue('Gitarre ');
  });
});
