// ── Robust: Versionsnummer, Wiederholen bei Google-Aussetzern, klare Fehlermeldungen ──
// Kosten: 0 €.

// Bei jeder Änderung am Google-Teil hochzählen. Die App zeigt einen Hinweis, wenn ein Script älter ist,
// als sie es braucht (siehe SCRIPT_MIN in index.html).
var AP_VERSION = 8;   // 8: Morgenbriefing und Wochenübersicht nur nach deiner Wahl, als Mitteilung oder Mail, 7: Dauer, Frist und geplante Zeit am To-do, Ende eines Termins ändern, 6: eigener Siri-Code, mehr Alltagssätze, Datensicherung, 5: „Milch einkaufen“ ohne Zeit, 4: Push-Erinnerungen, 3: Stapel + Heute mitschicken (Tempo), Widget, Ziele/Gewohnheiten

// Vorübergehende Google-Fehler: kurz warten und nochmal versuchen (max. 3 Versuche, ~1,5 s)
// nurLimit: nur bei "zu viele Anfragen" wiederholen – für Schreib-Aktionen, damit nichts doppelt angelegt wird
function apMitWiederholung(fn, nurLimit) {
  var warte = [300, 1000];
  for (var i = 0; ; i++) {
    try { return fn(); }
    catch (x) {
      var nochmal = nurLimit ? /rate limit|too many/i.test(String(x && x.message || x)) : apVoruebergehend_(x);
      if (i >= warte.length || !nochmal) throw x;
      Utilities.sleep(warte[i] + Math.floor(Math.random() * 200));
    }
  }
}
function apVoruebergehend_(x) {
  return /rate limit|too many|backend error|internal error|timed out|timeout|try again|service unavailable|\b50[0-4]\b|unavailable/i
    .test(String(x && x.message || x));
}

// Technische Fehler → ein verständlicher Satz für Chat und Siri
function apFehlerText(x) {
  var m = String(x && x.message || x);
  if (/too many times|quota|limit exceeded|rate limit/i.test(m))
    return 'Google bremst mich gerade, weil heute schon sehr viel los war. ⏳ Versuch es in ein paar Minuten nochmal.';
  if (/lock|zeitüberschreitung/i.test(m))
    return 'Gerade passiert zu viel gleichzeitig. Versuch es bitte in ein paar Sekunden nochmal.';
  if (/authoriz|autorisier|permission|berechtigung|access denied|zugriff verweigert/i.test(m))
    return 'Ich komme gerade nicht an deinen Kalender. 🔒 Öffne das AP-Script einmal bei Google und erlaube den Zugriff neu (Anleitung: „Aktualisieren“).';
  if (/timed out|timeout|backend error|internal error|unavailable|50[0-4]/i.test(m))
    return 'Google antwortet gerade nicht richtig. 😕 Versuch es gleich nochmal.';
  if (/unbekannte liste/i.test(m)) return 'Diese Liste kenne ich nicht.';
  if (/liste voll/i.test(m)) return 'Auf der Liste ist kein Platz mehr. Hak etwas ab oder lösch etwas, dann passt es wieder.';
  return 'Da ist bei mir etwas schiefgelaufen. 😕 Versuch es bitte nochmal.';
}
