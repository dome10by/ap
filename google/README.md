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
TZ=Europe/Berlin node tests/app.test.js      # App im Browser (Playwright), 8 Tests
```

Beides läuft ohne Google mit einer nachgebauten Apps-Script-Umgebung (`tests/gs-umgebung.js`). Die Browser-Tests nutzen den echten Google-Teil darin.

## Chat versteht mehr (`Parser.gs`)

`Parser.gs` gibt es zweimal: hier für Google und als `parser.js` in der App (Live-Vorschau beim Tippen). Nach jeder Änderung kopieren: `cp google/Parser.gs parser.js`. Der Test `tests/parser.test.js` prüft, dass beide gleich sind.

Beispiele, die jetzt klappen: „morgn 10 Zahnarzt“, „Fr 18.12. 20 Uhr Party“, „nächste Woche Freitag Meeting“, „viertel vor 8 Bus“, „morgen 14-16 Uhr Training“, „morgen 18 Uhr Kino 2h lang“, „vom 22. bis 26.12. Urlaub“ (ganztägig), „montags und donnerstags 18 Uhr Training“, „werktags 7 Uhr Bus“, „alle 2 Wochen freitags Putzen“, „täglich 8 Uhr Tabletten bis 31.1.“.

Tests: `TZ=Europe/Berlin node tests/parser.test.js && TZ=Europe/Berlin node tests/google.test.js`
