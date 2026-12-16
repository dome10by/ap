# Browser-Test für die ganze App

Startet AP in einem unsichtbaren Chromium mit einem nachgebauten Google-Teil (`mock.js`, keine echten Daten)
und klickt die wichtigsten Wege durch: Heute, Monat, 7 Tage (Wischen, Rückgängig, Blättern), Termin ändern/löschen,
Listen, Chat, Suche, Farben, offline, alter Google-Teil, Extras.

    npm i playwright   # einmalig, falls nicht vorhanden
    node tests/browser/app.test.js

Bildschirmfotos landen im Temp-Ordner (`ap-shot-*.png`).
