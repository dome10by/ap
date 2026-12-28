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
| `Briefing.gs` | Was AP sagt und wann es schweigt. **Nicht hier ändern**, wird aus `briefing.js` erzeugt (`node werkzeug/briefing-bauen.js`), damit App, Mail und Mitteilung gleich entscheiden |
| `Mails.gs` | Morgenbriefing, Wochenübersicht und Gewohnheiten als Mail oder Mitteilung, nur nach deiner Wahl in AP. Räumt die alten Zeitgeber weg |
| `Einrichten.gs` + `Einrichtung.html` | Einrichtungsseite (Name, Stadt, Geheimcode). Das Skript heißt „Einrichten“, weil Google keine Skript- und HTML-Datei mit gleichem Namen erlaubt |
| `Widget.gs` | Home-Widget: Farben aus der App merken, Termine + Listen fürs Widget |
| `Teilen.gs` | Geteilte Listen: eine eigene Liste mit Freunden gemeinsam abhaken (optional – ohne die Datei läuft alles andere weiter) |
| `Ziele.gs` | Gewohnheiten (Serien, abgleichen zwischen Geräten) und Wochenrückblick in der Sonntagsmail |
| `Siri.gs` | Eigener Siri-Code, der nur Neues eintragen darf (optional, ohne die Datei gilt nur der alte Siri-Link) |
| `Push.gs` | Erinnerungen als Mitteilung aufs Handy (optional – ohne die Datei läuft alles andere weiter) |
| `appsscript.json` | Projekteinstellungen (Berechtigungen, Kalender-Dienst) |

## Update in 3 Schritten (Dominic)

1. **Vorlage aktualisieren:** In der AP-Vorlage (die Freunde kopieren) **jede** Datei durch die gleichnamige aus diesem Ordner ersetzen – alle gehören zusammen:
   `Code`, `Funktionen`, `Schnell`, `Robust`, `Widget` *(neu)*, `Teilen` *(neu)*, `Ziele`, `Push`, `Siri`, `Briefing` *(neu)*, `Parser`, `Plaudern`, `Mails`, `Einrichten` (Skript) und `Einrichtung` (HTML). Gibt es noch ein altes Skript `Einrichtung`, dieses löschen, sonst sind die Funktionen doppelt.
   Neue Dateien mit **＋ → Skript** anlegen (ohne `.gs` tippen). Dazu links bei **Dienste** auf **＋ → Google Calendar API → Hinzufügen** (Kennung `Calendar`).
   *Alternativ* für Dienste und Rechte: Projekteinstellungen → „appsscript.json im Editor anzeigen“ → Inhalt von `appsscript.json` einfügen.
2. **Prüfen und neu bereitstellen:** Oben die Funktion **`updatePruefen`** wählen → **Ausführen**. Unten steht, ob alle Dateien da sind und der Kalender-Dienst an ist. Dann Bereitstellen → **Bereitstellungen verwalten** → ✏️ → Version **„Neue Version“** → Bereitstellen. *Nicht* „Neue Bereitstellung“, sonst ändert sich der Link.
3. **Dein eigenes AP genauso.** Falls es noch die ganz alte Fassung ist (Dateien `Index.html` und `MorgenMail.gs`): diese beiden löschen – sonst gibt es `apMorgenMail` & Co. doppelt – und `Mails`, `Einrichten` (Skript) und `Einrichtung` (HTML) neu anlegen.
4. **Freunde:** Die App zeigt ihnen von selbst einen Hinweis mit Link auf [anleitung.html#aktualisieren](../anleitung.html) (höchstens alle 3 Tage). Dort steht dasselbe Schritt für Schritt.

Termine, Listen, Name und Code bleiben bei einem Update unverändert, sie liegen im Kalender bzw. in den Skripteigenschaften (die werden beim Kopieren der Vorlage übrigens **nicht** mitkopiert – jeder Freund hat seinen eigenen Code).

**Halbes Update?** Fehlt nach dem Bereitstellen eine Datei (oder ist sie noch alt), antwortet AP im Chat mit genau dieser Datei („In deinem Google-Projekt fehlt die Datei „Robust“ …“) und die App zeigt den Update-Hinweis – statt einer Google-Fehlerseite. Anmelden geht trotzdem.

## Versionsnummer

`AP_VERSION` in `Robust.gs` bei jeder Änderung am Google-Teil hochzählen. Braucht die App etwas Neues, in `index.html` `SCRIPT_MIN` auf dieselbe Zahl setzen. Ältere Scripts funktionieren weiter, nur ohne die neuen Vorteile, und bekommen den Update-Hinweis.

| Version | Neu |
|---|---|
| 1 (ohne Nummer) | Stand bis Dez 2026 |
| 2 | Termine in einer Anfrage, Zwischenspeicher, Start-Abruf, schnelles Eintragen, Offline-sichere Listen, Wiederholen bei Aussetzern, klare Fehlermeldungen, Tür gegen Zugriff ohne Code, Auftragsnummer gegen Doppelte, Hinweis bei halbem Update |
| 3 | Stapel (mehrere Haken in einer Anfrage) + Heute gleich mitschicken, Home-Widget (`widget`, `design`), geteilte Listen (`geteilt_…`), Gewohnheiten (`ziele`, `ziele_speichern`) und Wochenrückblick, Code wechseln (`code_neu`), Sperre und Warn-Mail bei Fehlversuchen |
| 4 | Push-Erinnerungen (`push_schluessel`, `push_an`, `push_aus`, `push_test`), Zeitauslöser `apPushTakt` alle 5 Minuten, nur solange ein Gerät angemeldet ist |
| 5, 6 | „Milch einkaufen“ ohne Zeit, eigener Siri-Code, mehr Alltagssätze, Datensicherung |
| 7 | Dauer, Frist und geplante Zeit am To-do, Ende eines Termins ändern |
| 8 | Zusammenfassungen nur nach Wahl (`melden`, `melden_setzen`, `melden_gesehen`, `melden_probe`), Mitteilungen dazu, neue Mail-Vorlagen |

## Umstellung der Mails (Version 8)

Früher legte die Einrichtung `apMorgenMail` und `apWochenMail` ungefragt als Zeitgeber an. Version 8 löscht beide, sobald AP das erste Mal geöffnet wird oder einer der alten Zeitgeber läuft, je nachdem, was zuerst kommt. Verschickt wird dabei nichts. AP fragt danach einmal, ob die Mails bleiben sollen. Die Wahl steht in der Skripteigenschaft `AP_MELDEN` und überlebt Updates und erneutes Einrichten. Konto-Mails (deine Links, Warnung bei falschen Codes) hängen nicht daran.

`apPushTakt` nie von Hand ausführen, das verschickt wirklich.

## Was robuster ist

- **Wiederholen:** Vorübergehende Google-Fehler (Limit, Zeitüberschreitung, Backend-Fehler) werden bis zu 2× nach kurzer Pause wiederholt. Bei Schreib-Aktionen nur bei „zu viele Anfragen“, damit nichts doppelt angelegt wird.
- **Klare Meldungen:** Statt „etwas ist schiefgelaufen“ sagt AP, ob Google bremst, der Kalender-Zugriff fehlt oder Google gerade nicht antwortet. Details stehen im Ausführungsprotokoll.
- **Rückfall:** Ist der Kalender-Dienst nicht eingeschaltet, nimmt AP automatisch den alten (langsameren) Weg.

- **Nur einmal ausführen:** Die App schickt bei jeder Änderung eine Auftragsnummer (`auftrag`) mit. Kommt die Antwort nicht an (Netz weg, Handy gesperrt) und die App schickt es nochmal, antwortet AP mit dem ersten Ergebnis statt den Termin doppelt einzutragen (6 Std im Zwischenspeicher).
- **Ganztägig bleibt ganztägig:** `aendern` mit `neuStart` verschiebt ganztägige Termine nur um ganze Tage (vorher wurde daraus ein 24-Stunden-Termin).

## Sicherheit

- **Geheimcode:** 64 Zeichen, steht nur in den Skripteigenschaften (`AP_SCHLUESSEL`). Ohne Code antwortet `doPost` nur „Kein Zugriff.“.
- **Tür (`apTuer_` in `Code.gs`):** Die Einrichtungsseite (`doGet`) kann jeder öffnen, der die Web-App-Adresse kennt. Von dort lässt sich mit `google.script.run` *jede* Funktion ohne `_` am Ende direkt aufrufen – an `doPost` und am Code vorbei. Darum fragen alle Funktionen, die Termine oder Listen lesen oder ändern, zuerst `apTuer_()`. Offen ist die Tür nur in `doPost` nach richtigem Code und in den Mails (Zeitauslöser, gehen nur an dich).
  **Regel für neue Funktionen:** Wer Kalender, Listen oder Skripteigenschaften anfasst, nimmt `apKal()`, `apTermineLesen()`, `apListeLesen()` usw. (haben die Tür schon) oder ruft selbst `apTuer_()` auf. Hilfsfunktionen, die niemand von außen aufrufen soll, enden auf `_`. `tests/sicherheit.test.js` ruft *alle* öffentlichen Funktionen ohne Code auf und schlägt Alarm, wenn eine an Daten kommt.
- **Mails** gehen immer nur an dich selbst. „Links nochmal per Mail“ höchstens alle 10 Minuten, Morgenmail höchstens alle 20 Stunden, Wochenmail höchstens alle 5 Tage (die Einrichtungsseite könnte sie sonst beliebig oft auslösen; im Editor geht es immer).
- **Code wechseln:** In der App unter Farben → Sicherheit, oder im Editor `neuerCode` ausführen (Notfall, z. B. Handy weg). Der alte Code gilt sofort nicht mehr, die neuen Links kommen per Mail. Geräte mit dem alten Code sehen „Dein Code wurde gewechselt“ (`AP_SCHLUESSEL_ALT`). `neuerCode` läuft nur im Editor des Besitzers (`apBesitzer_`).
- **Falsche Codes** werden gezählt (`apFehlversuch_`): ab 10 pro Stunde kommt eine Warn-Mail an dich (höchstens alle 6 Stunden), ab 20 antwortet AP mit `gesperrt`. Der richtige Code geht immer, so kann dich niemand aussperren. Der Code wird Zeichen für Zeichen bis zum Ende verglichen (`apGleich_`).
- **App:** Content-Security-Policy in `index.html` erlaubt Skripte, Bilder und Verbindungen nur von AP selbst und `script.google.com`. Neue Funktionen, die andere Server brauchen, müssen dort in `connect-src` eingetragen werden.

## Tests

```
for f in google listen termin chat-aendern parser sicherheit google-robust teilen widget ziele schule; do TZ=Europe/Berlin node tests/$f.test.js || break; done   # Google-Teil
TZ=Europe/Berlin node tests/app-sofort.test.js      # App im Browser (Playwright)
```

Beides läuft ohne Google mit einer nachgebauten Apps-Script-Umgebung (`tests/gs-umgebung.js`). Die Browser-Tests nutzen den echten Google-Teil darin.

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

## Home-Widget (`Widget.gs`)
Ein PWA-Symbol kann iOS nicht umfärben und PWAs dürfen keine Widgets haben. Darum gibt es ein Widget über die kostenlose App **Scriptable** (`widget/AP-Widget.js`). Die App kopiert das Skript mit Adresse und Code (🎨 → „Widget-Skript kopieren“).
