// Funktionen aus PR 5: Termin-Formular, eigene Listen, Eintrag bearbeiten, Wetter, Überblick „Deine Woche“.
// Jeder Block überspringt sich selbst, wenn es die Funktion im Stand noch nicht gibt.
const { test, expect, am } = require('./fixtures');

test.describe('Termin-Formular', () => {
  test.beforeEach(async ({ page, ap }) => {
    await ap.oeffnen();
    test.skip(!(await page.evaluate(() => typeof window.apNeuerTermin === 'function')), 'Termin-Formular gibt es in diesem Stand noch nicht');
  });

  async function formular(page) {
    await page.locator('#funktionen').click();
    await page.locator('#neuTerminTipp').click();
    const b = page.locator('#blattNeu');
    await expect(b).toHaveClass(/an/);
    return b;
  }

  test('„＋ Termin“ öffnet das Formular, Eintragen legt den Termin an', async ({ page, ap, backend }) => {
    const b = await formular(page);
    await b.locator('input').first().fill('Physio');
    await b.locator('input[type="date"]').fill('2026-12-18');
    await b.locator('input[type="time"]').fill('15:30');
    await b.getByRole('button', { name: '1 Std', exact: true }).first().click();   // Dauer
    await b.getByRole('button', { name: 'Eintragen' }).click();
    await expect(b).not.toHaveClass(/an/);
    await expect(page.locator('#toast')).toContainText('Eingetragen');
    const a = backend.anfragen.find((x) => x.aktion === 'termin_neu');
    expect(a.titel).toBe('Physio');
    expect(new Date(a.start).getTime()).toBe(am(2, 15, 30).getTime());
    expect(a.dauer).toBe(60);
    expect(backend.termine[0].titel).toBe('Physio');
    await expect(page.locator('#chat .karte').filter({ hasText: 'Physio' })).toBeVisible();   // wie im Chat, mit „Doch nicht“
  });

  test('ohne Titel kommt ein Hinweis statt einer Anfrage', async ({ page, backend }) => {
    const b = await formular(page);
    await b.getByRole('button', { name: 'Eintragen' }).click();
    await expect(b).toContainText('Wie heißt der Termin');
    expect(backend.aktionen()).not.toContain('termin_neu');
  });

  test('ganztägig + jährlich wiederholen', async ({ page, backend }) => {
    const b = await formular(page);
    await b.locator('input').first().fill('Hochzeitstag');
    await b.getByRole('button', { name: 'Ganztägig' }).click();
    await expect(b.locator('input[type="time"]')).toBeDisabled();
    await b.getByRole('button', { name: 'Jährlich' }).click();
    await b.getByRole('button', { name: 'Eintragen' }).click();
    await expect.poll(() => backend.anfragen.find((x) => x.aktion === 'termin_neu')).toMatchObject({ ganz: true, wieder: 'jahr', titel: 'Hochzeitstag' });
  });

  test('Enter im Titelfeld trägt ein', async ({ page, backend }) => {
    const b = await formular(page);
    await b.locator('input').first().fill('Kino');
    await b.locator('input').first().press('Enter');
    await expect.poll(() => backend.termine.map((t) => t.titel)).toEqual(['Kino']);
  });

  test('alter Google-Teil (kennt termin_neu nicht) → AP schickt einen Satz an den Chat', async ({ page, backend }) => {
    const alt = backend.antwort.bind(backend);
    backend.antwort = (d) => (d.aktion === 'termin_neu' ? { typ: 'text', text: 'Das verstehe ich nicht.' } : alt(d));
    const b = await formular(page);
    await b.locator('input').first().fill('Physio');
    await b.locator('input[type="date"]').fill('2026-12-18');
    await b.locator('input[type="time"]').fill('15:30');
    await b.getByRole('button', { name: 'Eintragen' }).click();
    await expect.poll(() => (backend.anfragen.find((x) => x.aktion === 'nachricht') || {}).text).toMatch(/18\.12\.2026 um 15:30.*Physio/);
  });

  test('Taste „t“ öffnet das Formular am PC', async ({ page }, info) => {
    test.skip(info.project.name !== 'pc', 'nur am PC');
    await page.locator('body').click({ position: { x: 5, y: 300 } });
    await page.keyboard.press('t');
    await expect(page.locator('#blattNeu')).toHaveClass(/an/);
  });
});

test.describe('Eigene Listen', () => {
  test.beforeEach(async ({ page, ap }) => {
    await ap.oeffnen();
    test.skip(!(await page.locator('#v-liste').count()), 'Eigene Listen gibt es in diesem Stand noch nicht');
  });

  test('neue Liste anlegen, Eintrag hinzufügen, Leiste zeigt die Anzahl', async ({ page, ap, backend }) => {
    await ap.ansicht('todo');
    const leiste = page.locator('#v-todo .listenwahl');
    await expect(leiste).toBeVisible();
    await leiste.getByRole('button', { name: '+ Neue Liste' }).click();
    const blatt = page.locator('#blattListe');
    await blatt.getByRole('button', { name: 'Baumarkt' }).click();
    await blatt.getByRole('button', { name: 'Liste anlegen' }).click();
    await expect(page.locator('#v-liste')).toBeVisible();
    await expect(page.locator('#eigenTitel')).toHaveText('Baumarkt');
    expect(backend.eigene.map((x) => x.titel)).toEqual(['Baumarkt']);
    const feld = page.locator('#eigenForm input');
    await feld.fill('Schrauben, Dübel');
    await feld.press('Enter');
    await expect(page.locator('#v-liste .eintrag:not(.platz)')).toHaveCount(2);
    await expect.poll(() => backend.listen[backend.eigene[0].name].map((x) => x.text)).toEqual(['Schrauben', 'Dübel']);
    await expect(page.locator('#v-liste .listenwahl button.an')).toContainText('2');
  });

  test('Liste umbenennen und löschen (mit Sicherheitsfrage)', async ({ page, ap, backend }) => {
    const name = backend.eigeneListe('Packliste');
    backend.eintrag(name, 'Zahnbürste');
    await page.reload();
    await ap.ansicht('todo');
    await page.locator('#v-todo .listenwahl').getByRole('button', { name: /Packliste/ }).click();
    await expect(page.locator('#v-liste .eintrag:not(.platz)')).toContainText(['Zahnbürste']);
    await page.locator('#eigenMehr').click();
    const blatt = page.locator('#blattListe');
    await blatt.locator('input').fill('Urlaub packen');
    await blatt.getByRole('button', { name: 'Umbenennen' }).click();
    await expect(page.locator('#eigenTitel')).toHaveText('Urlaub packen');
    expect(backend.eigene[0].titel).toBe('Urlaub packen');

    await page.locator('#eigenMehr').click();
    await blatt.getByRole('button', { name: 'Liste löschen' }).click();
    await expect(blatt.getByRole('button', { name: /Wirklich löschen/ })).toBeVisible();
    expect(backend.eigene).toHaveLength(1);   // erst beim zweiten Tippen
    await blatt.getByRole('button', { name: /Wirklich löschen/ }).click();
    await expect(page.locator('#v-todo')).toBeVisible();
    expect(backend.eigene).toHaveLength(0);
  });

  test('„Einkauf“ als Name wird abgelehnt', async ({ page, ap, backend }) => {
    await ap.ansicht('einkauf');
    await page.locator('#v-einkauf .listenwahl').getByRole('button', { name: '+ Neue Liste' }).click();
    await page.locator('#blattListe input').fill('Einkauf');
    await page.locator('#blattListe').getByRole('button', { name: 'Liste anlegen' }).click();
    await expect(page.locator('#toast')).toContainText('gibt es schon');
    expect(backend.eigene).toHaveLength(0);
  });

  test('Eintrag antippen → Text ändern und wöchentlich wiederholen', async ({ page, ap, backend }) => {
    const x = backend.eintrag('todo', 'Pflanzen giesen');
    await page.reload();
    await ap.ansicht('todo');
    await page.locator('#l-todo .eintrag .txt', { hasText: 'Pflanzen giesen' }).click();
    const blatt = page.locator('#blattEintrag');
    await expect(blatt).toHaveClass(/an/);
    await blatt.locator('input').fill('Pflanzen gießen');
    await blatt.getByRole('button', { name: /wöchentlich|Jede Woche/i }).click();
    await blatt.getByRole('button', { name: 'Speichern' }).click();
    await expect.poll(() => [x.text, x.wieder]).toEqual(['Pflanzen gießen', 'woche']);
    await expect(page.locator('#l-todo .eintrag').first()).toContainText('↻');
  });

  test('„Daran erinnern …“ öffnet das Termin-Formular vorausgefüllt', async ({ page, ap, backend }) => {
    test.skip(!(await page.evaluate(() => typeof window.apNeuerTermin === 'function')), 'ohne Termin-Formular');
    backend.eintrag('todo', 'Steuer abgeben');
    await page.reload();
    await ap.ansicht('todo');
    await page.locator('#l-todo .eintrag .txt').first().click();
    await expect(page.locator('#blattEintrag')).toHaveClass(/an/);
    const knopf = page.locator('#blattEintrag').getByRole('button', { name: /Daran erinnern/ });
    test.skip(!(await knopf.count()), '„Daran erinnern“ gibt es in diesem Stand noch nicht');
    await knopf.click();
    await expect(page.locator('#blattNeu')).toHaveClass(/an/);
    await expect(page.locator('#blattNeu input').first()).toHaveValue('Steuer abgeben');
  });
});

test.describe('Wetter und Überblick', () => {
  test.beforeEach(async ({ page, ap }) => {
    await ap.oeffnen();
    test.skip(!(await page.locator('#zurWoche').count()), 'Überblick gibt es in diesem Stand noch nicht');
  });

  test('Wetter-Karte vorne in der Heute-Leiste', async ({ page, backend }) => {
    backend.wetterTag(0, { icon: '🌧️', text: 'Regen', min: 3, max: 8, regen: 80 });
    backend.wetterTag(1); backend.wetterTag(2);
    await page.evaluate(() => localStorage.removeItem('ap_wetter'));
    await page.reload();
    const karte = page.locator('#heuteKarten .wetterkarte');
    await expect(karte).toBeVisible();
    await expect(karte).toContainText('8°');
    await expect(karte).toContainText('Regen · 80 %');
    await expect(page.locator('#heuteKarten .hkarte').first()).toHaveClass(/wetterkarte/);
  });

  test('ohne Wetterdaten keine leere Karte', async ({ page }) => {
    await page.evaluate(() => localStorage.removeItem('ap_wetter'));
    await page.reload();
    await expect(page.locator('#heuteKarten .hkarte').first()).toBeVisible();
    await expect(page.locator('#heuteKarten .wetterkarte')).toHaveCount(0);
  });

  test('„Überblick ›“ zeigt die Woche mit Balken und Zahlen', async ({ page, backend }) => {
    backend.termin('Mathe', am(0, 11));
    backend.termin('Training', am(1, 17));
    backend.termin('Kino', am(1, 20));
    await page.reload();
    await page.locator('#zurWoche').click();
    const b = page.locator('#blattWoche');
    await expect(b).toHaveClass(/an/);
    await expect(b).toContainText('Deine Woche');
    await expect(b.locator('.balken button')).toHaveCount(7);
    await expect(b.locator('.zahlen')).toContainText('3');
  });

  test('Tippen auf einen Balken springt in den Kalender an diesen Tag', async ({ page, backend }) => {
    backend.termin('Training', am(1, 17));
    await page.reload();
    await page.locator('#zurWoche').click();
    await page.locator('#blattWoche .balken button').nth(1).click();
    await expect(page.locator('#v-kal')).toBeVisible();
    await expect(page.locator('#v-kal')).toContainText('Training');
  });
});
