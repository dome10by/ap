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

## Eigene Listen und wiederkehrende Einträge (Funktionen.gs)

- **Eigene Listen** (z. B. „Baumarkt“, max. 12): gespeichert in den Skripteigenschaften (`AP_LISTEN_EIGENE`, Einträge in `AP_LISTE_l_…`). Aktionen: `listen`, `liste_anlegen`, `liste_umbenennen`, `liste_loeschen`. Im Chat: „Neue Liste Baumarkt“, „Bohrer auf die Baumarkt-Liste“, „Baumarktliste“.
- **Wiederholen** (`liste_wieder`: `tag` / `woche` / `monat`): Abgehakte Einträge bekommen `wiederAb` und sind ab dann automatisch wieder offen. „Erledigte weg“ lässt sie stehen.
- **Text ändern** (`liste_text`) und `erledigtAm` beim Abhaken (für den Wochen-Überblick der App).

Die App merkt selbst, ob das Script das schon kann. Mit einem älteren Script bleibt die Listen-Leiste einfach aus.

Tests: `TZ=Europe/Berlin node tests/listen.test.js`

## Termin per Formular und Wetter (Funktionen.gs)

- `termin_neu` `{ titel, start, dauer, ganz, vorher, wieder }`: Termin aus dem Formular der App, auch ganztägig, mehrtägig und als Serie (`tag`/`woche`/`monat`/`jahr`).
- `wetter`: 3 Tage Wetter für die Stadt aus der Einrichtung (Open-Meteo, kostenlos), 30 Minuten zwischengespeichert. Ohne Stadt kommt eine leere Liste, die App zeigt dann keine Wetter-Karte.
- Parser: „06:00“ (mit Null vorne) bleibt früh. „um 6“ heißt wie bisher 18 Uhr.

Tests: `TZ=Europe/Berlin node tests/termin.test.js`
