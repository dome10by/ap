// Warteschlange (ab PR 10 / Gesamtpaket): Änderungen ohne Netz gehen später raus, nichts geht verloren.
const { test, expect, am } = require('./fixtures');

test.describe('Warteschlange', () => {
  test.beforeEach(async ({ page, ap }) => {
    await ap.oeffnen();
    test.skip(!(await page.evaluate(() => typeof SCHLANGE !== 'undefined')), 'Warteschlange gibt es in diesem Stand noch nicht');
  });

  test('offline eingetragen → geht raus, sobald das Netz zurück ist', async ({ page, context, ap, backend }) => {
    await expect(page.locator('#heuteKarten')).toBeVisible();
    backend.offline = true;
    await context.setOffline(true);
    await ap.schreiben('Morgen 9 Uhr Zahnarzt');
    await ap.ansicht('einkauf');
    const feld = page.locator('form[data-liste="einkauf"] input');
    await feld.fill('Brot');
    await feld.press('Enter');
    await expect(page.locator('#l-einkauf')).toContainText('Brot');   // sofort sichtbar
    expect(backend.termine).toHaveLength(0);
    backend.offline = false;
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect.poll(() => backend.termine.map((t) => t.titel)).toEqual(['Zahnarzt']);
    await expect.poll(() => backend.listen.einkauf.map((x) => x.text)).toEqual(['Brot']);
    // Reihenfolge wie eingegeben
    const reihenfolge = backend.aktionen().filter((a) => a === 'nachricht' || a === 'liste_neu');
    expect(reihenfolge.slice(-2)).toEqual(['nachricht', 'liste_neu']);
  });

  test('offline eingetragen, App neu geladen → nichts geht verloren', async ({ page, context, ap, backend }) => {
    await expect(page.locator('#heuteKarten')).toBeVisible();
    backend.offline = true;
    await ap.ansicht('todo');
    const feld = page.locator('form[data-liste="todo"] input');
    await feld.fill('Steuer machen');
    await feld.press('Enter');
    await expect(page.locator('#l-todo')).toContainText('Steuer machen');
    await page.waitForTimeout(300);
    backend.offline = false;
    await page.reload();
    await expect.poll(() => backend.listen.todo.map((x) => x.text)).toEqual(['Steuer machen']);
    await ap.ansicht('todo');
    await expect(page.locator('#l-todo .eintrag')).toHaveCount(1);   // nicht doppelt
  });

  test('Antwort kommt vor dem Neuladen nicht mehr an → gleiche Auftragsnummer, nur ein Eintrag', async ({ page, ap, backend }) => {
    await expect(page.locator('#heuteKarten')).toBeVisible();
    await ap.ansicht('todo');
    backend.nachlauf = 4000;
    const feld = page.locator('form[data-liste="todo"] input');
    await feld.fill('Steuer machen'); await feld.press('Enter');
    await expect.poll(() => backend.listen.todo.length).toBe(1);   // Google hat es schon, die App weiß es noch nicht
    backend.nachlauf = 0;
    await page.reload();
    const nummern = () => backend.anfragen.filter((a) => a.aktion === 'liste_neu').map((a) => a.auftrag);
    await expect.poll(() => nummern().length).toBe(2);
    expect(nummern()[0]).toBeTruthy(); expect(nummern()[1]).toBe(nummern()[0]);
    await ap.ansicht('todo');
    await expect(page.locator('#l-todo .eintrag')).toHaveCount(1);
    expect(backend.listen.todo).toHaveLength(1);
  });

  test('doppelt gesendet (Antwort ging verloren) → Eintrag trotzdem nur einmal abgehakt', async ({ page, ap, backend }) => {
    backend.eintrag('todo', 'Einmal');
    await page.reload();
    await ap.ansicht('todo');
    await expect(page.locator('#l-todo .eintrag')).toHaveCount(1);
    // erste Antwort geht unterwegs verloren: Server hat es aber schon gespeichert
    let erstes = true;
    backend.offline = false;
    const alt = backend.antwort.bind(backend);
    backend.antwort = (d) => { const r = alt(d); if (d.aktion === 'liste_ab' && erstes) { erstes = false; backend.offline = true; setTimeout(() => { backend.offline = false; }, 100); } return r; };
    await page.locator('#l-todo .haken').first().click();
    await page.clock.fastForward(20000);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForTimeout(800);
    // Wichtig: ein zweites „liste_ab“ darf den Haken nicht wieder entfernen
    expect(backend.listen.todo[0].erledigt).toBe(true);
  });

  test('eine Anfrage, die immer scheitert, blockiert spätere Änderungen nicht für immer', async ({ page, ap, backend }) => {
    await expect(page.locator('#heuteKarten')).toBeVisible();
    backend.kaputt = (d) => d.aktion === 'nachricht' && /Kaputt/.test(d.text);   // z. B. Google-Fehler bei genau diesem Text
    await ap.schreiben('Morgen 9 Uhr Kaputt');
    await ap.ansicht('einkauf');
    const feld = page.locator('form[data-liste="einkauf"] input');
    await feld.fill('Milch');
    await feld.press('Enter');
    // mehrere Wiederholungsrunden (je 15 s) vergehen lassen
    for (let i = 0; i < 6; i++) { await page.clock.fastForward(16000); await page.waitForTimeout(150); }
    await expect.poll(() => backend.listen.einkauf.map((x) => x.text), { timeout: 3000, message: 'Milch hängt hinter der kaputten Nachricht fest' }).toEqual(['Milch']);
  });
});
