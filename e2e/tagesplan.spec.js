// Tagesplan am Morgen im Chat (tagesplan.js)
const { test, expect, am } = require('./fixtures');
const plan = (page) => page.locator('#chat .tagesplan');
const MORGEN = '2026-12-16T07:30:00+01:00';
function voll(backend) {
  backend.termin('Mathe-Klausur', am(0, 9)); backend.termin('Fußball', am(0, 17, 30)); backend.termin('Morgen-Termin', am(1, 9));
  backend.eintrag('todo', 'Müll rausbringen'); backend.eintrag('todo', 'Schon fertig', true);
  backend.wetter.tage = [{ datum: '2026-12-16', icon: '🌧️', text: 'Regen', min: 2, max: 8, regen: 80, tipp: 'Nimm einen Schirm mit.' }];
}
test.describe('Tagesplan', () => {
  test('fasst morgens alles in einer Nachricht zusammen', async ({ page, ap, backend }) => {
    voll(backend);
    await page.addInitScript(() => { const t = localStorage.getItem('ap_u') + '|' + localStorage.getItem('ap_k'); let h = 5381; for (const c of t) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
      const s = JSON.parse(localStorage.getItem('ap_schule') || '{}'), k = h.toString(36); if (s[k] && !s[k].aufgaben) { s[k].aufgaben = [{ id: 'a', fach: 'Bio', text: 'S. 12', bis: '2026-12-17' }, { id: 'b', fach: 'Kunst', text: 'Bild', bis: '2026-12-22' }]; localStorage.setItem('ap_schule', JSON.stringify(s)); } });
    await ap.oeffnen({ zeit: MORGEN, tagesplan: true });
    await page.reload();   // Hausaufgaben liegen jetzt im Gerät
    await expect(plan(page).last()).toBeVisible({ timeout: 9000 });
    const z = plan(page).last();
    await expect(z).toContainText('Nimm einen Schirm mit.');
    await expect(z).toContainText('2 Termine'); await expect(z).toContainText('09:00 Mathe-Klausur · 17:30 Fußball');
    await expect(z).toContainText('1 Hausaufgabe'); await expect(z).toContainText('Bio: S. 12 (morgen)'); await expect(z).not.toContainText('Kunst');
    await expect(z).toContainText('1 To-do offen'); await expect(z).not.toContainText('Schon fertig'); await expect(z).not.toContainText('Morgen-Termin');
    await expect(ap.letzteApBlase()).toContainText('Guten Morgen, Testi!');
  });
  test('kommt am selben Tag nur einmal und bleibt im Verlauf', async ({ page, ap, backend }) => {
    voll(backend); await ap.oeffnen({ zeit: MORGEN, tagesplan: true });
    await expect(plan(page)).toHaveCount(1, { timeout: 9000 });
    await page.reload(); await expect(plan(page)).toHaveCount(1); await page.waitForTimeout(3500); await expect(plan(page)).toHaveCount(1);
    await plan(page).getByRole('button', { name: /To-do offen/ }).click(); await expect(page.locator('#v-todo')).toHaveClass(/an/);
  });
  test('freier Tag ohne Wetter', async ({ page, ap }) => {
    await ap.oeffnen({ zeit: MORGEN, tagesplan: true });
    await expect(plan(page)).toContainText('Keine Termine', { timeout: 12000 }); await expect(plan(page).locator('.planzeile')).toHaveCount(1);
  });
  for (const zeit of ['2026-12-16T13:00:00+01:00', '2026-12-16T02:00:00+01:00']) test('kommt nicht um ' + zeit.slice(11, 16), async ({ page, ap, backend }) => {
    voll(backend); await ap.oeffnen({ zeit, tagesplan: true }); await page.waitForTimeout(4000); await expect(plan(page)).toHaveCount(0);
  });
  test('App blieb über Nacht offen: neuer Tag, neuer Plan', async ({ page, ap, backend }) => {
    voll(backend); await ap.oeffnen({ zeit: '2026-12-15T22:00:00+01:00', tagesplan: true });
    await expect(page.locator('#heuteKarten')).not.toBeEmpty(); await expect(plan(page)).toHaveCount(0);
    await page.clock.setFixedTime(new Date(MORGEN)); backend.versatz = new Date(MORGEN).getTime() - Date.now();
    await page.clock.resume().catch(() => {}); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.clock.fastForward(8000); await expect(plan(page)).toContainText('Mathe-Klausur', { timeout: 9000 });
  });
  test('lässt sich ausschalten', async ({ page, ap, backend }) => {
    voll(backend); await ap.oeffnen({ zeit: '2026-12-16T13:00:00+01:00', tagesplan: true });
    await page.locator('#themaKnopf').click(); const w = page.locator('#tagesplanWahl');
    await expect(w.getByRole('button', { name: 'An', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await w.getByRole('button', { name: 'Aus' }).click(); await expect(w.getByRole('button', { name: 'Aus' })).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => localStorage.getItem('ap_tagesplan'))).toBe('aus');
  });
});
