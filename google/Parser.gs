// AP – versteht kurze deutsche Sätze wie "Morgen 9 Uhr Zahnarzt".
// Keine KI: feste Regeln, damit es schnell, kostenlos und vorhersehbar ist.

var AP_WOCHENTAGE = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
var AP_ZAHLWOERTER = { ein: 1, eine: 1, einer: 1, einem: 1, einen: 1, zwei: 2, drei: 3, vier: 4, 'fünf': 5,
  sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwanzig: 20, 'dreißig': 30 };

function apZahl(wort) {
  var w = String(wort).toLowerCase();
  if (/^\d+$/.test(w)) return parseInt(w, 10);
  return AP_ZAHLWOERTER[w] || null;
}

// text: was der Nutzer schreibt; jetzt: aktuelles Datum.
// Rückgabe: { titel, start (Date), erinnerung (true = "erinner mich") } oder { fehler: '...' }
function parseEintrag(text, jetzt) {
  var rest = ' ' + String(text).replace(/\s+/g, ' ').trim() + ' ';
  var heute = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  var datum = null;      // Tag um 00:00
  var stunde = null;
  var minute = 0;
  var exakt = null;      // fertiger Zeitpunkt bei "in 20 Minuten"
  var m;
  var Z = '(\\d+|ein|eine|einer|einem|einen|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwanzig|dreißig)';
  var ENDE = '(?=[\\s.,!?])';

  function weg(treffer) { rest = rest.replace(treffer, ' '); }
  function plusTage(n) { return new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() + n); }

  var erinnerung = /\serinner(e|n)?\s+(mich|uns)\s/i.test(rest);

  // 1) "in 20 Minuten", "in 2 Stunden"
  m = rest.match(new RegExp('\\sin\\s+' + Z + '\\s+(minute|minuten|min|stunde|stunden|std)' + ENDE, 'i'));
  if (m) {
    var n = apZahl(m[1]);
    var proMin = /^(min)/i.test(m[2]) ? 1 : 60;
    exakt = new Date(jetzt.getTime() + n * proMin * 60000);
    exakt.setSeconds(0, 0);
    weg(m[0]);
  }

  // 2) "in 3 Tagen", "in 2 Wochen"
  if (!exakt) {
    m = rest.match(new RegExp('\\sin\\s+' + Z + '\\s+(tag|tagen|woche|wochen)' + ENDE, 'i'));
    if (m) {
      datum = plusTage(apZahl(m[1]) * (/^woche/i.test(m[2]) ? 7 : 1));
      weg(m[0]);
    }
  }

  // 3) heute / morgen / übermorgen  ("morgen früh" -> morgen; "morgens" ist eine Tageszeit)
  if (!exakt && !datum) {
    m = rest.match(/\s(heute|übermorgen|morgen)(?=[\s.,!?])/i);
    if (m) {
      var w = m[1].toLowerCase();
      datum = plusTage(w === 'heute' ? 0 : w === 'morgen' ? 1 : 2);
      weg(m[0]);
    }
  }

  // 4) Wochentag: "Freitag", "am Freitag", "nächsten Freitag"
  if (!exakt && !datum) {
    m = rest.match(/\s((am|nächsten|nächste|kommenden|kommende|diesen)\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)(?=[\s.,!?])/i);
    if (m) {
      var ziel = AP_WOCHENTAGE.indexOf(m[3].toLowerCase());
      var diff = (ziel - heute.getDay() + 7) % 7;
      if (diff === 0) diff = 7;  // "Freitag" am Freitag = nächste Woche
      datum = plusTage(diff);
      weg(m[0]);
    }
  }

  // 5) Datum: "24.12.", "am 24.12.2026", "24.12.26"
  if (!exakt && !datum) {
    m = rest.match(/\s(am\s+)?(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?=[\s,!?]|\.\s)/i);
    if (m && !/\sum\s*$/i.test(rest.slice(0, m.index + 1))) {
      var tag = parseInt(m[2], 10), monat = parseInt(m[3], 10);
      var jahr = m[4] ? parseInt(m[4], 10) : heute.getFullYear();
      if (jahr < 100) jahr += 2000;
      if (monat >= 1 && monat <= 12 && tag >= 1 && tag <= 31) {
        datum = new Date(jahr, monat - 1, tag);
        if (datum.getDate() !== tag) return { fehler: 'Das Datum ' + tag + '.' + monat + '. gibt es nicht.' };
        if (!m[4] && datum < heute) datum = new Date(jahr + 1, monat - 1, tag);
        weg(m[0]);
      }
    }
  }

  // 5b) Datum mit Monatsnamen: "3. Mai", "am 24. Dezember 2027"
  if (!exakt && !datum) {
    m = rest.match(/\s(am\s+)?(\d{1,2})\.?\s+(januar|jan|februar|feb|märz|mär|maerz|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez)\.?(\s+(\d{4}))?(?=[\s.,!?])/i);
    if (m) {
      var mn = ['jan', 'feb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'];
      var mon = mn.indexOf(m[3].toLowerCase().replace('maerz', 'mär').slice(0, 3));
      var tg = parseInt(m[2], 10), jr = m[5] ? parseInt(m[5], 10) : heute.getFullYear();
      datum = new Date(jr, mon, tg);
      if (datum.getDate() !== tg) return { fehler: 'Das Datum gibt es nicht. 🙈' };
      if (!m[5] && datum < heute) datum = new Date(jr + 1, mon, tg);
      weg(m[0]);
    }
  }

  // 6) Uhrzeit: "um 9", "9 Uhr", "9:30", "14.30 Uhr", "halb 10"
  var mitNull = false;
  if (!exakt) {
    m = rest.match(/\s(um\s+)?halb\s+(\d{1,2})(\s*uhr)?(?=[\s.,!?])/i);
    if (m) {
      stunde = parseInt(m[2], 10) - 1; minute = 30; weg(m[0]);
    } else {
      m = rest.match(/\s(um\s+)?(\d{1,2})[:.](\d{2})(\s*uhr)?(?=[\s.,!?])/i);
      if (m && (m[1] || m[4] || m[0].indexOf(':') >= 0)) {
        stunde = parseInt(m[2], 10); minute = parseInt(m[3], 10); weg(m[0]);
        if (/^0\d$/.test(m[2])) mitNull = true;   // "06:00" ist eindeutig früh
      } else {
        m = rest.match(/\s(um\s+(\d{1,2})(\s*uhr)?|(\d{1,2})\s*uhr)(?=[\s.,!?])/i);
        if (m) { stunde = parseInt(m[2] || m[4], 10); minute = 0; weg(m[0]); }
      }
    }
    if (stunde !== null && (stunde > 23 || minute > 59)) return { fehler: 'Die Uhrzeit verstehe ich leider nicht. Schreib sie z. B. so: 14:30' };
  }

  // Tageszeit-Wörter
  var morgensGesagt = /\s(früh|morgens|vormittags|nachts|nacht)(?=[\s.,!?])/i.test(rest);
  m = rest.match(/\s(abends|abend|nachmittags|nachmittag|früh|morgens|vormittags|mittags|nachts|nacht)(?=[\s.,!?])/i);
  if (m) {
    var tz = m[1].toLowerCase();
    if (stunde !== null && stunde < 12 && /abend|nachmittag/.test(tz)) stunde += 12;
    if (stunde === null && !exakt) {
      stunde = /abend/.test(tz) ? 18 : /nachmittag/.test(tz) ? 15 : /mittag/.test(tz) ? 12 : /nacht/.test(tz) ? 22 : 8;
    }
    weg(m[0]);
  }
  // "halb 5" / "um 3" meint fast immer nachmittags – außer "früh"/"morgens" steht dabei
  if (stunde !== null && stunde >= 1 && stunde <= 6 && !morgensGesagt && !mitNull) stunde += 12;

  // Zeitpunkt zusammenbauen
  var start;
  if (exakt) {
    start = exakt;
  } else if (!datum && stunde === null) {
    return { fehler: 'Gern! Wann denn? 🙂 Schreib zum Beispiel: "morgen 9 Uhr ' + apTitel(rest) + '"' };
  } else {
    if (stunde === null) { stunde = 9; minute = 0; }              // nur Tag genannt -> 9:00
    if (!datum) {                                                  // nur Uhrzeit -> heute oder morgen
      datum = heute;
      if (new Date(heute.getFullYear(), heute.getMonth(), heute.getDate(), stunde, minute) <= jetzt) datum = plusTage(1);
    }
    start = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate(), stunde, minute);
  }

  if (start <= jetzt) return { fehler: 'Hoppla, der Zeitpunkt ist schon vorbei. 🙈' };

  var titel = apTitel(rest);
  if (!titel) return { fehler: 'Und was soll ich eintragen? 🙂 Zum Beispiel: "morgen 9 Uhr Zahnarzt"' };
  return { titel: titel, start: start, erinnerung: erinnerung };
}

// Übrig gebliebene Füllwörter entfernen -> Titel
function apTitel(rest) {
  var t = ' ' + rest + ' ';
  t = t.replace(/\s(bitte|termin:?|trag|eintragen|notier|notiere|speicher|speichere)(?=[\s.,!?:])/gi, ' ');
  t = t.replace(/\serinner(e|n)?\s+(mich|uns)(?=[\s.,!?])/gi, ' ');
  t = t.replace(/\s+/g, ' ').trim();
  t = t.replace(/^(am|um|an|dass|daran|zu|ich|mich|für|,|:|-)\s+/i, '');
  t = t.replace(/^(am|um|an|dass|daran|zu|ich|mich|für)\s+/i, '');
  t = t.replace(/\s+(am|um|an|ein)$/i, '');
  t = t.replace(/^[\s.,:!?-]+|[\s.,:!?-]+$/g, '');
  if (!t) return '';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// "Fr 12.12. um 09:00"
function apDatumText(d) {
  var tage = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  return tage[d.getDay()] + ' ' + zz(d.getDate()) + '.' + zz(d.getMonth() + 1) + '. um ' + zz(d.getHours()) + ':' + zz(d.getMinutes());
}
