# AP – Google-Teil (Apps Script, Version für Freunde)

Diese Dateien gehören in das Apps-Script-Projekt von AP (script.google.com). Kosten: 0 €.

| Datei | Inhalt |
|---|---|
| `Code.gs` | Schnittstelle für App und Siri (`doPost`), Eintragen |
| `Funktionen.gs` | Ändern, Löschen, Suche, Wiederholen, Listen |
| `Schnell.gs` | Termine in einer Anfrage lesen, Zwischenspeicher, Start-Abruf |
| `Parser.gs`, `Plaudern.gs` | Text verstehen, Smalltalk |
| `Mails.gs` | Morgen- und Wochenmail |
| `Einrichtung.gs` / `.html` | Einrichtungsseite (Name, Stadt, Geheimcode) |
| `appsscript.json` | Projekteinstellungen (Berechtigungen, Kalender-Dienst) |

Der Geheimcode steht **nie** in diesen Dateien, sondern in den Skripteigenschaften (`AP_SCHLUESSEL`).

## Was `Schnell.gs` bringt

- **Termine in einem Rutsch:** Statt pro Termin rund 8 Einzelanfragen (Titel, Zeit, Beschreibung, Erinnerungen …) holt AP alle Termine mit einer Anfrage über den erweiterten Kalender-Dienst.
- **Zwischenspeicher:** Gleiche Abfragen innerhalb von 60 Sekunden kommen aus dem Speicher. Jede Änderung über AP macht ihn sofort ungültig.
- **Eintragen:** Neue Termine samt Erinnerungen mit einer Anfrage, der Chat antwortet schneller.
- **Start-Abruf:** Die App holt Heute-Leiste, Einkaufsliste, To-dos und Namen mit einer einzigen Anfrage (`aktion: 'start'`).

Ist der Kalender-Dienst nicht eingeschaltet, nimmt AP automatisch den alten Weg. Nichts geht kaputt, es ist nur langsamer. Eine ältere App ohne `start` funktioniert mit dem neuen Script weiter, und die neue App funktioniert auch mit einem älteren Script.

## Aktualisieren (für jeden, der AP schon hat)

1. script.google.com öffnen → AP-Projekt.
2. `Schnell.gs` neu anlegen (➕ → Skript) und den Inhalt einfügen. `Code.gs` und `Funktionen.gs` ersetzen.
3. Links bei **Dienste** auf ➕ → **Google Calendar API** → Hinzufügen (Kennung `Calendar`).
   Alternativ: Projekteinstellungen → „appsscript.json im Editor anzeigen“ und die Datei ersetzen.
4. **Bereitstellen → Bereitstellungen verwalten → ✏️ → Version: Neue Version → Bereitstellen.**
   Wichtig: dieselbe Bereitstellung bearbeiten, dann bleibt der Link gleich.

## Chat versteht mehr (`Parser.gs`)

`Parser.gs` gibt es zweimal: hier für Google und als `parser.js` in der App (Live-Vorschau beim Tippen). Nach jeder Änderung kopieren: `cp google/Parser.gs parser.js`. Der Test `tests/parser.test.js` prüft, dass beide gleich sind.

Beispiele, die jetzt klappen: „morgn 10 Zahnarzt“, „Fr 18.12. 20 Uhr Party“, „nächste Woche Freitag Meeting“, „viertel vor 8 Bus“, „morgen 14-16 Uhr Training“, „morgen 18 Uhr Kino 2h lang“, „vom 22. bis 26.12. Urlaub“ (ganztägig), „montags und donnerstags 18 Uhr Training“, „werktags 7 Uhr Bus“, „alle 2 Wochen freitags Putzen“, „täglich 8 Uhr Tabletten bis 31.1.“.

Tests: `TZ=Europe/Berlin node tests/parser.test.js && TZ=Europe/Berlin node tests/google.test.js`
