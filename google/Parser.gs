// AP – versteht kurze deutsche Sätze wie "Morgen 9 Uhr Zahnarzt".
// Keine KI: feste Regeln, damit es schnell, kostenlos und vorhersehbar ist.
// Diese Datei läuft zweimal: bei Google (Parser.gs) und in der App als parser.js
// (Live-Vorschau beim Tippen). Beide Dateien müssen gleich sein – der Test prüft das.

var AP_WOCHENTAGE = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
var AP_MONATE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
var AP_ZAHLWOERTER = { ein: 1, eine: 1, einer: 1, einem: 1, einen: 1, zwo: 2, sechzig: 60, neunzig: 90, anderthalb: 1.5, eineinhalb: 1.5, einhalb: 1.5, zweieinhalb: 2.5, dreieinhalb: 3.5, viereinhalb: 4.5 };
// Wer diktiert, bekommt Zahlen oft als Wort: null bis neunzehn, dann alles bis neunundfünfzig
'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn'.split(' ').forEach(function (w, i) { AP_ZAHLWOERTER[w] = i; });
['zwanzig', 'dreißig', 'vierzig', 'fünfzig'].forEach(function (z, i) {
  AP_ZAHLWOERTER[z] = i * 10 + 20;
  ['ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'].forEach(function (e, j) { AP_ZAHLWOERTER[e + 'und' + z] = i * 10 + 21 + j; });
});
var AP_WORT_RE = '(?:(?:ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und)?(?:zwanzig|dreißig|vierzig|fünfzig)|(?:drei|vier|fünf|sech|sieb|acht|neun)zehn|null|eins|zwei|zwo|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf';
var AP_ZAHL_RE = '(\\d+(?:[.,]5)?|(?:ein|zwei|drei|vier)?einhalb|anderthalb|sechzig|neunzig|' + AP_WORT_RE + '|ein(?:e[rmn]?)?)';
var AP_STUNDE_RE = '(\\d{1,2}|' + AP_WORT_RE + ')';

function apZahl(wort) {
  var w = String(wort).toLowerCase().replace(',', '.');
  if (/^\d+(\.5)?$/.test(w)) return parseFloat(w);
  return AP_ZAHLWOERTER.hasOwnProperty(w) ? AP_ZAHLWOERTER[w] : null;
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
  heit: 'heute', morjen: 'morgen', kuerzlich: 'kürzlich', mcih: 'mich', mihc: 'mich', imch: 'mich',
  ner: 'einer', nem: 'einem', abens: 'abends', abnds: 'abends', nachmitags: 'nachmittags', vormitags: 'vormittags'
};
var AP_KURZTAGE = { mo: 'montag', di: 'dienstag', mi: 'mittwoch', do: 'donnerstag', fr: 'freitag', sa: 'samstag', so: 'sonntag' };
// Echte Wörter, die nur zufällig einem Wochentag/Monat ähneln
var AP_KEIN_TIPPFEHLER = /^(montage|montags|dienstags|mittwochs|donnerstags|freitags|samstags|sonntags|sonntage|freitage|feiertag|geburtstag|samstage|monat|monate|monats|dienste|dienstes|augusta)$/;

// Zeiten als Wort in Ziffern, nur wo wirklich eine Zeit gemeint ist: „um zwanzig Uhr dreißig“ → „um 20 Uhr 30“, „am fünfzehnten“ → „am 15.“. „zwanzig Eier“ bleibt
var AP_ORD_RE = '((?:(?:drei|vier|fünf|sech|sieb|acht|neun)zehnt|(?:(?:ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und)?(?:zwanzig|dreißig)st|erst|zweit|dritt|viert|fünft|sechst|siebt|siebent|acht|neunt|zehnt|elft|zwölft|\\d{1,2}s?t)e[rnsm]?)';
function apOrdnung(w) {
  w = w.toLowerCase().replace(/e[rnsm]?$/, '');
  return { erst: 1, dritt: 3, siebt: 7, acht: 8 }[w] || parseInt(w, 10) || apZahl(w.replace(/t$/, '')) || apZahl(w.replace(/st$/, ''));
}
// „um zehn Minuten verschieben“, „ab zwei Personen“, „9 bis 11 Leute“: gezählt wird hier etwas anderes als Stunden
var AP_ZAEHLT = '(?!\\s*(?:min|minuten?|std|stunden?|tage?n?|wochen?|monaten?|jahren?|jährig|leuten?|personen|gästen?|kindern?|freunden?|männern?|frauen|stück|euro|€|cent|prozent|%|mal|x|kilo|kg|gramm|liter|meter|km|grad|seiten?|kapiteln?|karten|plätzen?|kisten|flaschen|packungen|dosen|tabletten|paketen?|teilen?|runden|punkten?)(?=[\\s.,!?]))';
// Eine Uhrzeit in jeder Schreibweise, nach dem Normalisieren also mit Ziffern: „14“, „14:30“, „halb 8“, „viertel nach 3“, „kurz vor 8“
var AP_ZEIT_RE = '((?:halb|viertel|dreiviertel)\\s+\\d{1,2}|(?:viertel|kurz|\\d{1,2})\\s+(?:nach|vor)\\s+(?:halb\\s+)?\\d{1,2}|\\d{1,2}(?:[:.]\\d{2})?)';
function apMinuten(s) {
  var m = String(s).toLowerCase().match(/^(?:(halb|viertel|dreiviertel)\s+|(viertel|kurz|\d{1,2})\s+(nach|vor)\s+(halb\s+)?)?(\d{1,2})(?:[:.](\d{2}))?$/); if (!m) return null;
  var v = m[2] === 'viertel' ? 15 : m[2] === 'kurz' ? 5 : parseInt(m[2] || 0, 10), n = m[5] * 60 + parseInt(m[6] || 0, 10) + (m[1] ? { halb: -30, viertel: -45, dreiviertel: -15 }[m[1]] : (m[4] ? -30 : 0) + (m[3] === 'vor' ? -v : v));
  return (m[1] || m[2]) && n < 60 ? n + (n < 0 ? 1440 : 720) : n;   // „halb 1“ = 12:30
}
var AP_KEIN_TAG = '(?!\\s+(?:und\\s+(?:zweite|dritte|letzte)|\\S*weihnacht|advent|oster|pfingst|schul|ferien|arbeits|spiel|hochzeit|geburt|(?:\\S*(?:tage?n?|tages|woche|wochen|wochenende|monat|jahr|jahres|quartal|semester|stunde|stock|stockwerk|etage|platz|mal|versuch|termin|treffen|teil|klasse|kind|besuch|gang|halbzeit|runde|reihe|hilfe|date|elternabend))(?=[\\s.,!?])))';   // was nach „am dritten …“ kein Datum ist: Advent, Stock, Versuch
// Die großen Mustertabellen baut AP beim ersten Satz und nicht schon beim Öffnen
function apErst(baue) { var da; return function () { return da || (da = baue()); }; }
var AP_ZEITWORTE = apErst(function () {
  var W = '(' + AP_WORT_RE + ')', E = '(?=[\\s.,!?:;-])', MO = '(?:' + AP_MONATE.join('|') + '|jan|feb|mär|apr|jun|jul|aug|sept?|okt|nov|dez)', WT = '(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)';
  var ZAEHLT = AP_ZAEHLT;
  var ADJ = AP_KEIN_TAG;
  var CA = '(?:so|etwa|ungefähr|circa|zirka|ca\\.?|genau|exakt|pünktlich|spätestens|frühestens|punkt|schlag)', ZEIT = '(?:\\d{1,2}(?:[:.]\\d{2})?\\s*(?:uhr|h(?=[\\s.,!?]))|(?:halb|viertel|dreiviertel|viertel\\s+(?:nach|vor)|kurz\\s+(?:nach|vor)|\\d{1,2}\\s+(?:nach|vor))\\s+\\d)';
  function zahl(w) { return /^\d/.test(w) ? w : String(apZahl(w)); }
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  function r(muster) { return new RegExp(muster, 'gi'); }
  return [
    [/fuenf/gi, 'fünf'], [/zwoelf/gi, 'zwölf'], [/dreissig/gi, 'dreißig'], [/\ssonnabend/gi, ' Samstag'], [/(\s(?:mon|diens|donners|frei|sams|sonn))tach/gi, '$1tag'], [/\sauf\s+d['’]?\s*nacht(?=[\s.,!?])/gi, ' abends'],
    [r('\\s(am|bis|ab|jeden|nächsten|kommenden|diesen|nächste\\s+woche)\\s+(mo|di|mi|do|fr|sa|so)\\.?(?=[\\s,!?])'), function (x, v, k) { return ' ' + v + ' ' + (k === 'so' && /^(ab|bis)$/i.test(v) ? k : AP_KURZTAGE[k.toLowerCase()]); }],
    [/\s(?:(?:um|gegen)\s+)?mitternacht(?=[\s.,!?])/gi, ' um 24 Uhr'], [/\s(?:am\s+|zum\s+)?(monats|jahres)(ende|anfang|mitte)(?=[\s.,!?])/gi, function (x, a, b) { return ' ' + b.toLowerCase() + ' des ' + a.toLowerCase(); }],
    [/\sin\s+acht\s+tagen(?=[\s.,!?])/gi, ' in 1 Woche'], [/\sin\s+(?:14|vierzehn)\s+tagen(?=[\s.,!?])/gi, ' in 2 Wochen'], [r('(\\s(?:heute|morgen|' + WT + '))\\s+in\\s+8\\s+tagen(?=[\\s.,!?])'), '$1 in 1 Woche'],
    [/\sdrei\s+viertel(?=\s+(?!stunde))/gi, ' dreiviertel'],
    [r('\\s(\\d{1,2}|' + AP_WORT_RE + ')(?:\\s+minuten)?\\s+(nach|vor)\\s+(halb\\s+)?(\\d{1,2}|' + AP_WORT_RE + ')e?' + E + ZAEHLT), function (x, a, v, halb, b) { return ' ' + zahl(a) + ' ' + v + ' ' + (halb || '') + zahl(b); }],
    [r('\\s(halb|dreiviertel|viertel(?:\\s+(?:nach|vor))?|kurz\\s+(?:nach|vor))\\s+' + W + 'e?' + E + ZAEHLT), function (x, a, b) { return ' ' + a + ' ' + zahl(b); }],
    [r('\\s(\\d{1,2}|ein|' + AP_WORT_RE + ')\\s*uhr(?=[\\s.,!?-])(?:\\s+(?:und\\s+)?' + W + E + ZAEHLT + ')?'), function (x, h, min, i, ganz) {   // „acht Uhr fünf“ ist eine Zeit, „acht Uhr zwei Pakete“ nicht
      var n = min ? apZahl(min) : null; if (n !== null && n < 10 && !/^\s*(?:$|[.,!?]|(?:ab|an|los|am|heute|morgen|nach|von|vom|mit|zum|zur|bei|beim|in|im|ist)\s)/i.test(ganz.slice(i + x.length))) n = null;
      return ' ' + (/^ein$/i.test(h) ? 1 : zahl(h)) + ' Uhr' + (n !== null ? ' ' + zz(n) : min ? ' ' + min : ''); }],
    [r('\\s(um|gegen|ab|bis|punkt|schlag)\\s+' + W + '(?:\\s+(zehn|fünfzehn|zwanzig|dreißig|vierzig|fünfundvierzig|fünfzig))?e?' + E + ZAEHLT), function (x, v, h, min) { return ' ' + v + ' ' + zahl(h) + (min ? ':' + apZahl(min) : ''); }],
    [r('\\s(von|zwischen)\\s+' + W + '(?=(?:\\s+uhr)?\\s+(?:bis|und)\\s)'), function (x, v, h) { return ' ' + v + ' ' + zahl(h); }], [r('(\\szwischen\\s+(?:halb\\s+)?\\d{1,2}(?:\\s+uhr)?\\s+und\\s+)' + W + E + ZAEHLT), function (x, v, h) { return v + zahl(h); }],
    [r('\\s' + W + '(?=(?:\\s+uhr)?\\s+bis\\s+(?:halb\\s+)?\\d{1,2}(?:[:.]\\d{2})?(?:\\s*uhr)?[\\s.,!?])' ), function (x, h) { return ' ' + zahl(h); }],
    [r('(\\s(?:heute|morgen|übermorgen|abends?|früh|' + WT + '))\\s+' + W + '(?=\\s*[.!?]?\\s*$)'), function (x, v, h) { return v + ' ' + zahl(h); }],
    [r('\\s' + AP_ORD_RE + '\\s+(?=' + MO + '[\\s.,!?])'), function (x, o) { return ' ' + apOrdnung(o) + '. '; }], [r('(\\s\\d{1,2})\\s+(?=' + MO + '[\\s.,!?])'), '$1. '],
    [r('(\\s(?:am|den|dem|vom|zum|bis))\\s+' + AP_ORD_RE + '\\s+' + AP_ORD_RE + E + ADJ), function (x, v, a, b) { return apOrdnung(b) < 13 ? v + ' ' + apOrdnung(a) + '.' + apOrdnung(b) + '.' : x; }],
    [r('(\\s(?:am|vom|jeden|ab\\s+dem|' + WT + ',?\\s+(?:den|dem|der)|bis\\s+zum|zum(?=\\s+\\S+\\s*(?:$|[a-zäöüß.,!?\\d]))))\\s+' + AP_ORD_RE + E + ADJ), function (x, v, o) { return v + ' ' + apOrdnung(o) + '.'; }],
    [r('\\s' + CA + '\\s+(?=(?:(?:um|gegen|ab)\\s+)?' + ZEIT + '|(?:um|gegen|ab)\\s+\\d)'), ' '], [r('\\s(um|gegen|ab|bis)\\s+' + CA + '\\s+(?=\\d|' + ZEIT + ')'), ' $1 '], [/\s(?:punkt|schlag)\s+(?=\d{1,2}[\s.,!?])/gi, ' um '],
    [/(\d(?:\s*uhr)?)\s+(?:rum|herum)(?=[\s.,!?])/gi, '$1'], [/\s([01]?\d|2[0-4])([0-5]\d)\s*uhr(?=[\s.,!?])/gi, ' $1:$2 Uhr'], [r('\\s(um|gegen|ab|bis)\\s+(\\d{1,2})\\s+([0-5]\\d)(?=[\\s,!?]|$)' + ZAEHLT), ' $1 $2:$3']
  ];
});
function apZeitworte(text) {
  var t = ' ' + text + ' ';
  AP_ZEITWORTE().forEach(function (x) { t = t.replace(x[0], x[1]); });
  return apFeste(apKorrigiert(t.trim()));
}
// Tage mit Namen: feste stehen als [Tag, Monat] da, bewegliche als Abstand zum Ostersonntag
var AP_FESTE = { heiligabend: [24, 12], weihnachten: [25, 12], silvester: [31, 12], neujahr: [1, 1], nikolaus: [6, 12], nikolaustag: [6, 12], valentinstag: [14, 2], halloween: [31, 10], rosenmontag: -48, faschingsdienstag: -47, aschermittwoch: -46, karfreitag: -2, ostern: 0, ostersonntag: 0, ostermontag: 1, vatertag: 39, himmelfahrt: 39, 'christi himmelfahrt': 39, pfingsten: 49, pfingstsonntag: 49, pfingstmontag: 50, fronleichnam: 60, muttertag: null };
var AP_FEST_RE = new RegExp('(^|\\s)(?:(am|an|zum?)\\s+)?(' + Object.keys(AP_FESTE).filter(function (x) { return x !== 'weihnachten'; }).join('|') + '|(?:[1-4]\\.|ersten?r?|zweiten?r?|dritten?r?|vierten?r?)\\s+(?:(?:weihnachts)?feiertag|weihnachtstag|advent))(?=[\\s.,!?]|$)', 'i');
function apOstern(j) {
  var a = j % 19, b = Math.floor(j / 100), c = j % 100, d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - c % 4) % 7, f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
  return new Date(j, Math.floor(f / 31) - 1, f % 31 + 1);
}
function apFesttag(name) {   // das nächste Mal ab heute
  var n = String(name).toLowerCase().replace(/^(?:der|die|das|den|dem)\s+/, ''), f = AP_FESTE[n], m = n.match(/^(\S+)\s+(w|a|f)\S+$/), z = m && apOrdnung(m[1]), h = new Date(), j, d; h.setHours(0, 0, 0, 0);
  for (j = h.getFullYear(); j < h.getFullYear() + 2; j++) {
    if (n === 'muttertag') { d = new Date(j, 4, 1); d.setDate(8 + (7 - d.getDay()) % 7); }
    else if (f !== undefined) d = f.length ? new Date(j, f[1] - 1, f[0]) : new Date(+apOstern(j) + f * 864e5 + 72e5);
    else if (!z || z > (m[2] === 'a' ? 4 : 2)) return null;
    else { d = new Date(j, 11, 24); d.setDate(m[2] === 'a' ? 24 - d.getDay() - 7 * (4 - z) : 24 + z); }
    d.setHours(0, 0, 0, 0); if (d >= h) return d;
  }
}
// Fragen, die ein Kalender an der Wand beantwortet: „Welcher Wochentag ist der 24.12.?“, „Wie viele Tage bis Weihnachten?“, „Wann ist Ostern?“. termin(name): Tag eines eigenen Termins
function apKalenderfrage(s, jetzt, termin) {
  function re(t) { return new RegExp(t.replace(/ /g, '\\s+'), 'i'); }
  function tagVon(w) { var e = apFesttag(w); if (e) return e; e = parseEintrag(w + ' X', jetzt); return e && !e.fehler && e.titel === 'X' ? e.start : termin ? termin(w) : null; }
  function name(d, art) { return apGross(AP_WOCHENTAGE[d.getDay()]) + ', ' + art + ' ' + d.getDate() + '.' + (d.getMonth() + 1) + '.' + (d.getFullYear() !== jetzt.getFullYear() ? d.getFullYear() + '.' : ''); }
  var m = s.match(re('^(?:was für ein|welcher|(?:auf|an) welche[nm]) (?:wochen)?tag (?:ist|war|wird|fällt|haben wir) (?:(?:denn|der|am|dann|dieses jahr) )*(.+)$')), d, n;
  if (m && (d = tagVon(m[1]))) return 'Das ist ein ' + name(d, 'der');
  if ((m = s.match(re('^wie (?:viele? (tage|wochen)|lange) (?:(?:sind|ist|dauert|es|noch|das|denn) )*(?:bis(?: zu[mr]?)?|zum|zur) (.+)$'))) && (d = tagVon(m[2]))) {
    n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate())) / 864e5);
    return (n < 1 ? 'Das ist heute' : /^w/i.test(m[1] || '') && n > 6 ? 'Noch ' + Math.floor(n / 7) + (n < 14 ? ' Woche' : ' Wochen') + (n % 7 ? ' und ' + n % 7 + (n % 7 > 1 ? ' Tage' : ' Tag') : '') : 'Noch ' + n + (n > 1 ? ' Tage' : ' Tag')) + '. Das ist ' + name(d, 'der');
  }
  if ((m = s.match(re('^wann (?:ist|sind) (?:dieses jahr )?(.+?)(?: dieses jahr)?$'))) && (d = apFesttag(m[1]))) return apGross(m[1]) + ' ist am ' + name(d, 'dem');
  return '';
}
function apFeste(t) {   // „Silvester bei Tim“, „Am zweiten Weihnachtstag Oma besuchen“
  var m = t.match(AP_FEST_RE), d; if (!m || /^(?:was|wann|wie|wo|welche|auf\s+welche|zeig|gibt|ist|hab|bin|noch)/i.test(t) || /(?:^|\s)(?:für|nach|vor|über|von|seit|ab|bis)$/i.test(t.slice(0, m.index)) || new RegExp('\\d{1,2}\\.\\s*(?:\\d|' + AP_MONATE.join('|') + ')', 'i').test(t.replace(m[3], '')) || !(d = apFesttag(m[3]))) return t;
  d = 'am ' + d.getDate() + '.' + (d.getMonth() + 1) + '.'; return (m[2] ? t.replace(m[0], m[1] + d) : t + ' ' + d) + (/\d\s*uhr|\d:\d|\s(?:um|ab|gegen|halb|viertel|von)\s+\S*\d|abends?(?:\s|$)|mittags?(?:\s|$)|früh(?:\s|$)|morgens|ganztägig/i.test(t) ? '' : ' ganztägig');
}
// Wiederholungen in den Worten, die der Kalender kennt: „einmal die Woche“ → wöchentlich, „immer am Montag“ → jeden Montag, „alle 14 Tage“ → alle 2 Wochen
var AP_TAKT = apErst(function () {
  var WOCHE = AP_WOCHENTAGE.slice(1).concat('sonntag'), WT = '(' + WOCHE.join('|') + ')', MONAT = AP_MONATE.join('|'), MAL = '(?:einmal|ein\\s+mal|1\\s?x|1\\s?mal)\\s+', IMMER = '(?:immer|jeweils)\\s+';
  return [
    ['(?:immer\\s+)?(?:wochentags|an\\s+(?:allen\\s+)?(?:wochen|werk|arbeits)tagen|jeden\\s+wochentag)|immer\\s+unter\\s+der\\s+woche|unter\\s+der\\s+woche\\s+immer', 'werktags'],
    ['an\\s+(?:den\\s+)?wochenenden|immer\\s+am\\s+wochenende|am\\s+wochenende\\s+immer', 'wochenends'],
    ['zweiwöchentlich|(?:14|vierzehn)-?\\s?tägig|alle\\s+(?:14|vierzehn)\\s+tage', 'alle 2 Wochen'], ['vierteljährlich|jedes\\s+(?:quartal|vierteljahr)|einmal\\s+im\\s+quartal', 'alle 3 Monate'], ['halbjährlich|jedes\\s+halbe\\s+jahr|alle\\s+halbe\\s+jahre?', 'alle 6 Monate'],
    [MAL + '(?:die|pro|in\\s+der|jede)\\s+woche', 'wöchentlich'], [MAL + '(?:im|pro|jeden)\\s+monat', 'monatlich'], [MAL + '(?:im|pro|jedes)\\s+jahr', 'jährlich'], [MAL + '(?:am\\s+tag|pro\\s+tag|täglich)', 'täglich'],
    ['jeden\\s+(vormittag|nachmittag)', 'täglich $1s'], [IMMER + '(?:am\\s+)?(?:morgens|früh)', 'jeden Morgen'], [IMMER + '(?:am\\s+)?(mittag|abend)s?', 'jeden $1'],
    ['(?:' + IMMER + '(?:am|zum|den)|am)\\s+(\\d{1,2})\\.(?!\\s*(?:\\d|' + MONAT + '))(?:\\s+(?:jeden|jedes|eines\\s+jeden|des)\\s+monats)?', function (x, n) { return /immer|jeweils|jede/i.test(x) ? 'jeden Monat am ' + n + '.' : x; }],
    ['(?:' + IMMER + ')?(?:(?:am|zum)\\s+)?jeden\\s+(?:monatsersten|(\\d{1,2})\\.(?!\\s*(?:\\d|' + WT + '|' + MONAT + '|tag|woche))(?:\\s+(?:im|des|eines)\\s+monats?)?)', function (x, n) { return 'jeden Monat am ' + (n || 1) + '.'; }],
    [IMMER + '(?:am\\s+|den\\s+)?' + WT + '(?!s)', 'jeden $1'],
    [WT + 's?\\s+bis\\s+' + WT + 's', function (x, a, b) { a = WOCHE.indexOf(a.toLowerCase()); b = WOCHE.indexOf(b.toLowerCase()); return a < b ? WOCHE.slice(a, b + 1).join('s, ') + 's' : x; }],
    ['(?:jeden\\s+tag|täglich)\\s+außer\\s+(?:am\\s+)?' + WT + 's?(?:\\s+und\\s+' + WT + 's?)?', function (x, a, b) { return WOCHE.filter(function (t) { return t !== a.toLowerCase() && t !== String(b).toLowerCase(); }).join('s, ') + 's'; }]
  ].map(function (x) { return [new RegExp('(^|\\s)(?:' + x[0] + ')(?=[\\s,]|$)', 'gi'), x[1]]; });
});
function apTakt(t) {
  if (/immer|jeweils|jede|tägl|tägig|jährl|einmal|ein\smal|1\s?x|1\s?mal|zweiwö|tagen|wochentag|wochenende|vierzehn|14|halbe|tags/i.test(t)) AP_TAKT().forEach(function (x) {
    t = t.replace(x[0], function (g, v, a, b) { return v + (typeof x[1] === 'string' ? x[1].replace('$1', a) : x[1](g.slice(v.length), a, b)); });
  });
  return t;
}
// Wer sich beim Sprechen verbessert, meint das Zweite: „Morgen um 9, nein um 10 Zahnarzt“, „Milch, ich meine Hafermilch“, „statt 16 um 17 Uhr“
var AP_NEIN = /^(.*?[^\s,.…-])(\s*[,.…-]+\s*|\s+)(?:(?:äh+m*|ach|oh|ups|sorry|moment|warte|halt|quatsch|mist|entschuldigung)(?:\s+(?:mal|kurz))?[\s,.…]+)*(nein|nee|korrektur|vielmehr|quatsch|falsch|sorry|ups|warte|moment|halt|ne|ich\s+mein(?:e|te)|mein(?:e|te)\s+ich|besser\s+gesagt|oder\s+(?:nein|besser|lieber|eher|doch(?:\s+(?:lieber|besser|eher|erst))?)|doch\s+(?:lieber|besser|erst))[\s,:.…]+(?:(?:äh+m*|doch|lieber|besser|eher|erst|warte|ich\s+mein(?:e|te)|oder)[\s,]+)*(\S.*)$/i;
var AP_TAGSTUECK = '(?:(?:am|ab|bis|zum|den|nächste[rn]?|kommende[rn]?|diese[rn]?|übernächste[rn]?)\\s+)*(?:heute|morgen|übermorgen|' + AP_WOCHENTAGE.join('|') + '|wochenende|woche|\\d{1,2}\\.(?:\\s?(?:\\d{1,2}\\.?|' + AP_MONATE.join('|') + '))?(?!\\d)|in\\s+(?:\\d+|einem?r?)\\s+(?:tag|tagen|wochen?))(?:\\s+(?:früh|vormittag|mittag|nachmittag|abend))?';
var AP_UHRSTUECK = '(?:(?:(?:um|gegen|ab|bis)\\s+)' + AP_ZEIT_RE.slice(1, -1).replace(/^/, '(?:') + ')(?:\\s*uhr(?:\\s+\\d{1,2})?)?|(?:' + AP_ZEIT_RE.slice(1, -1) + ')\\s*uhr(?:\\s+\\d{1,2})?|\\d{1,2}:\\d{2}|(?:halb|viertel\\s+(?:vor|nach)|dreiviertel)\\s+\\d{1,2})';
function apKorrigiert(t) {
  if (/statt|sondern|\svon\s.*\sauf\s/i.test(t)) t = t.replace(new RegExp('(^|\\s)(?:(?:an)?statt\\s+|(?:doch\\s+)?nicht\\s+|von\\s+(?=.*\\sauf\\s))(?:' + AP_TAGSTUECK + '|' + AP_UHRSTUECK + '|(?:um\\s+)?\\d{1,2}(?:[:.]\\d{2})?)(?:[\\s,]+(?:sondern|jetzt|nun|lieber|doch|auf|erst))*[\\s,]+(?=(?:erst\\s+)?(?:' + AP_TAGSTUECK + '|' + AP_UHRSTUECK + '|\\d{1,2}(?:[\\s:.]|$)))', 'i'), function (x, v) { return v + (/verschieb|verleg|schieb|\slegen/i.test(t) ? 'auf ' : 'doch '); });
  for (var i = 0, m; i < 3 && /nein|nee|korrektur|vielmehr|quatsch|falsch|sorry|ups|warte|moment|halt|\sne[\s,]|mein(?:e|te)|gesagt|oder\s|doch\s/i.test(t) && (m = t.match(AP_NEIN)); i++) {
    var l = m[1], r = m[4], pause = /[,.…-]/.test(m[2]), zeit = false, rest = '', j, x, y;
    if (/^(?:(?:was|wie|so|das|ach|oh|ups|nein|ja|doch|okay|ok|na|aber|und|also|dann|ich|wir)\s*)+$/i.test(l) || /^(?:danke|bitte|nicht|das|es|stopp|vergiss|lass|egal)(?:[\s,]|$)/i.test(r)) break;
    for (j = 0; j < 4; j++) {
      y = [AP_TAGSTUECK, AP_UHRSTUECK][j % 2]; if (!(x = r.match(new RegExp('^(?:' + y + ')(?=[\\s,.!?]|$)[\\s,]*', 'i')))) continue;
      y = l.match(new RegExp('^(.*(?:\\s|^))(?:' + y + ')(?=[\\s,.!?]|$)', 'i')); if (!y && /^doch/i.test(m[3])) return t; l = y ? y[1].replace(/(?:(?:^|\s)(?:um|gegen|ab|bis|am|zum|den|nächste[rn]?|kommende[rn]?|diese[rn]?|übernächste[rn]?))+\s*$/i, ' ') + x[0].trim() + l.slice(y[0].length) : l + ' ' + x[0].trim(); r = r.slice(x[0].length); zeit = true;
    }
    if (!zeit && !pause && /^(?:quatsch|falsch|sorry|ups|warte|moment|halt|ne|doch|ich\s+mein|mein)/i.test(m[3])) break;
    if (!zeit) {
      x = r.match(/^(mit|bei|beim|für|zum|zur|zu|in|im|ins|nach|von|vom|am|an|auf|der|die|das|den)\s/i); j = x ? (' ' + l.toLowerCase()).lastIndexOf(' ' + x[1].toLowerCase() + ' ') : -1;
      if (j >= 0) { rest = l.slice(j); l = l.slice(0, j); }
      else if ((x = r.match(/^\d+(?=\s|$)/)) && /\d+(?!.*\d)/.test(l)) { l = l.replace(/\d+(?!.*\d)/, x[0]); r = r.slice(x[0].length).split(' ').filter(function (w) { return (' ' + l + ' ').indexOf(' ' + w + ' ') < 0; }).join(' '); }
      else {
        y = l.match(/\s[a-zäöüß]{2,}(?:en|ern|eln)$/); if (y && !/\s[a-zäöüß]{2,}(?:en|ern|eln)$/.test(r)) { rest = y[0]; l = l.slice(0, -y[0].length); }
        y = l.match(new RegExp('^(.*?)((?:\\s+(?:' + AP_TAGSTUECK + '|' + AP_UHRSTUECK + '))+)$', 'i')); if (y) { rest = y[2] + rest; l = y[1]; } l = l.replace(/\S+$/, '');
      }
      if (j >= 0) rest = (rest.match(new RegExp('(?:' + AP_TAGSTUECK + '|' + AP_UHRSTUECK + ')(?=[\\s,.!?]|$)', 'gi')) || []).join(' ');
    }
    t = (l + ' ' + r + ' ' + rest).replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim();
  }
  return t;
}

var AP_NAMEN = AP_WOCHENTAGE.concat(AP_MONATE.filter(function (m) { return m.length >= 6; })), AP_GEMERKT = { wort: {}, satz: {}, n: 0 };   // beim Tippen kommt derselbe Satz oft
function apTippfehler(k) {
  if (!(k.length >= 5 && k.length < 12) || AP_KEIN_TIPPFEHLER.test(k) || AP_WOCHENTAGE.indexOf(k) >= 0 || AP_MONATE.indexOf(k) >= 0) return '';
  for (var i = 0; i < AP_NAMEN.length; i++) if (Math.abs(k.length - AP_NAMEN[i].length) < 3 && apAbstand(k, AP_NAMEN[i]) <= (AP_NAMEN[i].length >= 9 ? 2 : 1)) return AP_NAMEN[i];
  return '';
}
function apNormalisieren(text) {
  var merk = AP_GEMERKT; text = String(text);
  if (merk.satz.hasOwnProperty(text)) return merk.satz[text];
  if (merk.n++ > 300) merk = AP_GEMERKT = { wort: Object.keys(merk.wort).length > 4000 ? {} : merk.wort, satz: {}, n: 0 };
  return merk.satz[text] = apNormal_(text, merk.wort);
}
// Begrüßungen, Denkpausen und „sag mal“ gehören nicht zum Eintrag: „Guten Morgen, trag bitte …“, „ähm also ich hab …“
var AP_GRUSS = /^\s*(?:(?:hallo|hallöchen|hi|hey|hej|moin(?:\s+moin)?|servus|grüezi|grüß\s+(?:dich|gott|euch)|guten\s+(?:morgen|tag|abend|mittag)|tach|digg?a|digger|also|äh+m*|öh+m*|ehm|hm+|mhm|okay|ok|oki|naja|achso|ach\s+(?:so|ja|übrigens)|übrigens|sag\s+mal|hör\s+mal|pass\s+(?:mal\s+)?auf|so(?=\s+(?:heute|morgen|übermorgen|am|um|gegen|ich|wir|jetzt|also|und|dann)\s))(?:\s+ap)?(?=[\s,.!:;])|(?:alter|bro|leute|gut|super|ja|jo|joa|nun|na|so|ach|oh|puh|ups|ap|liebe[rs]?\s+ap|mensch|quatsch|mist|sorry|moment)\s*(?=[,!:]))[\s,.!:;-]+(?=[^\s,.!:;-])/i;
function apOhneFloskeln(text) {
  var t = String(text).replace(/(^|\s)(?:äh+m*|öh+m*|ehm|hmm+)(?:\s*(?:,|\.\.+|…))?(?=\s)/gi, '$1'), i, n;
  for (i = 0; i < 5 && (n = t.replace(AP_GRUSS, '')) !== t; i++) t = n;
  return t;
}
function apNormal_(text, wort) {
  var t = ' ' + apOhneFloskeln(text).replace(/[‘’‚‛]/g, "'").replace(/[“”„]/g, '"')
    .replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim() + ' ';
  // Wörter einzeln prüfen
  t = t.replace(/[A-Za-zÄÖÜäöüß]+/g, function (w) {
    var k = w.toLowerCase();
    if (AP_ERSETZEN.hasOwnProperty(k)) return AP_ERSETZEN[k];
    if (!wort.hasOwnProperty(k)) wort[k] = apTippfehler(k);
    return wort[k] || w;
  });
  t = ' ' + apZeitworte(t.trim()).replace(/((?:\d\.?|uhr|tag|woch|heute|morgen|abends?|früh|mittags?))\s*:(?=\s)/gi, '$1') + ' ';   // „Montag: 8 Uhr Handwerker“
  // "Fr. 19.12.", "Mo 9 Uhr", "Sa, 10:00" → ausgeschriebener Wochentag (nur vor Zahl oder mit Punkt)
  // Nur vor einem Datum ("Fr. 19.12.") oder einer Uhrzeit ("Mo 9 Uhr") – "Fr. Müller" ist Frau Müller, "so 10 Uhr" ist "ungefähr"
  t = t.replace(/\s(mo|di|mi|do|fr|sa|so)\.?,?(?=\s+\d{1,2}\.\d{1,2}\.)/gi, function (x, k) { return ' ' + AP_KURZTAGE[k.toLowerCase()]; });
  t = t.replace(/\s(mo|di|mi|do|fr|sa)\.?,?(?=\s+(um\s+)?\d{1,2}([:.]\d{2})?\s*(uhr|h)?(?=[\s.,!?]))/gi, function (x, k) { return ' ' + AP_KURZTAGE[k.toLowerCase()]; });
  // "Freitag morgen", "Samstagabend", "heute Morgen" → Tageszeit, nicht "morgen" = nächster Tag
  t = t.replace(/\b(heute|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\s*(morgen|vormittag|nachmittag|mittag|abend|nacht)(?=[\s.,!?])/gi, '$1 $2s').replace(/\sam\s+(?:frühen\s+)?morgen(?=[\s.,!?])/gi, ' morgens');
  t = t.replace(/(\s\d{1,2})\s*h\s*([0-5]\d)(?=[\s.,!?])/gi, '$1:$2 uhr');   // „14h30“
  // "9h" → "9 uhr", aber "in 2h" / "für 2h" / "2h lang" → Stunden;  "9 ur", "9uhr" → "9 uhr"
  t = t.replace(/(\s(?:in|für)\s+)?(\d{1,2}(?:[.,]5)?)\s*h(?=[\s.,!?])(\s+lang)?/gi, function (x, vor, n, lang) {
    return vor || lang ? (vor || ' ') + n + ' stunden' + (lang || '') : n + ' uhr';
  });
  t = t.replace(/(\d)\s*(ur|uhrr|urh|hur|uhr)(?=[\s.,!?])/gi, '$1 uhr');
  // "9 uhr 30" → "9:30 uhr"
  t = t.replace(new RegExp('(\\d{1,2}) uhr ([0-5]\\d)(?=[\\s.,!?])' + AP_ZAEHLT, 'gi'), '$1:$2 uhr');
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
  if (b) return /\?|(^|\s)(hilfe|zeit|urlaub|ruhe|pause|geld|lust|bock|kraft|ahnung|plan|termine?|nicht|kein\S*|wir|ich|das|es|sie|die|dich|mich|ab|an|mit|für|von|zu|um|länger|mehr)(\s|$)/i.test(b[1]) ? null : b[1];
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
  var m = String(text || '').match(/(?:^|\s)((?:nach|vor)\s+(?:der|dem|meiner|meinem)\s+(?:schule|arbeit|uni|kita|essen|mittagessen|abendessen|frühstück|training|unterricht|feierabend|sport|schlafengehen|schlafen|aufstehen|mittagsschlaf|frühdienst|spätdienst|schicht)|in\s+der\s+(?:mittags)?pause)(?=[\s.,!]|$)/i);
  return m ? m[1].toLowerCase().replace(/\s(\S)(\S*)$/, function (x, a, b) { return ' ' + a.toUpperCase() + b; }) : null;
}
// „Morgen muss ich Milch kaufen und um 18 Uhr zum Training“ sind zwei Sachen: [Einkauf, Termin], sonst null
function apZweiSachen(text) {
  var m = String(text || '').trim().replace(/[.!]+$/, '').match(/^(heute|morgen|übermorgen|(?:am\s+)?(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag))\s+(?:muss|will|soll|möchte)\s+ich\s+(?:noch\s+)?(.+?)\s+(?:ein)?kaufen\s+und\s+(?:dann\s+)?(um\s+\d{1,2}(?:[:.]\d{2})?\s*uhr\s+.+)$/i);
  return m ? [m[2] + ' auf die Einkaufsliste', m[1].charAt(0).toUpperCase() + m[1].slice(1) + ' ' + m[3]] : null;
}

// ── Bitten an AP ── „Kannst du mich morgen früh an den Müll erinnern?“ → „Erinnere mich morgen früh an den Müll“. '' heißt: keine Bitte, die sich umstellen lässt
function apRe(t, f) { return new RegExp(t.replace(/ /g, '\\s+'), f || 'i'); }
var AP_BITTE = apRe('^(?:(?:kannst|könntest|würdest|magst|kann|könnte) (?:du|ap)|(?:kann|könnte|können|könnten) (?:ich|wir)(?=.*\\s(?:verschieben|verlegen|legen|absagen)$)|ich (?:möchte|hätte gern|will),? dass du) (?:(?:bitte|mal|mir|doch|vielleicht|kurz|auch) )*(.+)$');
var AP_BEFEHLSFORM = { schreiben: 'Schreib', schicken: 'Schick', verschicken: 'Schick', senden: 'Sende', sagen: 'Sag', teilen: 'Teil', anrufen: 'Ruf', bestellen: 'Bestell', buchen: 'Buch', reservieren: 'Reservier', überweisen: 'Überweis' };
function apBitte(s) {
  var m = s.match(/^(mich|uns)\s+(.+?)\s+(?:bitte\s+)?erinnern$/i); if (m) return 'Erinnere ' + m[1] + ' ' + m[2];
  var b = s.match(AP_BITTE), k = b && b[1].replace(/\s+(?:bitte|für\s+mich)$|\s(?:vielleicht|bitte|mal)(?=\s)/gi, ''); if (!b) return '';
  if ((m = k.match(/^(?:notieren|aufschreiben|eintragen|(?:dir\s+)?merken|vormerken|festhalten|daran\s+denken),?\s+dass\s+(.+)$/i))) return apDass('Notier, dass ' + m[1]);
  if ((m = k.match(/^(mich|uns)\s+(?:bitte\s+)?(.+?)\s+erinner[ns]t?$/i))) return 'Erinnere ' + m[1] + ' ' + m[2];
  if ((m = k.match(/^(mich|uns)\s+(?:bitte\s+)?(.+?)\s+(?:auf)?wecken$/i))) return 'Weck ' + m[1] + ' ' + m[2];
  if ((m = k.match(apRe('^(.+?) (auf|von) (der|die|meine|meiner|unsere|unserer) (\\S*liste|einkaufszettel|to-?dos?) (?:setzen|schreiben|packen|tun|machen|hinzufügen|streichen|löschen|nehmen)$')))) return (/^von$/i.test(m[2]) ? 'Streich ' : 'Setz ') + m[1].replace(/^(?:die|der|das|den|dem|meine[nrm]?|unsere[nr]?)\s+/i, '') + ' ' + m[2] + ' ' + m[3] + ' ' + m[4];
  if ((m = k.match(/^(.+?)\s+(verschieben|verlegen|legen|absagen|löschen|streichen)$/i))) return (/^(ver|leg)/i.test(m[2]) ? 'Verschiebe ' : 'Lösche ') + m[1];
  if ((m = k.match(/^(.+?)\s+(mitbringen|besorgen|kaufen|(?:dazu|drauf)schreiben)$/i))) return /^mit/i.test(m[2]) ? 'Bring ' + m[1] + ' mit' : k;
  if ((m = k.match(/^(.+?)\s+(?:eintragen|aufschreiben|notieren|merken|vormerken|speichern|hinzufügen)$/i))) return m[1].replace(/^(?:einen|den)\s+termin\s+(?:für\s+)?/i, 'Termin ');
  if ((m = k.match(apRe('^(?!mir |uns |mich |dir )(.+?) (' + Object.keys(AP_BEFEHLSFORM).join('|') + ')(,? (?:dass|ob) .+)?$')))) return AP_BEFEHLSFORM[m[2].toLowerCase()] + ' ' + m[1] + (/^anrufen$/i.test(m[2]) ? ' an' : '') + (m[3] || '');
  return '';
}
// „Merk dir, dass Tim den Schlüssel hat“ → „Nicht vergessen: Tim hat den Schlüssel“
var AP_DASS = apRe('^(?:bitte )?(?:merk\\S* (?:dir|euch)|notier\\S*|schreib\\S*(?: (?:dir|mir))? auf|denk\\S* (?:bitte )?dar?an|vergiss (?:bitte )?nicht|trag\\S* (?:mir )?ein)(?: bitte)?,? dass ([^,]+)$');
function apDass(s) {
  var m = s.match(AP_DASS), c; if (!m) return s;
  c = m[1].match(/^((?:(?:[Dd]er|[Dd]ie|[Dd]as|[Mm]ein\S*|[Uu]nser\S*|[Ff]rau|[Hh]err|[Tt]ante|[Oo]nkel|[Aa]m|[Uu]m|[Ii]m|[Aa]b|[Bb]eim?|[Zz]u[mr]?)\s+)?(?:[a-zäöüß]+e[rns]?\s+(?=[A-ZÄÖÜ]))?\S+(?:\s+und\s+[A-ZÄÖÜ]\S*|\s+[Uu]hr)?)\s+(?:(.+)\s+)?(\S+)$/);
  return 'Nicht vergessen: ' + (c ? apGross(c[1]) + ' ' + c[3] + (c[2] ? ' ' + c[2] : '') : m[1]);
}
// „Lisas Geburtstag am 5.5.“, „Oma wird morgen 80“, „Am Freitag hat Tim Geburtstag“ → „Tim hat am 18.12. Geburtstag“, denn das kommt jedes Jahr wieder
var AP_AUF_S = /^(thomas|lukas|lucas|jonas|niklas|nik?olas|andreas|mar[ck]us|hans|[ck]laus|jens|elias|tobias|matt?hias|lars|nil?e?ls|linus|julius|marius|silas|chris|boris|dennis|iris|doris|agnes|ines|carlos|lou?is|(?:jo)?hannes|rasmus|justus)$/i;
function apGeburt(s) {
  var r = ' ' + s + ' ', t = '', m, w, e; if (!/geburtstag|\swird\s/i.test(r)) return '';
  while (t.length < 40 && (m = r.match(AP_TEIL().tag))) { t += m[0]; r = r.replace(m[0], ' '); } if (!t || /jed|alle\s|täglich/i.test(t)) return '';
  r = r.replace(/\s+/g, ' ').trim(); if (AP_TEIL().uhr.test(' ' + r + ' ')) return '';
  m = r.match(/^(.+?)\s+hat\s+geburtstag$/i) || r.match(/^hat\s+(.+?)\s+geburtstag$/i) || r.match(/^(?:(?:ist|der)\s+)*geburtstag\s+(?:von\s+|für\s+)?(.+?)(?:\s+ist)?$/i) || r.match(/^(.+?)\s+wird\s+(?:schon\s+)?\d{1,3}(?:\s+jahre?)?(?:\s+alt)?$/i) || r.match(/^wird\s+(.+?)\s+(?:schon\s+)?\d{1,3}(?:\s+jahre?)?(?:\s+alt)?$/i);
  if (!m && (m = w = r.match(/^(?:(?:ist|der)\s+)*(\S+(?:\s\S+)?)\s+geburtstag(?:\s+ist)?$/i))) w = /['’]$/.test(m[1]) ? m[1].slice(0, -1) : AP_AUF_S.test(m[1]) ? m[1] : m[1].replace(/s$/, '');
  w = (w || m && m[1] || '').replace(/^(?:mein|unser)e?\s+\S+\s+(?=[A-ZÄÖÜ]\S*$)/i, ''); if (!w || /\d|^(?:es|er|sie|das|ich|wir|man|mein|dein|sein|ihr|bei|mit|im?n?|auf|zum?|beim|ein\S*)(?:\s|$)|(?:\s\S+){3}/i.test(w) || /(?:^|\s)[a-zäöüß]+(?:en|ern|eln)$/.test(w)) return '';
  e = parseEintrag(t.trim() + ' Geburtstag', new Date()); return e.fehler ? '' : w + ' hat am ' + e.start.getDate() + '.' + (e.start.getMonth() + 1) + '. Geburtstag';
}
// So schreiben manche: Mundart und Schnelltipp
var AP_MUNDART = { hob: 'hab', hobn: 'haben', muas: 'muss', muaß: 'muss', muass: 'muss', ned: 'nicht', net: 'nicht', nich: 'nicht', nix: 'nichts', nischt: 'nichts', wat: 'was', dat: 'das', ick: 'ich', ik: 'ich', wos: 'was', isses: 'ist es', gibts: 'gibt es', hats: 'hat es', wars: 'war es' };
// Wie Leute reden, bevor AP nachdenkt: ohne Anrede, Dank und Füllwörter
// „Sag mir, was morgen ansteht“, „Weißt du, wann der Friseur ist?“ → „was steht morgen an?“, „wann ist der Friseur?“
var AP_NEBEN = apRe('^(?:(?:kannst|könntest|würdest) du (?:mir|uns) (?:(?:bitte|mal|kurz) )*(?:sagen|zeigen|verraten)|(?:sag|zeig|verrat|erzähl)e?(?: (?:mir|uns|bitte|mal|kurz|doch))*|weißt du(?: (?:noch|vielleicht|zufällig|schon))*|(?:ich )?(?:will|möchte|muss|würde gern) (?:mal )?wissen|teil mir (?:bitte )?mit)\\s*,?\\s*(was|wann|wo|wie(?: viele?)?|ob|wer|welche\\S*|um wie viel uhr) (.+) (\\S+)$');
function apNebenfrage(s) {
  var m = s.match(AP_NEBEN), v; if (!m) return '';
  v = m[3].match(/^(an|los|statt|vor|ab|auf|ein|aus)(steht|stehen|liegt|geht|findet|fängt|fällt|habe|haben|kommt|fährt)$/i);
  return (/^ob$/i.test(m[1]) ? '' : m[1] + ' ') + (v ? v[2] + ' ' + m[2] + ' ' + v[1] : m[3] + ' ' + m[2]) + '?';
}
function apGlatt(s) {
  var t = apOhneFloskeln(s); if (/^(?:was|wie)\s+(?:geht|läuft)(?:\s+(?:ab|so|denn|bei\s+dir|heute))+$/i.test(t)) return 'was geht'; if (!/\s/.test(t) || /^(?:was|wie)\s+(?:geht|läuft)/i.test(t)) t = s; t = apZeitworte(t);
  t = t.replace(/[^\s,.!?]+/g, function (w) { var k = w.toLowerCase(); return AP_MUNDART.hasOwnProperty(k) ? AP_MUNDART[k] : /geb(?:ur|ru|u)[rts]*t?a(?:g|ch)$/.test(k) ? w.replace(/(g)eb(?:ur|ru|u)[rts]*t?a(?:g|ch)$/i, '$1eburtstag') : w; }).replace(/(^|\s)i(?=\s+(?:hab|muss|brauch|geh|bin|kauf|fahr|komm|mag|will)(?:\s|$))/gi, '$1ich').replace(/(\shab\s.*\s)an(?=\s+[A-ZÄÖÜ])/, '$1einen');
  t = apDass(t).replace(/(^|\s)(kannst|könntest|hast|willst|bist|magst|würdest)e(?=\s)/gi, '$1$2 du').replace(apRe('^(?:wärst du so \\S+|sei so \\S+) und (?:(?:würdest|könntest) )?'), '').replace(apRe('^(?:es|das) wäre \\S+(?: \\S+)?,? wenn du (.+?)(?: (?:würdest|könntest|kannst))?$'), 'kannst du $1');
  if (apRe('^(?:(?:danke\\S*|vielen dank|super|perfekt|okay|ok)[ ,.!]+)?(?:das (?:war.?s|wär.?s|war es|wäre? alles|war alles)(?: (?:alles|erstmal|schon|dann|für heute))*|(?:danke\\S*|vielen dank)[ ,.!]+(?:bis (?:bald|morgen|später|dann)|tschüss|ciao))$').test(t)) return 'Danke';
  if (/^danke?(?:schön|\s+dir)?[\s,.!]+bis\s/i.test(t)) return 'Danke';
  if (!/^(?:sag|schreib|danke|vielen|lieben)/i.test(t)) t = t.replace(/(\S)[\s,.!?]+(?:(?:(?:vielen|lieben|besten|herzlichen|tausend)\s+)+dank|danke?(?:schön|\s+(?:dir|schonmal))?|liebe\s+grüße|lg)[\s.!]*$/i, '$1');
  if (/^(?:wann|was|wie|wo|wer|um\s+wie|an\s+welchem)\s/i.test(t)) t = t.replace(/\s(?:noch\s?(?:mal|einmal)|denn|eigentlich|gleich|überhaupt|genau)(?=\s|$)/gi, '');
  t = t.replace(/^bitte[\s,]+(?=[a-zäöüß]\S*\s+\S)/i, '').replace(/^(?:ach\s+)?(?:(?:und|dann)\s+(?:(?:dann|auch)\s+)*noch|außerdem(?:\s+noch)?)\s+(?=\S)/i, '');   // „Bitte streich die Milch“, „und noch Butter“
  t = t.replace(/^((?:\S+\s+){2,}\S+?)[\s,.!]+(?:(?:bitte|und|unbedingt)\s+)*da?ran\s+denken$/i, '$1').replace(/^(?:ich\s+)?(?:glaube?|denke|fürchte),?\s+(?=(?:ich|wir)\s+(?:brauche?n?|muss|müssen)\s)/i, '');
  return apTakt(t).replace(apRe('(\\S)[ ,.!]+(?:und )?erinner\\S* (?:mich|uns)(?: (?:bitte|auch|noch|daran|rechtzeitig))*$'), '$1');   // erinnert wird an jeden Termin
}
// ── Noch nicht fest ── „Vielleicht gehen wir nächste Woche ins Kino“, „Montag oder Dienstag Zahnarzt“, „Am Freitag kein Training“. Rückgabe: { wahl: [Satz, Satz] }, { rest: der Satz ohne das Vielleicht }, { nein }, { hoffnung } oder null
var AP_VIELLEICHT = apRe('(?:^|\\s)(?:vielleicht|vllt\\.?|vlt\\.?|vielleich|evtl\\.?|eventuell|möglicherweise|wahrscheinlich|vermutlich|irgendwann|mal (?:schauen|sehen|gucken)(?:,? ob)?)(?=[\\s,]|$)|^(?:(?:wir|ich|man) könnten?|(?:könnten|sollen|sollten|wollen) wir|wir sollten|lass(?:t)? uns|(?:ich|wir) würden? gerne?|(?:ich|wir) (?:überlegen?|weiß|wissen)(?: noch)?(?: nicht)?,?(?: ob (?:ich|wir))?|(?:wie w[äa]r|was hältst du)[^,]*?(?: mit| wenn wir| davon)) (?:(?:mal|nicht|doch|auch|wieder) )*');
function apUnsicher(s, frage) {
  var m, z, w, T = '(heute|morgen|übermorgen|' + AP_WOCHENTAGE.join('|') + ')';
  if (/^(?:trag|erinner|denk|vergiss|merk|sag|was(?!\s+hältst)|wann|wie(?!\s+w[äa]r)|wo|wer|warum)/i.test(s)) return null;
  if (/^hoffentlich\s/i.test(s)) return { hoffnung: true };
  if (!frage && ((m = s.match(apRe('^(.*?)((?:am |nächsten )?)' + T + ' oder (?:am )?' + T + '(?=[\\s,]|$)(.*)$'))) || (m = z = s.match(apRe('^(.*?)(um |gegen |ab )(\\d{1,2}(?::\\d\\d)?)(?: uhr)? oder (?:um )?(\\d{1,2}(?::\\d\\d)?)(?: uhr)?(?=[\\s,]|$)(.*)$'))))) {
    w = [3, 4].map(function (i) { return (m[1] + m[2] + m[i] + (z ? ' Uhr' : '') + m[5]).trim(); }); if (w.every(function (t) { return !parseEintrag(t, new Date()).fehler; })) return { wahl: w };
  }
  if ((w = s.replace(AP_VIELLEICHT, ' ')) !== s) return { rest: w.replace(/(^|\s)(?:mal|doch|auch)(?=\s|$)/gi, ' ') };
  return !frage && /(?:^|\s)(?:nicht|kein(?:e[nrm]?)?)(?:\s|$)/i.test(s) && !/nicht\s+(?:vergessen|mehr\s+als|nur|später|vor|nach|so)|sondern/i.test(s) ? { nein: true } : null;
}
// Was AP nicht selbst kann: Listen verschicken, Nachrichten schreiben, anrufen, bestellen. art: 'schule' | 'liste' | 'nachricht' | 'selbst' | 'unsinn'; text: wie es auf einer To-do-Liste heißt
var AP_FACH = '(?:mathe(?:matik)?|deutsch|englisch|sport|kunst|musik|bio(?:logie)?|chemie|physik|geschichte|geo(?:gra(?:f|ph)ie)?|erdkunde|reli(?:gion)?|ethik|info(?:rmatik)?|französisch|latein|spanisch|sach(?:kunde|unterricht)|politik|wirtschaft|sozialkunde|werken|technik|philosophie|nawi|gewi)';
var AP_SELBST = { anrufen: 'ruf', bestellen: 'bestell', buchen: 'buch', reservieren: 'reservier', überweisen: 'überweis' };
var AP_NICHT = {
  schule: [apRe('^(?:(?:trag|schreib|notier|speicher|leg)e? )?(?:(?:hier|das) ist )?(?:(?:mein|der|neue|unser|den)(?:e?[nr])? )*stundenplan(?=[\\s:,]|$)'), apRe('(?:^|\\s)(?:' + AP_WOCHENTAGE.join('|') + '|mo|di|mi|do|fr)(?=[\\s:,.]|$)'), apRe('(?:^|[\\s:,])' + AP_FACH + '(?=[\\s,.]|$)')],
  liste: apRe('^(?:wie )?(?:schick|sende?|teile?|verschick|leite?)e? (?:.* )?\\S*(?:liste|zettel)(?: |$)|^(?:(?:wie )?kann (?:ich|man) )?(?:(?:die|meine|unsere|eine) )?\\S*(?:liste|zettel) (?:.* )?(?:schicken|senden|teilen|verschicken|weiterleiten)$'),
  nachricht: apRe('^(schreib|schick|sende?|sag|antwort|gib)e? (?:(?:bitte|mal|kurz) )*((?:(?:an|der|dem|meine[rmn]?|unsere[rmn]?|frau|herrn?) )*(?!mir|uns|mich|mal|auf|an|der|dem|mein|unser|wann|was|wie|wo)[^\\s,]+)(?: (?:(?:eine?n?|ne|die|den) )?(?:kurze )?(?:nachricht|sms|e-?mail|mail|whatsapp|brief|grüße|bescheid)|(?=,? (?:dass|ob|wann|wo|was|wie|wer) ))(?:,? (.+))?$'),
  selbst: apRe('^(' + Object.keys(AP_SELBST).map(function (k) { return AP_SELBST[k]; }).join('|') + ')e? (?:(?:bitte|mal|mir|uns|kurz) )*(.+?)(?: (?:bitte|mal|kurz))*( an)?$')
};
function apKannNicht(s) {
  var N = AP_NICHT, m, k;
  if (N.schule.every(function (r) { return r.test(s); }) && !/\s[a-zäöüß]{3,}(?:en|ern|eln)$/.test(s)) return { art: 'schule' };
  if (N.liste.test(s)) return { art: 'liste' };
  if ((m = s.match(N.nachricht))) return { art: 'nachricht', text: apGross(m[2].replace(/^an\s+/i, '')) + (/^sag/i.test(m[1]) ? ' Bescheid sagen' : ' schreiben') + (m[3] ? ' ' + m[3].replace(/,/g, '') : '') };
  if ((m = s.match(N.selbst)) && !m[3] === !/^ruf/i.test(m[1]) && (!/^buch/i.test(m[1]) || /^buche?\s+(?:mir|uns|bitte|mal|eine?n?|die|das|den|\d)/i.test(s) && !/\s[a-zäöüß]{3,}(?:en|ern|eln)$/.test(m[2]))) for (k in AP_SELBST) if (AP_SELBST[k] === m[1].toLowerCase()) return { art: 'selbst', verb: apGross(k), text: m[2] + ' ' + k };
  if (s.toLowerCase().split(' ').every(function (w) { return /^[a-zäöüß]{4,}$/.test(w) && (!/[aeiouäöüy]/.test(w) || /asdf|sdfg|dfgh|fghj|ghjk|hjkl|jklö|qwer|wertz|rtzu|tzui|zuio|uiop|yxcv|xcvb|cvbn|vbnm|(.)\1\1\1/.test(w)); })) return { art: 'unsinn' };
  return null;
}
// „Nicht Milch, sondern Hafermilch“, „Hafermilch statt Milch“: [was wegkann, was stattdessen kommt]
function apTausch(s) {
  var m = s.match(apRe('^(?:(?:nein|doch|bitte|kauf|lieber),? )*nicht (.+?),? sondern (.+)$')); if (m) return [m[1], m[2]];
  if ((m = s.match(apRe('^(?:an)?statt (.+?),? (?:(?:bitte|lieber|doch|besser|jetzt) )+(.+)$')))) return [m[1], m[2]];
  return (m = s.match(apRe('^(?:(?:bitte|lieber|doch|kauf|besser) )*(.+?) (?:an)?statt (.+)$'))) ? [m[2], m[1]] : null;
}

// ── Mehrere Aufträge in einem Satz ── „Morgen 9 Uhr Zahnarzt und um 15 Uhr Friseur“ → „Morgen 9 Uhr Zahnarzt“, „Morgen um 15 Uhr Friseur“
// Getrennt wird nur, wo links und rechts für sich allein stehen kann: „Essen mit Anna und Ben“ bleibt eins. kennt: { ware, tut, einkauf } sagt, ob etwas eine Ware, eine Aufgabe oder ein Einkauf ist
var AP_TEIL = apErst(function () {
  var wt = AP_WOCHENTAGE.join('|'), zeit = '(?:abends?|morgens|früh|nachmittags?|vormittags?|mittags?|nachts?)', modal = '(?:muss|müssen|soll|sollen|sollten?|will|wollen|möchten?|darf)', ziel = '(?:zu[mr]?|nach|ins?|auf|beim?) (?:(?:der|die|das|den|dem|meine[rnm]?|unsere[rnm]?|eine[rnm]?|dr\\.?|frau|herrn?) )*\\S+';
  function re(x, f) { return new RegExp(x.replace(/ /g, '\\s+'), f || 'i'); }
  return {
    fuge: re('(\\s*(?:[;,](?!\\d)|[.!?]*\\uE00A|\\s\\+\\s)\\s*(?:(?:und|dann|danach|außerdem|anschließend|später|auch|sowie) )*| (?:und|dann|danach|außerdem|anschließend|sowie) (?:(?:dann|danach|außerdem|anschließend|später|auch) )*)'),
    tag: re('(?:^|\\s)(?:jede[nrms]? (?:\\S+ )?(?:tag|morgen|abend|nachmittag|mittag|woche|monat|jahr|werktag|' + wt + ')|täglich|wöchentlich|monatlich|jährlich|werktags|(?:' + wt + ')s|alle \\S+ (?:tage|wochen|monate|jahre)|in \\S+ (?:tag|woche|monat|jahr)(?:e?n)?|(?:vo[nm] )?' + AP_TAGSTUECK + '(?: bis (?:zum )?' + AP_TAGSTUECK + ')?|(?:an |zu )?(?:' + Object.keys(AP_FESTE).join('|') + '))(?=[\\s,.]|$)'),
    uhr: re('(?:^|\\s)(?:in \\S+ (?:min\\.?|minuten?|std\\.?|stunden?)|von \\S*\\d\\S*(?: uhr)? bis \\S*\\d\\S*(?: uhr)?|(?:' + zeit + ' )?' + AP_UHRSTUECK + '|(?:am |in der )?' + zeit + ')(?=[\\s,.]|$)'),
    fuell: re('(^|\\s)(?:am|um|ab|gegen|so|ca\\.?|vo[nm]|bis|zum|uhr|de[rnm]|die|das|eine?n?|ich|wir|habe?n?|bin|sind|ist|' + modal + '|erst|zuerst|noch|auch|nochmal|wieder|immer|jeweils|bitte)(?=\\s|$)', 'gi'),
    befehl: re('^(?:(?:bitte|mir|mal) )*(erinner|verschieb|verleg|schieb|lösch|streich|entfern|setz|pack|schreib|trag|notier|merk|weck|denk|vergiss|kauf|besorg|benenn|nenn|sag|stell|leg|nimm|füg|hak|zeig|öffne)(?:e|en|re|ere)? \\S'),
    hinten: re(' (verschieben|verlegen|absagen|löschen|streichen|eintragen|umbenennen|stornieren)$'),
    ziel: re(' (?:auf|in|an|ein|hinzu|dazu|drauf|rein|mit)(?: \\S+){0,3}$'),
    muss: re('^(?:(?:ich|wir|bitte) )*(?:' + modal + ' (?:.* )?(?:' + ziel + '|\\S+(?:en|ern|eln|tun))|(?:ruf|bring|hol|räum|putz|wasch|frag|schick|bezahl|überweis|bestell|reservier|gieß|druck|meld|kündig|back|koch|mach|geh|fahr)e? .*\\S)$'),
    offen: re('(?:^|\\s)' + modal + '\\s'), zu: re('(?:\\s' + ziel + '|[a-zäöüß]{2,}(?:en|ern|eln|tun|sein))$'),
    klebt: re('^(?:um(?! (?:\\d|halb|viertel|dreiviertel|kurz|punkt|genau|ca|mitternacht))|zurück|her|hin|zu|halb|zwar|wieder|nochmal|vor|vorher|davor|dabei|dass|weil|ob|wenn|falls|damit|bevor|nachdem|sondern|sonst|also|denn|aber|oder|nicht|kein\\S*|bitte|danke|wo|was|wie|wer|welche\\S*|dort|daran|davon|erinner\\S* (?:mich|uns)(?!.* (?:ans?|dass) ))(?=\\s|$)|(?:^|\\s)(?:vorher|davor)(?=\\s|$)|\\s(?:daran|davon|dafür)$|^\\S+ (?:es|ihn|ihm|ihr|sie)(?=\\s|$)'),
    sachen: re('^(?:(?:ich|wir) )?(?:habe?n? )?((?:streiche?|lösche?|entferne?) )?(.+?)( (?:(?:schon|jetzt|bereits|auch|alle) )*(?:gekauft|besorgt|geholt|eingekauft|abgehakt|erledigt)| (?:von|aus) (?:der|meiner|unserer) \\S*liste(?: \\S+en)?| (?:ist|sind) da| habe?n? (?:ich|wir)(?: (?:schon|jetzt|auch))*)?$'),
    serie: re('^(?:jede\\S* (?:' + wt + ')|(?:' + wt + ')s)$'), vorbei: re('(?:^|\\s)(?:war|waren|hatten?|gab|ging|musste|konnte|wurden?|gewesen)(?=[\\s,.]|$)')
  };
});
function apTeilArt(t, kennt) {   // Z: nur eine Zeit, T: Termin, B: Befehl, E: Einkauf, A: Aufgabe, W: eine Ware, N: für sich allein unklar
  if (/^(?:um\s+)?1[1-4](?::\d\d)?(?:\s*uhr)?\s+mittag$/i.test(t)) t += 'essen';   // „um 9 Frühstück, um 12 Mittag“
  var X = AP_TEIL(), o = { t: t, tag: '', uhr: '', k: 'N' }, r = ' ' + t + ' ', m;
  if ((m = r.match(X.tag))) { o.tag = m[0].trim(); r = r.replace(m[0], ' '); }
  if ((m = r.match(X.uhr))) { o.uhr = m[0].trim(); r = r.replace(m[0], ' '); }
  o.titel = r.replace(/\s+/g, ' ').trim(); o.rest = (' ' + o.titel).replace(X.fuell, '').trim();
  if (/^\d{1,2}(?::\d\d)?$/.test(t)) { o.uhr = 'um ' + t; o.k = 'Z'; }
  else if (!o.rest) { if (o.tag || o.uhr) o.k = 'Z'; }
  else if ((m = t.match(X.befehl) || t.match(X.hinten))) { o.kopf = m[1].toLowerCase(); if (!/^(?:setz|pack|schreib|stell|leg|nimm|füg)/.test(o.kopf) || X.ziel.test(t)) o.k = 'B'; }
  else if (/^(?:da|zurück|fertig|daheim|zu\s+hause|los)$/i.test(o.rest)) o.k = 'N';
  else if (/\s(?:auf|in|von)\s+(?:die|der|den|meine[rn]?|unsere[rn]?)\s+(?:\S*liste|\S*zettel|to-?dos?)$/i.test(t) || !o.uhr && kennt.einkauf(t)) o.k = 'E';
  else if (o.tag || o.uhr) o.k = 'T';
  else if (kennt.tut(t) || X.muss.test(t)) o.k = 'A';
  else if (kennt.ware(t)) o.k = 'W';
  return o;
}
function apTeilen(text, kennt) {   // Rückgabe: { teile: […] }, { aufgaben: […] } (alles nur zu erledigen) oder null
  var X = AP_TEIL(), s = apVerdeckt(apNormalisieren(text)).replace(/([^\s\d]{2}[.!?]+)\s+(?=\S)/g, '$1\uE00A ').trim(), l = [], g, i, a, b, m, w, tag = '', e;
  if ((m = s.match(/^(?:trage?|notiere?|schreibe?)\s+(?:(?:mir|bitte|mal|noch)\s+)*(.+)\s(?:ein|auf)$/i)) && !/\s(?:ein|auf)(?=[\s,])/i.test(m[1])) s = m[1];
  s = s.replace(/^(?:(?:neue|meine)\s+)?(?:termine?|nicht\s+vergessen|erinnerung(?:en)?|wichtig|notiz(?:en)?)\s*[:!]\s*/i, ''); if (/^[^,;]{2,40}:\s/.test(s) || X.vorbei.test(s)) return null;
  if (/^(?:mo|di|mi|do|fr|sa|so)\.?\s*(?:,|und\s)/i.test(s)) s = s.replace(/(^|[\s,])(mo|di|mi|do|fr|sa|so)\.?(?=\s*(?:,|und\s)|\s)/gi, function (x, v, k) { return v + AP_KURZTAGE[k.toLowerCase()]; });
  // „Milch und Brot gekauft“, „Streich Eier und Käse“: dasselbe mit mehreren Sachen
  if ((m = s.match(/^(?:(?:ich|wir)\s+)?habe?n?\s+(.+)\s(?:schon|bereits)(?:\s+da)?$/i)) && (w = kennt.posten(m[1])).length > 1 && w.every(kennt.ware)) return { teile: w.map(function (x) { return apGross(x) + ' hab ich schon'; }) };
  if ((m = s.match(X.sachen)) && (m[1] || m[3]) && (w = kennt.posten(m[2])).length > 1 && (/liste/i.test(m[3]) || w.every(kennt.ware))) return { teile: w.map(function (x) { return apGross((m[1] || '') + x + (m[3] || '')); }) };
  // „Montag bis Freitag 8 Uhr Praktikum“: jeden dieser Tage zur selben Zeit
  if ((m = s.match(new RegExp('^(.*?)(?:^|\\s)(?:vo[nm]\\s+)?(' + AP_WOCHENTAGE.join('|') + ')\\s*(?:bis|-)\\s*(?:zum\\s+)?(' + AP_WOCHENTAGE.join('|') + ')(?=[\\s,])(.*)$', 'i'))) && X.uhr.test(' ' + m[1] + m[4] + ' ') && !/jede|immer|wöchentlich/i.test(s)) {
    g = (AP_WOCHENTAGE.indexOf(m[3].toLowerCase()) - AP_WOCHENTAGE.indexOf(m[2].toLowerCase()) + 7) % 7; e = parseEintrag(m[2] + m[4] + ' ' + m[1] + ' X', new Date()); if (e.fehler || !g || g > 5) return null;
    for (i = 0; i <= g; i++) { a = new Date(e.start.getFullYear(), e.start.getMonth(), e.start.getDate() + i); l.push(apGross(apOffen(('am ' + a.getDate() + '.' + (a.getMonth() + 1) + '. ' + (m[1] + ' ' + m[4]).replace(/,/g, ' ')).replace(/\s+/g, ' ').trim()))); }
    return { teile: l };
  }
  w = s.split(X.fuge); if (w.length < 3 || w.length > 80) return null;
  for (i = 0; i < w.length; i += 2) if (w[i].trim()) { a = apTeilArt(w[i].trim(), kennt); a.sep = l.length ? w[i - 1] : ''; l.push(a); }
  // „Sag den Friseur ab, ich bin krank“: Die Begründung ist kein Auftrag
  b = l.filter(function (x) { return x.k === 'B'; }); if (b.length === 1 && l.length > 1 && /^(?:sag|lösch|streich|verschieb|verleg|schieb|absag|storn)/.test(b[0].kopf) && l.every(function (x) { return x === b[0] || x.k === 'N' && /^(?:ich|wir|mir|es|er|sie|der|die|das|leider|da|weil|denn|bin|hab|muss|kann)\s/i.test(x.t); })) return { nur: apOffen(b[0].t) };
  if (l.filter(function (x) { return x.k !== 'N'; }).length < 2 && !l.some(function (x) { return x.k === 'A'; }) || !l.some(function (x) { return /[TBA]/.test(x.k); }) && kennt.einkauf(s)) return null;

  function und(x) { return /und|sowie|\+/i.test(x.sep); }
  function sache(x) { return x.t.replace(/\s+\S+$/, ''); }   // wovon „… waschen“ handelt
  function art(x) { return /\d/.test(x.tag) ? 'datum' : new RegExp(AP_WOCHENTAGE.join('|'), 'i').test(x.tag) ? 'wochentag' : 'tag'; }
  // „Montag, Mittwoch und Freitag Training“, „um 8 und 20 Uhr“: dasselbe zu mehreren Zeiten. „Freitag, 18.12., 15 Uhr“ ist dagegen eine einzige
  function reihe(x, y) { return !(X.serie.test(x.tag) && art(y) === 'wochentag' && !(x.uhr && y.uhr)) && (x.k === 'Z' && /[ZT]/.test(y.k) || x.k === 'T' && y.k === 'Z') && !!(x.uhr && y.uhr && x.uhr !== y.uhr || x.tag && y.tag && x.tag !== y.tag && (und(y) || art(x) === art(y))); }
  function eins(x, y) {
    var o, t = x.t + y.sep + y.t;
    if (x.k === 'Z' && y.k === 'Z' && !reihe(x, y) && !x.zeiten) return { k: 'Z', t: t, sep: x.sep, tag: y.tag || x.tag, uhr: y.uhr || x.uhr, titel: '', rest: '' };
    if (reihe(x, y)) return { k: x.k === 'T' || y.k === 'T' ? 'T' : 'Z', t: t, sep: x.sep, tag: y.tag || x.tag, uhr: y.uhr || x.uhr, titel: x.k === 'T' ? x.titel : y.titel, rest: x.rest || y.rest, zeiten: (x.zeiten || [x]).concat(y) };
    if (/[NW]/.test(y.k) || x.zeiten) {
      o = {}; for (var k in x) o[k] = x[k]; o.t = t; if (x.k === 'W' && y.k === 'W') o.k = 'L';
      if (x.zeiten && y.k === 'Z') x.zeiten.forEach(function (z) { z.tag = z.tag || y.tag; z.uhr = z.uhr || y.uhr; }); else if (x.zeiten && x.k === 'Z') { o.k = y.k; o.titel = y.titel; o.zeiten.forEach(function (z) { z.tag = z.tag || y.tag; z.uhr = z.uhr || y.uhr; }); } else o.titel += y.sep + y.t;
      return o;
    }
    o = apTeilArt(t, kennt); o.sep = x.sep; if (o.k === 'N') o.k = /[TBEA]/.test(x.k) ? x.k : y.k; return o;
  }
  function grenze(x, y) {
    if (X.klebt.test(y.t) || /zwischen(?:\s\S+){1,3}$/i.test(x.t) || !und(y) && /^(?:der|die|das|den|dem)\s+[a-zäöüß]/.test(y.t)) return false;
    if (x.k === 'T' && y.k === 'T' && !x.uhr && !y.tag && y.t.search(X.uhr)) return false;   // „Morgen Rock und Pop Konzert um 20 Uhr“
    if (X.offen.test(x.t) && !X.zu.test(x.t) && X.zu.test(y.t) && !X.offen.test(y.t)) return false;   // „Ich muss morgen Anna und Ben abholen“
    if (x.k === 'E' && y.k === 'E' && !/(?:kaufen|holen|besorgen|mitbringen|liste|zettel|leer|alle|brauche?n?|fehl\S*)(?:\s|$)/i.test(x.t)) return false;   // „Für Samstag Käse und Brot kaufen“
    if (/[WL]/.test(x.k)) return y.k === 'B' || y.k === 'T' && !kennt.ware(y.rest) || y.k === 'A' && !kennt.ware(sache(y));
    if (y.k === 'W') return x.k === 'A' && !kennt.ware(sache(x));
    if (!/[TBEA]/.test(x.k) || !/[TBEA]/.test(y.k)) return false;
    return !(x.k === 'T' && y.k === 'A' && x.uhr && (/dann|danach|anschl|später/i.test(y.sep) || /(?:^|\s)[a-zäöüß]+(?:en|ern|eln|tun)$/.test(x.titel)));   // „um 10 Zahnarzt, danach Auto waschen“
  }
  // Was allein nichts heißt, gehört manchmal zum Nächsten: „…, Anna und Ben abholen“, „…, Milch und Brot kaufen“
  for (i = l.length - 2; i >= 0; i--) {
    a = l[i]; b = l[i + 1];
    if (a.k === 'W' && b.k === 'E' && /(?:en|liste|zettel|drauf|dazu)$/i.test(b.t) || /[WN]/.test(a.k) && !/^[a-zäöüß]+(?:en|ern|eln)$/.test(a.t) && und(b) && (!i || /[,;]/.test(a.sep)) && (b.k === 'A' && kennt.tut(b.t) && kennt.ware(sache(b)) === (a.k === 'W') || b.k === 'T' && a.k === 'N' && b.t.search(X.tag) && b.t.search(X.uhr))) l.splice(i, 2, eins(a, b));
  }
  for (g = [l[0]], i = 1; i < l.length; i++) { a = g[g.length - 1]; if (grenze(a, l[i])) g.push(l[i]); else g[g.length - 1] = eins(a, l[i]); }
  if (g.some(function (x) { return /[ZN]/.test(x.k); })) return null;
  if (g.every(function (x) { return x.k === 'A'; }) && (g.length > 1 || !X.muss.test(g[0].t))) return { aufgaben: g.map(function (x) { return apOffen(x.t).replace(/\uE00A/g, ''); }) };

  l = [];
  g.forEach(function (x) {
    var z = x.zeiten, n; if (!z) { l.push(x); return; }
    for (n = z.length - 2; n >= 0; n--) { z[n].uhr = z[n].uhr || z[n + 1].uhr; if (/\d\.$/.test(z[n].tag) && (m = z[n + 1].tag.match(/\d\.\s*(\d{1,2}\.?|[a-zä]+)$/i))) z[n].tag += (/\d/.test(m[1]) ? '' : ' ') + m[1]; if (!z[n].tag && !z.slice(0, n).some(function (y) { return y.tag; })) z[n].tag = z[n + 1].tag; }
    z.forEach(function (y, n) { y.tag = y.tag || (z[n - 1] || y).tag; y.uhr = y.uhr || (z[n - 1] || y).uhr; l.push({ k: 'T', sep: n ? '' : x.sep, tag: y.tag, uhr: y.uhr, titel: x.titel, t: [y.tag.replace(/^vo[nm]\s+(?!.*\sbis\s)/i, 'am '), y.uhr.replace(/\d$/, '$& uhr'), x.titel].join(' ') }); });
  });
  if (l.length < 2) return null; if (l.length > 6) return { teile: l.map(function (x) { return x.t; }) };   // so viele führt AP nicht auf einmal aus
  a = l[l.length - 1]; if (l[0].k === 'T' && !l[0].tag && a.tag && a.t.slice(-a.tag.length) === a.tag && l.slice(0, -1).every(function (x) { return !x.tag; })) tag = a.tag;   // „Um 14 Uhr Zahnarzt und um 16 Uhr Friseur am Freitag“
  if (!tag && l[0].k === 'T' && !l[0].tag && l[0].uhr && !(e = parseEintrag(l[0].t, new Date())).fehler && e.start.getDate() !== new Date().getDate()) tag = 'morgen';
  l[0].t = l[0].t.replace(/(^|\s)(?:erst|zuerst)(?=\s)/i, '$1');
  l.forEach(function (x, n) {   // der Tag, „Erinnere mich“ und „Verschieb“ gelten weiter, bis etwas anderes kommt
    var v = l[n - 1], ich = /^\S+\s+(?:ich|wir)\s/i.test(x.t) ? '' : /^(?:muss|brauche|habe?|gehe|fahre|treffe|will|möchte|komme|soll|sollte)\s/i.test(x.t) ? 'ich ' : /^(?:müssen|brauchen|haben|gehen|fahren|treffen|wollen|kommen|sollen|sollten)\s/i.test(x.t) ? 'wir ' : '';
    if (v && x.k === 'T' && (m = x.titel.match(/^(?:von|mit|bei|für)\s(?=\S+$)/i)) && (i = (v.titel || '').toLowerCase().indexOf(' ' + m[0].toLowerCase())) > 0) { x.titel = v.titel.slice(0, i) + ' ' + x.titel; x.t = v.titel.slice(0, i) + ' ' + x.t; }   // „Geburtstag von Lisa am 5.5. und von Tim am 7.6.“
    if (!x.tag && tag && x.uhr && !/^in\s/i.test(x.uhr) && !/^(?:verschieb|verleg|schieb|leg|absag)/.test(x.kopf || '')) { x.t = x.t.replace(x.uhr, function (u) { return tag + ' ' + u; }); x.tag = tag; }
    else if (!x.tag && tag && x.k === 'A' && !ich && !X.offen.test(x.t) && !/außerdem/i.test(x.sep)) x.t = tag + ' ' + x.t;
    if (x.tag && (x.k === 'T' || /^(?:erinner|trag|notier|merk|weck|denk|vergiss|eintrag)/.test(x.kopf || '')) && !/^(?:bis|ab|vo[nm])\s|\sbis\s/i.test(x.tag)) tag = x.tag.replace(/\s(?:früh|vormittag|mittag|nachmittag|abend)$/i, '');
    x.t = n ? ich + x.t.replace(/^(muss|müssen|soll|sollen|sollten?|brauchen?|will|wollen)\s+(ich|wir)\s/i, '$2 $1 ') : x.t;
    if (v && v.kopf && x.k === 'T') {
      if (/^erinner/.test(v.kopf) && /^(?:.*\s)?ans?\s/i.test(x.titel)) { x.t = 'Erinnere mich ' + x.t; x.kopf = v.kopf; }
      else if (/^(?:verschieb|verleg|schieb|leg)/.test(v.kopf) && /\s(?:auf|um)\s/i.test(x.t)) { x.t = 'Verschieb ' + x.t; x.kopf = v.kopf; }
    }
    if (n && x.k === 'T' && (m = l[0].t.match(/^(?:vielleicht|evtl\.?|eventuell|wahrscheinlich|möglicherweise)\s/i))) x.t = m[0] + x.t;
  });
  // „um 8 Mathe, dann um 12 Essen“: Was zuerst genannt wird, ist auch früher
  e = l.map(function (x) { var p = x.k === 'T' && x.uhr ? parseEintrag(x.t, new Date()) : null; return p && !p.fehler ? p.start : null; });
  for (i = l.length - 2; i >= 0; i--) if (e[i] && e[i + 1] && e[i] > e[i + 1] && e[i].toDateString() === e[i + 1].toDateString() && e[i].getHours() > 12 && !/abend|nacht/i.test(l[i].t) && (b = new Date(+e[i] - 432e5)) < e[i + 1]) { l[i].t = l[i].t.replace(l[i].uhr, 'um ' + apZweistellig(b.getHours()) + ':' + apZweistellig(b.getMinutes()) + ' uhr'); e[i] = b; }
  l = l.map(function (x) { return apGross(apOffen(x.t).replace(/\uE00A/g, '').replace(/(^|\s)uhr(?=[\s,.]|$)/g, '$1Uhr').replace(/\s+/g, ' ').replace(/^[\s,;.]+|[\s,;]+$/g, '')); });
  return l.some(function (x, n) { return x.length < 3 || l.indexOf(x) !== n; }) ? null : { teile: l };
}

// Die Zahl benennt etwas („Nr. 3“, „Seite 12 bis 14“, „Gleis 7“, „Lindenstraße 5“): nie eine Uhrzeit. Sie wird verdeckt, bis der Titel steht
var AP_NUMMER = new RegExp('(\\s(?:nr\\.?|nummern?|aufg\\.?|(?:haus)?aufgaben?|s\\.|seiten?|kap\\.?|kapiteln?|abs\\.?|absatz|abschnitt|paragra(?:f|ph)|übung|lektion|unit|zimmer|raum|saal|halle|gleis|bahnsteig|gate|terminal|linie|haus(?:nummer)?|eingang|block|etage|station|reihe|gruppe|klasse|stufe|band|teil|folge|staffel|level|version|(?:arbeits)?blatt|[a-zäöüß-]{3,}(?:stra(?:ß|ss)e|str\\.|weg|allee|gasse))\\s*)(\\d+[a-z]?(?:\\s*(?:,|-|/|\\+|und|bis)\\s*\\d+[a-z]?(?=[\\s,.!?]))*)(?!\\s*(?:uhr|[:.]\\d))(?=[\\s,.!?])', 'gi');
function apVerdeckt(t) { return t.replace(AP_NUMMER, function (x, a, z) { return a + z.replace(/\d/g, function (n) { return String.fromCharCode(57344 + Number(n)); }); }); }
function apOffen(t) { return t.replace(/[\uE000-\uE009]/g, function (n) { return n.charCodeAt(0) - 57344; }); }

function parseEintrag(text, jetzt) {
  var rest = apVerdeckt(apNormalisieren(text));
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
  function inWoche(n, tag) { var a = montagDieserWoche(); return new Date(a.getFullYear(), a.getMonth(), a.getDate() + 7 * n + tag); }   // tag: 0 = Montag
  function wieViele(w) { return /^über/i.test(w || '') ? 2 : /^(nächst|kommend)/i.test(w || '') ? 1 : 0; }   // übernächste, nächste, diese Woche
  function dasDatum(d) { return 'den ' + d.getDate() + '.' + (d.getMonth() + 1) + '.'; }
  function stdZahl(w) { var n = apZahl(w); return n === null ? null : Math.floor(n); }

  var erinnerung = /\s(erinner(e|n)?\s+(mich|uns)|denk\s+(dran|daran)|vergiss\s+nicht)(?=[\s.,!?])/i.test(rest);

  // „am ersten Montag im Januar“, „am letzten Freitag im Monat“ (die Serie „jeden ersten Montag“ ist etwas anderes)
  var MON = '(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)', TAGW = '(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)';
  m = rest.match(new RegExp('\\s(?:am\\s+)?(ersten|zweiten|dritten|vierten|letzten)\\s+' + TAGW + '\\s+(?:im|in|des)\\s+(?:(nächsten|kommenden|übernächsten|diesen|dieses)\\s+)?(?:monats?|' + MON + ')' + ENDE, 'i'));
  if (m && !/(jede\w*|immer)(\s+am)?\s*$/i.test(rest.slice(0, m.index))) {
    var nr = { ersten: 0, zweiten: 1, dritten: 2, vierten: 3, letzten: -1 }[m[1].toLowerCase()], nW = AP_WOCHENTAGE.indexOf(m[2].toLowerCase()), nM = m[4] ? AP_MONATE.indexOf(m[4].toLowerCase()) : heute.getMonth() + wieViele(m[3]);
    for (var nv = 0; nv < 2 && !datum; nv++) {   // schon vorbei: ein Jahr oder einen Monat später
      var n1 = new Date(heute.getFullYear() + (m[4] ? nv : 0), nM + (m[4] ? 0 : nv) + (nr < 0 ? 1 : 0), 1);
      n1 = nr < 0 ? new Date(n1.getFullYear(), n1.getMonth(), -((new Date(n1.getFullYear(), n1.getMonth(), 0).getDay() - nW + 7) % 7)) : new Date(n1.getFullYear(), n1.getMonth(), 1 + (nW - n1.getDay() + 7) % 7 + 7 * nr);
      if (n1 >= heute) datum = n1;
    }
    if (datum) wegTag(m[0]);
  }

  // Vergangenheit: "gestern", "vorgestern", "letzten Montag" → nicht still in die Zukunft legen
  var VERG = /\s(vorgestern|gestern)(?=[\s.,!?])|\s(letzten|letzte|letztes|vergangenen|vergangene|vergangenes|vorigen|vorige|voriges)\s+(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|woche|wochenende|monat|jahr)(?=[\s.,!?])/i;
  m = datum ? null : rest.match(VERG);
  if (m && !(m[1] && /\s(heute|morgen|übermorgen|\d{1,2}\.\d{1,2}\.)/i.test(rest))) {
    var ersatz = m[1] ? ' morgen ' : ' nächsten ' + m[3] + ' ';
    var orig = ' ' + String(text).replace(/\s+/g, ' ').trim() + ' ';
    var neuText = (VERG.test(orig) ? orig.replace(VERG, ersatz) : rest.replace(m[0], ersatz)).replace(/\s+/g, ' ').trim();
    var wort = m[1] ? apGross(m[1].toLowerCase()) : apGross(m[2].toLowerCase()) + ' ' + apGross(m[3].toLowerCase());
    return { fehler: '„' + wort + '“ liegt in der Vergangenheit. 🙈 Eintragen kann ich nur, was noch kommt.', frage: 'vergangenheit',
             vorschlaege: [neuText.charAt(0).toUpperCase() + neuText.slice(1)] };
  }

  // 0) Ganztägig
  m = rest.match(/\s(ganztägig|den\s+ganzen\s+tag|ganzer\s+tag|ganzen\s+tag|den\s+ganzen(?=\s+(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)))(?=[\s.,!?])/i);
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

  if (exakt) rest = rest.replace(/\sheute(?=\s*$|\s+[A-ZÄÖÜ])/, ' ');
  // 2) "in 3 Tagen", "in 2 Wochen", "in 3 Monaten", "in einem Jahr", auch „heute in einer Woche“, „morgen in 14 Tagen“
  var abHeute = 0;
  m = exakt || datum ? null : rest.match(new RegExp('\\s(heute|morgen|übermorgen)(?=\\s+in\\s+' + Z + '\\s+(?:tag|woche|monat|jahr))', 'i'));
  if (m) { abHeute = { heute: 0, morgen: 1 }[m[1].toLowerCase()]; if (abHeute === undefined) abHeute = 2; weg(m[0]); }
  m = exakt || datum ? null : rest.match(/\sin\s+(?:einem\s+)?(halben\s+jahr|vierteljahr|viertel\s+jahr)(?=[\s.,!?])/i);
  if (m) rest = rest.replace(m[0], ' in ' + (/^h/i.test(m[1]) ? 6 : 3) + ' monaten');
  if (!exakt && !datum) {
    m = rest.match(new RegExp('\\sin\\s+' + Z + '\\s+(tag|tagen|woche|wochen|monat|monaten|jahr|jahren)' + ENDE, 'i'));
    if (m) {
      var anz = Math.floor(apZahl(m[1])), einheit = m[2].toLowerCase();
      if (/^tag/.test(einheit)) datum = plusTage(anz + abHeute);
      else if (/^woche/.test(einheit)) { datum = plusTage(anz * 7 + abHeute); inWochen = anz; }
      else {   // 31.1. + 1 Monat → 28.2. (nicht 3.3.)
        var jm = /^monat/.test(einheit) ? [heute.getFullYear(), heute.getMonth() + anz] : [heute.getFullYear() + anz, heute.getMonth()];
        datum = new Date(jm[0], jm[1], Math.min(heute.getDate(), new Date(jm[0], jm[1] + 1, 0).getDate()));
      }
      wegTag(m[0]);
    }
  }

  // 3) Zeitraum über mehrere Tage: "vom 22. bis 26.12.", "22.-26.12.", "vom 22.12. bis 3.1."
  if (!exakt && !datum) {
    m = rest.match(/\s(?:vom\s+|von\s+)?(\d{1,2})\.(?:(\d{1,2})\.?)?\s*(?:-|bis(?:\s+zum)?)\s*(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4})?)?(?=[\s,!?]|\.\s)/i);
    if (m && !/\.(\d{4})?$|^\s*vom/i.test(m[0]) && m[1] < 25 && m[3] < 25) m = null;   // „8.30-9.30“ sind Uhrzeiten, „24.12 bis 26.12“ nicht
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

  // „Freitag 18.12 Zahnarzt“: Der Wochentag davor passt zum Datum, also ist es keine Uhrzeit
  function nebenTag(m) { var w = rest.slice(0, m.index).match(new RegExp(TAGW + ',?$', 'i')), d = new Date(heute.getFullYear(), m[3] - 1, m[2]); if (d < heute) d = new Date(heute.getFullYear() + 1, m[3] - 1, m[2]); return !!w && d.getDate() === parseInt(m[2], 10) && d.getDay() === AP_WOCHENTAGE.indexOf(w[1].toLowerCase()); }
  // 4) Datum: "24.12.", "am 24.12.2026", "24.12.26", "24.12" (ohne Punkt, wenn es keine Uhrzeit ist)
  if (!exakt && !datum) {
    m = rest.match(/\s(am\s+|den\s+|ab\s+|bis\s+(?:spätestens\s+)?(?:zum\s+)?)?(\d{1,2})\.(\d{1,2})(\.(\d{2,4})?)?(?=[\s,!?]|\.\s)/i);
    if (m && !/\s(um|gegen|von)\s*$/i.test(rest.slice(0, m.index + 1)) && (m[4] || m[2] > 24 || /zum/i.test(m[1] || '') || /^am\s/i.test(m[1] || '') || /^\s+(?:(?:um|gegen|ab|von|ganztägig)\s|\d{1,2}(?::\d{2})?\s*uhr)/i.test(rest.slice(m.index + m[0].length)) || nebenTag(m)) &&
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
    m = rest.match(new RegExp('\\s(am|den|dem|zum|vom)\\s+(\\d{1,2})\\.(?=[\\s,]|$)' + AP_KEIN_TAG, 'i')) || rest.match(/\s(der)\s+(\d{1,2})\.(?=[\s,]|$)/i);
    if (m && /^der$/i.test(m[1]) && !new RegExp(TAGW + ',?$', 'i').test(rest.slice(0, m.index))) m = null;   // „Freitag der 13.“, aber nicht „der 2. Versuch“
    if (m) {
      var t4 = parseInt(m[2], 10), nMon = rest.match(/\s(?:(?:im|des)\s+)?(nächsten|kommenden|übernächsten|diesen|dieses)\s+monats?(?=[\s.,!?])|\sdes\s+monats(?=[\s.,!?])/i), n4 = nMon ? wieViele(nMon[1]) : 0;
      if (t4 >= 1 && t4 <= 31) {
        if (nMon) weg(nMon[0]);
        var d4 = new Date(heute.getFullYear(), heute.getMonth() + n4, t4);
        if (d4.getDate() !== t4 || d4 < heute) {
          d4 = new Date(heute.getFullYear(), heute.getMonth() + n4 + 1, t4);
          if (d4.getDate() !== t4) d4 = new Date(heute.getFullYear(), heute.getMonth() + n4 + 2, t4);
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
  var bisZu = '(?:bis\\s+)?(?:spätestens\\s+)?(?:zum\\s+)?';
  if (!exakt && !datum) {
    var WT = TAGW, NW = '((?:über)?nächste[rn]?|kommende[rn]?|diese[rn]?)\\s+woche', wtName = null, wocheN = null;
    m = rest.match(new RegExp('\\s' + bisZu + '(am\\s+)?' + WT + ',?\\s+(?:in\\s+)?(?:der\\s+)?' + NW + ENDE, 'i'));
    if (m) { wtName = m[2]; wocheN = wieViele(m[3]); }
    if (!m) {
      m = rest.match(new RegExp('\\s' + bisZu + '(?:in\\s+)?(?:der\\s+)?' + NW + ',?\\s+(?:am\\s+)?' + WT + ENDE, 'i'));
      if (m) { wtName = m[2]; wocheN = wieViele(m[1]); }
    }
    if (!m) {
      m = rest.match(new RegExp('\\s' + bisZu + '(am\\s+)?(übernächsten|übernächste)\\s+' + WT + ENDE, 'i'));
      if (m) wtName = m[3];
    }
    if (m) {
      var zielTag = AP_WOCHENTAGE.indexOf(wtName.toLowerCase());
      if (wocheN !== null) datum = inWoche(wocheN, (zielTag + 6) % 7);
      else { datum = wochentagAb(zielTag, false); datum = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + 7); }
      gesagtWochentag = zielTag;
      wegTag(m[0]);
    }
  }
  // „Freitag bis Sonntag Berlin“ geht über mehrere Tage (Serien wie „montags bis freitags“ kommen nicht bis hierher)
  if (!exakt && !datum && !/\d\s*uhr|\d:\d|\s(immer|jede\w*|um)\s/i.test(rest)) {
    m = rest.match(new RegExp('\\s(?:vom?n?\\s+)?' + TAGW + '\\s*(?:bis|-)\\s*(?:einschließlich\\s+|zum\\s+)?' + TAGW + ENDE, 'i'));
    if (m) {
      datum = wochentagAb(AP_WOCHENTAGE.indexOf(m[1].toLowerCase()), false); ganz = true;
      bisDatum = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + ((AP_WOCHENTAGE.indexOf(m[2].toLowerCase()) - datum.getDay() + 7) % 7 || 7)); wegTag(m[0]);
    }
  }

  // 7) Wochentag: "Freitag", "am Freitag", "nächsten Freitag", "diesen Freitag"
  if (!exakt && !datum) {
    m = rest.match(new RegExp('\\s(' + bisZu + '(?:(?:am|an\\s+diesem|am\\s+(?:nächsten|kommenden)|nächsten?|nächster|kommenden?|diesen?|dieser)\\s+)?())' + TAGW + ENDE, 'i'));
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
    m = rest.match(/\s(?:(?:am|an|übers?|fürs?)\s+)?((?:diese|(?:über)?nächste|kommende)[mns]\s+)?wochenende(?=[\s.,!?])/i);
    if (m) {
      if (wieViele(m[1])) datum = inWoche(wieViele(m[1]), 5);
      else datum = heute.getDay() === 6 ? heute : wochentagAb(6, true);   // sonntags: nächstes Wochenende
      if (/\s(?:bin|sind|ist|fahre?n?|fliege?n?|verreisen|verreist|übers|urlaub|wegfahren|camping|besuch)\s/i.test(rest) && !/\d\s*uhr|\d:\d|\s(?:um|ab|gegen)\s+\d|abend|mittag/i.test(rest)) { ganz = true; bisDatum = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + 1); }   // „Nächstes Wochenende sind wir in Hamburg“
      else annahmen.push('Fürs Wochenende hab ich Samstag genommen.');
      wegTag(m[0]);
    }
  }
  if (!exakt && !datum) {
    // „Ende Januar“, „Anfang nächster Woche“, „Mitte des Monats“
    m = rest.match(new RegExp('\\s(?:(?:am|zum|gegen|bis|ab)\\s+)?(anfang|mitte|ende)\\s+(?:(?:der|des|vom)\\s+)?(?:(nächste[nrs]|kommende[nrs]|übernächste[nrs]|diese[nrs]?)\\s+)?(woche|monate?s?|jahre?s?|' + MON + ')(?:\\s+(\\d{4}))?' + ENDE, 'i'));
    if (m) {
      var teil = { anfang: 0, mitte: 1, ende: 2 }[m[1].toLowerCase()], wn = wieViele(m[2]), was8 = m[3].toLowerCase(), d8;
      for (var v8 = 0; v8 < 2 && !datum; v8++) {   // schon vorbei: eine Woche, einen Monat, ein Jahr später
        var j8 = heute.getFullYear() + (m[4] ? wn + v8 : m[5] ? 0 : v8), mo8 = m[4] ? AP_MONATE.indexOf(m[4].toLowerCase()) : heute.getMonth() + wn + v8;
        if (was8 === 'woche') d8 = inWoche(wn + v8, teil * 2);
        else if (/^jahr/.test(was8)) d8 = new Date(heute.getFullYear() + wn + v8, [0, 6, 11][teil], [1, 1, 31][teil]);
        else d8 = new Date(m[4] ? (m[5] ? parseInt(m[5], 10) : j8) : heute.getFullYear(), teil > 1 ? mo8 + 1 : mo8, [1, 15, 0][teil]);
        if (d8 > heute) datum = d8;
      }
      if (datum) { annahmen.push('Für „' + apGross(m[0].trim().replace(/^(am|zum|gegen|bis|ab)\s+/i, '')) + '“ hab ich ' + dasDatum(datum) + ' genommen.'); wegTag(m[0]); }
    }
  }
  if (!exakt && !datum) {
    m = rest.match(new RegExp('\\sab\\s+' + MON + '(?:\\s+(\\d{4}))?' + ENDE, 'i'));   // „ab Januar“
    if (m) { datum = new Date(m[2] ? parseInt(m[2], 10) : heute.getFullYear(), AP_MONATE.indexOf(m[1].toLowerCase()), 1); if (!m[2] && datum < heute) datum = new Date(datum.getFullYear() + 1, datum.getMonth(), 1); wegTag(m[0]); }
  }
  if (!exakt && !datum) {
    m = rest.match(/\s(?:(?:in\s+der|ab|für)\s+)?((?:über)?nächste[rn]?|kommende[rn]?)\s+woche(?=[\s.,!?])/i);
    if (m) {
      datum = inWoche(wieViele(m[1]), 0);
      annahmen.push('Für „' + m[1].toLowerCase() + ' Woche“ hab ich Montag genommen.');
      wegTag(m[0]);
    }
  }
  if (!exakt && !datum) {
    m = rest.match(/\s(?:(?:im|ab|anfang)\s+)?((?:über)?nächste[nmr]|kommende[nmr])\s+monats?(?=[\s.,!?])/i);
    if (m) {
      datum = new Date(heute.getFullYear(), heute.getMonth() + wieViele(m[1]), 1);
      annahmen.push('Für „' + m[1].toLowerCase() + ' Monat“ hab ich den 1. genommen.');
      wegTag(m[0]);
    }
  }

  // 9) Uhrzeit
  var morgensGesagt = /\s(früh|morgens|morgen\s+früh|vormittags|vormittag|nachts|nacht)(?=[\s.,!?])/i.test(rest);
  var T = '(\\d{1,2})(?:[:.](\\d{2}))?';
  var mitNull = false;
  if (!exakt) {
    // 9a) Zeitraum: "von 14 bis 16 Uhr", "14-16 Uhr", "14:00-15:30", "zwischen 10 und 12"
    //     auch „halb 9 bis 10 Uhr“, „9-9:30“ und nach einem Tag „14-16“. „3-5 Kaffee“ bleibt unklar
    m = rest.match(new RegExp('\\s(?:von|zwischen|ab)\\s+' + AP_ZEIT_RE + '(\\s*uhr)?\\s*(?:bis|und|-)\\s*(?:um\\s+)?' + AP_ZEIT_RE + '(\\s*uhr)?' + ENDE + AP_ZAEHLT, 'i'));
    if (!m) {
      m = rest.match(new RegExp('\\s(?:(?:um|gegen)\\s+)?' + AP_ZEIT_RE + '(\\s*uhr)?\\s*(?:-|bis)\\s*(?:um\\s+)?' + AP_ZEIT_RE + '(\\s*uhr)?' + ENDE + AP_ZAEHLT, 'i'));
      if (m && !m[2] && !m[4] && !/:|[a-z]|\.(1[3-9]|[2-5]\d)/i.test(m[1] + ' ' + m[3]) && !(/§\s*$/.test(rest.slice(0, m.index)) && m[1] >= 7 && m[1] <= 23 && m[3] <= 24 && (+m[3] > +m[1] || m[1] >= 17))) m = null;
    }
    if (m) {
      var von = apMinuten(m[1]), bis = apMinuten(m[3]);
      stunde = Math.floor(von / 60); minute = von % 60; endStunde = Math.floor(bis / 60); endMinute = bis % 60;
      if (/^0\d/.test(m[1])) mitNull = true;
      weg(m[0]);
    }
  }
  var VOR = '(?:(?:um|gegen|ab|bis|vor|nach)\\s+)?';
  if (!exakt && stunde === null) {
    // 9b) "viertel nach 3", "viertel vor 4", "dreiviertel 4", "10 nach 3", "5 vor 12", "halb 10"
    var H = AP_STUNDE_RE;
    m = rest.match(new RegExp('\\s' + VOR + '(viertel|kurz|\\d{1,2}|fünf|zehn|zwanzig)\\s+(nach|vor)\\s+(halb\\s+)?' + H + '(\\s*uhr)?' + ENDE + AP_ZAEHLT, 'i'));
    if (m) {
      var basis = stdZahl(m[4]), off = m[1].toLowerCase() === 'viertel' ? 15 : m[1].toLowerCase() === 'kurz' ? 5 : stdZahl(m[1]);
      if (basis !== null && off !== null && off < 60) {
        var gesamt = (m[3] ? (basis - 1) * 60 + 30 : basis * 60) + (m[2].toLowerCase() === 'nach' ? off : -off);
        gesamt = (gesamt + 1440) % 1440;
        stunde = Math.floor(gesamt / 60) || 12; minute = gesamt % 60; weg(m[0]);   // "viertel vor 1" = 12:45 (nachts → 0:45, s. u.)
      }
    }
    if (stunde === null) {
      m = rest.match(new RegExp('\\s' + VOR + '(dreiviertel|viertel|halb)\\s+' + H + '(\\s*uhr)?' + ENDE + AP_ZAEHLT, 'i'));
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
      m = rest.match(/\s(um\s+|gegen\s+|ab\s+|bis\s+|vor\s+|nach\s+|§\s+)?(\d{1,2})[:.](\d{2})(\s*uhr)?(?=[\s.,!?])/i);
      if (m && (m[1] || m[4] || m[0].indexOf(':') >= 0)) {
        stunde = parseInt(m[2], 10); minute = parseInt(m[3], 10); weg(m[0]);
        if (/^0\d$/.test(m[2])) mitNull = true;   // "06:00" ist eindeutig früh
      }
    }
    if (stunde === null) {
      m = rest.match(new RegExp('\\s((?:um|gegen|ab)\\s+' + H + '(\\s*uhr)?|(?:(?:bis|vor|nach|von)\\s+)?' + H.replace('eins|', 'eins|ein|') + '\\s*uhr)' + ENDE, 'i')) || (datum && !/\d\s+bis/.test(rest) ? rest.match(/\s(bis\s+(\d{1,2}))(?=\s+[a-zäöüß]+en[\s.,!?])/) : null);   // „morgen bis 17 abgeben“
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
  // „ab 14 Uhr Workshop bis 17 Uhr“: Das Ende steht hinter dem Titel
  if (stunde !== null && endStunde === null) {
    m = rest.match(new RegExp('\\s(?:(?:und\\s+)?geht\\s+)?bis\\s+(?:um\\s+)?' + AP_ZEIT_RE + '(\\s*uhr)?' + ENDE + AP_ZAEHLT, 'i'));
    if (m && (m[2] || /\D/.test(m[1]) || /^\s*[.!?]?\s*$/.test(rest.slice(m.index + m[0].length)))) { var bis9 = apMinuten(m[1]); endStunde = Math.floor(bis9 / 60); endMinute = bis9 % 60; weg(m[0]); }
  }
  if (stunde !== null && (stunde > 24 || minute > 59 || (endStunde !== null && (endStunde > 24 || endMinute > 59))))
    return { fehler: 'Die Uhrzeit verstehe ich leider nicht. Schreib sie z. B. so: 14:30' };
  if (stunde === 24) { stunde = 0; if (datum && !ganz) datum = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + 1); }   // "heute 24 Uhr" = heute Nacht

  // 10) Dauer: "für 2 Stunden", "2 Std lang", "für 90 Minuten", "für eine halbe Stunde"
  //     „dauert ungefähr anderthalb Stunden“, und steht schon eine Uhrzeit da, auch „um 18 Uhr 90 Minuten Yoga“
  var DAUER = '\\s(?:,?\\s*(?:(?:das|es|und)\\s+)?(dauert|dauer:?|geht)\\s+)?(?:(für)\\s+)?(?:(?:ungefähr|etwa|circa|ca\\.?|so|rund|gut|knapp|maximal|mindestens|bis\\s+zu)\\s+)*', DANACH = '(\\s+lang)?' + ENDE + '(?!\\s+(?:vorher|davor|vorab|später|früher|danach|verspätung|fahrt|entfernt|pause))';
  function istDauer(m) { return m && (m[1] || m[2] || m[m.length - 1] || stunde !== null && endStunde === null && /^\s+\S/.test(rest.slice(m.index + m[0].length))); }
  m = rest.match(new RegExp(DAUER + '(?:eine[rn]?\\s+)?(halbe|dreiviertel|viertel)\\s*stunde' + DANACH, 'i'));
  if (istDauer(m)) { dauerMin = { h: 30, d: 45, v: 15 }[m[3].charAt(0).toLowerCase()]; weg(m[0]); }
  if (dauerMin === null) {
    m = rest.match(new RegExp(DAUER + Z + '\\s*(minute|minuten|min|stunde|stunden|std|h)' + DANACH, 'i'));
    if (istDauer(m)) {
      dauerMin = Math.round(apZahl(m[3]) * (/^min/i.test(m[4]) ? 1 : 60));
      if (dauerMin > 0 && dauerMin <= 24 * 60) weg(m[0]); else dauerMin = null;
    }
  }

  // 11) Tageszeit-Wörter
  m = rest.match(/\s(?:(?:am|gegen|zu|zum|zur|über|in\s+der|in\s+aller|ganz|spät|früh\s+am)\s+)?(?:(?:frühen|späten)\s+)?(abends|abend|nachmittags|nachmittag|früh|morgens|vormittags|vormittag|mittags|mittag|nachts|nacht)(?=[\s.,!?])/i);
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
  // „von 6 bis 14 Uhr“ ist auch eindeutig
  if (stunde !== null && stunde >= 1 && stunde <= 6 && !morgensGesagt && !mitNull && !(endStunde !== null && endStunde > 11) && !(m && /abend|nachmittag|nacht/i.test(m[1]))) {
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
  var titelVorschau = apTitel(apOffen(rest));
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

// „Morgen um 8 kommt der Elektriker“, „Samstag hole ich Oma ab“: Ohne die Zeit steht das Verb vorn. Daraus wird ein Titel, wie man ihn selbst aufschreiben würde
var AP_VORSILBE = '(ab|an|auf|aus|ein|mit|zu|vor|nach|weg|raus|rein|rauf|runter|zurück|hin|her|vorbei|los|weiter|teil|um|durch|hoch|fest|frei|bei)';
function apSatzTitel(t) {
  var m = t.match(/^(?:ich\s+([a-zäöüß]+e|bin|hab|geh|hol|mach|fahr|komm|treff|ruf|kauf|bring|nehm|ess|koch|lass|back|putz|arbeit|besuch|flieg|spiel|lern|schreib|zahl|geb)|wir\s+([a-zäöüß]+[enrl]n|sind)|(?!(?:dass|wenn|weil|ob|was|wie|wo|wann|damit|bevor|nachdem|falls|und|oder|aber|denn|dann|vielleicht|eventuell)\s)([a-zäöüß]+)\s+(?:ich|wir))(?:\s+(?:mich|mir|uns|dann|noch|mal|auch))*(?:\s+(.+))?$/i), r, v, p;
  if (m && !/te$/i.test(m[1] || m[2] || m[3]) && !(m[3] && /^\S+\s+(Ich|Wir)\b/.test(t))) {
    v = (m[1] || m[2] || m[3]).toLowerCase(); r = (m[4] || '').replace(/[\s.,!?]+$/, '');
    if (/^(bin|sind|habe?|haben|muss|müssen|will|wollen|soll|sollen|kann|können|darf|dürfen|möchten?|werden?)$/.test(v)) return r || t;
    v = v.replace(/(e|en|n)$/, '');
    if (v === 'geh' && /\s|en$|^[A-ZÄÖÜ]/.test(r)) return r.replace(/^(ins|in\s+(die|den|das)|auf\s+(die|den|das))\s+/i, '');
    if (v === 'treff' && /^(mit|bei|beim|am|im|in|vor|um|zum|zur|auf)\s/i.test(r)) return 'Treffen ' + r;
    p = r.match(new RegExp('^(.*\\S)\\s+' + AP_VORSILBE + '$', 'i')); if (new RegExp('^' + AP_VORSILBE + '$', 'i').test(r)) p = [r, '', r];   // „Ich komme um 9 an“
    return (p ? p[1] + ' ' + p[2].toLowerCase() : r + ' ') + v + (/(el|er)$/.test(v) ? 'n' : 'en');
  }
  // „Stell die Tonne raus“ → „Tonne rausstellen“ (steht hinten schon ein Tunwort, ist das erste Wort keins: „Pack verschicken“)
  m = !/\s[a-zäöüß]+[ern]n[\s.,!?]*$/.test(t) && t.match(/^(ruf|stell|pack|hol|bring|wasch|putz|räum|häng|leg|nimm|gieß|fütter|bezahl|überweis|schick|back|koch|bügel|saug|wisch|lad|gib|frag|bestell|buche|füll|prüf|besorg|reservier|wechsel|sortier|mäh|kehr|spül|meld|kündig|unterschreib|such|lern|üb|lies|kauf|mach|fahr|geh|besuch|schneid)e?\s+(?:(?:bitte|mal|noch|doch|auch|schnell|unbedingt)\s+)*(?:(?:den|die|das|dem|der|einen|eine|ein)\s+)?(.+?)(?:\s+(ab|an|auf|aus|ein|mit|vor|nach|weg|raus|rein|rauf|runter|zurück|hin|vorbei|los|weiter|um|durch|hoch))?[\s.,!?]*$/i);
  if (m) { v = m[1].toLowerCase(); v = { nimm: 'nehm', gib: 'geb', lies: 'les', buche: 'buch' }[v] || v; return m[2] + ' ' + (m[3] || '').toLowerCase() + v + (/(el|er)$/.test(v) ? 'n' : 'en'); }
  m = t.match(/^(ist|sind|gibt|hat|haben|steht|stehen|findet|finden|fängt|fangen|beginnt|beginnen|startet|kommt|kommen|bringt|bringen|fährt|fahren|fliegt|fliegen|spielt|spielen|feiert|feiern|heiratet|heiraten|holt|macht|öffnet|schließt|endet|läuft|liefert|liefern|wird|werden|trifft|besucht|zieht|arbeitet|übernachtet|geht|ruft|landet|braucht|bekommt|kriegt|nimmt|repariert|eröffnet|singt|tritt|hält)\s+(?:es\s+)?(.+)$/i);
  if (m) {
    v = m[1].toLowerCase(); r = m[2].replace(/[\s.,!?]+$/, '');
    if (/^(ist|sind|gibt|hat|haben|steht|stehen|findet|finden|fängt|fangen|beginnt|beginnen|startet)$/.test(v)) {
      r = r.replace(/\s+(statt|an|dran|fällig)$/i, '');
      p = /^ha/.test(v) && r.match(/^((?:mein|unser)e?r?\s+\S+)\s+(?:(?:einen|eine|ein)\s+)?(.+)$/i);   // „hat mein Mann Blutabnahme“
      return p ? wer(p) : r;
    }
    p = r.match(/^((?:(?:der|die|das|den|ein|eine|mein\S*|unser\S*)\s+)?(?:(?:ein paar|\d+|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|viele|einige|alle)\s+)?(?:[a-zäöüß]+e[rns]?\s+(?=[A-ZÄÖÜ]))?\S+)\s+(.+)$/);
    return p && !/^(der|die|das|den|ein|eine|mein\S*|unser\S*)$/i.test(p[1]) && !(/\s[a-zäöüß]+$/.test(p[1]) && /^[A-ZÄÖÜ]/.test(p[2])) ? p[1] + ' ' + v + ' ' + p[2] : /^komm/.test(v) && /^[A-ZÄÖÜ][a-zäöüß]+$/.test(r) ? r + ' ' + v : r;   // „Heute Abend kommen Freunde“
  }
  m = t.match(/^((?:(?:[Dd]er|[Dd]ie|[Mm]eine?|[Uu]nsere?)\s+)?[A-ZÄÖÜ]\S*)\s+hat\s+(?:(?:einen|eine|ein)\s+)?(.+)$/);
  return !m ? t.replace(/\s+(ist|sind|beginnt|startet)$/, '') : /^(mein|unser)/i.test(m[1]) ? wer(m) : m[1] + ' ' + m[2];
  function wer(p) { return p[2] + ' (' + p[1].charAt(0).toLowerCase() + p[1].slice(1) + ')'; }
}
// Übrig gebliebene Füllwörter entfernen -> Titel
function apTitel(rest) {
  var t = ' ' + String(rest).replace(/§/g, ' ').replace(/\s+/g, ' ') + ' ', dass, beiWem = /\stermin\s+bei\s/i.test(t);
  // „Kannst du mir … eintragen“, „Schreib bitte … auf“, „Notieren Sie …“: der Auftrag selbst ist kein Titel
  t = t.replace(/^\s*(?:bitte\s+)?(?:kannst|könntest|würdest|magst|kannste|könnteste)\s+(?:du\s+)?((?:mir|mich|uns|bitte|mal|doch|eben|kurz|schnell|noch|auch)\s+)*(.*?)\s+(?:bitte\s+)?(?:eintragen|einplanen|notieren|aufschreiben|reinschreiben|reinpacken|reinmachen|reintun|reinsetzen|reinstellen|vormerken|anlegen|erstellen|hinzufügen|speichern|vermerken|festhalten|merken|planen|machen)(?=[\s.,!?]*$)/i, ' $2 ');
  t = t.replace(/^\s*(?:bitte\s+)?(?:schreibe?|packe?|setze?|mache?|stelle?|tu|haue?|plane?|füge?|nimm)\s+(?:(?:dir|mir|uns|bitte|mal|doch|eben|kurz|schnell|noch|auch)\s+)*(?:(?:auf|rein|ein|hinzu):?\s+(.+)|(.+?)\s+(?:mit\s+)?(?:auf|rein|hinzu|ein))(?=[\s.,!?]*$)/i, function (x, a, b) { return /^\s*(bitte\s+)?(pack|setz|stell)e?\s/i.test(x) && /\sein[\s.,!?]*$/i.test(x) ? x : ' ' + (a || b); });
  t = t.replace(/\s(?:notieren|vermerken|speichern|merken|tragen|schreiben|planen)\s+sie(?:\s+(?:mir|uns|sich|bitte))*(?=\s)/i, ' ').replace(/^(\s*(?:bitte\s+)?(?:schreib|pack|setz|mach|stell|tu|hau|nimm)e?\s+(?:(?:mir|uns|bitte|mal)\s+)*)?(.*)\s(?:in\s+(?:den|meinen|unseren|dem|meinem)\s+kalender|als\s+termin)(?=[\s.,!?])/i, ' $2');
  t = t.replace(/^\s*(?:bitte\s+)?(?:nicht\s+vergessen|wichtig|merken|erinnerung(?:\s+an)?|notiz)\s*[:!,-]\s*/i, ' ').replace(/\ssage?\s+(?:mir|uns)\s+(?:(?:bitte|mal|dann|noch)\s+)*(?:bescheid\s*,?\s*)?(?=(?:dass|wenn)\s|bescheid)/i, ' ');
  // „Oma hat gesagt, dass wir zum Kaffee kommen sollen“
  t = t.replace(/^\s*\S+(?:\s+\S+){0,3}?\s+(?:hat|haben)\s+(?:gesagt|geschrieben|gemeint|mitgeteilt|erzählt),?\s+dass\s+/i, ' dass ');
  // „Kannst du mir morgen früh sagen, dass ich Sportzeug brauche“ → „Sportzeug brauche“
  if (/\s(kannst|könntest)\s+du\s+(mir|mich)\s/i.test(t)) t = t.replace(/\s(kannst|könntest)\s+du\s+(mir|mich)\s/i, ' ').replace(/\s(sagen|erinnern),?\s+(dass|daran,?\s+dass)\s+(ich|wir)\s/i, ' ');
  t = t.replace(/\s(bitte|termin:?|trag|trage|eintragen|notier|notiere|speicher|speichere)(?=[\s.,!?:])/gi, ' ');
  t = t.replace(/\s(erinner(e|n)?\s+(mich|uns)|denk\s+(dran|daran)|vergiss\s+nicht)(?=[\s.,!?])/gi, ' ');
  t = t.replace(/,?\s+und\s+zwar(?=[\s,.]|$)/i, ' ').replace(/\s+/g, ' ').replace(/\s+(?=[,.!?])/g, '').replace(/,(?:\s*,)+/g, ',').replace(/^[\s.,:!?-]+|[\s,:-]+$/g, '');
  // „dass ich die Tonne rausstellen muss“ → „Tonne rausstellen“, „dass ich die Tonne rausstelle“ ebenso
  dass = t.match(/^(?:(?:daran|dran),?\s+)?dass\s+(?:(ich|wir)\s+)?(.+?)(?:\s+(?:muss|müssen|soll|sollen|sollte|sollten|will|wollen|möchten?|kann|können|darf|dürfen))?[\s.,!?]*$/i);
  if (dass) t = dass[1] ? dass[2].replace(/(\s[a-zäöüß]{2,}[^e\s])e(?=$|\s+und\s)/g, function (x, w) { return /brauch|hab/.test(w) ? x : w + 'en'; }).replace(/\s(?:habe?|haben|bin|sind)$/, '') : dass[2];
  else t = apSatzTitel(t);
  for (var i = 0; i < 3; i++) {
    t = t.replace(/^(am|um|an|dass|daran,?|dran,?|zu|ich|mich|mir|uns|für|und|von|bis|ab|noch|mal|eben|unbedingt|dringend|auch|dann|da|,|:|-)\s+/i, '');
    t = t.replace(/^der\s+([a-zäöüß]+e)(?=\s+[A-ZÄÖÜ])/i, '$1r').replace(/^das\s+([a-zäöüß]+e)(?=\s+[A-ZÄÖÜ])/i, '$1s');   // „der neue Schrank“ → „neuer Schrank“
    if (/^\S+\s+\S/.test(t)) t = t.replace(/^(der|die|das|den|dem|meine|meinen|meinem|meiner|mein)\s+/i, '');
    t = t.replace(/^((ich|wir)\s+)?(habe|hab|haben|muss|müssen|will|wollen|möchte|möchten|soll|sollen|sollte|sollten)\s+((ich|wir)\s+)?/i, '');
    t = t.replace(/^(?:zum|zur)\s+(.+)\s+gehen$/i, '$1');
    t = t.replace(/^(einen|ein|eine)\s+/i, '');
    if (!/\s[a-zäöüß]+en$/.test(t)) t = t.replace(/^(beim|bei\s+der|bei\s+dem|zum|zur)\s+/i, '');   // „Zum Kaffee kommen“ bleibt
  }
  if (!/\s(ruft|rufen|kommt|kommen|fängt|holt|nimmt|zieht|ziehen|reist|reisen)\s(.*\s)?(an|ein|um)$/.test(t)) t = t.replace(/(\s+(am|um|an|ein|und|von|bis|für|gegen|,))+$/i, '');
  if (beiWem && /^bei\s/i.test(t)) t = 'Termin ' + t;   // „Termin bei Dr. Weber“
  // "rauszubringen" → "rausbringen", "Mama anzurufen" → "Mama anrufen", "Geschenk zu kaufen" → "Geschenk kaufen"
  if (!/\sum\s+(?!\d)/.test(t)) t = t.replace(/(^|\s)(raus|rein|an|ab|auf|aus|ein|mit|zurück|weg|vor|nach|um|her|hin|durch|los|fest|frei|weiter|vorbei|hoch|runter|abzu|zusammen)zu([a-zäöüß]{3,}en)(?=[\s.,!?]|$)/gi, '$1$2$3');
  t = t.replace(/\s+zu\s+([a-zäöüß]{3,}en)$/i, ' $1');
  t = t.replace(/^[\s.,:!?-]+|[\s.,:!?-]+$/g, '');
  if (/^los$/i.test(t)) t = 'Losfahren';
  t = t.replace(/^(\S*(?:olog|päd))en$/i, '$1e').replace(/^(\S*therapeut)en$/i, '$1');   // „beim Orthopäden“
  if (/^mit\s+\S/i.test(t) && !/\s[a-zäöüß]+en$/.test(t)) t = 'Treffen ' + t;       // "Termin mit Lisa" → "Treffen mit Lisa"
  if (!t) return '';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// "Fr 12.12. um 09:00"
function apDatumText(d) {
  var tage = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  return tage[d.getDay()] + ' ' + zz(d.getDate()) + '.' + zz(d.getMonth() + 1) + '. um ' + zz(d.getHours()) + ':' + zz(d.getMinutes());
}
