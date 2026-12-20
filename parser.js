// AP – versteht kurze deutsche Sätze wie "Morgen 9 Uhr Zahnarzt".
// Keine KI: feste Regeln, damit es schnell, kostenlos und vorhersehbar ist.
// Diese Datei läuft zweimal: bei Google (Parser.gs) und in der App als parser.js
// (Live-Vorschau beim Tippen). Beide Dateien müssen gleich sein – der Test prüft das.

var AP_WOCHENTAGE = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
var AP_MONATE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
var AP_ZAHLWOERTER = { ein: 1, eine: 1, einer: 1, einem: 1, einen: 1, eins: 1, zwei: 2, drei: 3, vier: 4, 'fünf': 5,
  sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, 'zwölf': 12, 'fünfzehn': 15, zwanzig: 20, 'dreißig': 30,
  vierzig: 40, 'fünfundvierzig': 45, 'fünfzig': 50, sechzig: 60, neunzig: 90 };
var AP_ZAHL_RE = '(\\d+(?:[.,]5)?|ein|eine|einer|einem|einen|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|fünfzehn|zwanzig|dreißig|vierzig|fünfundvierzig|fünfzig|sechzig|neunzig|anderthalb|eineinhalb|einhalb)';
var AP_STUNDE_RE = '(\\d{1,2}|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf)';

function apZahl(wort) {
  var w = String(wort).toLowerCase().replace(',', '.');
  if (/^\d+(\.5)?$/.test(w)) return parseFloat(w);
  if (w === 'anderthalb' || w === 'eineinhalb' || w === 'einhalb') return 1.5;
  return AP_ZAHLWOERTER[w] || null;
}

// Levenshtein-Abstand (für Tippfehler bei Wochentagen und Monaten)
function apAbstand(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  var v = [], i, j;
  for (j = 0; j <= b.length; j++) v[j] = j;
  for (i = 1; i <= a.length; i++) {
    var links = i, diag = i - 1;
    for (j = 1; j <= b.length; j++) {
      var oben = v[j];
      var neu = Math.min(oben + 1, links + 1, diag + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      // vertauschte Buchstaben ("mitwtoch") zählen als ein Fehler
      if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) neu = Math.min(neu, diag);
      diag = oben; v[j] = neu; links = neu;
    }
    v[0] = i;
  }
  return v[b.length];
}

// Tippfehler und Schreibweisen vereinheitlichen, bevor geparst wird.
var AP_ERSETZEN = {
  uebermorgen: 'übermorgen', ubermorgen: 'übermorgen', übermorgn: 'übermorgen', uebermorgn: 'übermorgen', übermorge: 'übermorgen',
  übermrogen: 'übermorgen', übermogen: 'übermorgen',
  morgn: 'morgen', morgne: 'morgen', mrogen: 'morgen', mogen: 'morgen', morgem: 'morgen', morgrn: 'morgen', moregn: 'morgen', omrgen: 'morgen',
  heut: 'heute', huete: 'heute', hetue: 'heute', heuet: 'heute', hute: 'heute', heite: 'heute',
  naechste: 'nächste', naechsten: 'nächsten', naechster: 'nächster', naechstes: 'nächstes', nachste: 'nächste', nachsten: 'nächsten',
  uebernaechsten: 'übernächsten', übernaechsten: 'übernächsten',
  frueh: 'früh', fruh: 'früh', maerz: 'märz', marz: 'märz', fuenf: 'fünf', zwoelf: 'zwölf', zwolf: 'zwölf',
  mins: 'minuten', minutne: 'minuten', mintuen: 'minuten', stunen: 'stunden', stdn: 'stunden',
  ganztaegig: 'ganztägig', ganztagig: 'ganztägig', ganztags: 'ganztägig',
  erinere: 'erinnere', erriner: 'erinner', errinere: 'erinnere', erinnner: 'erinner', erinnre: 'erinnere', erinern: 'erinnern',
  ner: 'einer', nem: 'einem', abens: 'abends', abnds: 'abends', nachmitags: 'nachmittags', vormitags: 'vormittags'
};
var AP_KURZTAGE = { mo: 'montag', di: 'dienstag', mi: 'mittwoch', do: 'donnerstag', fr: 'freitag', sa: 'samstag', so: 'sonntag' };
// Echte Wörter, die nur zufällig einem Wochentag/Monat ähneln
var AP_KEIN_TIPPFEHLER = /^(montage|montags|dienstags|mittwochs|donnerstags|freitags|samstags|sonntags|sonntage|freitage|feiertag|geburtstag|samstage|monat|monate|monats|dienste|dienstes|augusta)$/;

function apNormalisieren(text) {
  var t = ' ' + String(text).replace(/[‘’‚‛]/g, "'").replace(/[“”„]/g, '"')
    .replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim() + ' ';
  // Wörter einzeln prüfen
  t = t.replace(/[A-Za-zÄÖÜäöüß]+/g, function (w) {
    var k = w.toLowerCase();
    if (AP_ERSETZEN[k]) return AP_ERSETZEN[k];
    if (k.length >= 5 && !AP_KEIN_TIPPFEHLER.test(k) && AP_WOCHENTAGE.indexOf(k) < 0 && AP_MONATE.indexOf(k) < 0) {
      var namen = AP_WOCHENTAGE.concat(AP_MONATE.filter(function (m) { return m.length >= 6; }));
      for (var i = 0; i < namen.length; i++) {
        var erlaubt = namen[i].length >= 9 ? 2 : 1;
        if (apAbstand(k, namen[i]) <= erlaubt) return namen[i];
      }
    }
    return w;
  });
  // "Fr. 19.12.", "Mo 9 Uhr", "Sa, 10:00" → ausgeschriebener Wochentag (nur vor Zahl oder mit Punkt)
  // Nur vor einem Datum ("Fr. 19.12.") oder einer Uhrzeit ("Mo 9 Uhr") – "Fr. Müller" ist Frau Müller, "so 10 Uhr" ist "ungefähr"
  t = t.replace(/\s(mo|di|mi|do|fr|sa|so)\.?,?(?=\s+\d{1,2}\.\d{1,2}\.)/gi, function (x, k) { return ' ' + AP_KURZTAGE[k.toLowerCase()]; });
  t = t.replace(/\s(mo|di|mi|do|fr|sa)\.?,?(?=\s+(um\s+)?\d{1,2}([:.]\d{2})?\s*(uhr|h)?(?=[\s.,!?]))/gi, function (x, k) { return ' ' + AP_KURZTAGE[k.toLowerCase()]; });
  // "Freitag morgen", "Samstagabend", "heute Morgen" → Tageszeit, nicht "morgen" = nächster Tag
  t = t.replace(/\b(heute|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\s*(morgen|vormittag|nachmittag|mittag|abend|nacht)(?=[\s.,!?])/gi, '$1 $2s');
  // "9h" → "9 uhr", aber "in 2h" / "für 2h" / "2h lang" → Stunden;  "9 ur", "9uhr" → "9 uhr"
  t = t.replace(/(\s(?:in|für)\s+)?(\d{1,2}(?:[.,]5)?)\s*h(?=[\s.,!?])(\s+lang)?/gi, function (x, vor, n, lang) {
    return vor || lang ? (vor || ' ') + n + ' stunden' + (lang || '') : n + ' uhr';
  });
  t = t.replace(/(\d)\s*(ur|uhrr|urh|hur|uhr)(?=[\s.,!?])/gi, '$1 uhr');
  // "9 uhr 30" → "9:30 uhr"
  t = t.replace(/(\d{1,2}) uhr (\d{2})(?=[\s.,!?])/gi, '$1:$2 uhr');
  return t;
}

// text: was der Nutzer schreibt; jetzt: aktuelles Datum.
// Rückgabe: { titel, start, ende?, ganz?, erinnerung, annahmen: [..] }
//      oder { fehler: '...', vorschlaege?: [..] }
// „Milch und Nudeln einkaufen“ ohne Zeitangabe: gibt „Milch und Nudeln“ zurück (kommt auf die Einkaufsliste), sonst null.
// Nur fragen, wenn parseEintrag keine Zeit gefunden hat (frage: 'wann'). „Mit Lisa einkaufen“ ist keine Ware.
function apKaufArtikel(text) {
  var s = String(text || '').trim().replace(/[.!]+$/, ''), b;
  // „Wir brauchen noch Butter“, „Wir haben keine Milch mehr“, „Milch ist alle“, „Besorg bitte Tomaten“
  b = s.match(/^(?:wir\s+brauchen|ich\s+brauche?)\s+(?:(?:noch|unbedingt|wieder|dringend)\s+)+(.+)$/i) || s.match(/^wir\s+brauchen\s+(.+)$/i)
    || s.match(/^(?:wir\s+haben|ich\s+habe?)\s+(?:gar\s+)?keine?n?\s+(.+?)\s+mehr$/i) || s.match(/^(.+?)\s+(?:ist|sind)\s+alle$/i)
    || s.match(/^(?:besorge?|kaufe?)\s+(?:(?:bitte|noch|mir|uns)\s+)*(.+)$/i);
  if (b) return /\?|(^|\s)(hilfe|zeit|urlaub|ruhe|pause|geld|lust|bock|kraft|ahnung|plan|termine?|nicht|kein\S*|wir|ich|das|es|sie|die|dich|mich|ab|an|mit|für|von|zu|um)(\s|$)/i.test(b[1]) ? null : b[1];
  // „Käse 3,50 € und Milch 1,5 l“: überall steht eine Menge oder ein Preis dabei
  var teile = s.split(/\s*(?:,(?!\d)|\s+und\s+)\s*/i);
  if (teile.every(function (x) { return /^\D*[a-zäöüß]{2,}.*\s\d+(?:[.,]\d+)?\s?(€|euro|l|liter|ml|g|gramm|kg|kilo|stück|packung(en)?|dosen?|flaschen?)$|^\d+(?:[.,]\d+)?\s?(€|euro|l|liter|ml|g|gramm|kg|kilo|stück|packung(en)?|dosen?|flaschen?|x)\s+[a-zäöüß]{2,}/i.test(x); })) return s;
  var m = String(text || '').trim().replace(/[.!]+$/, '')
    .match(/^(?:(?:ich|wir)\s+(?:muss|müssen|will|wollen|möchte|möchten|sollte|sollten)\s+|muss\s+)?(?:noch\s+|bitte\s+)*(.+?)\s+(?:ein)?(?:kaufen|besorgen)$/i);
  if (!m || /\?/.test(m[1])) return null;
  if (/(^|\s)(nicht|kein|keine|keinen|erinner\S*|gehen|geh|gehe|zu|ich|wir)(\s|$)/i.test(m[1])) return null;
  if (/^(mit|bei|beim|im|in|für|zum|zur|am|etwas|was|alles|nochmal|wieder|online|schnell|dann|später|mal)(\s|$)/i.test(m[1])) return null;
  return m[1];
}

// „morgen nach der Schule einkaufen“: Wann das ist, weiß AP nicht. Gibt „nach der Schule“ zurück, sonst null.
function apUnklareZeit(text) {
  var m = String(text || '').match(/(?:^|\s)((?:nach|vor)\s+(?:der|dem|meiner|meinem)\s+(?:schule|arbeit|uni|essen|mittagessen|abendessen|frühstück|training|unterricht|feierabend|sport))(?=[\s.,!]|$)/i);
  return m ? m[1].toLowerCase().replace(/\s(\S)(\S*)$/, function (x, a, b) { return ' ' + a.toUpperCase() + b; }) : null;
}
// „Morgen muss ich Milch kaufen und um 18 Uhr zum Training“ sind zwei Sachen: [Einkauf, Termin], sonst null
function apZweiSachen(text) {
  var m = String(text || '').trim().replace(/[.!]+$/, '').match(/^(heute|morgen|übermorgen|(?:am\s+)?(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag))\s+(?:muss|will|soll|möchte)\s+ich\s+(?:noch\s+)?(.+?)\s+(?:ein)?kaufen\s+und\s+(?:dann\s+)?(um\s+\d{1,2}(?:[:.]\d{2})?\s*uhr\s+.+)$/i);
  return m ? [m[2] + ' auf die Einkaufsliste', m[1].charAt(0).toUpperCase() + m[1].slice(1) + ' ' + m[3]] : null;
}

function parseEintrag(text, jetzt) {
  var rest = apNormalisieren(text);
  var heute = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  var datum = null;      // Tag um 00:00
  var bisDatum = null;   // letzter Tag bei "vom 22. bis 26.12."
  var stunde = null, minute = 0;
  var endStunde = null, endMinute = 0;
  var dauerMin = null;
  var exakt = null;      // fertiger Zeitpunkt bei "in 20 Minuten"
  var ganz = false;
  var annahmen = [];
  var gesagtWochentag = null;
  var inWochen = null;   // "in 2 Wochen" (für "Freitag in 2 Wochen")
  var ohneZeit = false;  // Uhrzeit selbst gewählt
  var m;
  var Z = AP_ZAHL_RE;
  var ENDE = '(?=[\\s.,!?])';

  function weg(treffer) { rest = rest.replace(treffer, ' '); }
  function wegTag(treffer) { rest = rest.replace(treffer, ' § '); }   // § merkt sich, wo der Tag stand
  function plusTage(n) { return new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() + n); }
  function wochentagAb(ziel, mitHeute) {
    var diff = (ziel - heute.getDay() + 7) % 7;
    if (diff === 0 && !mitHeute) diff = 7;
    return plusTage(diff);
  }
  function montagDieserWoche() { return plusTage(-((heute.getDay() + 6) % 7)); }
  function stdZahl(w) { var n = apZahl(w); return n === null ? null : Math.floor(n); }

  var erinnerung = /\s(erinner(e|n)?\s+(mich|uns)|denk\s+(dran|daran)|vergiss\s+nicht)(?=[\s.,!?])/i.test(rest);

  // Vergangenheit: "gestern", "vorgestern", "letzten Montag" → nicht still in die Zukunft legen
  var VERG = /\s(vorgestern|gestern)(?=[\s.,!?])|\s(letzten|letzte|letztes|vergangenen|vergangene|vergangenes|vorigen|vorige|voriges)\s+(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|woche|wochenende|monat|jahr)(?=[\s.,!?])/i;
  m = rest.match(VERG);
  if (m && !(m[1] && /\s(heute|morgen|übermorgen|\d{1,2}\.\d{1,2}\.)/i.test(rest))) {
    var ersatz = m[1] ? ' morgen ' : ' nächsten ' + m[3] + ' ';
    var orig = ' ' + String(text).replace(/\s+/g, ' ').trim() + ' ';
    var neuText = (VERG.test(orig) ? orig.replace(VERG, ersatz) : rest.replace(m[0], ersatz)).replace(/\s+/g, ' ').trim();
    var wort = m[1] ? apGross(m[1].toLowerCase()) : apGross(m[2].toLowerCase()) + ' ' + apGross(m[3].toLowerCase());
    return { fehler: '„' + wort + '“ liegt in der Vergangenheit. 🙈 Eintragen kann ich nur, was noch kommt.', frage: 'vergangenheit',
             vorschlaege: [neuText.charAt(0).toUpperCase() + neuText.slice(1)] };
  }

  // 0) Ganztägig
  m = rest.match(/\s(ganztägig|den\s+ganzen\s+tag|ganzer\s+tag|ganzen\s+tag)(?=[\s.,!?])/i);
  if (m) { ganz = true; weg(m[0]); }

  // 0b) Erinnerung im Satz: "1 Stunde vorher erinnern", "erinner mich 10 min vorher", "einen Tag vorher", "ohne Erinnerung"
  var vorherMin = null, ohneErinnerung = false;
  m = rest.match(new RegExp('\\s(?:und\\s+|,\\s*)?(?:erinner(?:e|n)?\\s+(?:mich|uns)\\s+|sag\\s+(?:mir\\s+)?)?' + Z + '\\s*(minuten|minute|min|stunden|stunde|std|tage|tag|wochen|woche)\\s+(?:vorher|davor|vorab|früher)(?:\\s+(?:erinnern|bescheid(?:\\s+(?:sagen|geben))?|erinnert\\s+werden))?' + ENDE, 'i'));
  if (m) {
    var vn = apZahl(m[1]), ve = m[2].toLowerCase();
    vorherMin = Math.round(vn * (/^min/.test(ve) ? 1 : /^(std|stunde)/.test(ve) ? 60 : /^tag/.test(ve) ? 1440 : 10080));
    if (!(vorherMin > 0 && vorherMin <= 40320)) vorherMin = null; else weg(m[0]);
  }
  if (vorherMin === null) {
    m = rest.match(/\s(?:und\s+|,\s*)?(?:(?:erinner(?:e|n)?\s+(?:mich|uns)\s+)?am\s+vortag(?:\s+erinnern)?|einen\s+tag\s+vorher)(?=[\s.,!?])/i);
    if (m) { vorherMin = 1440; weg(m[0]); }
  }
  if (vorherMin === null) {   // "eine halbe Stunde vorher", "eine Viertelstunde vorher"
    m = rest.match(/\s(?:und\s+|,\s*)?(?:erinner(?:e|n)?\s+(?:mich|uns)\s+|sag\s+(?:mir\s+)?)?(?:eine\s+)?(halbe\s+stunde|viertelstunde|viertel\s+stunde)\s+(?:vorher|davor|vorab|früher)(?:\s+(?:erinnern|bescheid(?:\s+(?:sagen|geben))?|erinnert\s+werden))?(?=[\s.,!?])/i);
    if (m) { vorherMin = /^halb/i.test(m[1]) ? 30 : 15; weg(m[0]); }
  }
  m = rest.match(/\s(?:und\s+|,\s*)?(ohne\s+erinnerung|nicht\s+erinnern|keine\s+erinnerung)(?=[\s.,!?])/i);
  if (m) { ohneErinnerung = true; weg(m[0]); }

  // 1) "in 20 Minuten", "in 2 Stunden", "in einer halben Stunde", "in anderthalb Stunden", "in einer Viertelstunde"
  m = rest.match(/\sin\s+(einer\s+)?(halben\s+stunde|viertelstunde|viertel\s+stunde|dreiviertelstunde|dreiviertel\s+stunde)(?=[\s.,!?])/i);
  if (m) {
    var w0 = m[2].toLowerCase();
    var mins0 = /^halb/.test(w0) ? 30 : /^dreiviertel/.test(w0) ? 45 : 15;
    exakt = new Date(jetzt.getTime() + mins0 * 60000); exakt.setSeconds(0, 0);
    weg(m[0]);
  }
  if (!exakt) {
    m = rest.match(new RegExp('\\sin\\s+' + Z + '\\s+(minute|minuten|min|stunde|stunden|std)' + ENDE, 'i'));
    if (m) {
      var n = apZahl(m[1]);
      var proMin = /^(min)/i.test(m[2]) ? 1 : 60;
      exakt = new Date(jetzt.getTime() + Math.round(n * proMin) * 60000);
      exakt.setSeconds(0, 0);
      weg(m[0]);
    }
  }

  // 2) "in 3 Tagen", "in 2 Wochen", "in 3 Monaten", "in einem Jahr"
  if (!exakt) {
    m = rest.match(new RegExp('\\sin\\s+' + Z + '\\s+(tag|tagen|woche|wochen|monat|monaten|jahr|jahren)' + ENDE, 'i'));
    if (m) {
      var anz = Math.floor(apZahl(m[1])), einheit = m[2].toLowerCase();
      if (/^tag/.test(einheit)) datum = plusTage(anz);
      else if (/^woche/.test(einheit)) { datum = plusTage(anz * 7); inWochen = anz; }
      else {   // 31.1. + 1 Monat → 28.2. (nicht 3.3.)
        var jm = /^monat/.test(einheit) ? [heute.getFullYear(), heute.getMonth() + anz] : [heute.getFullYear() + anz, heute.getMonth()];
        datum = new Date(jm[0], jm[1], Math.min(heute.getDate(), new Date(jm[0], jm[1] + 1, 0).getDate()));
      }
      wegTag(m[0]);
    }
  }

  // 3) Zeitraum über mehrere Tage: "vom 22. bis 26.12.", "22.-26.12.", "vom 22.12. bis 3.1."
  if (!exakt && !datum) {
    m = rest.match(/\s(?:vom\s+|von\s+)?(\d{1,2})\.(?:(\d{1,2})\.)?\s*(?:-|bis(?:\s+zum)?)\s*(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?=[\s,!?]|\.\s)/i);
    // "vom 24. bis 26. Dezember", "vom 28. Dezember bis 3. Januar 2027" → wie oben, Monat als Zahl
    var mn3 = ['jan', 'feb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'], MN3 = '(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)';
    var m3 = !m && rest.match(new RegExp('\\s(?:vom\\s+|von\\s+)?(\\d{1,2})\\.?(?:\\s+' + MN3 + ')?\\s*(?:-|bis(?:\\s+zum)?)\\s*(\\d{1,2})\\.?\\s+' + MN3 + '(?:\\s+(\\d{4}))?' + ENDE, 'i'));
    if (m3) m = [m3[0], m3[1], m3[2] && String(mn3.indexOf(m3[2].toLowerCase().slice(0, 3)) + 1), m3[3], String(mn3.indexOf(m3[4].toLowerCase().slice(0, 3)) + 1), m3[5]];
    if (m) {
      var j3 = m[5] ? parseInt(m[5], 10) : heute.getFullYear(); if (j3 < 100) j3 += 2000;
      var bm = parseInt(m[4], 10), vm = m[2] ? parseInt(m[2], 10) : bm;
      var vt = parseInt(m[1], 10), bt = parseInt(m[3], 10);
      var a3 = new Date(vm > bm ? j3 - 1 : j3, vm - 1, vt), b3 = new Date(j3, bm - 1, bt);
      if (a3.getDate() === vt && b3.getDate() === bt && b3 >= a3) {
        if (!m[5] && b3 < heute) { a3 = new Date(a3.getFullYear() + 1, a3.getMonth(), a3.getDate()); b3 = new Date(b3.getFullYear() + 1, b3.getMonth(), b3.getDate()); }
        datum = a3; bisDatum = b3; ganz = true;
        wegTag(m[0]);
      }
    }
  }

  // 4) Datum: "24.12.", "am 24.12.2026", "24.12.26", "24.12" (ohne Punkt, wenn es keine Uhrzeit ist)
  if (!exakt && !datum) {
    m = rest.match(/\s(am\s+|den\s+|ab\s+)?(\d{1,2})\.(\d{1,2})(\.(\d{2,4})?)?(?=[\s,!?]|\.\s)/i);
    if (m && !/\s(um|ab|gegen|von|bis)\s*$/i.test(rest.slice(0, m.index + 1)) && (m[4] || /^am\s/i.test(m[1] || '') || /^\s+(um|ab|von|ganztägig)\s/i.test(rest.slice(m.index + m[0].length))) &&
        !/^\s*uhr/i.test(rest.slice(m.index + m[0].length))) {
      var tag = parseInt(m[2], 10), monat = parseInt(m[3], 10);
      var jahr = m[5] ? parseInt(m[5], 10) : heute.getFullYear();
      if (jahr < 100) jahr += 2000;
      if (monat >= 1 && monat <= 12 && tag >= 1 && tag <= 31) {
        datum = new Date(jahr, monat - 1, tag);
        if (!m[5] && datum.getDate() !== tag) datum = new Date(jahr + 1, monat - 1, tag);   // 29.2. im Dezember → nächstes Jahr
        if (datum.getDate() !== tag) return { fehler: 'Den ' + tag + '.' + monat + '. gibt es nicht. 🙈' };
        if (!m[5] && datum < heute) datum = new Date(jahr + 1, monat - 1, tag);
        wegTag(m[0]);
      }
    }
  }

  // 4b) Datum mit Monatsnamen: "3. Mai", "am 24. Dezember 2027", "24 dez"
  if (!exakt && !datum) {
    m = rest.match(/\s(am\s+|den\s+)?(\d{1,2})\.?\s+(januar|jan|februar|feb|märz|mär|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez)\.?(\s+(\d{4}))?(?=[\s.,!?])/i);
    if (m) {
      var mn = ['jan', 'feb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'];
      var mon = mn.indexOf(m[3].toLowerCase().slice(0, 3));
      var tg = parseInt(m[2], 10), jr = m[5] ? parseInt(m[5], 10) : heute.getFullYear();
      datum = new Date(jr, mon, tg);
      if (!m[5] && datum.getDate() !== tg) datum = new Date(jr + 1, mon, tg);
      if (datum.getDate() !== tg) return { fehler: 'Den ' + tg + '. ' + AP_MONATE[mon].charAt(0).toUpperCase() + AP_MONATE[mon].slice(1) + ' gibt es nicht. 🙈' };
      if (!m[5] && datum < heute) datum = new Date(jr + 1, mon, tg);
      wegTag(m[0]);
    }
  }

  // 4c) Nur Tag im Monat: "am 24." → dieser oder nächster Monat
  if (!exakt && !datum) {
    m = rest.match(/\s(am|den|dem|zum)\s+(\d{1,2})\.(?=\s|$)/i);
    if (m) {
      var t4 = parseInt(m[2], 10);
      if (t4 >= 1 && t4 <= 31) {
        var d4 = new Date(heute.getFullYear(), heute.getMonth(), t4);
        if (d4.getDate() !== t4 || d4 < heute) {
          d4 = new Date(heute.getFullYear(), heute.getMonth() + 1, t4);
          if (d4.getDate() !== t4) d4 = new Date(heute.getFullYear(), heute.getMonth() + 2, t4);
        }
        datum = d4; wegTag(m[0]);
      }
    }
  }

  // Steht beim Datum noch ein Wochentag ("Freitag, 19.12.")? → entfernen und prüfen
  if (datum && !exakt) {
    m = rest.match(/\s(am\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag),?(?=[\s.,!?])/i);
    if (m) {
      var wt = AP_WOCHENTAGE.indexOf(m[2].toLowerCase());
      if (inWochen !== null) { datum = wochentagAb(wt, true); datum = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + 7 * inWochen); }   // "Freitag in 2 Wochen"
      else if (wt !== datum.getDay()) annahmen.push('Der ' + datum.getDate() + '.' + (datum.getMonth() + 1) + '. ist ein ' + apGross(AP_WOCHENTAGE[datum.getDay()]) + ', kein ' + apGross(m[2].toLowerCase()) + ' – ich hab das Datum genommen.');
      wegTag(m[0]);
    }
  }

  // 5) heute / morgen / übermorgen  ("morgen früh" → morgen; "morgens" ist eine Tageszeit)
  if (!exakt && !datum) {
    m = rest.match(/\s(heute|überübermorgen|übermorgen|morgen)(?=[\s.,!?])/i);
    if (m) {
      var w = m[1].toLowerCase();
      datum = plusTage(w === 'heute' ? 0 : w === 'morgen' ? 1 : w === 'übermorgen' ? 2 : 3);
      wegTag(m[0]);
      // "morgen, Donnerstag, um 9" → der passende Wochentag gehört zum Datum, nicht in den Titel
      m = rest.match(/\s(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag),?(?=[\s.,!?])/i);
      if (m && AP_WOCHENTAGE.indexOf(m[1].toLowerCase()) === datum.getDay()) wegTag(m[0]);
    }
  }

  // 6) Wochentag mit Woche: "Freitag nächste Woche", "nächste Woche Freitag", "übernächsten Freitag"
  if (!exakt && !datum) {
    var WT = '(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)';
    var NW = '(nächste|nächsten|kommende|kommenden)\\s+woche';
    m = rest.match(new RegExp('\\s(am\\s+)?' + WT + '\\s+(in\\s+der\\s+)?' + NW + ENDE, 'i'));
    var wtName = null, wochePlus = 0;
    if (m) { wtName = m[2]; wochePlus = 1; }
    if (!m) {
      m = rest.match(new RegExp('\\s(in\\s+der\\s+)?' + NW + '\\s+(am\\s+)?' + WT + ENDE, 'i'));
      if (m) { wtName = m[4]; wochePlus = 1; }
    }
    if (!m) {
      m = rest.match(new RegExp('\\s(am\\s+)?(übernächsten|übernächste)\\s+' + WT + ENDE, 'i'));
      if (m) { wtName = m[3]; wochePlus = 2; }
    }
    if (m) {
      var zielTag = AP_WOCHENTAGE.indexOf(wtName.toLowerCase());
      if (wochePlus === 1) {
        datum = new Date(montagDieserWoche().getTime());
        datum = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + 7 + (zielTag + 6) % 7);
      } else {
        datum = wochentagAb(zielTag, false); datum = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + 7);
      }
      gesagtWochentag = zielTag;
      wegTag(m[0]);
    }
  }

  // 7) Wochentag: "Freitag", "am Freitag", "nächsten Freitag", "diesen Freitag"
  if (!exakt && !datum) {
    m = rest.match(/\s((am|nächsten|nächste|kommenden|kommende|diesen|diese)\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)(?=[\s.,!?])/i);
    if (m) {
      var ziel = AP_WOCHENTAGE.indexOf(m[3].toLowerCase());
      datum = wochentagAb(ziel, false);  // "Freitag" am Freitag = nächste Woche
      if (ziel === heute.getDay()) annahmen.push('Heute ist selbst ' + apGross(AP_WOCHENTAGE[ziel]) + ' – ich hab den nächsten genommen.');
      gesagtWochentag = ziel;
      wegTag(m[0]);
    }
  }

  // 8) Wochenende, nächste Woche, Monatsende, nächsten Monat
  if (!exakt && !datum) {
    m = rest.match(/\s(am\s+|dieses\s+|übers?\s+|nächstes\s+|kommendes\s+)?wochenende(?=[\s.,!?])/i);
    if (m) {
      var naechstes = /nächstes|kommendes/i.test(m[1] || '');
      if (naechstes) datum = new Date(montagDieserWoche().getFullYear(), montagDieserWoche().getMonth(), montagDieserWoche().getDate() + 12);
      else datum = heute.getDay() === 6 ? heute : wochentagAb(6, true);   // sonntags: nächstes Wochenende
      annahmen.push('Fürs Wochenende hab ich Samstag genommen.');
      wegTag(m[0]);
    }
  }
  if (!exakt && !datum) {
    m = rest.match(/\s(in\s+der\s+|ab\s+)?(nächste|nächsten|kommende|kommenden)\s+woche(?=[\s.,!?])/i);
    if (m) {
      var mo = montagDieserWoche();
      datum = new Date(mo.getFullYear(), mo.getMonth(), mo.getDate() + 7);
      annahmen.push('Für „nächste Woche“ hab ich Montag genommen.');
      wegTag(m[0]);
    }
  }
  if (!exakt && !datum) {
    m = rest.match(/\s(am\s+|zum\s+)?(monatsende|ende\s+des\s+monats|ende\s+(des\s+)?(diesen|dieses)\s+monats)(?=[\s.,!?])/i);
    if (m) { datum = new Date(heute.getFullYear(), heute.getMonth() + 1, 0); wegTag(m[0]); }
  }
  if (!exakt && !datum) {
    m = rest.match(/\s(anfang\s+)?(nächsten|nächster|kommenden)\s+monat(s)?(?=[\s.,!?])/i);
    if (m) {
      datum = new Date(heute.getFullYear(), heute.getMonth() + 1, 1);
      annahmen.push('Für „nächsten Monat“ hab ich den 1. genommen.');
      wegTag(m[0]);
    }
  }

  // 9) Uhrzeit
  var morgensGesagt = /\s(früh|morgens|morgen\s+früh|vormittags|vormittag|nachts|nacht)(?=[\s.,!?])/i.test(rest);
  var T = '(\\d{1,2})(?:[:.](\\d{2}))?';
  var mitNull = false;
  if (!exakt) {
    // 9a) Zeitraum: "von 14 bis 16 Uhr", "14-16 Uhr", "14:00-15:30", "zwischen 10 und 12"
    m = rest.match(new RegExp('\\s(?:von|zwischen|ab)\\s+' + T + '(?:\\s*uhr)?\\s*(?:bis|und|-)\\s*' + T + '(\\s*uhr)?' + ENDE, 'i'))
      || rest.match(new RegExp('\\s(?:um\\s+)?' + T + '\\s*(?:-|bis)\\s*' + T + '(\\s*uhr)' + ENDE, 'i'))
      || rest.match(new RegExp('\\s(?:um\\s+)?(\\d{1,2}):(\\d{2})\\s*(?:-|bis)\\s*(\\d{1,2}):(\\d{2})()' + ENDE, 'i'));
    if (m) {
      stunde = parseInt(m[1], 10); minute = m[2] ? parseInt(m[2], 10) : 0;
      if (/^0\d$/.test(m[1])) mitNull = true;
      endStunde = parseInt(m[3], 10); endMinute = m[4] ? parseInt(m[4], 10) : 0;
      weg(m[0]);
    }
  }
  if (!exakt && stunde === null) {
    // 9b) "viertel nach 3", "viertel vor 4", "dreiviertel 4", "10 nach 3", "5 vor 12", "halb 10"
    var H = AP_STUNDE_RE;
    m = rest.match(new RegExp('\\s(?:um\\s+)?(viertel|\\d{1,2}|fünf|zehn|zwanzig)\\s+(nach|vor)\\s+(halb\\s+)?' + H + '(\\s*uhr)?' + ENDE, 'i'));
    if (m) {
      var basis = stdZahl(m[4]), off = m[1].toLowerCase() === 'viertel' ? 15 : stdZahl(m[1]);
      if (basis !== null && off !== null && off < 60) {
        var gesamt = (m[3] ? (basis - 1) * 60 + 30 : basis * 60) + (m[2].toLowerCase() === 'nach' ? off : -off);
        gesamt = (gesamt + 1440) % 1440;
        stunde = Math.floor(gesamt / 60) || 12; minute = gesamt % 60; weg(m[0]);   // "viertel vor 1" = 12:45 (nachts → 0:45, s. u.)
      }
    }
    if (stunde === null) {
      m = rest.match(new RegExp('\\s(?:um\\s+)?(dreiviertel|viertel|halb)\\s+' + H + '(\\s*uhr)?' + ENDE, 'i'));
      if (m) {
        var b9 = stdZahl(m[2]), art = m[1].toLowerCase();
        if (b9 !== null) {
          stunde = b9 - 1; minute = art === 'halb' ? 30 : art === 'viertel' ? 15 : 45;
          if (stunde < 0) stunde = 23;
          if (stunde === 0) stunde = 12;   // "halb 1" = 12:30 ("halb 1 nachts" → 0:30, s. u.)
          weg(m[0]);
        }
      }
    }
    if (stunde === null) {
      m = rest.match(/\s(um\s+|gegen\s+|ab\s+|§\s+)?(\d{1,2})[:.](\d{2})(\s*uhr)?(?=[\s.,!?])/i);
      if (m && (m[1] || m[4] || m[0].indexOf(':') >= 0)) {
        stunde = parseInt(m[2], 10); minute = parseInt(m[3], 10); weg(m[0]);
        if (/^0\d$/.test(m[2])) mitNull = true;   // "06:00" ist eindeutig früh
      }
    }
    if (stunde === null) {
      m = rest.match(new RegExp('\\s((?:um|gegen|ab)\\s+' + H + '(\\s*uhr)?|' + H.replace('eins|', 'eins|ein|') + '\\s*uhr)' + ENDE, 'i'));
      if (m) {
        var hz = stdZahl(m[2] || m[4]);
        if (hz !== null) { stunde = hz; minute = 0; weg(m[0]); }
      }
    }
  }
  // 9b2) Zahl nach der Tageszeit, wenn sie dazu passt: "heute Abend 8 Kino", "morgen früh 6 Flug" (nicht "heute Abend 2 Pizzen")
  if (!exakt && stunde === null && !ganz) {
    m = rest.match(/\s(abends?|nachmittags?|früh|morgens)\s+(\d{1,2})(?=[\s,!?])(?!\s*(\.|uhr|min|std|stunde|stück|leute|personen))/i);
    var nz = m ? parseInt(m[2], 10) : 0;
    if (m && (/^abend/i.test(m[1]) ? nz >= 5 && nz <= 11 : /^nach/i.test(m[1]) ? nz >= 1 && nz <= 6 : nz >= 4 && nz <= 10)) {
      stunde = nz; minute = 0; rest = rest.replace(m[0], ' ' + m[1]);
    }
  }
  // 9c) Nackte Zahl direkt nach dem Tag ("morgen 10 Zahnarzt") oder ganz am Ende ("Zahnarzt morgen 10")
  if (!exakt && stunde === null && datum && !ganz) {
    m = rest.match(/§\s+(\d{1,2})(?=[\s,!?])(?!\s*(\.|uhr|min|std|stunde|tag|woche|monat|mal|x\s|euro|€|%|kg|km|g\s|l\s|leute|personen|stück|seiten|kapitel))/i);
    if (!m || parseInt(m[1], 10) < 7) m = rest.match(/\s(\d{1,2})\s*[.!?]?\s*$/);   // kleine Zahl vorne ist eher eine Anzahl ("2 Pakete")
    if (m && parseInt(m[1], 10) <= 23) {
      stunde = parseInt(m[1], 10); minute = 0;
      rest = rest.slice(0, m.index) + ' ' + (m[0].charAt(0) === '§' ? '§ ' : '') + rest.slice(m.index + m[0].length);
    }
  }
  if (stunde !== null && (stunde > 24 || minute > 59 || (endStunde !== null && (endStunde > 24 || endMinute > 59))))
    return { fehler: 'Die Uhrzeit verstehe ich leider nicht. Schreib sie z. B. so: 14:30' };
  if (stunde === 24) { stunde = 0; if (datum && !ganz) datum = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + 1); }   // "heute 24 Uhr" = heute Nacht

  // 10) Dauer: "für 2 Stunden", "2 Std lang", "für 90 Minuten", "für eine halbe Stunde"
  m = rest.match(/\s(für\s+)?(eine\s+)?halbe\s+stunde(\s+lang)?(?=[\s.,!?])/i);
  if (m && (m[1] || m[3])) { dauerMin = 30; weg(m[0]); }
  if (dauerMin === null) {
    m = rest.match(new RegExp('\\s(?:für\\s+)?' + Z + '\\s*(minute|minuten|min|stunde|stunden|std|h)(\\s+lang)?' + ENDE, 'i'));
    if (m && (/\sfür\s/i.test(m[0]) || m[3])) {
      dauerMin = Math.round(apZahl(m[1]) * (/^min/i.test(m[2]) ? 1 : 60));
      if (dauerMin > 0 && dauerMin <= 24 * 60) weg(m[0]); else dauerMin = null;
    }
  }

  // 11) Tageszeit-Wörter
  m = rest.match(/\s(abends|abend|nachmittags|nachmittag|früh|morgens|vormittags|vormittag|mittags|mittag|nachts|nacht)(?=[\s.,!?])/i);
  if (m) {
    var tz = m[1].toLowerCase();
    if (stunde !== null && stunde < 12 && /abend|nachmittag/.test(tz)) { stunde += 12; if (endStunde !== null && endStunde < 12) endStunde += 12; }
    if (stunde !== null && stunde === 12 && /nacht/.test(tz)) stunde = 0;
    if (stunde !== null && stunde < 12 && /nacht/.test(tz) && stunde >= 7) stunde += 12;
    if (stunde === null && !exakt && !ganz) {
      stunde = /abend/.test(tz) ? 18 : /nachmittag/.test(tz) ? 15 : /^vormittag/.test(tz) ? 10 : /mittag/.test(tz) ? 12 : /nacht/.test(tz) ? 22 : 8;
      // "heute Abend" um 20 Uhr → 21:00 statt schon vorbei
      if ((!datum || datum.getTime() === heute.getTime()) && stunde <= jetzt.getHours() && jetzt.getHours() < 23 &&
          (/abend|nacht/.test(tz) || jetzt.getHours() < stunde + 3)) { stunde = jetzt.getHours() + 1; if (!datum) datum = heute; }
      annahmen.push('„' + apGross(tz) + '“ hab ich als ' + apZweistellig(stunde) + ':00 verstanden.');
    }
    // "heute Nacht um 2" → nach Mitternacht, also morgen
    if (stunde !== null && stunde < 6 && /nacht/.test(tz) && datum && datum.getTime() === heute.getTime() &&
        stunde * 60 + minute <= jetzt.getHours() * 60 + jetzt.getMinutes()) datum = plusTage(1);
    weg(m[0]);
  }
  // "halb 5" / "um 3" meint fast immer nachmittags – außer "früh"/"morgens" steht dabei
  if (stunde !== null && stunde >= 1 && stunde <= 6 && !morgensGesagt && !mitNull && !(m && /abend|nachmittag|nacht/i.test(m[1]))) {
    var vorher12 = stunde;
    stunde += 12;
    if (endStunde !== null && endStunde < 12) endStunde += 12;
    annahmen.push('„' + vorher12 + (minute ? ':' + apZweistellig(minute) : '') + '“ hab ich als ' + apZweistellig(stunde) + ':' + apZweistellig(minute) + ' verstanden (nachmittags).');
  }
  // "heute um 8" um 10:30 → 20:00 (morgens ist schon vorbei)
  if (stunde !== null && stunde >= 7 && stunde <= 11 && !morgensGesagt && !mitNull && datum && datum.getTime() === heute.getTime() && (endStunde === null || endStunde < 12) &&
      (stunde * 60 + minute) <= (jetzt.getHours() * 60 + jetzt.getMinutes()) && (stunde + 12) * 60 + minute > jetzt.getHours() * 60 + jetzt.getMinutes()) {
    annahmen.push('„' + stunde + (minute ? ':' + apZweistellig(minute) : '') + '“ ist heute früh schon vorbei – ich hab ' + (stunde + 12) + ':' + apZweistellig(minute) + ' genommen.');
    stunde += 12; if (endStunde !== null && endStunde < 12) endStunde += 12;
  }
  // Ende vor Beginn: "10-2 Uhr" → 10–14 Uhr; "22-2 Uhr" bleibt 2 Uhr (nächster Tag)
  if (endStunde !== null && stunde !== null && endStunde * 60 + endMinute <= stunde * 60 + minute && endStunde < 12 &&
      (endStunde + 12) * 60 + endMinute > stunde * 60 + minute) endStunde += 12;

  // Zeitpunkt zusammenbauen
  var start;
  var titelVorschau = apTitel(rest);
  if (exakt) {
    start = exakt;
  } else if (!datum && stunde === null) {
    var tv = titelVorschau || 'Zahnarzt';
    return { fehler: 'Gern! Wann denn? 🙂 Schreib zum Beispiel: „morgen 9 Uhr ' + tv + '“', frage: 'wann', titel: titelVorschau,
             vorschlaege: [apVorschlagHeute(jetzt, tv), 'Morgen 9 Uhr ' + tv, apGross(AP_WOCHENTAGE[(jetzt.getDay() + 2) % 7]) + ' 18 Uhr ' + tv] };
  } else if (ganz && datum) {
    start = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate());
  } else {
    if (stunde === null) {
      if (datum && datum.getTime() === heute.getTime()) {
        // "heute Wäsche" ohne Uhrzeit → nächste volle Stunde
        var naechste = new Date(jetzt.getTime() + 60 * 60000);
        stunde = naechste.getHours(); minute = 0;
        if (naechste.getDate() !== jetzt.getDate() || stunde < 9) stunde = Math.max(stunde, 9);
        annahmen.push('Keine Uhrzeit genannt – ich hab ' + apZweistellig(stunde) + ':00 genommen.'); ohneZeit = true;
      } else {
        stunde = 9; minute = 0;                                     // nur Tag genannt -> 9:00
        annahmen.push('Keine Uhrzeit genannt – ich hab 9:00 genommen.'); ohneZeit = true;
      }
    }
    if (!datum) {                                                  // nur Uhrzeit -> heute oder morgen
      datum = heute;
      if (new Date(heute.getFullYear(), heute.getMonth(), heute.getDate(), stunde, minute) <= jetzt) {
        // "um 3" um 14 Uhr → lieber heute 15:00 als morgen 3:00 (schon erledigt); sonst morgen
        datum = plusTage(1);
        annahmen.push(apZweistellig(stunde) + ':' + apZweistellig(minute) + ' ist heute schon vorbei – also morgen.');
      }
    }
    start = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate(), stunde, minute);
  }

  var ganzOk = ganz && datum && (bisDatum || datum) >= heute;   // ganztägig heute ist noch nicht vorbei
  if (start <= jetzt && !ganzOk) {
    var tt = titelVorschau || '';
    var vs = [];
    if (start >= heute && start < plusTage(1)) vs.push('Morgen ' + apZweistellig(start.getHours()) + ':' + apZweistellig(start.getMinutes()) + ' ' + tt);
    vs.push('In 30 Minuten ' + tt);
    return { fehler: 'Hoppla, ' + apUhrText(start, jetzt) + ' ist schon vorbei. 🙈', vorschlaege: vs.map(function (x) { return x.trim(); }) };
  }
  if (start.getTime() - jetzt.getTime() > 5 * 365 * 86400000) return { fehler: 'Das ist mir zu weit in der Zukunft. 😅 Nimm ein Datum in den nächsten 5 Jahren.' };

  var ende = null;
  if (ganz) {
    var letzter = bisDatum || datum || new Date(start.getFullYear(), start.getMonth(), start.getDate());
    ende = new Date(letzter.getFullYear(), letzter.getMonth(), letzter.getDate() + 1);
  } else if (endStunde !== null) {
    ende = new Date(start.getFullYear(), start.getMonth(), start.getDate(), endStunde, endMinute);
    if (ende <= start) ende = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1, endStunde, endMinute);   // nicht +24 h (Zeitumstellung)
  } else if (dauerMin) {
    ende = new Date(start.getTime() + dauerMin * 60000);
  }

  var titel = titelVorschau;
  if (!titel) return { fehler: 'Und was soll ich eintragen? 🙂 Zum Beispiel: „' + apWannKurz(start, jetzt) + ' Zahnarzt“', frage: 'was', ergaenzen: apWannKurz(start, jetzt) + ' ' };
  var r = { titel: titel, start: start, erinnerung: erinnerung, annahmen: annahmen };
  if (ohneZeit) r.ohneZeit = true;
  if (vorherMin !== null) r.vorher = [vorherMin];
  if (ohneErinnerung) r.vorher = [];
  if (ende) r.ende = ende;
  if (ganz) r.ganz = true;
  return r;
}

function apGross(w) { w = String(w || ''); return w.charAt(0).toUpperCase() + w.slice(1); }
function apZweistellig(n) { return (n < 10 ? '0' : '') + n; }
function apUhrText(d, jetzt) {
  var heute = new Date((jetzt || new Date()).getTime()); heute.setHours(0, 0, 0, 0);
  var z = apZweistellig(d.getHours()) + ':' + apZweistellig(d.getMinutes());
  return d >= heute && d < new Date(heute.getTime() + 86400000) ? 'heute ' + z : apDatumText(d);
}
// "morgen 9:00" / "Fr 19.12. 14:30" – kurz und so, dass AP es selbst wieder versteht
function apWannKurz(d, jetzt) {
  var heute = new Date((jetzt || new Date()).getTime()); heute.setHours(0, 0, 0, 0);
  var tag = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  var diff = Math.round((tag - heute) / 86400000);
  var z = apZweistellig(d.getHours()) + ':' + apZweistellig(d.getMinutes());
  if (diff === 0) return 'heute ' + z;
  if (diff === 1) return 'morgen ' + z;
  return d.getDate() + '.' + (d.getMonth() + 1) + '. ' + z;
}
function apVorschlagHeute(jetzt, titel) {
  var h = jetzt.getHours() + 1;
  if (h < 18) return 'Heute ' + Math.max(h + (jetzt.getMinutes() > 30 ? 1 : 0), 9) + ' Uhr ' + titel;
  if (h < 22) return 'Heute ' + h + ' Uhr ' + titel;
  return 'In 30 Minuten ' + titel;
}

// Übrig gebliebene Füllwörter entfernen -> Titel
function apTitel(rest) {
  var t = ' ' + String(rest).replace(/§/g, ' ') + ' ';
  // „Kannst du mir morgen früh sagen, dass ich Sportzeug brauche“ → „Sportzeug brauche“
  if (/\s(kannst|könntest)\s+du\s+(mir|mich)\s/i.test(t)) t = t.replace(/\s(kannst|könntest)\s+du\s+(mir|mich)\s/i, ' ').replace(/\s(sagen|erinnern),?\s+(dass|daran,?\s+dass)\s+(ich|wir)\s/i, ' ');
  t = t.replace(/\s(bitte|termin:?|trag|trage|eintragen|notier|notiere|speicher|speichere)(?=[\s.,!?:])/gi, ' ');
  t = t.replace(/\s(erinner(e|n)?\s+(mich|uns)|denk\s+(dran|daran)|vergiss\s+nicht)(?=[\s.,!?])/gi, ' ');
  t = t.replace(/\s+/g, ' ').trim();
  for (var i = 0; i < 3; i++) {
    t = t.replace(/^(am|um|an|dass|daran,?|dran,?|zu|ich|mich|für|und|von|bis|ab|,|:|-)\s+/i, '');
    if (/^\S+\s+\S/.test(t)) t = t.replace(/^(der|die|das|den|dem|meine|meinen|meinem|meiner|mein)\s+/i, '');
    t = t.replace(/^(ich\s+)?(habe|hab|muss|will|möchte|soll|sollte)\s+(ich\s+)?/i, '');
    t = t.replace(/^(einen|ein|eine)\s+/i, '');
    t = t.replace(/^(beim|bei\s+der|bei\s+dem|zum|zur)\s+/i, '');
  }
  t = t.replace(/(\s+(am|um|an|ein|und|von|bis|,))+$/i, '');
  // "rauszubringen" → "rausbringen", "Mama anzurufen" → "Mama anrufen", "Geschenk zu kaufen" → "Geschenk kaufen"
  t = t.replace(/(^|\s)(raus|rein|an|ab|auf|aus|ein|mit|zurück|weg|vor|nach|um|her|hin|durch|los|fest|frei|weiter|vorbei|hoch|runter|abzu|zusammen)zu([a-zäöüß]{3,}en)(?=[\s.,!?]|$)/gi, '$1$2$3');
  t = t.replace(/\s+zu\s+([a-zäöüß]{3,}en)$/i, ' $1');
  t = t.replace(/^[\s.,:!?-]+|[\s.,:!?-]+$/g, '');
  if (/^mit\s+\S/i.test(t)) t = 'Treffen ' + t;       // "Termin mit Lisa" → "Treffen mit Lisa"
  if (!t) return '';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// "Fr 12.12. um 09:00"
function apDatumText(d) {
  var tage = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  return tage[d.getDay()] + ' ' + zz(d.getDate()) + '.' + zz(d.getMonth() + 1) + '. um ' + zz(d.getHours()) + ':' + zz(d.getMinutes());
}
