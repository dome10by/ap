// „Was ist neu“-Blatt: einmal für bisherige Nutzer, nie für ganz neue
const { test, expect } = require('./fixtures');

test('bisherige Nutzer sehen „Was ist neu“ einmal, danach nicht mehr', async ({ page, ap }) => {
  await ap.oeffnen({ neu: true });
  const b = page.locator('#blattNeu');
  await expect(b).toBeVisible({ timeout: 4000 });
  await expect(b).toContainText('Was ist neu');
  await expect(b.locator('.neu-liste li')).toHaveCount(6);
  await b.locator('.knopf').click();
  await expect(b).toBeHidden();
  await page.reload();
  await page.waitForTimeout(1800);
  await expect(page.locator('#blattNeu')).toHaveCount(0);
});

test('ganz neue Nutzer bekommen nur die Einführung, kein „Was ist neu“', async ({ page, ap }) => {
  await ap.oeffnen({ willkommen: true, neu: true });
  await page.evaluate(() => localStorage.removeItem('ap_willkommen'));
  await page.reload();
  await page.waitForTimeout(1800);
  await expect(page.locator('#blattNeu')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('ap_neu'))).toBe('1');
});
