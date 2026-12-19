// Chat: eintragen, rückgängig, verschieben, Listen per Chat, Verlauf, Fehler
const { test, expect, am } = require('./fixtures');

test.describe('Chat', () => {
  test('„Morgen 9 Uhr Zahnarzt“ wird eingetragen und als Karte gezeigt', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await expect(page.locator('#chat .zeile.ich').last()).toContainText('Morgen 9 Uhr Zahnarzt');
    const blase = ap.letzteApBlase();
    await expect(blase.locator('.karte')).toContainText('Zahnarzt');
    await expect(blase.locator('.karte')).toContainText('09:00');
    expect(backend.termine).toHaveLength(1);
    expect(new Date(backend.termine[0].start).getTime()).toBe(am(1, 9).getTime());
    await expect(page.locator('#t')).toHaveValue('');
  });

  test('neuer Termin erscheint sofort in der Heute-Leiste', async ({ page, ap }) => {
    await ap.oeffnen();
    await ap.schreiben('Heute 15 Uhr Friseur');
    await expect(ap.letzteApBlase().locator('.karte')).toBeVisible();
    await expect(page.locator('#heuteKarten')).toContainText('Friseur');
  });

  test('„Doch nicht“ löscht den Termin wieder', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await expect(ap.letzteApBlase().locator('.karte')).toBeVisible();
    await page.getByRole('button', { name: /Doch nicht/ }).last().click();
    await expect(page.locator('#chat')).toContainText('ist wieder raus');
    expect(backend.termine).toHaveLength(0);
  });

  test('„+1 Std“ verschiebt den neuen Termin', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await expect(ap.letzteApBlase().locator('.karte')).toBeVisible();
    await page.getByRole('button', { name: '+1 Std' }).last().click();
    await expect.poll(() => backend.termine[0] && new Date(backend.termine[0].start).getHours()).toBe(10);
    await expect(ap.letzteApBlase().locator('.karte')).toContainText('10:00');
  });

  test('ganztägiger Eintrag: „+1 Tag“ statt „+1 Std“, bleibt ganztägig', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    await ap.schreiben('Übermorgen ganztägig Ausflug');
    const blase = ap.letzteApBlase();
    await expect(blase.locator('.karte')).toContainText('ganztägig');
    await expect(blase.getByRole('button', { name: '+1 Std' })).toHaveCount(0);
    await expect(blase.getByRole('button', { name: 'Morgen gleiche Zeit' })).toHaveCount(0);
    await blase.getByRole('button', { name: '+1 Tag' }).click();
    await expect.poll(() => backend.termine[0] && new Date(backend.termine[0].start).getDate()).toBe(19);   // Fr 18.12. → Sa 19.12.
    expect(backend.termine[0].ganz).toBe(true);
    expect(new Date(backend.termine[0].start).getHours()).toBe(0);
    expect(new Date(backend.termine[0].ende).getDate()).toBe(20);
    await expect(blase.locator('.karte')).toContainText('ganztägig');
  });

  test('Tipp „Was steht an?“ zeigt die nächsten Termine', async ({ page, ap, backend }) => {
    backend.termin('Elternabend', am(1, 18));
    backend.termin('Training', am(3, 17, 30));
    await ap.oeffnen();
    await page.locator('#funktionen').click();
    await page.locator('#tipps button[data-senden]').first().click();
    const blase = ap.letzteApBlase();
    await expect(blase).toContainText('Das steht an');
    await expect(blase).toContainText('Elternabend');
    await expect(blase).toContainText('Training');
  });

  test('Tipp-Knöpfe füllen das Eingabefeld vor', async ({ page, ap }) => {
    await ap.oeffnen();
    await page.locator('#funktionen').click();
    const knopf = page.locator('#tipps button[data-text]').first();
    const text = await knopf.getAttribute('data-text');   // kann je nach Tageszeit wechseln
    await knopf.click();
    await expect(page.locator('#t')).toHaveValue(text);
    await expect(page.locator('#t')).toBeFocused();
  });

  test('Einkauf per Chat landet auf der Liste und zählt im Reiter', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    await ap.schreiben('Milch und Eier auf die Einkaufsliste');
    await expect(ap.letzteApBlase()).toContainText('2 Sachen sind auf der Einkaufsliste');
    await expect(ap.letzteApBlase()).toContainText('Milch');
    expect(backend.listen.einkauf.map((x) => x.text)).toEqual(['Milch', 'Eier']);
    await expect(page.locator('#z-einkauf')).toHaveText('2');
  });

  test('wiederkehrender Termin bekommt keine Verschieben-Knöpfe', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    await ap.schreiben('Jeden Montag 19 Uhr Müll rausbringen');
    const blase = ap.letzteApBlase();
    await expect(blase.locator('.karte')).toContainText('Müll rausbringen');
    await expect(blase.getByRole('button', { name: '+1 Std' })).toHaveCount(0);
    await expect(blase.getByRole('button', { name: /Doch nicht/ })).toBeVisible();
    expect(backend.termine[0].serie).toBe(true);
  });

  test('Erinnerungs-Knopf schickt die gewählte Vorwarnzeit mit und springt zurück', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    await page.locator('#funktionen').click();
    const knopf = page.locator('#erinnKnopf');
    await knopf.click(); await knopf.click();   // Standard → Pünktlich → 10 Min
    await expect(knopf).toContainText('10 Min');
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await expect(ap.letzteApBlase().locator('.karte')).toBeVisible();
    const anfrage = backend.anfragen.find((a) => a.aktion === 'nachricht');
    expect(anfrage.vorher).toEqual([10]);
    await expect(knopf).toContainText('Standard');
  });

  test('Chatverlauf bleibt nach Neuladen erhalten', async ({ page, ap }) => {
    await ap.oeffnen();
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await expect(ap.letzteApBlase().locator('.karte')).toBeVisible();
    // Die Vorschau erscheint schon vor dem Speichern. Erst die bestätigte Karte gehört zum Verlauf.
    await expect(ap.letzteApBlase().getByRole('button', { name: /Doch nicht/ })).toBeVisible();
    await page.reload();
    await expect(page.locator('#chat .zeile.ich')).toContainText(['Morgen 9 Uhr Zahnarzt']);
    await expect(page.locator('#chat .karte').filter({ hasText: 'Zahnarzt' })).toBeVisible();
    // Aus dem Verlauf: kein „Doch nicht“ mehr (sonst würde man alte Termine versehentlich löschen)
    await expect(page.getByRole('button', { name: /Doch nicht/ })).toHaveCount(0);
  });

  test('leere Nachricht wird nicht gesendet', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    await ap.schreiben('   ');
    await page.waitForTimeout(200);
    expect(backend.aktionen()).not.toContain('nachricht');
  });

  test('während AP nachdenkt, erscheinen Tipp-Punkte', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    backend.verzoegerung = 800;
    await ap.schreiben('Hallo');
    await expect(page.locator('#chat .tippt')).toBeVisible();
    await expect(ap.letzteApBlase()).toContainText('Woran soll ich denken', { timeout: 5000 });
    await expect(page.locator('#chat .tippt')).toHaveCount(0);
  });

  test('Fehler im Google-Teil zeigt eine freundliche Meldung statt abzustürzen', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    backend.skriptFehler = true;
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await expect(ap.letzteApBlase()).toContainText(/schiefgelaufen|nicht geklappt/);
  });

  test('Google-Störung (HTTP 500): freundliche Meldung, kein Absturz', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    backend.kaputt = true;
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    // alter Stand: „nicht geklappt“, ab Warteschlange: „wartet / offline“ und später nochmal
    await expect(ap.letzteApBlase()).toContainText(/nicht geklappt|offline|Netz|später|nochmal/i);
  });

  test('ohne Internet zeigt der Chat eine freundliche Meldung', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    backend.offline = true;
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await expect(ap.letzteApBlase()).toContainText(/online|Internet|offline|nicht geklappt/i);
  });
});
