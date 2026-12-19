// Neue Funktionen aus dem Gesamtpaket (PRs 1–6). Jeder Block prüft zuerst, ob es die Funktion
// in diesem Stand schon gibt – sonst wird er übersprungen. So läuft die Suite auf main UND auf dem Paket.
const { test, expect, am } = require('./fixtures');

async function gibtEs(page, selektor) { return (await page.locator(selektor).count()) > 0; }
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

test.describe('7-Tage-Ansicht', () => {
  test.beforeEach(async ({ page, ap }) => {
    await ap.oeffnen();
    test.skip(!(await gibtEs(page, '#kalWoche')), '7-Tage-Ansicht gibt es in diesem Stand noch nicht');
  });

  test('zeigt 7 Tage ab heute mit Terminen, freie Tage mit „+ Termin“', async ({ page, ap, backend }) => {
    backend.termin('Zahnarzt', am(1, 9));
    await ap.ansicht('kal');
    await page.locator('[data-kal="woche"]').click();
    await expect(page.locator('#kalWoche')).toBeVisible();
    await expect(page.locator('#kalMonat'), 'Monat muss ausgeblendet sein, wenn „7 Tage“ gewählt ist').toBeHidden();
    await expect(page.locator('#woche .wtag')).toHaveCount(7);
    await expect(page.locator('#woche .wtag').first()).toHaveClass(/heute/);
    await expect(page.locator('#woche .wtag').nth(1)).toContainText('Zahnarzt');
    await expect(page.locator('#wTitel')).toContainText('nächsten 7 Tage');
    await expect(page.locator('#wVor')).toBeDisabled();
  });

  test('„+ Termin“ springt in den Chat und schreibt den Tag vor', async ({ page, ap }) => {
    await ap.ansicht('kal');
    await page.locator('[data-kal="woche"]').click();
    await page.locator('#woche .wtag').first().getByRole('button', { name: /Termin/ }).click();
    await expect(page.locator('#v-chat')).toBeVisible();
    await expect(page.locator('#t')).toHaveValue(/^Heute um /);
  });

  test('Weiterblättern lädt die nächste Woche, Zurück geht wieder', async ({ page, ap, backend }) => {
    backend.termin('Skiurlaub', am(8, 8));
    await ap.ansicht('kal');
    await page.locator('[data-kal="woche"]').click();
    await page.locator('#wNach').click();
    await expect(page.locator('#wTitel')).not.toContainText('nächsten 7 Tage');
    await expect(page.locator('#woche')).toContainText('Skiurlaub');
    await expect(page.locator('#wVor')).toBeEnabled();
    await page.locator('#wVor').click();
    await expect(page.locator('#wTitel')).toContainText('nächsten 7 Tage');
  });

  test('Ansicht „7 Tage“ bleibt nach Neuladen gewählt', async ({ page, ap }) => {
    await ap.ansicht('kal');
    await page.locator('[data-kal="woche"]').click();
    await page.reload();
    await ap.ansicht('kal');
    await expect(page.locator('#kalWoche')).toBeVisible();
    await expect(page.locator('#kalMonat')).toBeHidden();
  });

  test('Wischen nach rechts verschiebt um einen Tag, „Rückgängig“ holt ihn zurück', async ({ page, ap, backend }) => {
    const t = backend.termin('Training', am(1, 17));
    await ap.ansicht('kal');
    await page.locator('[data-kal="woche"]').click();
    await wischen(page, page.locator('#woche .eintrag', { hasText: 'Training' }).locator('.vorne'), 200);
    await expect.poll(() => new Date(t.start).getDate()).toBe(18);
    await expect(page.locator('#woche .wtag').nth(2)).toContainText('Training');
    const rueck = page.locator('#rueck, #toast').filter({ hasText: 'Rückgängig' });
    await rueck.getByRole('button', { name: 'Rückgängig' }).click();
    await expect.poll(() => new Date(t.start).getDate()).toBe(17);
    await expect(page.locator('#woche .wtag').nth(1)).toContainText('Training');
  });

  test('ganztägige Termine lassen sich nicht wegwischen', async ({ page, ap, backend }) => {
    backend.termin('Ferien', am(1, 0), { ganz: true, ende: am(2, 0).toISOString() });
    await ap.ansicht('kal');
    await page.locator('[data-kal="woche"]').click();
    await wischen(page, page.locator('#woche .eintrag', { hasText: 'Ferien' }).locator('.vorne'), 200);
    await page.waitForTimeout(400);
    expect(backend.aktionen()).not.toContain('aendern');
  });

  test('in die Vergangenheit verschieben geht nicht', async ({ page, ap, backend }) => {
    backend.termin('Heute-Termin', am(0, 15));
    await ap.ansicht('kal');
    await page.locator('[data-kal="woche"]').click();
    await wischen(page, page.locator('#woche .eintrag', { hasText: 'Heute-Termin' }).locator('.vorne'), -200);
    await expect(page.locator('#toast')).toContainText('Vergangenheit');
    expect(backend.aktionen()).not.toContain('aendern');
  });
});

test.describe('Farben', () => {
  test.beforeEach(async ({ page, ap }) => {
    await ap.oeffnen();
    test.skip(!(await gibtEs(page, '#themaKnopf')), 'Farbthemen gibt es in diesem Stand noch nicht');
  });

  test('Thema wählen färbt die App um und bleibt gespeichert', async ({ page }) => {
    await page.locator('#themaKnopf').click();
    await expect(page.locator('#blattThema')).toHaveClass(/an/);
    await expect(page.locator('#themen button')).toHaveCount(11);
    const vorher = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--kopf'));
    await page.locator('#themen button', { hasText: 'Aurora' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'aurora');
    await expect(page.locator('#themen button', { hasText: 'Aurora' })).toHaveClass(/an/);
    const nachher = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--kopf'));
    expect(nachher).not.toBe(vorher);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-thema', 'aurora');
  });

  test('Hell/Dunkel und Schriftgröße umschalten', async ({ page }) => {
    await page.locator('#themaKnopf').click();
    await page.locator('#modi [data-modus="hell"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-hell', /.*/);
    await page.locator('#modi [data-modus="dunkel"]').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-hell', /.*/);
    await page.locator('#groessen [data-groesse="gross"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-groesse', 'gross');
    await page.locator('#groessen [data-groesse="normal"]').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-groesse', /.*/);
  });

  test('Akzentfarbe wählen', async ({ page }) => {
    await page.locator('#themaKnopf').click();
    await page.locator('#akzente button').nth(3).click();
    await expect(page.locator('html')).toHaveAttribute('data-akzent', /.*/);
    await page.locator('#akzente button').first().click();
    await expect(page.locator('html')).not.toHaveAttribute('data-akzent', /.*/);
  });

  test('jedes Thema hält die Schrift lesbar (Kontrast Text/Hintergrund ≥ 4,5)', async ({ page }) => {
    test.slow();   // elf Themen in Hell und Dunkel: 22 Klicks
    await page.locator('#themaKnopf').click();
    const anzahl = await page.locator('#themen button').count();
    const schlecht = [];
    for (const modus of ['dunkel', 'hell']) {
      await page.locator('#modi [data-modus="' + modus + '"]').click();
      for (let i = 0; i < anzahl; i++) {
        await page.locator('#themen button').nth(i).click();
        const r = await page.evaluate(() => {
          const s = getComputedStyle(document.documentElement);
          const farbe = (v) => { const d = document.createElement('div'); d.style.color = v; document.body.appendChild(d); const c = getComputedStyle(d).color.match(/\d+(\.\d+)?/g).map(Number); d.remove(); return c; };
          const lum = (c) => { const k = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2]; };
          const a = lum(farbe(s.getPropertyValue('--text'))), b = lum(farbe(s.getPropertyValue('--bg')));
          return { thema: document.documentElement.getAttribute('data-thema') || 'mitternacht', kontrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
        });
        if (r.kontrast < 4.5) schlecht.push(modus + '/' + r.thema + ': ' + r.kontrast.toFixed(2));
      }
    }
    expect(schlecht, 'Themen mit zu wenig Kontrast').toEqual([]);
  });
});

test.describe('AP sofort (Zwischenspeicher)', () => {
  test('beim zweiten Start stehen Heute und Listen sofort da, auch wenn Google trödelt', async ({ page, ap, backend }) => {
    backend.termin('Mathe', am(0, 11));
    backend.eintrag('einkauf', 'Milch');
    await ap.oeffnen();
    await expect(page.locator('#heuteKarten')).toContainText('Mathe');
    await expect(page.locator('#z-einkauf')).toHaveText('1');
    const mitSpeicher = await page.evaluate(() => Object.keys(localStorage).some((k) => /^ap_c_/.test(k)));
    test.skip(!mitSpeicher, 'Zwischenspeicher gibt es in diesem Stand noch nicht');
    backend.verzoegerung = 5000;
    await page.reload();
    await expect(page.locator('#heuteKarten')).toContainText('Mathe', { timeout: 1500 });
    await expect(page.locator('#z-einkauf')).toHaveText('1', { timeout: 1500 });
  });

  test('neuer Listeneintrag erscheint sofort, nicht erst nach der Antwort', async ({ page, ap, backend }) => {
    await ap.oeffnen();
    const mitSpeicher = await page.evaluate(() => typeof BASIS !== 'undefined');
    test.skip(!mitSpeicher, 'Sofort-Änderungen gibt es in diesem Stand noch nicht');
    await ap.ansicht('einkauf');
    backend.verzoegerung = 3000;
    const feld = page.locator('form[data-liste="einkauf"] input');
    await feld.fill('Butter');
    await feld.press('Enter');
    await expect(page.locator('#l-einkauf')).toContainText('Butter', { timeout: 1000 });
    await expect.poll(() => backend.listen.einkauf.length, { timeout: 6000 }).toBe(1);
  });

  test('Abhaken schlägt fehl → Eintrag springt zurück und es gibt einen Hinweis', async ({ page, ap, backend }) => {
    backend.eintrag('todo', 'Steuer');
    await ap.oeffnen();
    await ap.ansicht('todo');
    await expect(page.locator('#l-todo .eintrag')).toHaveCount(1);
    backend.skriptFehler = true;
    await page.locator('#l-todo .haken').first().click();
    await expect(page.locator('#toast')).toContainText(/nicht geklappt|schiefgelaufen|online/i);
    await expect(page.locator('#l-todo .eintrag').first()).not.toHaveClass(/erledigt/);
  });
});

test.describe('Extras', () => {
  test.beforeEach(async ({ page, ap }) => {
    await ap.oeffnen();
    test.skip(!(await page.evaluate(() => typeof window.apRueck === 'function')), 'extras.js gibt es in diesem Stand noch nicht');
  });

  test('nächster Termin steht in der Heute-Leiste, nicht im Kopf', async ({ page, ap, backend }) => {
    backend.termin('Zahnarzt', am(0, 10, 30));
    await page.reload();
    await expect(page.locator('.hkarte', { hasText: 'Zahnarzt' })).toBeVisible();
    await expect(page.locator('header')).not.toContainText('Zahnarzt');
  });

  test('gelöschter Eintrag kommt mit „Rückgängig“ zurück', async ({ page, ap, backend }) => {
    backend.eintrag('einkauf', 'Milch');
    await page.reload();
    await ap.ansicht('einkauf');
    await wischen(page, page.locator('#l-einkauf .eintrag .vorne').first(), -200);
    await expect(page.locator('#rueck')).toHaveClass(/an/);
    await expect(page.locator('#rueck')).toContainText('Milch');
    await expect.poll(() => backend.listen.einkauf.length).toBe(0);
    await page.locator('#rueck button').click();
    await expect.poll(() => backend.listen.einkauf.map((x) => x.text)).toEqual(['Milch']);
    await expect(page.locator('#l-einkauf')).toContainText('Milch');
  });

  test('letztes To-do erledigt → Konfetti und Lob', async ({ page, ap, backend }) => {
    backend.eintrag('todo', 'Letztes');
    await page.reload();
    await ap.ansicht('todo');
    await page.locator('#l-todo .haken').first().click();
    await expect(page.locator('#toast')).toContainText('Alle To-dos erledigt');
  });

  test('„Oft gekauft“ schlägt Gekauftes wieder vor', async ({ page, ap, backend }) => {
    const x = backend.eintrag('einkauf', 'Hafermilch');
    await page.reload();
    await ap.ansicht('einkauf');
    await expect(page.locator('#l-einkauf')).toContainText('Hafermilch');
    backend.listen.einkauf = [];   // z. B. am PC gelöscht
    void x;
    await page.reload();
    await ap.ansicht('einkauf');
    const oft = page.locator('#oftLeiste');
    await expect(oft).toContainText('Hafermilch');
    await oft.getByRole('button', { name: /Hafermilch/ }).click();
    await expect.poll(() => backend.listen.einkauf.map((y) => y.text)).toEqual(['Hafermilch']);
  });

  test('Start mit ?v=einkauf öffnet direkt den Einkauf', async ({ page, ap }) => {
    await page.goto('/index.html?v=einkauf');
    await expect(page.locator('#v-einkauf')).toBeVisible();
    expect(page.url()).not.toContain('v=einkauf');
  });

  test('Tastenkürzel am PC: 1–4, /, Strg+K, Esc, Pfeil hoch', async ({ page, ap }, info) => {
    test.skip(info.project.name !== 'pc', 'nur am PC');
    await page.locator('body').click({ position: { x: 5, y: 300 } });
    await page.keyboard.press('2');
    await expect(page.locator('#v-kal')).toBeVisible();
    await page.keyboard.press('3');
    await expect(page.locator('#v-einkauf')).toBeVisible();
    await page.keyboard.press('1');
    await page.keyboard.press('/');
    await expect(page.locator('#t')).toBeFocused();
    await ap.schreiben('Hallo');
    await expect(ap.letzteApBlase()).toContainText('Woran');
    await page.locator('#t').press('ArrowUp');
    await expect(page.locator('#t')).toHaveValue('Hallo');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await expect(page.locator('#blattSuche')).toHaveClass(/an/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#blattSuche')).not.toHaveClass(/an/);
  });
});
