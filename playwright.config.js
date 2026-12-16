// Playwright-Einstellungen für die AP-Tests. Alles läuft lokal, nichts kostet Geld.
// npm test            → alle Tests (Handy + PC)
// npm run test:handy  → nur iPhone-Größe
// npm run test:pc     → nur PC-Ansicht
'use strict';
const { defineConfig } = require('@playwright/test');

process.env.TZ = 'Europe/Berlin';   // Attrappe und Browser rechnen in derselben Zeitzone
const PORT = Number(process.env.PORT) || 4173;

module.exports = defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.js',
  timeout: 20000,
  expect: { timeout: 4000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:' + PORT,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    trace: 'off',
    serviceWorkers: 'block'   // nur der Offline-Test schaltet den Service Worker ein
  },
  projects: [
    { name: 'handy', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } },
    { name: 'pc', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } }
  ],
  webServer: {
    command: 'node e2e/server.js',
    url: 'http://localhost:' + PORT + '/index.html',
    reuseExistingServer: true,
    env: { PORT: String(PORT) }
  }
});
