# AP – Google-Teil (Apps Script)

Diese Dateien gehören in das Apps-Script-Projekt von AP (script.google.com). Kosten: 0 €.
Der Geheimcode steht **nie** hier, sondern in den Skripteigenschaften (`AP_SCHLUESSEL`).

| Datei | Inhalt |
|---|---|
| `Code.gs` | Schnittstelle für App und Siri (`doPost`), Eintragen |
| `Funktionen.gs` | Ändern, Löschen, Suche, Wiederholen, Listen |
| `Schnell.gs` | Termine mit einer Anfrage lesen/anlegen, Zwischenspeicher, Start-Abruf |
| `Robust.gs` | Versionsnummer, Wiederholen bei Google-Aussetzern, verständliche Fehlermeldungen |
| `Parser.gs`, `Plaudern.gs` | Text verstehen, Smalltalk |
| `Mails.gs` | Morgen- und Wochenmail |
| `Einrichtung.gs` / `.html` | Einrichtungsseite (Name, Stadt, Geheimcode) |
| `appsscript.json` | Projekteinstellungen (Berechtigungen, Kalender-Dienst) |

## Update in 3 Schritten (Dominic)

1. **Vorlage aktualisieren:** Alle Dateien aus diesem Ordner in die AP-Vorlage (die Freunde kopieren) übernehmen, dazu bei **Dienste** die **Google Calendar API** hinzufügen. Danach dein eigenes AP genauso.
2. **Neu bereitstellen:** Bereitstellen → **Bereitstellungen verwalten** → ✏️ → Version **„Neue Version“** → Bereitstellen. *Nicht* „Neue Bereitstellung“, sonst ändert sich der Link.
3. **Freunde:** Die App zeigt ihnen von selbst einen Hinweis mit Link auf [anleitung.html#aktualisieren](../anleitung.html) (höchstens alle 3 Tage). Dort steht dasselbe Schritt für Schritt.

Termine, Listen, Name und Code bleiben bei einem Update unverändert, sie liegen im Kalender bzw. in den Skripteigenschaften.

## Versionsnummer

`AP_VERSION` in `Robust.gs` bei jeder Änderung am Google-Teil hochzählen. Braucht die App etwas Neues, in `index.html` `SCRIPT_MIN` auf dieselbe Zahl setzen. Ältere Scripts funktionieren weiter, nur ohne die neuen Vorteile, und bekommen den Update-Hinweis.

| Version | Neu |
|---|---|
| 1 (ohne Nummer) | Stand bis Dez 2026 |
| 2 | Termine in einer Anfrage, Zwischenspeicher, Start-Abruf, schnelles Eintragen, Offline-sichere Listen, Wiederholen bei Aussetzern, klare Fehlermeldungen |

## Was robuster ist

- **Wiederholen:** Vorübergehende Google-Fehler (Limit, Zeitüberschreitung, Backend-Fehler) werden bis zu 2× nach kurzer Pause wiederholt. Bei Schreib-Aktionen nur bei „zu viele Anfragen“, damit nichts doppelt angelegt wird.
- **Klare Meldungen:** Statt „etwas ist schiefgelaufen“ sagt AP, ob Google bremst, der Kalender-Zugriff fehlt oder Google gerade nicht antwortet. Details stehen im Ausführungsprotokoll.
- **Rückfall:** Ist der Kalender-Dienst nicht eingeschaltet, nimmt AP automatisch den alten (langsameren) Weg.

## Tests

```
TZ=Europe/Berlin node tests/google.test.js   # Google-Teil, 24 Tests
TZ=Europe/Berlin node tests/app-sofort.test.js      # App im Browser (Playwright), 8 Tests
```

Läuft ohne Google mit einer nachgebauten Apps-Script-Umgebung (`tests/gs-umgebung.js`).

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

## Chat versteht mehr (`Parser.gs`)

`Parser.gs` gibt es zweimal: hier für Google und als `parser.js` in der App (Live-Vorschau beim Tippen). Nach jeder Änderung kopieren: `cp google/Parser.gs parser.js`. Der Test `tests/parser.test.js` prüft, dass beide gleich sind.

Beispiele, die jetzt klappen: „morgn 10 Zahnarzt“, „Fr 18.12. 20 Uhr Party“, „nächste Woche Freitag Meeting“, „viertel vor 8 Bus“, „morgen 14-16 Uhr Training“, „morgen 18 Uhr Kino 2h lang“, „vom 22. bis 26.12. Urlaub“ (ganztägig), „montags und donnerstags 18 Uhr Training“, „werktags 7 Uhr Bus“, „alle 2 Wochen freitags Putzen“, „täglich 8 Uhr Tabletten bis 31.1.“.

Tests: `TZ=Europe/Berlin node tests/parser.test.js && TZ=Europe/Berlin node tests/google.test.js`
Beides läuft ohne Google mit einer nachgebauten Apps-Script-Umgebung (`tests/gs-umgebung.js`). Die Browser-Tests nutzen den echten Google-Teil darin.
