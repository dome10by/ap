// Mitteilungen aufs Handy: Schalter (push.js) mit nachgebautem Zustelldienst, Anzeige (sw.js) im echten Service Worker
const { test, expect } = require('./fixtures');
async function dienst(page, erlaubnis) {
  await page.addInitScript((e) => {
    const S = window.__push = { abo: JSON.parse(sessionStorage.getItem('abo') || 'null') };
    const setze = (a) => { S.abo = a; sessionStorage.setItem('abo', JSON.stringify(a)); };
    const huelle = () => S.abo && { endpoint: S.abo.endpoint, options: { applicationServerKey: new Uint8Array(S.abo.key).buffer }, toJSON() { return { endpoint: S.abo.endpoint, keys: { p256dh: 'p', auth: 'a' } }; }, unsubscribe: async () => { setze(null); return true; } };
    const reg = { update: async () => {}, pushManager: { getSubscription: async () => huelle(), subscribe: async (o) => { if (!o.userVisibleOnly) throw new Error('x'); setze({ endpoint: 'https://web.push.apple.com/' + Math.random(), key: [...o.applicationServerKey] }); return huelle(); } } };
    Object.defineProperty(navigator, 'serviceWorker', { value: { controller: null, ready: Promise.resolve(reg), register: async () => reg, getRegistration: async () => reg, addEventListener() {} } });
    window.PushManager = function () {};
    window.Notification = { get permission() { return sessionStorage.getItem('erl') || 'default'; }, requestPermission: async () => { sessionStorage.setItem('erl', e); return e; } };
  }, erlaubnis || 'granted');
}
const box = (page) => page.locator('#pushBox'), info = (page) => page.locator('#pushInfo');
test.describe('Mitteilungen', () => {
  test('einschalten, testen, ausschalten', async ({ page, ap, backend }) => {
    backend.version = 4; await dienst(page); await ap.oeffnen(); await expect(page.locator('#heuteKarten')).not.toBeEmpty();
    expect(backend.aktionen().filter((a) => /^push/.test(a))).toEqual([]);   // ungefragt passiert nichts
    await page.locator('#themaKnopf').click(); await box(page).getByRole('button', { name: 'Einschalten' }).click();
    await expect(info(page)).toContainText('An.'); expect(backend.geraete).toHaveLength(1);
    await box(page).getByRole('button', { name: 'Testmitteilung' }).click(); await expect(info(page)).toContainText('unterwegs');
    await box(page).getByRole('button', { name: 'Ausschalten' }).click(); await expect(box(page).getByRole('button', { name: 'Einschalten' })).toBeEnabled();
    expect(backend.geraete).toHaveLength(0);
  });
  test('gesperrt, alter Google-Teil', async ({ page, ap, backend }) => {
    backend.version = 4; await dienst(page, 'denied'); await ap.oeffnen(); await page.locator('#themaKnopf').click();
    await box(page).getByRole('button', { name: 'Einschalten' }).click(); await expect(info(page)).toContainText('gesperrt');
    backend.version = 3; await page.evaluate(() => sessionStorage.removeItem('erl')); await page.reload(); await expect(page.locator('#heuteKarten')).not.toBeEmpty();
    await page.waitForFunction(() => SERVER_V === 3); await page.locator('#themaKnopf').click(); await expect(info(page)).toContainText('neueste Update'); await expect(box(page).locator('button')).toHaveCount(0);
  });
  test('Codewechsel meldet dieses Gerät wieder an', async ({ page, ap, backend }) => {
    backend.version = 4; await dienst(page); page.on('dialog', (d) => d.accept()); await ap.oeffnen(); await page.locator('#themaKnopf').click();
    await box(page).getByRole('button', { name: 'Einschalten' }).click(); await expect(info(page)).toContainText('An.');
    backend.geraete = []; await page.getByRole('button', { name: 'Geheimcode wechseln' }).click();
    await expect.poll(() => backend.geraete.length).toBe(1); await expect(info(page)).toContainText('An.');
  });
  test('Abmelden beendet die Mitteilungen auf diesem Gerät', async ({ page, ap, backend }) => {
    backend.version = 4; await dienst(page); page.on('dialog', (d) => d.accept()); await ap.oeffnen(); await page.locator('#themaKnopf').click();
    await box(page).getByRole('button', { name: 'Einschalten' }).click(); await expect(info(page)).toContainText('An.');
    await page.getByRole('button', { name: 'Hier abmelden' }).click(); await expect(page.locator('body')).toHaveClass(/ohne-code/);
    await expect.poll(() => page.evaluate(() => window.__push.abo), { timeout: 8000 }).toBeNull();
  });
});
test.describe('Hinweis nach Neuinstallation', () => {
  const installiert = (page) => page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  test('installiert und aus: Hinweis, ein Tipp schaltet ein', async ({ page, ap, backend }) => {
    backend.version = 4; await dienst(page); await installiert(page); await ap.oeffnen();
    await page.locator('#pushHinweis').getByRole('button', { name: 'Einschalten' }).click({ timeout: 10000 });
    await expect(info(page)).toContainText('An.'); await expect(page.locator('#pushHinweis')).toHaveCount(0);
    expect(backend.geraete).toHaveLength(1);
  });
  test('„Nicht jetzt“ bleibt auch nach dem Neuladen weg', async ({ page, ap, backend }) => {
    backend.version = 4; await dienst(page); await installiert(page); await ap.oeffnen();
    await page.locator('#pushHinweis').getByRole('button', { name: 'Nicht jetzt' }).click({ timeout: 10000 });
    await page.reload(); await page.waitForTimeout(8000);
    await expect(page.locator('#pushHinweis')).toHaveCount(0);
  });
});
test.describe('Service Worker', () => {
  test.use({ serviceWorkers: 'allow' });
  test('zeigt jede Mitteilung an, auch bei kaputtem Inhalt', async ({ page, ap, context, browser }) => {
    await context.grantPermissions(['notifications'], { origin: 'http://localhost:' + (process.env.PORT || 4173) });
    await ap.oeffnen(); await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
    const c = await context.newCDPSession(page); let id = '';
    c.on('ServiceWorker.workerRegistrationUpdated', (e) => e.registrations.forEach((r) => { id = r.registrationId; }));
    await c.send('ServiceWorker.enable'); await expect.poll(() => id).not.toBe('');
    const origin = new URL(page.url()).origin, holen = () => page.evaluate(() => navigator.serviceWorker.ready.then((r) => r.getNotifications()).then((l) => l.map((n) => [n.title, n.body, n.tag])));
    await c.send('ServiceWorker.deliverPushMessage', { origin, registrationId: id, data: JSON.stringify({ titel: 'Zahnarzt', text: 'Heute · 15:00 Uhr', tag: 'ap-1' }) });
    await expect.poll(holen).toContainEqual(['Zahnarzt', 'Heute · 15:00 Uhr', 'ap-1']);
    await c.send('ServiceWorker.deliverPushMessage', { origin, registrationId: id, data: 'kaputt' });
    await expect.poll(holen).toContainEqual(['AP', 'Du hast eine Erinnerung.', 'ap']);
  });
});
