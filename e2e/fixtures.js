// Gemeinsame Test-Bausteine: Attrappe des Google-Teils + App öffnen + JS-Fehler-Wächter.
'use strict';
const base = require('@playwright/test');
const { Attrappe, CODE, ADRESSE } = require('./attrappe');

const ZEIT = '2026-12-16T10:00:00+01:00';
// Hilfen für Testdaten relativ zur festen Uhrzeit
const am = (tag, stunde, minute) => new Date(2026, 11, 16 + tag, stunde, minute || 0);

const test = base.test.extend({
  // Jeder Test bekommt sein eigenes, leeres Backend.
  backend: async ({ context }, use) => {
    const b = new Attrappe();
    await b.verbinden(context);
    await use(b);
  },
  // Sammelt Skriptfehler der Seite. Am Testende muss die Liste leer sein.
  jsFehler: [async ({ page }, use) => {
    const fehler = [];
    page.on('pageerror', (e) => fehler.push(e.message));
    await use(fehler);
    base.expect(fehler, 'JavaScript-Fehler in der App').toEqual([]);
  }, { auto: true }],
  // Öffnet AP. Standard: eingerichtet (Adresse + Code gespeichert), leerer Chatverlauf.
  ap: async ({ page, backend }, use) => {
    let uhrGestellt = false;
    await use({
      // Feste Uhrzeit für Browser und Attrappe (Standard: Mi, 16.12.2026, 10:00 Berlin). Die Zeit läuft danach normal weiter.
      zeit: ZEIT,
      async uhr(zeit) {
        const ziel = new Date(zeit);
        await page.clock.install({ time: ziel });
        backend.versatz = ziel.getTime() - Date.now();
      },
      async oeffnen(opt) {
        opt = opt || {};
        if (!uhrGestellt) { await this.uhr(opt.zeit || ZEIT); uhrGestellt = true; }
        if (opt.eingerichtet !== false) {
          await page.addInitScript(([u, k, neu]) => {
            if (sessionStorage.getItem('ap_test_init')) return;   // nur beim ersten Laden, damit Reload echt bleibt
            sessionStorage.setItem('ap_test_init', '1');
            localStorage.setItem('ap_u', u); localStorage.setItem('ap_k', k); localStorage.setItem('ap_name', 'Testi');
            localStorage.setItem('ap_willkommen', '1'); if (!neu) localStorage.setItem('ap_neu', '999');   // Willkommens-Rundgang + Was-ist-neu (ab PR 9) überspringen
            if (!neu) {   // „Neu: Schule“-Karte (schule.js) ist schon gesehen, damit die Heute-Leiste nur Termine zeigt
              let h = 5381; const t = u + '|' + k; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
              localStorage.setItem('ap_schule', JSON.stringify({ [h.toString(36)]: { gesehen: true } }));
            }
          }, [ADRESSE, CODE, !!opt.neu]);
        }
        if (!opt.tagesplan) await page.addInitScript(() => { try { if (!localStorage.getItem('ap_tagesplan')) localStorage.setItem('ap_tagesplan', 'aus'); } catch (e) {} });   // Morgen-Nachricht nur, wo ein Test sie will
        // Willkommen-Screen (design.js) nur zeigen, wenn ein Test ihn ausdrücklich will
        if (!opt.willkommen && !opt.neu) await page.addInitScript(() => { try { localStorage.setItem('ap_willkommen', '1'); localStorage.setItem('ap_neu', '999'); } catch (e) {} });
        await page.goto(opt.pfad || '/index.html');
        await page.waitForLoadState('domcontentloaded');
      },
      // Chat-Nachricht schreiben und abschicken
      async schreiben(text) {
        await page.locator('#t').fill(text);
        await page.locator('#t').press('Enter');
      },
      // Unten in der Leiste eine Ansicht wählen (chat | kal | einkauf | todo)
      async ansicht(v) { await page.locator('nav button[data-v="' + v + '"]').click(); },
      letzteApBlase() { return page.locator('#chat .zeile.ap .msg').last(); }
    });
  }
});

module.exports = { test, expect: base.expect, CODE, ADRESSE, ZEIT, am };
