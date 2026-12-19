// Gewohnheiten, Fokus-Timer und Wochenrückblick (ziele.js + google/Ziele.gs)
const { test, expect, am } = require('./fixtures');

const tag = (n) => { const d = am(n, 12); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

test.describe('Gewohnheiten', () => {
  test('anlegen, abhaken, landet im Google-Teil', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    await page.locator('#funktionen').click();
    await page.locator('#zielNeuTipp').click();
    await page.locator('#blattZiele input').fill('Sport');
    await page.locator('#blattZiele .knopf', { hasText: 'Anlegen' }).click();
    await expect(page.locator('#blattZiele h2')).toHaveText('Gewohnheiten');
    await page.locator('#schleier').click({ position: { x: 20, y: 20 } });
    const chip = page.locator('#ziele .zchip', { hasText: 'Sport' });
    await expect(chip).toBeVisible();
    await expect(page.locator('#ziele .abschnitt')).toContainText('0/1');
    await chip.click();
    await expect(chip).toHaveClass(/fertig/);
    await expect(page.locator('#ziele .abschnitt')).toContainText('1/1');
    await expect.poll(() => backend.ziele.length).toBe(1);
    await expect.poll(() => backend.ziele[0].erledigt).toEqual([tag(0)]);
    await expect(page.locator('#toast')).toContainText('Erster Haken');
  });

  test('Serie aus dem Google-Teil (anderes Gerät), dritter Tag feiert', async ({ page, ap, backend }) => {
    backend.ziele = [{ id: 'g_lern01', name: 'Lernen', icon: '📚', tage: [], erledigt: [tag(-2), tag(-1)], am: am(-5, 9).getTime(), geaendert: am(-1, 9).getTime() }];
    await ap.oeffnen();
    const chip = page.locator('#ziele .zchip', { hasText: 'Lernen' });
    await expect(chip.locator('.serie')).toHaveText('2');
    await chip.click();
    await expect(chip.locator('.serie')).toHaveText('3');
    await expect(page.locator('#toast')).toContainText(/3 Tage am Stück|Erfolg/);
  });

  test('nur an bestimmten Tagen: heute frei, Serie zählt nur fällige Tage', async ({ page, ap, backend }) => {
    // 16.12.2026 ist ein Mittwoch. Training Mo + Fr: Fr 11. und Mo 14. geschafft → Serie 2, heute frei
    backend.ziele = [{ id: 'g_train1', name: 'Training', icon: '🏃', tage: [1, 5], erledigt: [tag(-5), tag(-2)], am: am(-10, 9).getTime(), geaendert: 1 }];
    await ap.oeffnen();
    const chip = page.locator('#ziele .zchip', { hasText: 'Training' });
    await expect(chip).toHaveClass(/frei/);
    await expect(chip.locator('.serie')).toHaveText('2');
  });

  test('Blatt: Tag nachtragen, Erfolge, ändern und löschen', async ({ page, ap, backend }) => {
    backend.ziele = [{ id: 'g_wass01', name: 'Wasser', icon: '💧', tage: [], erledigt: [], am: am(-3, 9).getTime(), geaendert: 1 }];
    await ap.oeffnen();
    await expect(page.locator('#ziele .zchip', { hasText: 'Wasser' })).toBeVisible();
    await page.locator('#ziele .abschnitt button', { hasText: 'Alle' }).click();
    const punkte = page.locator('#blattZiele .punkte button');
    await expect(punkte).toHaveCount(7);
    await punkte.nth(5).click();   // gestern
    await expect(page.locator('#blattZiele .punkte button').nth(5)).toHaveClass(/ja/);
    await expect.poll(() => (backend.ziele[0] || {}).erledigt).toEqual([tag(-1)]);
    await expect(page.locator('#blattZiele .erfolge div.an')).toHaveCount(1);
    await page.locator('#blattZiele .bearb').click();
    await page.locator('#blattZiele input').fill('2 Liter trinken');
    await page.locator('#blattZiele .knopf', { hasText: 'Speichern' }).click();
    await expect(page.locator('#blattZiele')).toContainText('2 Liter trinken');
    await page.locator('#blattZiele .bearb').click();
    await page.locator('#blattZiele .knopf.rot').click();
    await expect(page.locator('#ziele .zchip:not(.neu)')).toHaveCount(0);
    await expect.poll(() => backend.ziele.filter((z) => !z.weg).length).toBe(0);
  });

  test('alter Google-Teil ohne Ziele: bleibt im Gerät, keine Fehler', async ({ page, ap, backend }) => {
    backend.ziele = null;
    await ap.oeffnen();
    await page.locator('#funktionen').click();
    await page.locator('#zielNeuTipp').click();
    await page.locator('#blattZiele .wahl .pille', { hasText: 'Lesen' }).click();
    await page.locator('#blattZiele .knopf', { hasText: 'Anlegen' }).click();
    await page.locator('#schleier').click({ position: { x: 20, y: 20 } });
    await page.locator('#ziele .zchip', { hasText: 'Lesen' }).click();
    await page.reload();
    await expect(page.locator('#ziele .zchip', { hasText: 'Lesen' })).toHaveClass(/fertig/);
  });
});

test.describe('Fokus-Timer', () => {
  test('Lernblock läuft ab und landet im Kalender, Gewohnheit wird abgehakt', async ({ page, ap, backend }) => {
    backend.ziele = [{ id: 'g_lern01', name: 'Lernen', icon: '📚', tage: [], erledigt: [], am: 1, geaendert: 1 }];
    await ap.oeffnen();
    await expect(page.locator('#ziele .zchip', { hasText: 'Lernen' })).toBeVisible();
    await page.locator('#ziele .abschnitt button', { hasText: 'Fokus' }).click();
    await page.locator('#blattZiele input[aria-label="Thema"]').fill('Mathe');
    await page.locator('#blattZiele .wahl .pille', { hasText: '15 Min' }).first().click();
    await page.locator('#blattZiele .wahl .pille', { hasText: /^1$/ }).click();
    await page.locator('#blattZiele .wahl .pille', { hasText: 'Lernen' }).click();
    await page.locator('#blattZiele .knopf', { hasText: 'Los geht' }).click();
    await expect(page.locator('.fuhr .zeit')).toHaveText(/1[45]:\d\d/);
    await expect(page.locator('header .kopfknopf.fokus')).toBeVisible();
    await page.clock.fastForward(15 * 60 * 1000 + 2000); await page.clock.runFor(1000);
    await expect.poll(() => backend.termine.filter((t) => t.titel === '🎯 Mathe').length).toBe(1);
    const t = backend.termine.find((x) => x.titel === '🎯 Mathe');
    expect((new Date(t.ende) - new Date(t.start)) / 60000).toBe(15);
    await expect(page.locator('header .kopfknopf.fokus')).toHaveCount(0);
    await expect(page.locator('#ziele .zchip', { hasText: 'Lernen' })).toHaveClass(/fertig/);
  });

  test('überlebt Neuladen, Pause hält die Zeit an, Stopp nach 5 Min trägt ein', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    await page.locator('#funktionen').click();
    await page.locator('#fokusTipp').click();
    await page.locator('#blattZiele input[aria-label="Thema"]').fill('Vokabeln');
    await page.locator('#blattZiele .wahl .pille', { hasText: '25 Min' }).click();
    await page.locator('#blattZiele .knopf', { hasText: 'Los geht' }).click();
    await page.clock.fastForward(6 * 60 * 1000);
    await page.reload();
    await expect(page.locator('#ziele .zkarte.laeuft')).toContainText(/1[89]:\d\d/);
    await page.locator('#ziele .zkarte.laeuft').click();
    await page.locator('.fknoepfe [data-f="pause"]').click();
    const vorher = await page.locator('.fuhr .zeit').textContent();
    await page.clock.fastForward(3 * 60 * 1000); await page.clock.runFor(500);
    await expect(page.locator('.fuhr .zeit')).toHaveText(vorher);
    await page.locator('.fknoepfe button[aria-label="Stoppen"]').click();
    await expect(page.locator('#toast')).toContainText('Fokus gespeichert');
    await expect.poll(() => backend.termine.filter((t) => t.titel === '🎯 Vokabeln').length).toBe(1);
  });
});

test.describe('Wochenrückblick', () => {
  test('Sonntagabend: Karte erscheint, zeigt Woche und nächste Woche', async ({ page, ap, backend }) => {
    // So, 20.12.2026, 18:00
    backend.termin('Zahnarzt', am(-1, 9));          // Di 15.12. – wahrgenommen
    backend.termin('🎯 Mathe', am(1, 15), { ende: am(1, 15, 50).toISOString() });   // Do 17.12. – 50 Min Fokus
    backend.termin('Kino', am(6, 20));              // Di 22.12. – nächste Woche
    backend.listen.todo = [{ id: 't1', text: 'Steuer', erledigt: true, erledigtAm: am(2, 10).getTime() }];
    backend.ziele = [{ id: 'g_sport1', name: 'Sport', icon: '🏃', tage: [], erledigt: [tag(-2), tag(0), tag(1), tag(2), tag(3)], am: am(-10, 9).getTime(), geaendert: 1 }];
    await ap.oeffnen({ zeit: '2026-12-20T18:00:00+01:00' });
    await expect(page.locator('#ziele .zchip', { hasText: 'Sport' })).toBeVisible();
    const karte = page.locator('#ziele .zkarte.glanz');
    await expect(karte).toContainText('Wochenrückblick');
    await page.locator('nav button[data-v="todo"]').click();
    await page.locator('nav button[data-v="chat"]').click();
    await karte.click();
    const blatt = page.locator('#blattZiele');
    await expect(blatt.locator('h2')).toHaveText('Dein Wochenrückblick');
    await expect(blatt).toContainText('14.–20. Dezember');
    await expect(blatt.locator('.zahlen')).toContainText('50 Min');
    await expect(blatt.locator('.zahlen')).toContainText('1 ✓');
    await expect(blatt).toContainText('5/7');
    await expect(blatt).toContainText('Kino');
    await page.locator('#schleier').click({ position: { x: 20, y: 20 } });
    await expect(page.locator('#ziele .zkarte.glanz')).toHaveCount(0);
  });

  test('unter der Woche keine Karte', async ({ page, ap }) => {
    await ap.oeffnen();
    await expect(page.locator('#ziele')).toBeAttached();
    await expect(page.locator('#ziele')).toBeHidden();
    await expect(page.locator('#ziele .zkarte.glanz')).toHaveCount(0);
  });
});
