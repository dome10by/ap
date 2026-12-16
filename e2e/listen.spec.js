// Einkaufsliste und To-dos: hinzufügen, abhaken, wischen, aufräumen
const { test, expect } = require('./fixtures');

async function wischen(page, element, dx) {
  // Liste kann zwischendurch neu gezeichnet werden → Position erst holen, wenn sie stabil da ist
  let box = null;
  await expect.poll(async () => (box = await element.boundingBox().catch(() => null)) && box.width > 0).toBe(true);
  const y = box.y + box.height / 2, x = box.x + box.width / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + (dx * i) / 10, y);
  await page.mouse.up();
}

for (const [name, titel] of [['einkauf', 'Einkauf'], ['todo', 'To-dos']]) {
  test.describe('Liste ' + titel, () => {
    test('leere Liste zeigt einen Hinweis', async ({ page, ap }) => {
      await ap.oeffnen();
      await ap.ansicht(name);
      await expect(page.locator('#l-' + name)).toContainText(/leer|Keine|erledigt/i);   // Wortlaut/Design darf sich ändern
      await expect(page.locator('#l-' + name + ' .eintrag')).toHaveCount(0);
    });

    test('Eintrag hinzufügen, Feld wird geleert, Zähler steigt', async ({ page, ap, backend }) => {
      await ap.oeffnen();
      await ap.ansicht(name);
      const feld = page.locator('form[data-liste="' + name + '"] input');
      await feld.fill('Brot, Käse');
      await feld.press('Enter');
      await expect(page.locator('#l-' + name + ' .eintrag')).toHaveCount(2);
      await expect(feld).toHaveValue('');
      await expect(page.locator('#z-' + name)).toHaveText('2');
      expect(backend.listen[name].map((x) => x.text)).toEqual(['Brot', 'Käse']);
    });

    test('Haken setzt erledigt, erledigte rutschen nach unten', async ({ page, ap, backend }) => {
      backend.eintrag(name, 'Erstes'); backend.eintrag(name, 'Zweites');
      await ap.oeffnen();
      await ap.ansicht(name);
      await page.locator('#l-' + name + ' .eintrag', { hasText: 'Erstes' }).locator('.haken').click();
      await expect(page.locator('#l-' + name + ' .eintrag').last()).toContainText('Erstes');
      await expect(page.locator('#l-' + name + ' .eintrag').last()).toHaveClass(/erledigt/);
      await expect(page.locator('#z-' + name)).toHaveText('1');
      expect(backend.listen[name][0].erledigt).toBe(true);
    });

    test('nach links wischen löscht', async ({ page, ap, backend }) => {
      backend.eintrag(name, 'Weg damit'); backend.eintrag(name, 'Bleibt');
      await ap.oeffnen();
      await ap.ansicht(name);
      await wischen(page, page.locator('#l-' + name + ' .eintrag', { hasText: 'Weg damit' }).locator('.vorne'), -200);
      await expect(page.locator('#l-' + name + ' .eintrag')).toHaveCount(1);
      expect(backend.listen[name].map((x) => x.text)).toEqual(['Bleibt']);
    });

    test('nach rechts wischen hakt ab', async ({ page, ap, backend }) => {
      backend.eintrag(name, 'Abhaken');
      await ap.oeffnen();
      await ap.ansicht(name);
      await wischen(page, page.locator('#l-' + name + ' .eintrag .vorne').first(), 200);
      await expect.poll(() => backend.listen[name][0].erledigt).toBe(true);
    });

    test('kurzes Wischen macht nichts', async ({ page, ap, backend }) => {
      backend.eintrag(name, 'Bleibt');
      await ap.oeffnen();
      await ap.ansicht(name);
      await wischen(page, page.locator('#l-' + name + ' .eintrag .vorne').first(), -40);
      await page.waitForTimeout(300);
      expect(backend.listen[name]).toHaveLength(1);
      expect(backend.aktionen()).not.toContain('liste_weg');
    });

    test('„Erledigte weg“ räumt auf', async ({ page, ap, backend }) => {
      backend.eintrag(name, 'Fertig', true); backend.eintrag(name, 'Offen');
      await ap.oeffnen();
      await ap.ansicht(name);
      await page.locator('[data-aufraeumen="' + name + '"]').click();
      await expect(page.locator('#l-' + name + ' .eintrag')).toHaveCount(1);
      await expect(page.locator('#l-' + name)).toContainText('Offen');
    });
  });
}

test('Fehler beim Speichern: Liste wird neu geladen und Hinweis erscheint', async ({ page, ap, backend }) => {
  backend.eintrag('einkauf', 'Milch');
  await ap.oeffnen();
  await ap.ansicht('einkauf');
  await expect(page.locator('#l-einkauf .eintrag')).toHaveCount(1);
  backend.skriptFehler = true;
  const feld = page.locator('form[data-liste="einkauf"] input');
  await feld.fill('Butter');
  await feld.press('Enter');
  await expect(page.locator('#toast')).toContainText(/nicht geklappt|schiefgelaufen|offline|später/i);
  backend.skriptFehler = false;
  // Liste zeigt danach wieder den echten Stand (nur Milch)
  await expect(page.locator('#l-einkauf .eintrag')).toHaveCount(1);
});
