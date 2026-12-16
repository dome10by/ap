# AP-Tests (Playwright)

Klickt AP in einem unsichtbaren Chrome durch – auf **Handy-Größe (390×844)** und **PC (1280×800)**.
Der Google-Teil wird durch eine **Attrappe** ersetzt (`attrappe.js`): gleiche Antworten wie das echte
Apps Script, aber im Speicher. Kein echter Kalender, kein Geheimcode, nichts kostet Geld.

```bash
npm install        # einmalig (lädt nur @playwright/test)
npx playwright install chromium   # einmalig, falls noch kein Chromium da ist
npm test           # alle Tests
npm run test:handy # nur Handy
npm run test:sehen # Handy-Tests im sichtbaren Browser zuschauen
```

Bericht nach dem Lauf: `npx playwright show-report`.

## Was getestet wird

| Datei | Bereich |
|---|---|
| `start.spec.js` | Einrichtung (Link/Code), falscher Code, Begrüßung |
| `chat.spec.js` | Eintragen, „Doch nicht“, „+1 Std“, Tipps, Listen per Chat, Erinnerungs-Knopf, Verlauf, Fehler |
| `heute.spec.js` | Heute-Leiste: Anzahl, vergangen, ganztägig, morgen, leer |
| `kalender.spec.js` | Monat, Punkte, Blättern, Termin-Blatt: umbenennen, verschieben, Erinnerung, löschen, Serien |
| `listen.spec.js` | Einkauf + To-dos: hinzufügen, abhaken, wischen, aufräumen, Fehler |
| `suche.spec.js` | Suche: Treffer, nichts gefunden, Fehler |
| `offline.spec.js` | Start ohne Netz (Service Worker), keine Google-Daten im Cache, Netz kommt zurück |
| `robust.spec.js` | Kein HTML aus Daten ausführen, keine Seitenleiste, kaputte Daten, Zurückkehren |

Jeder Test schlägt zusätzlich fehl, wenn die App einen JavaScript-Fehler wirft.
Die Uhr ist fest auf **Mi, 16.12.2026, 10:00 (Berlin)** gestellt, damit „heute/morgen“ immer gleich sind
(`ap.oeffnen({ zeit: '…' })` stellt eine andere Zeit ein).

## Neuen Test schreiben

```js
const { test, expect, am } = require('./fixtures');
test('mein Test', async ({ page, ap, backend }) => {
  backend.termin('Zahnarzt', am(1, 9));      // morgen 9:00
  backend.eintrag('einkauf', 'Milch');
  await ap.oeffnen();
  await ap.schreiben('Was steht an?');
  await expect(ap.letzteApBlase()).toContainText('Zahnarzt');
});
```
