// ERZEUGT von werkzeug/gast-bauen.js aus google/*.gs und werkzeug/gast-umgebung.js. Nicht von Hand ändern.
(function (wurzel) {
var ZUSTAND = null, GEAENDERT = false;
var AP_AUF_GERAET = true;   // hier gelten Googles enge Grenzen für den Speicherplatz nicht (Funktionen.gs)
function zz_(n) { return (n < 10 ? '0' : '') + n; }
function tagAus_(s) { var m = s.split('-'); return new Date(+m[0], m[1] - 1, +m[2]); }
function tagText_(d) { return d.getFullYear() + '-' + zz_(d.getMonth() + 1) + '-' + zz_(d.getDate()); }
function neueId_() { var b = new Uint8Array(12); crypto.getRandomValues(b); return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
function Regel_() { this.art = ''; this.alle = 1; }
['Daily:tag', 'Weekly:woche', 'Monthly:monat', 'Yearly:jahr'].forEach(function (x) { var t = x.split(':'); Regel_.prototype['add' + t[0] + 'Rule'] = function () { this.art = t[1]; return this; }; });
Regel_.prototype.onlyOnWeekdays = function (t) { this.tage = t.slice(); return this; };
Regel_.prototype.onlyOnWeekday = function (t) { this.tage = [t]; return this; };
Regel_.prototype.onlyOnMonthDay = function (n) { this.monatstag = n; return this; };
Regel_.prototype.interval = function (n) { this.alle = Math.max(1, n | 0); return this; };
Regel_.prototype.until = function (d) { this.bis = d.toISOString(); return this; };
function anfaenge_(t, von, bis) {
  var s = t.ganz ? tagAus_(t.start) : new Date(t.start), r = t.regel, aus = [], ende = r.bis ? new Date(r.bis) : null, alle = r.alle || 1;
  if (ende && ende < bis) bis = new Date(ende.getTime() + 1);
  function am(j, m, d) { return new Date(j, m, d, s.getHours(), s.getMinutes(), s.getSeconds()); }
  function dazu(x) { if (x >= s && x >= von && x < bis) aus.push(x); }
  var tageSeit = Math.max(0, Math.floor((von - s) / 86400000) - 1), i, x;
  if (r.art === 'tag') {
    for (i = Math.floor(tageSeit / alle) * alle; (x = am(s.getFullYear(), s.getMonth(), s.getDate() + i)) < bis; i += alle) dazu(x);
  } else if (r.art === 'woche') {
    var tage = r.tage && r.tage.length ? r.tage : [s.getDay()], mo = s.getDate() - (s.getDay() + 6) % 7;   // Woche beginnt am Montag
    for (i = Math.max(0, Math.floor(tageSeit / 7 / alle) - 1) * alle; am(s.getFullYear(), s.getMonth(), mo + i * 7) < bis; i += alle)
      for (var w = 0; w < 7; w++) if (tage.indexOf((w + 1) % 7) >= 0) dazu(am(s.getFullYear(), s.getMonth(), mo + i * 7 + w));
  } else {
    var schritt = r.art === 'jahr' ? 12 * alle : alle, tag = r.monatstag || s.getDate();
    for (i = Math.max(0, Math.floor(tageSeit / 31 / schritt) - 1) * schritt; new Date(s.getFullYear(), s.getMonth() + i, 1) < bis; i += schritt) {
      x = am(s.getFullYear(), s.getMonth() + i, tag);
      if (x.getDate() === tag) dazu(x);   // den 31. oder 29.2. gibt es nicht immer: dann fällt er aus
    }
  }
  return aus;
}
function Termin_(t, urspruenglich) { this.t = t; this.u = urspruenglich || null; }
Termin_.prototype = {
  w: function () { return this.u && this.t.ausnahmen && this.t.ausnahmen[this.u] || null; },
  lies: function (f) { var a = this.w(); return a && a[f] !== undefined ? a[f] : this.t[f]; },
  schreib: function (f, v) {
    GEAENDERT = true;
    if (!this.u) { this.t[f] = v; return; }
    var alle = this.t.ausnahmen = this.t.ausnahmen || {}, a = alle[this.u] = alle[this.u] || {};
    a[f] = v;
  },
  getId: function () { return this.t.id; },
  getTitle: function () { return this.lies('titel'); },
  getDescription: function () { return this.t.beschr || ''; },
  isAllDayEvent: function () { return !!this.t.ganz; },
  isRecurringEvent: function () { return !!this.t.regel; },
  getStartTime: function () { var a = this.w(), s = a && a.start || this.u || this.t.start; return this.t.ganz ? tagAus_(s) : new Date(s); },
  getEndTime: function () {
    var a = this.w(), s = this.getStartTime();
    if (this.u && !(a && a.ende)) {   // Serientermin: gleiche Länge wie der erste
      if (this.t.ganz) return new Date(s.getFullYear(), s.getMonth(), s.getDate() + Math.round((tagAus_(this.t.ende) - tagAus_(this.t.start)) / 86400000));
      return new Date(s.getTime() + (new Date(this.t.ende) - new Date(this.t.start)));
    }
    var e = a && a.ende || this.t.ende; return this.t.ganz ? tagAus_(e) : new Date(e);
  },
  getPopupReminders: function () { return (this.lies('vorher') || []).slice(); },
  removeAllReminders: function () { this.schreib('vorher', []); },
  addPopupReminder: function (m) { this.schreib('vorher', this.getPopupReminders().concat([m])); },
  setTitle: function (x) { this.schreib('titel', x); },
  setTime: function (a, b) { this.schreib('start', a.toISOString()); this.schreib('ende', b.toISOString()); },
  setAllDayDates: function (a, b) { this.schreib('start', tagText_(a)); this.schreib('ende', tagText_(b)); },
  deleteEvent: function () { if (this.u) this.schreib('weg', true); else this.deleteEventSeries(); },
  deleteEventSeries: function () { GEAENDERT = true; ZUSTAND.termine.splice(ZUSTAND.termine.indexOf(this.t), 1); }
};
function findeTermin_(id) { return ZUSTAND.termine.filter(function (t) { return t.id === id; })[0]; }
function neuerTermin_(titel, start, ende, ganz, regel, o) {
  GEAENDERT = true;
  var t = { id: neueId_() + '@geraet', titel: titel, start: ganz ? tagText_(start) : start.toISOString(), ende: ganz ? tagText_(ende) : ende.toISOString(), beschr: o && o.description || '', vorher: [] };
  if (ganz) t.ganz = true;
  if (regel) t.regel = JSON.parse(JSON.stringify(regel));
  ZUSTAND.termine.push(t);
  return new Termin_(t);
}
function tagDanach_(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); }
var KALENDER_ = {
  createEvent: function (t, s, e, o) { return neuerTermin_(t, s, e, false, null, o); },
  createAllDayEvent: function (t, s, e, o) { return e instanceof Date ? neuerTermin_(t, s, e, true, null, o) : neuerTermin_(t, s, tagDanach_(s), true, null, e); },
  createEventSeries: function (t, s, e, r, o) { return neuerTermin_(t, s, e, false, r, o); },
  createAllDayEventSeries: function (t, s, r, o) { return neuerTermin_(t, s, tagDanach_(s), true, r, o); },
  getEvents: function (von, bis, o) {
    var aus = [], q = o && o.search ? String(o.search).toLowerCase() : '';
    function dazu(e) { if (e.getStartTime() < bis && e.getEndTime() > von && (!q || (e.getTitle() + ' ' + e.getDescription()).toLowerCase().indexOf(q) >= 0)) aus.push(e); }
    ZUSTAND.termine.forEach(function (t) {
      if (!t.regel) { dazu(new Termin_(t)); return; }
      var a = t.ausnahmen || {}, dauer = new Termin_(t).getEndTime() - new Termin_(t).getStartTime();
      anfaenge_(t, new Date(von.getTime() - dauer), bis).forEach(function (s) { var k = t.ganz ? tagText_(s) : s.toISOString(); if (!a[k]) dazu(new Termin_(t, k)); });
      Object.keys(a).forEach(function (k) { if (!a[k].weg) dazu(new Termin_(t, k)); });   // verschobene oder geänderte einzelne
    });
    return aus.sort(function (a, b) { return a.getStartTime() - b.getStartTime(); });
  }
};
var Calendar, HtmlService, MailApp, UrlFetchApp;   // gibt es auf dem Gerät nicht
var CalendarApp = {
  Weekday: { SUNDAY: 0, MONDAY: 1, TUESDAY: 2, WEDNESDAY: 3, THURSDAY: 4, FRIDAY: 5, SATURDAY: 6 },
  getDefaultCalendar: function () { return KALENDER_; },
  newRecurrence: function () { return new Regel_(); },
  getEventById: function (id) { var t = findeTermin_(id); return t ? new Termin_(t) : null; },
  getEventSeriesById: function (id) { var t = findeTermin_(id); return t ? new Termin_(t) : null; }
};
var EIGENSCHAFTEN_ = {
  getProperty: function (k) { return Object.prototype.hasOwnProperty.call(ZUSTAND.props, k) ? ZUSTAND.props[k] : null; },
  getProperties: function () { return Object.assign({}, ZUSTAND.props); },
  setProperty: function (k, v) { if (ZUSTAND.props[k] !== String(v)) { ZUSTAND.props[k] = String(v); GEAENDERT = true; } return this; },
  setProperties: function (o) { for (var k in o) this.setProperty(k, o[k]); return this; },
  deleteProperty: function (k) { if (k in ZUSTAND.props) { delete ZUSTAND.props[k]; GEAENDERT = true; } return this; }
};
var PropertiesService = { getScriptProperties: function () { return EIGENSCHAFTEN_; } };
var SPEICHER_ = {
  get: function (k) { var x = ZUSTAND.merk[k]; return x && x.bis > Date.now() ? x.v : null; },
  put: function (k, v, sek) { if (k.indexOf('ap_auftrag_') === 0 || k === 'ap_letzter') { ZUSTAND.merk[k] = { v: String(v), bis: Date.now() + (sek || 600) * 1000 }; GEAENDERT = true; } },
  remove: function (k) { if (k in ZUSTAND.merk) { delete ZUSTAND.merk[k]; GEAENDERT = true; } }
};
var CacheService = { getScriptCache: function () { return SPEICHER_; } };
var LockService = { getScriptLock: function () { return { waitLock: function () {}, tryLock: function () { return true; }, releaseLock: function () {} }; } };
var Utilities = {
  getUuid: neueId_, sleep: function () {},
  formatDate: function (d, tz, f) { return f.replace('yyyy', d.getFullYear()).replace('MM', zz_(d.getMonth() + 1)).replace('dd', zz_(d.getDate())).replace('HH', zz_(d.getHours())).replace('mm', zz_(d.getMinutes())); },
  parseDate: function (s) { return tagAus_(s); }
};
var Session = { getScriptTimeZone: function () { return Intl.DateTimeFormat().resolvedOptions().timeZone; } };
var ContentService = { MimeType: { JSON: 'json' }, createTextOutput: function (s) { return { s: s, setMimeType: function () { return this; } }; } };
var ScriptApp = { getProjectTriggers: function () { return []; } };
function apName_() { return ZUSTAND.props.AP_NAME || ''; }
function apEinrichten() {}
function apMorgenMail() {}
function apOrt_() { return null; }
function apOrtName_() { return ''; }
function apWetter_() { return []; }
var AP_VERSION = 7;   // 7: Dauer, Frist und geplante Zeit am To-do, Ende eines Termins ändern, 6: eigener Siri-Code, mehr Alltagssätze, Datensicherung, 5: „Milch einkaufen“ ohne Zeit, 4: Push-Erinnerungen, 3: Stapel + Heute mitschicken (Tempo), Widget, Ziele/Gewohnheiten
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
var AP_WOCHENTAGE = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
var AP_MONATE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
var AP_ZAHLWOERTER = { ein: 1, eine: 1, einer: 1, einem: 1, einen: 1, zwo: 2, sechzig: 60, neunzig: 90, anderthalb: 1.5, eineinhalb: 1.5, einhalb: 1.5, zweieinhalb: 2.5, dreieinhalb: 3.5, viereinhalb: 4.5 };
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
function apAbstand(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  var v = [], i, j;
  for (j = 0; j <= b.length; j++) v[j] = j;
  for (i = 1; i <= a.length; i++) {
    var links = i, diag = i - 1;
    for (j = 1; j <= b.length; j++) {
      var oben = v[j];
      var neu = Math.min(oben + 1, links + 1, diag + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) neu = Math.min(neu, diag);
      diag = oben; v[j] = neu; links = neu;
    }
    v[0] = i;
  }
  return v[b.length];
}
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
var AP_KEIN_TIPPFEHLER = /^(montage|montags|dienstags|mittwochs|donnerstags|freitags|samstags|sonntags|sonntage|freitage|feiertag|geburtstag|samstage|monat|monate|monats|dienste|dienstes|augusta)$/;
var AP_ORD_RE = '((?:(?:drei|vier|fünf|sech|sieb|acht|neun)zehnt|(?:(?:ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und)?(?:zwanzig|dreißig)st|erst|zweit|dritt|viert|fünft|sechst|siebt|siebent|acht|neunt|zehnt|elft|zwölft|\\d{1,2}s?t)e[rnsm]?)';
function apOrdnung(w) {
  w = w.toLowerCase().replace(/e[rnsm]?$/, '');
  return { erst: 1, dritt: 3, siebt: 7, acht: 8 }[w] || parseInt(w, 10) || apZahl(w.replace(/t$/, '')) || apZahl(w.replace(/st$/, ''));
}
var AP_ZAEHLT = '(?!\\s*(?:min|minuten?|std|stunden?|tage?n?|wochen?|monaten?|jahren?|jährig|leuten?|personen|gästen?|kindern?|freunden?|männern?|frauen|stück|euro|€|cent|prozent|%|mal|x|kilo|kg|gramm|liter|meter|km|grad|seiten?|kapiteln?|karten|plätzen?|kisten|flaschen|packungen|dosen|tabletten|paketen?|teilen?|runden|punkten?)(?=[\\s.,!?]))';
var AP_ZEIT_RE = '((?:halb|viertel|dreiviertel)\\s+\\d{1,2}|(?:viertel|kurz|\\d{1,2})\\s+(?:nach|vor)\\s+(?:halb\\s+)?\\d{1,2}|\\d{1,2}(?:[:.]\\d{2})?)';
function apMinuten(s) {
  var m = String(s).toLowerCase().match(/^(?:(halb|viertel|dreiviertel)\s+|(viertel|kurz|\d{1,2})\s+(nach|vor)\s+(halb\s+)?)?(\d{1,2})(?:[:.](\d{2}))?$/); if (!m) return null;
  var v = m[2] === 'viertel' ? 15 : m[2] === 'kurz' ? 5 : parseInt(m[2] || 0, 10), n = m[5] * 60 + parseInt(m[6] || 0, 10) + (m[1] ? { halb: -30, viertel: -45, dreiviertel: -15 }[m[1]] : (m[4] ? -30 : 0) + (m[3] === 'vor' ? -v : v));
  return (m[1] || m[2]) && n < 60 ? n + (n < 0 ? 1440 : 720) : n;   // „halb 1“ = 12:30
}
var AP_KEIN_TAG = '(?!\\s+(?:und\\s+(?:zweite|dritte|letzte)|\\S*weihnacht|advent|oster|pfingst|schul|ferien|arbeits|spiel|hochzeit|geburt|(?:\\S*(?:tage?n?|tages|woche|wochen|wochenende|monat|jahr|jahres|quartal|semester|stunde|stock|stockwerk|etage|platz|mal|versuch|termin|treffen|teil|klasse|kind|besuch|gang|halbzeit|runde|reihe|hilfe|date|elternabend))(?=[\\s.,!?])))';   // was nach „am dritten …“ kein Datum ist: Advent, Stock, Versuch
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
var AP_GRUSS = /^\s*(?:(?:hallo|hallöchen|hi|hey|hej|moin(?:\s+moin)?|servus|grüezi|grüß\s+(?:dich|gott|euch)|guten\s+(?:morgen|tag|abend|mittag)|tach|digg?a|digger|also|äh+m*|öh+m*|ehm|hm+|mhm|okay|ok|oki|naja|achso|ach\s+(?:so|ja|übrigens)|übrigens|sag\s+mal|hör\s+mal|pass\s+(?:mal\s+)?auf|so(?=\s+(?:heute|morgen|übermorgen|am|um|gegen|ich|wir|jetzt|also|und|dann)\s))(?:\s+ap)?(?=[\s,.!:;])|(?:alter|bro|leute|gut|super|ja|jo|joa|nun|na|so|ach|oh|puh|ups|ap|liebe[rs]?\s+ap|mensch|quatsch|mist|sorry|moment)\s*(?=[,!:]))[\s,.!:;-]+(?=[^\s,.!:;-])/i;
function apOhneFloskeln(text) {
  var t = String(text).replace(/(^|\s)(?:äh+m*|öh+m*|ehm|hmm+)(?:\s*(?:,|\.\.+|…))?(?=\s)/gi, '$1'), i, n;
  for (i = 0; i < 5 && (n = t.replace(AP_GRUSS, '')) !== t; i++) t = n;
  return t;
}
function apNormal_(text, wort) {
  var t = ' ' + apOhneFloskeln(text).replace(/[‘’‚‛]/g, "'").replace(/[“”„]/g, '"')
    .replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim() + ' ';
  t = t.replace(/[A-Za-zÄÖÜäöüß]+/g, function (w) {
    var k = w.toLowerCase();
    if (AP_ERSETZEN.hasOwnProperty(k)) return AP_ERSETZEN[k];
    if (!wort.hasOwnProperty(k)) wort[k] = apTippfehler(k);
    return wort[k] || w;
  });
  t = ' ' + apZeitworte(t.trim()).replace(/((?:\d\.?|uhr|tag|woch|heute|morgen|abends?|früh|mittags?))\s*:(?=\s)/gi, '$1') + ' ';   // „Montag: 8 Uhr Handwerker“
  t = t.replace(/\s(mo|di|mi|do|fr|sa|so)\.?,?(?=\s+\d{1,2}\.\d{1,2}\.)/gi, function (x, k) { return ' ' + AP_KURZTAGE[k.toLowerCase()]; });
  t = t.replace(/\s(mo|di|mi|do|fr|sa)\.?,?(?=\s+(um\s+)?\d{1,2}([:.]\d{2})?\s*(uhr|h)?(?=[\s.,!?]))/gi, function (x, k) { return ' ' + AP_KURZTAGE[k.toLowerCase()]; });
  t = t.replace(/\b(heute|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\s*(morgen|vormittag|nachmittag|mittag|abend|nacht)(?=[\s.,!?])/gi, '$1 $2s').replace(/\sam\s+(?:frühen\s+)?morgen(?=[\s.,!?])/gi, ' morgens');
  t = t.replace(/(\s\d{1,2})\s*h\s*([0-5]\d)(?=[\s.,!?])/gi, '$1:$2 uhr');   // „14h30“
  t = t.replace(/(\s(?:in|für)\s+)?(\d{1,2}(?:[.,]5)?)\s*h(?=[\s.,!?])(\s+lang)?/gi, function (x, vor, n, lang) {
    return vor || lang ? (vor || ' ') + n + ' stunden' + (lang || '') : n + ' uhr';
  });
  t = t.replace(/(\d)\s*(ur|uhrr|urh|hur|uhr)(?=[\s.,!?])/gi, '$1 uhr');
  t = t.replace(new RegExp('(\\d{1,2}) uhr ([0-5]\\d)(?=[\\s.,!?])' + AP_ZAEHLT, 'gi'), '$1:$2 uhr');
  return t;
}
function apKaufArtikel(text) {
  var s = String(text || '').trim().replace(/[.!]+$/, ''), b;
  b = s.match(/^(?:wir\s+brauchen|ich\s+brauche?)\s+(?:(?:noch|unbedingt|wieder|dringend)\s+)+(.+)$/i) || s.match(/^wir\s+brauchen\s+(.+)$/i)
    || s.match(/^(?:wir\s+haben|ich\s+habe?)\s+(?:gar\s+)?keine?n?\s+(.+?)\s+mehr$/i) || s.match(/^(.+?)\s+(?:ist|sind)\s+alle$/i)
    || s.match(/^(?:besorge?|kaufe?)\s+(?:(?:bitte|noch|mir|uns)\s+)*(.+)$/i);
  if (b) return /\?|(^|\s)(hilfe|zeit|urlaub|ruhe|pause|geld|lust|bock|kraft|ahnung|plan|termine?|nicht|kein\S*|wir|ich|das|es|sie|die|dich|mich|ab|an|mit|für|von|zu|um|länger|mehr)(\s|$)/i.test(b[1]) ? null : b[1];
  var teile = s.split(/\s*(?:,(?!\d)|\s+und\s+)\s*/i);
  if (teile.every(function (x) { return /^\D*[a-zäöüß]{2,}.*\s\d+(?:[.,]\d+)?\s?(€|euro|l|liter|ml|g|gramm|kg|kilo|stück|packung(en)?|dosen?|flaschen?)$|^\d+(?:[.,]\d+)?\s?(€|euro|l|liter|ml|g|gramm|kg|kilo|stück|packung(en)?|dosen?|flaschen?|x)\s+[a-zäöüß]{2,}/i.test(x); })) return s;
  var m = String(text || '').trim().replace(/[.!]+$/, '')
    .match(/^(?:(?:ich|wir)\s+(?:muss|müssen|will|wollen|möchte|möchten|sollte|sollten)\s+|muss\s+)?(?:noch\s+|bitte\s+)*(.+?)\s+(?:ein)?(?:kaufen|besorgen)$/i);
  if (!m || /\?/.test(m[1])) return null;
  if (/(^|\s)(nicht|kein|keine|keinen|erinner\S*|gehen|geh|gehe|zu|ich|wir)(\s|$)/i.test(m[1])) return null;
  if (/^(mit|bei|beim|im|in|für|zum|zur|am|etwas|was|alles|nochmal|wieder|online|schnell|dann|später|mal)(\s|$)/i.test(m[1])) return null;
  return m[1];
}
function apUnklareZeit(text) {
  var m = String(text || '').match(/(?:^|\s)((?:nach|vor)\s+(?:der|dem|meiner|meinem)\s+(?:schule|arbeit|uni|kita|essen|mittagessen|abendessen|frühstück|training|unterricht|feierabend|sport|schlafengehen|schlafen|aufstehen|mittagsschlaf|frühdienst|spätdienst|schicht)|in\s+der\s+(?:mittags)?pause)(?=[\s.,!]|$)/i);
  return m ? m[1].toLowerCase().replace(/\s(\S)(\S*)$/, function (x, a, b) { return ' ' + a.toUpperCase() + b; }) : null;
}
function apZweiSachen(text) {
  var m = String(text || '').trim().replace(/[.!]+$/, '').match(/^(heute|morgen|übermorgen|(?:am\s+)?(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag))\s+(?:muss|will|soll|möchte)\s+ich\s+(?:noch\s+)?(.+?)\s+(?:ein)?kaufen\s+und\s+(?:dann\s+)?(um\s+\d{1,2}(?:[:.]\d{2})?\s*uhr\s+.+)$/i);
  return m ? [m[2] + ' auf die Einkaufsliste', m[1].charAt(0).toUpperCase() + m[1].slice(1) + ' ' + m[3]] : null;
}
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
var AP_DASS = apRe('^(?:bitte )?(?:merk\\S* (?:dir|euch)|notier\\S*|schreib\\S*(?: (?:dir|mir))? auf|denk\\S* (?:bitte )?dar?an|vergiss (?:bitte )?nicht|trag\\S* (?:mir )?ein)(?: bitte)?,? dass ([^,]+)$');
function apDass(s) {
  var m = s.match(AP_DASS), c; if (!m) return s;
  c = m[1].match(/^((?:(?:[Dd]er|[Dd]ie|[Dd]as|[Mm]ein\S*|[Uu]nser\S*|[Ff]rau|[Hh]err|[Tt]ante|[Oo]nkel|[Aa]m|[Uu]m|[Ii]m|[Aa]b|[Bb]eim?|[Zz]u[mr]?)\s+)?(?:[a-zäöüß]+e[rns]?\s+(?=[A-ZÄÖÜ]))?\S+(?:\s+und\s+[A-ZÄÖÜ]\S*|\s+[Uu]hr)?)\s+(?:(.+)\s+)?(\S+)$/);
  return 'Nicht vergessen: ' + (c ? apGross(c[1]) + ' ' + c[3] + (c[2] ? ' ' + c[2] : '') : m[1]);
}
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
var AP_MUNDART = { hob: 'hab', hobn: 'haben', muas: 'muss', muaß: 'muss', muass: 'muss', ned: 'nicht', net: 'nicht', nich: 'nicht', nix: 'nichts', nischt: 'nichts', wat: 'was', dat: 'das', ick: 'ich', ik: 'ich', wos: 'was', isses: 'ist es', gibts: 'gibt es', hats: 'hat es', wars: 'war es' };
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
function apTausch(s) {
  var m = s.match(apRe('^(?:(?:nein|doch|bitte|kauf|lieber),? )*nicht (.+?),? sondern (.+)$')); if (m) return [m[1], m[2]];
  if ((m = s.match(apRe('^(?:an)?statt (.+?),? (?:(?:bitte|lieber|doch|besser|jetzt) )+(.+)$')))) return [m[1], m[2]];
  return (m = s.match(apRe('^(?:(?:bitte|lieber|doch|kauf|besser) )*(.+?) (?:an)?statt (.+)$'))) ? [m[2], m[1]] : null;
}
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
  if ((m = s.match(/^(?:(?:ich|wir)\s+)?habe?n?\s+(.+)\s(?:schon|bereits)(?:\s+da)?$/i)) && (w = kennt.posten(m[1])).length > 1 && w.every(kennt.ware)) return { teile: w.map(function (x) { return apGross(x) + ' hab ich schon'; }) };
  if ((m = s.match(X.sachen)) && (m[1] || m[3]) && (w = kennt.posten(m[2])).length > 1 && (/liste/i.test(m[3]) || w.every(kennt.ware))) return { teile: w.map(function (x) { return apGross((m[1] || '') + x + (m[3] || '')); }) };
  if ((m = s.match(new RegExp('^(.*?)(?:^|\\s)(?:vo[nm]\\s+)?(' + AP_WOCHENTAGE.join('|') + ')\\s*(?:bis|-)\\s*(?:zum\\s+)?(' + AP_WOCHENTAGE.join('|') + ')(?=[\\s,])(.*)$', 'i'))) && X.uhr.test(' ' + m[1] + m[4] + ' ') && !/jede|immer|wöchentlich/i.test(s)) {
    g = (AP_WOCHENTAGE.indexOf(m[3].toLowerCase()) - AP_WOCHENTAGE.indexOf(m[2].toLowerCase()) + 7) % 7; e = parseEintrag(m[2] + m[4] + ' ' + m[1] + ' X', new Date()); if (e.fehler || !g || g > 5) return null;
    for (i = 0; i <= g; i++) { a = new Date(e.start.getFullYear(), e.start.getMonth(), e.start.getDate() + i); l.push(apGross(apOffen(('am ' + a.getDate() + '.' + (a.getMonth() + 1) + '. ' + (m[1] + ' ' + m[4]).replace(/,/g, ' ')).replace(/\s+/g, ' ').trim()))); }
    return { teile: l };
  }
  w = s.split(X.fuge); if (w.length < 3 || w.length > 80) return null;
  for (i = 0; i < w.length; i += 2) if (w[i].trim()) { a = apTeilArt(w[i].trim(), kennt); a.sep = l.length ? w[i - 1] : ''; l.push(a); }
  b = l.filter(function (x) { return x.k === 'B'; }); if (b.length === 1 && l.length > 1 && /^(?:sag|lösch|streich|verschieb|verleg|schieb|absag|storn)/.test(b[0].kopf) && l.every(function (x) { return x === b[0] || x.k === 'N' && /^(?:ich|wir|mir|es|er|sie|der|die|das|leider|da|weil|denn|bin|hab|muss|kann)\s/i.test(x.t); })) return { nur: apOffen(b[0].t) };
  if (l.filter(function (x) { return x.k !== 'N'; }).length < 2 && !l.some(function (x) { return x.k === 'A'; }) || !l.some(function (x) { return /[TBA]/.test(x.k); }) && kennt.einkauf(s)) return null;
  function und(x) { return /und|sowie|\+/i.test(x.sep); }
  function sache(x) { return x.t.replace(/\s+\S+$/, ''); }   // wovon „… waschen“ handelt
  function art(x) { return /\d/.test(x.tag) ? 'datum' : new RegExp(AP_WOCHENTAGE.join('|'), 'i').test(x.tag) ? 'wochentag' : 'tag'; }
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
  e = l.map(function (x) { var p = x.k === 'T' && x.uhr ? parseEintrag(x.t, new Date()) : null; return p && !p.fehler ? p.start : null; });
  for (i = l.length - 2; i >= 0; i--) if (e[i] && e[i + 1] && e[i] > e[i + 1] && e[i].toDateString() === e[i + 1].toDateString() && e[i].getHours() > 12 && !/abend|nacht/i.test(l[i].t) && (b = new Date(+e[i] - 432e5)) < e[i + 1]) { l[i].t = l[i].t.replace(l[i].uhr, 'um ' + apZweistellig(b.getHours()) + ':' + apZweistellig(b.getMinutes()) + ' uhr'); e[i] = b; }
  l = l.map(function (x) { return apGross(apOffen(x.t).replace(/\uE00A/g, '').replace(/(^|\s)uhr(?=[\s,.]|$)/g, '$1Uhr').replace(/\s+/g, ' ').replace(/^[\s,;.]+|[\s,;]+$/g, '')); });
  return l.some(function (x, n) { return x.length < 3 || l.indexOf(x) !== n; }) ? null : { teile: l };
}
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
  m = rest.match(/\s(ganztägig|den\s+ganzen\s+tag|ganzer\s+tag|ganzen\s+tag|den\s+ganzen(?=\s+(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)))(?=[\s.,!?])/i);
  if (m) { ganz = true; weg(m[0]); }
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
  if (!exakt && !datum) {
    m = rest.match(/\s(?:vom\s+|von\s+)?(\d{1,2})\.(?:(\d{1,2})\.?)?\s*(?:-|bis(?:\s+zum)?)\s*(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4})?)?(?=[\s,!?]|\.\s)/i);
    if (m && !/\.(\d{4})?$|^\s*vom/i.test(m[0]) && m[1] < 25 && m[3] < 25) m = null;   // „8.30-9.30“ sind Uhrzeiten, „24.12 bis 26.12“ nicht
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
  function nebenTag(m) { var w = rest.slice(0, m.index).match(new RegExp(TAGW + ',?$', 'i')), d = new Date(heute.getFullYear(), m[3] - 1, m[2]); if (d < heute) d = new Date(heute.getFullYear() + 1, m[3] - 1, m[2]); return !!w && d.getDate() === parseInt(m[2], 10) && d.getDay() === AP_WOCHENTAGE.indexOf(w[1].toLowerCase()); }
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
  if (datum && !exakt) {
    m = rest.match(/\s(am\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag),?(?=[\s.,!?])/i);
    if (m) {
      var wt = AP_WOCHENTAGE.indexOf(m[2].toLowerCase());
      if (inWochen !== null) { datum = wochentagAb(wt, true); datum = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + 7 * inWochen); }   // "Freitag in 2 Wochen"
      else if (wt !== datum.getDay()) annahmen.push('Der ' + datum.getDate() + '.' + (datum.getMonth() + 1) + '. ist ein ' + apGross(AP_WOCHENTAGE[datum.getDay()]) + ', kein ' + apGross(m[2].toLowerCase()) + ' – ich hab das Datum genommen.');
      wegTag(m[0]);
    }
  }
  if (!exakt && !datum) {
    m = rest.match(/\s(heute|überübermorgen|übermorgen|morgen)(?=[\s.,!?])/i);
    if (m) {
      var w = m[1].toLowerCase();
      datum = plusTage(w === 'heute' ? 0 : w === 'morgen' ? 1 : w === 'übermorgen' ? 2 : 3);
      wegTag(m[0]);
      m = rest.match(/\s(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag),?(?=[\s.,!?])/i);
      if (m && AP_WOCHENTAGE.indexOf(m[1].toLowerCase()) === datum.getDay()) wegTag(m[0]);
    }
  }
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
  if (!exakt && !datum && !/\d\s*uhr|\d:\d|\s(immer|jede\w*|um)\s/i.test(rest)) {
    m = rest.match(new RegExp('\\s(?:vom?n?\\s+)?' + TAGW + '\\s*(?:bis|-)\\s*(?:einschließlich\\s+|zum\\s+)?' + TAGW + ENDE, 'i'));
    if (m) {
      datum = wochentagAb(AP_WOCHENTAGE.indexOf(m[1].toLowerCase()), false); ganz = true;
      bisDatum = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + ((AP_WOCHENTAGE.indexOf(m[2].toLowerCase()) - datum.getDay() + 7) % 7 || 7)); wegTag(m[0]);
    }
  }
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
  var morgensGesagt = /\s(früh|morgens|morgen\s+früh|vormittags|vormittag|nachts|nacht)(?=[\s.,!?])/i.test(rest);
  var T = '(\\d{1,2})(?:[:.](\\d{2}))?';
  var mitNull = false;
  if (!exakt) {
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
  if (!exakt && stunde === null && !ganz) {
    m = rest.match(/\s(abends?|nachmittags?|früh|morgens)\s+(\d{1,2})(?=[\s,!?])(?!\s*(\.|uhr|min|std|stunde|stück|leute|personen))/i);
    var nz = m ? parseInt(m[2], 10) : 0;
    if (m && (/^abend/i.test(m[1]) ? nz >= 5 && nz <= 11 : /^nach/i.test(m[1]) ? nz >= 1 && nz <= 6 : nz >= 4 && nz <= 10)) {
      stunde = nz; minute = 0; rest = rest.replace(m[0], ' ' + m[1]);
    }
  }
  if (!exakt && stunde === null && datum && !ganz) {
    m = rest.match(/§\s+(\d{1,2})(?=[\s,!?])(?!\s*(\.|uhr|min|std|stunde|tag|woche|monat|mal|x\s|euro|€|%|kg|km|g\s|l\s|leute|personen|stück|seiten|kapitel))/i);
    if (!m || parseInt(m[1], 10) < 7) m = rest.match(/\s(\d{1,2})\s*[.!?]?\s*$/);   // kleine Zahl vorne ist eher eine Anzahl ("2 Pakete")
    if (m && parseInt(m[1], 10) <= 23) {
      stunde = parseInt(m[1], 10); minute = 0;
      rest = rest.slice(0, m.index) + ' ' + (m[0].charAt(0) === '§' ? '§ ' : '') + rest.slice(m.index + m[0].length);
    }
  }
  if (stunde !== null && endStunde === null) {
    m = rest.match(new RegExp('\\s(?:(?:und\\s+)?geht\\s+)?bis\\s+(?:um\\s+)?' + AP_ZEIT_RE + '(\\s*uhr)?' + ENDE + AP_ZAEHLT, 'i'));
    if (m && (m[2] || /\D/.test(m[1]) || /^\s*[.!?]?\s*$/.test(rest.slice(m.index + m[0].length)))) { var bis9 = apMinuten(m[1]); endStunde = Math.floor(bis9 / 60); endMinute = bis9 % 60; weg(m[0]); }
  }
  if (stunde !== null && (stunde > 24 || minute > 59 || (endStunde !== null && (endStunde > 24 || endMinute > 59))))
    return { fehler: 'Die Uhrzeit verstehe ich leider nicht. Schreib sie z. B. so: 14:30' };
  if (stunde === 24) { stunde = 0; if (datum && !ganz) datum = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate() + 1); }   // "heute 24 Uhr" = heute Nacht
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
  m = rest.match(/\s(?:(?:am|gegen|zu|zum|zur|über|in\s+der|in\s+aller|ganz|spät|früh\s+am)\s+)?(?:(?:frühen|späten)\s+)?(abends|abend|nachmittags|nachmittag|früh|morgens|vormittags|vormittag|mittags|mittag|nachts|nacht)(?=[\s.,!?])/i);
  if (m) {
    var tz = m[1].toLowerCase();
    if (stunde !== null && stunde < 12 && /abend|nachmittag/.test(tz)) { stunde += 12; if (endStunde !== null && endStunde < 12) endStunde += 12; }
    if (stunde !== null && stunde === 12 && /nacht/.test(tz)) stunde = 0;
    if (stunde !== null && stunde < 12 && /nacht/.test(tz) && stunde >= 7) stunde += 12;
    if (stunde === null && !exakt && !ganz) {
      stunde = /abend/.test(tz) ? 18 : /nachmittag/.test(tz) ? 15 : /^vormittag/.test(tz) ? 10 : /mittag/.test(tz) ? 12 : /nacht/.test(tz) ? 22 : 8;
      if ((!datum || datum.getTime() === heute.getTime()) && stunde <= jetzt.getHours() && jetzt.getHours() < 23 &&
          (/abend|nacht/.test(tz) || jetzt.getHours() < stunde + 3)) { stunde = jetzt.getHours() + 1; if (!datum) datum = heute; }
      annahmen.push('„' + apGross(tz) + '“ hab ich als ' + apZweistellig(stunde) + ':00 verstanden.');
    }
    if (stunde !== null && stunde < 6 && /nacht/.test(tz) && datum && datum.getTime() === heute.getTime() &&
        stunde * 60 + minute <= jetzt.getHours() * 60 + jetzt.getMinutes()) datum = plusTage(1);
    weg(m[0]);
  }
  if (stunde !== null && stunde >= 1 && stunde <= 6 && !morgensGesagt && !mitNull && !(endStunde !== null && endStunde > 11) && !(m && /abend|nachmittag|nacht/i.test(m[1]))) {
    var vorher12 = stunde;
    stunde += 12;
    if (endStunde !== null && endStunde < 12) endStunde += 12;
    annahmen.push('„' + vorher12 + (minute ? ':' + apZweistellig(minute) : '') + '“ hab ich als ' + apZweistellig(stunde) + ':' + apZweistellig(minute) + ' verstanden (nachmittags).');
  }
  if (stunde !== null && stunde >= 7 && stunde <= 11 && !morgensGesagt && !mitNull && datum && datum.getTime() === heute.getTime() && (endStunde === null || endStunde < 12) &&
      (stunde * 60 + minute) <= (jetzt.getHours() * 60 + jetzt.getMinutes()) && (stunde + 12) * 60 + minute > jetzt.getHours() * 60 + jetzt.getMinutes()) {
    annahmen.push('„' + stunde + (minute ? ':' + apZweistellig(minute) : '') + '“ ist heute früh schon vorbei – ich hab ' + (stunde + 12) + ':' + apZweistellig(minute) + ' genommen.');
    stunde += 12; if (endStunde !== null && endStunde < 12) endStunde += 12;
  }
  if (endStunde !== null && stunde !== null && endStunde * 60 + endMinute <= stunde * 60 + minute && endStunde < 12 &&
      (endStunde + 12) * 60 + endMinute > stunde * 60 + minute) endStunde += 12;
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
function apTitel(rest) {
  var t = ' ' + String(rest).replace(/§/g, ' ').replace(/\s+/g, ' ') + ' ', dass, beiWem = /\stermin\s+bei\s/i.test(t);
  t = t.replace(/^\s*(?:bitte\s+)?(?:kannst|könntest|würdest|magst|kannste|könnteste)\s+(?:du\s+)?((?:mir|mich|uns|bitte|mal|doch|eben|kurz|schnell|noch|auch)\s+)*(.*?)\s+(?:bitte\s+)?(?:eintragen|einplanen|notieren|aufschreiben|reinschreiben|reinpacken|reinmachen|reintun|reinsetzen|reinstellen|vormerken|anlegen|erstellen|hinzufügen|speichern|vermerken|festhalten|merken|planen|machen)(?=[\s.,!?]*$)/i, ' $2 ');
  t = t.replace(/^\s*(?:bitte\s+)?(?:schreibe?|packe?|setze?|mache?|stelle?|tu|haue?|plane?|füge?|nimm)\s+(?:(?:dir|mir|uns|bitte|mal|doch|eben|kurz|schnell|noch|auch)\s+)*(?:(?:auf|rein|ein|hinzu):?\s+(.+)|(.+?)\s+(?:mit\s+)?(?:auf|rein|hinzu|ein))(?=[\s.,!?]*$)/i, function (x, a, b) { return /^\s*(bitte\s+)?(pack|setz|stell)e?\s/i.test(x) && /\sein[\s.,!?]*$/i.test(x) ? x : ' ' + (a || b); });
  t = t.replace(/\s(?:notieren|vermerken|speichern|merken|tragen|schreiben|planen)\s+sie(?:\s+(?:mir|uns|sich|bitte))*(?=\s)/i, ' ').replace(/^(\s*(?:bitte\s+)?(?:schreib|pack|setz|mach|stell|tu|hau|nimm)e?\s+(?:(?:mir|uns|bitte|mal)\s+)*)?(.*)\s(?:in\s+(?:den|meinen|unseren|dem|meinem)\s+kalender|als\s+termin)(?=[\s.,!?])/i, ' $2');
  t = t.replace(/^\s*(?:bitte\s+)?(?:nicht\s+vergessen|wichtig|merken|erinnerung(?:\s+an)?|notiz)\s*[:!,-]\s*/i, ' ').replace(/\ssage?\s+(?:mir|uns)\s+(?:(?:bitte|mal|dann|noch)\s+)*(?:bescheid\s*,?\s*)?(?=(?:dass|wenn)\s|bescheid)/i, ' ');
  t = t.replace(/^\s*\S+(?:\s+\S+){0,3}?\s+(?:hat|haben)\s+(?:gesagt|geschrieben|gemeint|mitgeteilt|erzählt),?\s+dass\s+/i, ' dass ');
  if (/\s(kannst|könntest)\s+du\s+(mir|mich)\s/i.test(t)) t = t.replace(/\s(kannst|könntest)\s+du\s+(mir|mich)\s/i, ' ').replace(/\s(sagen|erinnern),?\s+(dass|daran,?\s+dass)\s+(ich|wir)\s/i, ' ');
  t = t.replace(/\s(bitte|termin:?|trag|trage|eintragen|notier|notiere|speicher|speichere)(?=[\s.,!?:])/gi, ' ');
  t = t.replace(/\s(erinner(e|n)?\s+(mich|uns)|denk\s+(dran|daran)|vergiss\s+nicht)(?=[\s.,!?])/gi, ' ');
  t = t.replace(/,?\s+und\s+zwar(?=[\s,.]|$)/i, ' ').replace(/\s+/g, ' ').replace(/\s+(?=[,.!?])/g, '').replace(/,(?:\s*,)+/g, ',').replace(/^[\s.,:!?-]+|[\s,:-]+$/g, '');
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
  if (!/\sum\s+(?!\d)/.test(t)) t = t.replace(/(^|\s)(raus|rein|an|ab|auf|aus|ein|mit|zurück|weg|vor|nach|um|her|hin|durch|los|fest|frei|weiter|vorbei|hoch|runter|abzu|zusammen)zu([a-zäöüß]{3,}en)(?=[\s.,!?]|$)/gi, '$1$2$3');
  t = t.replace(/\s+zu\s+([a-zäöüß]{3,}en)$/i, ' $1');
  t = t.replace(/^[\s.,:!?-]+|[\s.,:!?-]+$/g, '');
  if (/^los$/i.test(t)) t = 'Losfahren';
  t = t.replace(/^(\S*(?:olog|päd))en$/i, '$1e').replace(/^(\S*therapeut)en$/i, '$1');   // „beim Orthopäden“
  if (/^mit\s+\S/i.test(t) && !/\s[a-zäöüß]+en$/.test(t)) t = 'Treffen ' + t;       // "Termin mit Lisa" → "Treffen mit Lisa"
  if (!t) return '';
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function apDatumText(d) {
  var tage = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  return tage[d.getDay()] + ' ' + zz(d.getDate()) + '.' + zz(d.getMonth() + 1) + '. um ' + zz(d.getHours()) + ':' + zz(d.getMinutes());
}
var AP_SUCHFENSTER_TAGE = 90, AP_SUCHFENSTER_WEIT = 400;   // so weit voraus sucht "verschieben"/"absagen": erst in der Nähe, dann im ganzen nächsten Jahr
var AP_LISTEN = { einkauf: 'Einkaufsliste', todo: 'To-do-Liste' };
function apKal() { apTuer_(); return CalendarApp.getDefaultCalendar(); }   // Tür: Code.gs
function apVonAP(ev) { return String(ev.getDescription() || '').indexOf(AP_MARKE) === 0; }
function apEvJson(ev) {
  var vorher = [];
  try { vorher = ev.getPopupReminders() || []; } catch (x) {}
  return {
    id: ev.getId(), titel: ev.getTitle(),
    start: ev.getStartTime().toISOString(), ende: ev.getEndTime().toISOString(),
    ganz: ev.isAllDayEvent(), serie: !!(ev.isRecurringEvent && ev.isRecurringEvent()),
    vonAP: apVonAP(ev), vorher: vorher,
    wann: ev.isAllDayEvent() ? apTagText(ev.getStartTime()) + ' · ganztägig' : apWannText(ev.getStartTime())
  };
}
function apErinnerungen(ev, start, vorher, nurPuenktlich) {
  var plan = apErinnerungsPlan(start, vorher, nurPuenktlich);
  ev.removeAllReminders();
  plan.minuten.forEach(function (m) { ev.addPopupReminder(m); });
  return plan.text;
}
function apErinnerungsPlan(start, vorher, nurPuenktlich) {
  if (vorher && vorher.length) {
    var v = vorher.filter(function (m) { return m > 0; });
    var min = vorher.slice(0, 5).map(function (m) { return Math.max(0, Math.min(40320, parseInt(m, 10) || 0)); })
      .filter(function (m, i, a) { return a.indexOf(m) === i; });   // doppelte raus
    var rest = (start.getTime() - Date.now()) / 60000;
    if (rest > 0 && min.every(function (m) { return m >= rest; })) return { minuten: min.concat([0]), text: 'Dafür ist es zu knapp, ich sag dir pünktlich Bescheid.' };
    return { minuten: min,
             text: v.length ? 'Ich sag dir ' + apVorherText(v[0]) + ' vorher Bescheid.' : 'Ich sag dir pünktlich Bescheid.' };
  }
  if (!nurPuenktlich && (start.getTime() - Date.now()) / 60000 > AP_VORHER_MIN) {
    return { minuten: [0, AP_VORHER_MIN], text: 'Ich sag dir ' + AP_VORHER_MIN + ' Minuten vorher Bescheid – und nochmal pünktlich.' };
  }
  return { minuten: [0], text: 'Ich sag dir pünktlich Bescheid.' };
}
function apVorherText(m) {
  if (m >= 1440 && m % 1440 === 0) return m === 1440 ? '1 Tag' : (m / 1440) + ' Tage';
  if (m >= 60 && m % 60 === 0) return m === 60 ? '1 Stunde' : (m / 60) + ' Stunden';
  return m + ' Minuten';
}
var AP_TAG_RE = '(?:heute|übermorgen|morgen|(?:am\\s+|nächsten\\s+|kommenden\\s+|diesen\\s+)?(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)|(?:am\\s+)?\\d{1,2}\\.\\d{1,2}\\.(?:\\d{2,4})?|(?:am\\s+)?\\d{1,2}\\.\\s*(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember))';
function apTagAus(text, jetzt) {
  var t = apNormalisieren(text), m;
  var heute = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  function tag(n) { return new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() + n); }
  var mo = (heute.getDay() + 6) % 7;   // Tage seit Montag
  if ((m = t.match(/\s(diese|dieser)\s+woche(?=[\s.,!?])/i))) return { von: heute, bis: tag(7 - mo), name: 'diese Woche', rest: t.replace(m[0], ' ') };
  if ((m = t.match(/\s(nächste|nächsten|kommende)\s+woche(?=[\s.,!?])/i))) return { von: tag(7 - mo), bis: tag(14 - mo), name: 'nächste Woche', rest: t.replace(m[0], ' ') };
  if ((m = t.match(/\s(am\s+|dieses\s+|übers\s+)?wochenende(?=[\s.,!?])/i))) {
    var sa = heute.getDay() === 0 ? tag(-1) : tag((6 - heute.getDay() + 7) % 7);
    return { von: sa < heute ? heute : sa, bis: new Date(sa.getFullYear(), sa.getMonth(), sa.getDate() + 2), name: 'am Wochenende', rest: t.replace(m[0], ' ') };
  }
  m = t.match(new RegExp('\\s' + AP_TAG_RE + '(?=[\\s.,!?])', 'i'));
  if (!m) return null;
  var e = parseEintrag(m[0] + ' um 12:00 x', new Date(heute.getFullYear(), heute.getMonth(), heute.getDate(), 0, 0, 1));
  if (e.fehler) return null;
  var von = new Date(e.start.getFullYear(), e.start.getMonth(), e.start.getDate());
  return { von: von, bis: new Date(von.getFullYear(), von.getMonth(), von.getDate() + 1), name: apTagText(von), rest: t.replace(m[0], ' '), einTag: true };
}
function apSuchwort(text) {
  var q = String(text || '').toLowerCase().replace(/[„“"?!.,]/g, ' ').replace(/\s+/g, ' ').trim();
  for (var i = 0; i < 3; i++) q = q.replace(/^(den|die|das|dem|der|meinen|meine|mein|meinem|termin|termine|beim|bei|mit|zum|zur|vom|von|um|am|ab|heute|morgen|übermorgen)\s+/, '');
  q = q.replace(/\s+(termin|von heute|von morgen|um \d{1,2}(:\d{2})?( uhr)?|abends?|nachmittags?|vormittags?|mittags?|morgens|früh|nachts?)$/, '').trim();
  return /^(termin|termine|alles|alle|alle termine|sämtliche termine|was)$/.test(q) ? '' : q;   // "lösch alles morgen" → nachfragen, nie alles auf einmal
}
function apHatSuchwort(text, jetzt) {
  var tag = apTagAus(text, jetzt || new Date());
  return !!apSuchwort(tag ? tag.rest : text);
}
function apFinde(suchtext, jetztArg) {
  var jetzt = jetztArg || new Date();
  var tag = apTagAus(suchtext, jetzt);
  var quelle = ' ' + (tag ? tag.rest : apNormalisieren(suchtext)) + ' ';
  var zm = quelle.match(/\s(?:um|ab)\s+(\d{1,2})(?:[:.](\d{2}))?(?:\s*uhr)?(?=\s)/i);   // "Training morgen um 18 Uhr"
  var zeit = zm ? { h: parseInt(zm[1], 10), m: zm[2] ? parseInt(zm[2], 10) : 0 } : null;
  if (zm) quelle = quelle.replace(zm[0], ' ');
  var q = apSuchwort(quelle);
  if (!q && !tag) return null;
  var von = tag ? (tag.von < jetzt ? new Date(Math.max(tag.von.getTime(), jetzt.getTime() - 12 * 3600000)) : tag.von) : new Date(jetzt.getTime() - 3600000);
  var bis = tag ? tag.bis : new Date(jetzt.getTime() + AP_SUCHFENSTER_TAGE * 86400000);
  var woerter = q ? q.split(/\s+/).filter(function (w) { return w.length >= 3; }) : [];
  function passend(evs) {
    if (!q) return evs;
    var l = evs.filter(function (e) { return e.titel.toLowerCase().indexOf(q) >= 0; });
    if (!l.length && woerter.length) l = evs.filter(function (e) { var t = e.titel.toLowerCase(); return woerter.every(function (w) { return t.indexOf(w) >= 0; }); });
    if (!l.length && woerter.length) l = evs.filter(function (e) {   // Tippfehler: "Zanarzt" findet "Zahnarzt"
      var tw = e.titel.toLowerCase().split(/[\s,.\-–:]+/);
      return woerter.every(function (w) { return tw.some(function (x) { return x.length >= 3 && apAbstand(w, x) <= (w.length >= 6 ? 2 : 1); }); });
    });
    return l;
  }
  var treffer = passend(apTermineLesen(von, bis));   // Schnell.gs: eine Anfrage statt vieler
  if (!treffer.length && !tag) treffer = passend(apTermineLesen(bis, new Date(jetzt.getTime() + AP_SUCHFENSTER_WEIT * 86400000)));   // der Urlaub im Herbst
  if (zeit) {
    var genau = treffer.filter(function (e) { var d = new Date(e.start); return !e.ganz && d.getHours() === zeit.h && d.getMinutes() === zeit.m; });
    if (!genau.length && zeit.h <= 12) genau = treffer.filter(function (e) { var d = new Date(e.start); return !e.ganz && d.getHours() === zeit.h + 12 && d.getMinutes() === zeit.m; });
    if (genau.length) treffer = genau;
  }
  var name = q || (tag ? 'am ' + tag.name : '');
  if (!treffer.length) return { ev: null, q: name, tag: tag };
  var r = { ev: apHole(treffer[0].id, treffer[0].start) || null, q: name, json: treffer[0] };
  var einzeln = treffer.filter(function (e, i) { return treffer.slice(0, i).every(function (x) { return x.titel !== e.titel || +new Date(x.start) !== +new Date(e.start); }); });
  var verschieden = einzeln.filter(function (e, i) { return einzeln.slice(0, i).every(function (x) { return x.id !== e.id; }); });
  if (!tag && verschieden.length > 1) r.mehrere = verschieden.slice(0, 6);
  if (einzeln.length > 1 && (!q || tag)) r.mehrere = einzeln.slice(0, 6);
  r.doppelt = treffer.some(function (x) { return x.id !== treffer[0].id && x.titel === treffer[0].titel && +new Date(x.start) === +new Date(treffer[0].start); });
  return r;
}
function apHole(id, startIso) {
  apTuer_();
  id = String(id || '');
  if (startIso) {
    var s = new Date(startIso);
    var evs = apKal().getEvents(new Date(s.getTime() - 60000), new Date(s.getTime() + 60000));
    for (var i = 0; i < evs.length; i++) if (evs[i].getId() === id) return evs[i];
  }
  return CalendarApp.getEventById(id);
}
function apMerkeLetzten_(r) {
  var c = CacheService.getScriptCache();
  if (r.typ === 'eingetragen' && r.id) c.put('ap_letzter', JSON.stringify({ id: r.id, start: r.start, serie: !!r.serie, titel: r.titel }), 600);
  else if (r.neueIds) { c.put('ap_letzter', JSON.stringify({ liste: r.name, ids: r.neueIds }), 600); delete r.neueIds; }
  else if (r.typ === 'geaendert' || /abgesagt|abgehakt|gestrichen/.test(r.text || '')) c.remove('ap_letzter');   // danach wäre „der letzte“ nicht mehr eindeutig
  return r;
}
function apLetzterBefehl_(t) {
  var s = t.replace(/[.!]+$/, '').trim(), roh, l = null;
  var weg = /^(?:(?:mach|nimm|bitte)\s+)*(?:(?:den|das|die|meinen)\s+)?(?:(?:letzten?|letztes)\s*(?:eintrag|termin)?\s+|wieder\s+)*(?:rückgängig|zurück)(?:\s+machen)?$|^(?:lösch|lösche)\s+(?:den\s+)?letzten\s+(?:eintrag|termin)$/i.test(s);
  var m = s.match(/^(?:erinner|erinnere|sag)\s+(?:mich|mir)\s+(?:(?:doch|lieber|stattdessen|bitte|daran|bescheid)\s+)*(\S+)\s+(minuten?|min|stunden?|std|tage?)\s+vorher(?:\s+bescheid)?$/i);
  if (!weg && !m) return null;
  var c = CacheService.getScriptCache();
  try { roh = c.get('ap_letzter'); l = roh ? JSON.parse(roh) : null; } catch (x) {}
  if (weg) {
    if (!l) return { typ: 'text', text: 'Ich weiß gerade nicht, welchen Eintrag du meinst. Schreib zum Beispiel: „Sag Zahnarzt ab“' };
    c.remove('ap_letzter');
    if (l.liste) {
      apListeAendern(l.liste, function (x) { for (var i = x.length - 1; i >= 0; i--) if (l.ids.indexOf(x[i].id) >= 0) x.splice(i, 1); });
      return apListeAntwort(l.liste, 'Okay, ist wieder von der Liste runter.');
    }
    return apApi({ aktion: 'loeschen', id: l.id, start: l.start, serie: l.serie });
  }
  var n = apZahl(m[1]); if (!n) return null;
  if (!l || !l.id) return { typ: 'text', text: 'Welchen Termin meinst du? Trag ihn zum Beispiel so ein: „Morgen 9 Uhr Zahnarzt, 30 Minuten vorher erinnern“' };
  var min = Math.round(n * (/^min/i.test(m[2]) ? 1 : /^(std|stunde)/i.test(m[2]) ? 60 : 1440));
  var ev = l.serie ? CalendarApp.getEventSeriesById(l.id) : apHole(l.id, l.start);
  if (!ev) return { typ: 'text', text: 'Den Termin finde ich nicht mehr.' };
  apErinnerungen(ev, new Date(l.start), [min], true);
  return { typ: 'text', text: 'Okay, bei „' + l.titel + '“ sag ich dir jetzt ' + apVorherText(min) + ' vorher Bescheid. 🔔' };
}
function apVonListe_(s) {
  var m = s.match(/^(?:streich|streiche|lösch|lösche|nimm|entferne?)\s+(.+?)\s+von\s+(?:der|meiner)\s+(.*?)-?\s*liste(?:\s+(?:runter|weg))?$/i)
    || s.match(/^(.+?)\s+von\s+(?:der|meiner)\s+(.*?)-?\s*liste\s+(?:streichen|löschen|entfernen|nehmen|runter)$/i);
  var k = m ? null : s.match(/^(?:ich\s+(?:habe?)\s+)?(?:die\s+|das\s+|den\s+)?(.+?)\s+(?:ist\s+|sind\s+|habe?\s+ich\s+)?(?:schon\s+)?(?:gekauft|abhaken|erledigt)$/i);
  if (!m && !k) return null;
  var was = (m || k)[1].toLowerCase().trim(), name = m && m[2] ? (/^einkaufs?$/i.test(m[2]) ? 'einkauf' : /^to-?do$/i.test(m[2]) ? 'todo' : apListeFinden(m[2])) : null;
  if (m && m[2] && !name) return null;
  var namen = name ? [name] : ['einkauf', 'todo'].concat(apEigeneListen().map(function (x) { return x.name; }));
  for (var i = 0; i < namen.length; i++) {
    var da = apListeAktuell(namen[i]).filter(function (x) { return !x.erledigt && x.text.toLowerCase() === was; });
    if (da.length !== 1) continue;
    var r = apApi({ aktion: m ? 'liste_weg' : 'liste_ab', name: namen[i], id: da[0].id, erledigt: true });
    r.titel = r.text = '„' + da[0].text + '“ ist ' + (m ? 'gestrichen.' : 'abgehakt. ✅');
    return r;
  }
  return m ? { typ: 'text', text: '„' + m[1] + '“ steht nicht auf der Liste.' } : null;
}
function apFreiUm_(s, jetzt) {
  var m = s.match(/^(?:bin|sind|habe?|haben)\s+(?:ich|wir)\s+(.+?)\s+(?:frei|zeit|was\s+vor|schon\s+was(?:\s+vor)?|einen\s+termin)\??$/i);
  var z = m && m[1].match(/(?:^|\s)(?:um|ab|gegen)?\s*(\d{1,2})(?:[:.](\d{2}))?\s*uhr(?=\s|$)/i);
  if (!z || +z[1] > 23) return null;
  var tag = apTagAus(m[1].replace(z[0], ' ').trim() || 'heute', jetzt);
  if (!tag || !tag.einTag || tag.rest.trim()) return null;
  var a = new Date(tag.von.getFullYear(), tag.von.getMonth(), tag.von.getDate(), +z[1], +(z[2] || 0)), b = new Date(a.getTime() + 30 * 60000);
  var evs = apTermineLesen(a, b).filter(function (e) { return !e.ganz && new Date(e.start) < b && new Date(e.ende) > a; });
  if (evs.length) return { typ: 'liste', titel: 'Nein, da hast du schon was:', mehr: 0, eintraege: evs.slice(0, 5) };
  return { typ: 'text', text: 'Ja! ' + apWannText(a) + ' ist noch frei. 🌿' };
}
function apBefehle(t, jetzt, vorher) {
  var m;
  var s = t.replace(/([^\d])[.!]+$/, '$1').trim();   // "24.12." behält seinen Punkt
  if (/^(was (muss|soll) ich (noch )?(ein)?kaufen|was (brauche?|brauchen|fehlt) (ich |wir |uns |mir )?(noch )?((alles )?(vom|aus dem|im) (supermarkt|laden))?|einkaufsliste|einkauf|meine einkaufsliste|zeig (mir )?(die )?einkaufsliste)\??$/i.test(s))
    return apListeAntwort('einkauf');
  if (/^(was (muss|soll) ich (noch )?(tun|machen|erledigen)|to-?dos?|meine to-?dos?|aufgaben|meine aufgaben|to-?do-?liste|zeig (mir )?(die |meine )?(to-?dos?|aufgaben))\??$/i.test(s))
    return apListeAntwort('todo');
  if (/\s(auf|in|zur)\s+.*(liste|einkaufszettel|to-?dos?)(\s+hinzu)?$/i.test(s)) s = s.replace(/^(setze?|schreibe?|tue?|füge?|packe?|notiere?)\s+(mir\s+)?(bitte\s+)?/i, '').replace(/\s+hinzu$/i, '');
  m = s.match(/^(?:neue|erstelle|leg)\s+(?:eine\s+)?(?:neue\s+)?liste\s+(?:an\s+)?[„"]?(.+?)[“"]?(?:\s+an)?$/i);
  if (m) return apListeAnlegen(m[1]);
  m = s.match(/^(?:zeig\s+(?:mir\s+)?(?:die\s+|meine\s+)?)?(?:liste\s+)?(.+?)(?:-?\s*liste)?\??$/i);
  if (m && apListeFinden(m[1]) && (/liste/i.test(s))) return apListeAntwort(apListeFinden(m[1]));
  var neu = apAufListe_(s);
  if (neu) return apListeHinzu(neu.name, neu.text);
  var runter = apVonListe_(s) || apFreiUm_(s, jetzt);
  if (runter) return runter;
  m = s.match(/^wann\s+(?:ist|war|sind|waren|habe ich|hab ich|hatte ich)\s+(?:nochmal\s+|noch mal\s+)?(?:der|die|das|den|mein|meine|meinen)?\s*(.+?)\??$/i)
    || s.match(/^(?:such|suche|finde|find)\s+(?:nach\s+)?(.+)$/i);
  if (m) return apSuche(m[1]);
  m = s.match(/^(?:und\s+)?(?:was\s+(?:steht|ist|hab\s+ich|habe\s+ich|haben\s+wir|kommt|mach\s+ich|liegt|läuft|geht)|hab\s+ich|habe\s+ich|bin\s+ich|termine|meine\s+termine|zeig\s+(?:mir\s+)?(?:die\s+|meine\s+)?termine(?:\s+für)?|wie\s+sieht(?:'?s|\s+es)\s+aus)\s+(.+?)\??$/i);
  if (m) {
    var tg = apTagAus(m[1], jetzt);
    var restTg = tg ? tg.rest.replace(/\s(denn|noch|so|eigentlich|alles|an|los|vor|termine|was|etwas|zeit|frei|aus|mit\s+\S+|abends?|nachmittags?|vormittags?|mittags?|morgens|früh|nachts?)(?=\s)/gi, ' ').replace(/\s(denn|noch|so|eigentlich|an|los|vor|termine|was|etwas|zeit|frei|aus)(?=\s)/gi, ' ').trim() : 'x';
    if (tg && !restTg) return apTagesUebersicht(tg, jetzt, /\s(frei|zeit)(\s|$)/i.test(' ' + m[1] + ' ') || /^bin/i.test(s));
  }
  var ZE = '(\\d+(?:[.,]5)?|eine|einen|ein|zwei|drei|vier|fünf|sechs|zehn|fünfzehn|zwanzig|dreißig|fünfundvierzig|anderthalb|eineinhalb|halbe)';
  var EH = '(minuten|minute|min|stunden|stunde|std|h|tage|tag|wochen|woche)';
  m = s.match(new RegExp('^(?:verschieb|verschiebe|verleg|verlege|schieb|schiebe)\\s+(.+?)\\s+um\\s+' + ZE + '\\s+' + EH + '(?:\\s+(nach\\s+hinten|später|nach\\s+vorne|vor|früher|eher))?$', 'i'))
    || s.match(new RegExp('^(.+?)\\s+' + ZE + '\\s+' + EH + '\\s+(später|früher|eher|nach\\s+hinten|nach\\s+vorne)(?:\\s+(?:verschieben|legen|schieben))?$', 'i'));
  if (m) m[1] = m[1].replace(/^(?:verschieb|verschiebe|verleg|verlege|schieb|schiebe)\s+/i, '');   // „Verschieb das Training eine Stunde nach hinten“
  if (m) { var um = apVerschiebenUm(m[1], m[2] === 'halbe' ? '0.5' : m[2], m[3], m[4], jetzt, !/^(verschieb|verleg|schieb)/i.test(s)); if (um) return um; }
  m = s.match(/^(.+?)\s+ist\s+(?:jetzt|doch|erst|neu|nun|stattdessen)\s+(.+)$/i);
  if (m && apHatSuchwort(m[1], jetzt) && /\d|heute|morgen|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|halb|viertel|abends|früh|nachmittags/i.test(m[2]))
    return apVerschieben(m[1], m[2].replace(/^(am|um|auf)\s+(?=\S)/i, function (x) { return /^um/i.test(x) ? x : ''; }), jetzt);
  m = s.match(/^(.+?)\s+fällt\s+(.*?)\s*aus$/i);
  if (m && apHatSuchwort((m[1] + ' ' + m[2]).trim(), jetzt)) return apAbsagen((m[1] + ' ' + m[2]).trim());
  m = s.match(/^(.+?)\s+(absagen|löschen|streichen|entfernen|canceln)$/i)
    || s.match(/^(?:sag|sage)\s+(.+?)\s+ab$/i)
    || s.match(/^(?:lösch|lösche|streich|streiche|entferne)\s+(.+)$/i);
  if (m) return apAbsagen(m[1]);
  m = s.match(/^(.+?)\s+umbenennen\s+in\s+(.+)$/i) || s.match(/^(?:benenn|benenne)\s+(.+?)\s+in\s+(.+?)\s+um$/i);
  if (m) return apUmbenennen(m[1], m[2]);
  m = s.match(/^(?:verschieb|verschiebe|verleg|verlege|leg|lege|schieb|schiebe)\s+(.+?)\s+(?:auf|nach)\s+(.+?)(?:\s+um)?$/i);
  if (m) return apVerschieben(m[1], m[2], jetzt);
  m = s.match(/^(.+?)\s+auf\s+(.+?)\s+(verschieben|verlegen|legen)$/i);
  if (m) return apVerschieben(m[1], m[2], jetzt);
  return apNeuBesonderes_(s, jetzt, vorher);
}
function apAufListe_(s) {
  if (/\s(auf|in|zur)\s+.*(liste|einkaufszettel|to-?dos?)(\s+hinzu)?$/i.test(s)) s = s.replace(/^(setze?|schreibe?|tue?|füge?|packe?|notiere?)\s+(mir\s+)?(bitte\s+)?/i, '').replace(/\s+hinzu$/i, '');
  var m = s.match(/^(.+?)\s+(?:auf|in|zur)\s+(?:die\s+|meine\s+)?(?:liste\s+)?(.+?)(?:-?\s*liste)$/i)
    || s.match(/^(.+?)\s+(?:auf|in|zur)\s+(?:die\s+|meine\s+)?liste\s+(.+)$/i);
  if (m && apListeFinden(m[2])) return { name: apListeFinden(m[2]), text: m[1] };
  m = s.match(/^(.+?)\s+(auf|in|zur)\s+(die\s+|meine\s+|den\s+|meinen\s+)?(einkaufsliste|liste|einkauf|einkaufszettel)$/i)
    || (/\snicht$/i.test(s) ? null : s.match(/^(?:kaufen|einkaufen|kauf|einkauf)[:\s]+(?!gehen$)(.+)$/i));
  if (m) return { name: 'einkauf', text: m[1] };
  m = s.match(/^(?:to-?do|aufgabe|task)[:\s]+(.+)$/i)
    || s.match(/^(.+?)\s+(auf|in|zur)\s+(die\s+|meine\s+)?(to-?do-?liste|to-?dos?|aufgaben(?:liste)?)$/i);
  return m ? { name: 'todo', text: m[1] } : null;
}
function apNeuBesonderes_(s, jetzt, vorher) {
  var m = s.match(/^(.+?)\s+hat\s+(.+?)\s+geburtstag$/i);
  if (m) return apGeburtstag(m[1], m[2], jetzt);
  m = s.match(/^geburtstag\s+(?:von\s+)?(\S+(?:\s\S+)?)\s+(?:am\s+)?(\d.+)$/i);
  if (m) return apGeburtstag(m[1], m[2], jetzt);
  if (/(^|\s)(jeden|jede|jedes|täglich|wöchentlich|monatlich|jährlich|werktags|wochenends|montags|dienstags|mittwochs|donnerstags|freitags|samstags|sonntags)(\s|$)/i.test(s)
      || /(^|\s)alle\s+(\d+|zwei|drei|vier)\s+(tage|wochen|monate|jahre)(\s|$)/i.test(s))
    return apWiederholen(s, jetzt, vorher);
  return null;
}
var AP_WT_RE = '(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)';
function apWiederholen(s, jetzt, vorher) {
  var TAGE = AP_WOCHENTAGE;
  var KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  var WD = [CalendarApp.Weekday.SUNDAY, CalendarApp.Weekday.MONDAY, CalendarApp.Weekday.TUESDAY, CalendarApp.Weekday.WEDNESDAY,
            CalendarApp.Weekday.THURSDAY, CalendarApp.Weekday.FRIDAY, CalendarApp.Weekday.SATURDAY];
  var t = apNormalisieren(s), m;
  var erinnerMich = /\s(erinner(e|n)?\s+(mich|uns)|denk\s+(dran|daran)|vergiss\s+nicht)\s/i.test(t);
  var heute = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  function grossW(w) { return w.charAt(0).toUpperCase() + w.slice(1); }
  var bis = null;
  if ((m = t.match(/\sbis\s+(?:zum\s+|einschließlich\s+)?(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?=[\s,!?]|\.\s)/i))) {
    var bj = m[3] ? parseInt(m[3], 10) : heute.getFullYear(); if (bj < 100) bj += 2000;
    bis = new Date(bj, parseInt(m[2], 10) - 1, parseInt(m[1], 10));
    if (!m[3] && bis < heute) bis = new Date(bj + 1, bis.getMonth(), bis.getDate());
  } else if ((m = t.match(/\sbis\s+(?:zum\s+)?(\d{1,2})\.?\s+(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)(?:\s+(\d{4}))?(?=[\s.,!?])/i))) {
    bis = new Date(m[3] ? parseInt(m[3], 10) : heute.getFullYear(), AP_MONATE.indexOf(m[2].toLowerCase()), parseInt(m[1], 10));
    if (!m[3] && bis < heute) bis = new Date(bis.getFullYear() + 1, bis.getMonth(), bis.getDate());
  } else if ((m = t.match(/\sbis\s+ende\s+(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)(?=[\s.,!?])/i))) {
    var bm = AP_MONATE.indexOf(m[1].toLowerCase());
    bis = new Date(heute.getFullYear(), bm + 1, 0);
    if (bis < heute) bis = new Date(heute.getFullYear() + 1, bm + 1, 0);
  } else if ((m = t.match(/\sbis\s+(jahresende|ende\s+des\s+jahres|silvester)(?=[\s.,!?])/i))) {
    bis = new Date(heute.getFullYear(), 11, 31);
  }
  if (m && bis) t = t.replace(m[0], ' ');
  var bisText = bis ? ' bis ' + bis.getDate() + '.' + (bis.getMonth() + 1) + '.' + bis.getFullYear() : '';
  var bisEnde = bis ? new Date(bis.getFullYear(), bis.getMonth(), bis.getDate(), 23, 59) : null;
  var intervall = 1;
  var ZW = { zwei: 2, zweiten: 2, zweite: 2, zweites: 2, drei: 3, dritten: 3, dritte: 3, drittes: 3, vier: 4, vierten: 4, vierte: 4, viertes: 4 };
  if ((m = t.match(/\salle\s+(\d+|zwei|drei|vier)\s+(tage|wochen|monate|jahre)(?=[\s.,!?])/i))) {
    intervall = parseInt(m[1], 10) || ZW[m[1].toLowerCase()];
    var ers = { tage: ' jeden tag ', wochen: ' jede woche ', monate: ' jeden monat ', jahre: ' jedes jahr ' }[m[2].toLowerCase()];
    t = t.replace(m[0], ers);
  } else if ((m = t.match(/\s(jeden|jede|jedes)\s+(zweiten|zweite|zweites|dritten|dritte|drittes|vierten|vierte|viertes|[2-4]\.(?=\s+(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|woche|tag)\s))\s/i))) {
    intervall = ZW[m[2].toLowerCase()] || parseInt(m[2], 10);   // "jeden 2. Montag" = "jeden zweiten Montag"
    t = t.replace(m[0], ' ' + m[1] + ' ');
  }
  if (!(intervall >= 1 && intervall <= 52)) intervall = 1;
  var regel, beschr, tage = null, art = null;
  var WTLAUF = new RegExp('\\s(?:(?:jeden|jede|immer)\\s+)?' + AP_WT_RE + 's?(?:(?:\\s*,\\s*|\\s+und\\s+|\\s+&\\s+|\\s+sowie\\s+)(?:jeden\\s+)?' + AP_WT_RE + 's?)*(?=[\\s.,!?])', 'i');
  if ((m = t.match(/\s(werktags|jeden\s+werktag|an\s+werktagen|unter\s+der\s+woche|(?:von\s+)?montags?\s+bis\s+freitags?|mo\s*-\s*fr)(?=[\s.,!?])/i))) {
    tage = [1, 2, 3, 4, 5]; beschr = 'werktags'; t = t.replace(m[0], ' ');
  } else if ((m = t.match(/\s(jedes\s+wochenende|am\s+wochenende\s+immer|wochenends)(?=[\s.,!?])/i))) {
    tage = [6, 0]; beschr = 'jedes Wochenende'; t = t.replace(m[0], ' ');
  } else if ((m = t.match(WTLAUF)) && (/jeden|jede|immer/i.test(m[0]) || new RegExp(AP_WT_RE + 's(?=[\\s.,!?]|$)', 'i').test(m[0] + ' '))) {
    tage = [];
    (m[0].match(new RegExp(AP_WT_RE, 'gi')) || []).forEach(function (w) {
      var i = TAGE.indexOf(w.toLowerCase()); if (tage.indexOf(i) < 0) tage.push(i);
    });
    tage.sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7); });   // Montag zuerst
    t = t.replace(/\s(jede\s+woche|wöchentlich)(?=\s)/i, ' ');   // Platzhalter von "alle 2 Wochen"
    var namen = tage.map(function (i) { return grossW(TAGE[i]); });
    beschr = 'jeden ' + (namen.length > 1 ? namen.slice(0, -1).join(', ') + ' und ' + namen[namen.length - 1] : namen[0]);
    if (intervall > 1) beschr = 'alle ' + intervall + ' Wochen ' + tage.map(function (i) { return KURZ[i]; }).join('+');
    t = t.replace(m[0], ' ');
  } else if ((m = t.match(/\s(jeden\s+tag|täglich|jeden\s+morgen|jeden\s+abend|jede\s+nacht|jeden\s+mittag)(?=[\s.,!?])/i))) {
    art = 'tag';
    beschr = intervall > 1 ? 'alle ' + intervall + ' Tage' : 'jeden Tag';
    var tz = /morgen/i.test(m[1]) ? ' morgens ' : /abend/i.test(m[1]) ? ' abends ' : /nacht/i.test(m[1]) ? ' nachts ' : /mittag/i.test(m[1]) ? ' mittags ' : ' ';
    t = t.replace(m[0], tz);
  }
  var e, start;
  if (tage || art === 'tag') {
    var rest = t.replace(/\s+/g, ' ').trim();
    var basis = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate(), 0, 0, 1);
    e = parseEintrag(rest, basis);   // "täglich ab morgen 8 Uhr", "werktags ab 1.2. 7 Uhr" – sonst ab heute
    if (e.fehler && /wann denn/i.test(e.fehler)) e = parseEintrag(rest + ' um 9:00', basis);
    else if (!e.fehler && e.ohneZeit) e = parseEintrag(rest + ' um 9:00', basis);
    if (e.fehler) e = parseEintrag('heute ' + rest + (/\d/.test(rest) ? '' : ' um 9:00'), basis);
    if (e.fehler) return { typ: 'text', text: e.fehler };
    var abTag = new Date(e.start.getFullYear(), e.start.getMonth(), e.start.getDate());
    var h = e.start.getHours(), mi = e.start.getMinutes();
    for (var off = 0; off <= 14; off++) {
      var d = new Date(abTag.getFullYear(), abTag.getMonth(), abTag.getDate() + off, h, mi);
      if (d > jetzt && (!tage || tage.indexOf(d.getDay()) >= 0)) { start = d; break; }
    }
    var dauer = e.ende ? e.ende - e.start : AP_DAUER_MIN * 60000;
    e.ende = new Date(start.getTime() + dauer);
    e.start = start;
    if (tage) {
      regel = CalendarApp.newRecurrence().addWeeklyRule().onlyOnWeekdays(tage.map(function (i) { return WD[i]; }));
    } else {
      regel = CalendarApp.newRecurrence().addDailyRule();
    }
  } else {
    var text = null, spaeter = null;
    if ((m = t.match(/\s(?:jeden|jedes)\s+(?:monat\s+)?(?:am\s+)?(\d{1,2})\.(?!\d)\s*(?:des\s+monats\s+|im\s+monat\s+)?|\smonatlich\s+am\s+(\d{1,2})\.\s/i))) {
      var n = parseInt(m[1] || m[2], 10);
      if (n < 1 || n > 31) return { typ: 'text', text: 'Den ' + n + '. gibt es nicht. 🙈' };
      regel = CalendarApp.newRecurrence().addMonthlyRule().onlyOnMonthDay(n);
      beschr = intervall > 1 ? 'alle ' + intervall + ' Monate am ' + n + '.' : 'jeden ' + n + '. im Monat';
      var dm = new Date(jetzt.getFullYear(), jetzt.getMonth(), n);
      if (dm.getDate() !== n || dm < heute) dm = new Date(jetzt.getFullYear(), jetzt.getMonth() + 1, n);
      text = t.replace(m[0], ' am ' + dm.getDate() + '.' + (dm.getMonth() + 1) + '.' + dm.getFullYear() + ' ');
      spaeter = t.replace(m[0], ' am ' + n + '.' + ((dm.getMonth() + 1) % 12 + 1) + '.' + (dm.getMonth() === 11 ? dm.getFullYear() + 1 : dm.getFullYear()) + ' ');
    } else if ((m = t.match(/\s(jedes\s+jahr|jährlich)(?=[\s.,!?])/i))) {
      regel = CalendarApp.newRecurrence().addYearlyRule(); beschr = intervall > 1 ? 'alle ' + intervall + ' Jahre' : 'jedes Jahr';
      text = t.replace(m[0], ' ');
    } else if ((m = t.match(/\s(jede\s+woche|wöchentlich)(?=[\s.,!?])/i))) {
      regel = CalendarApp.newRecurrence().addWeeklyRule(); beschr = intervall > 1 ? 'alle ' + intervall + ' Wochen' : 'jede Woche';
      text = t.replace(m[0], ' ');
    } else if ((m = t.match(/\s(jeden\s+monat|monatlich)(?=[\s.,!?])/i))) {
      regel = CalendarApp.newRecurrence().addMonthlyRule(); beschr = intervall > 1 ? 'alle ' + intervall + ' Monate' : 'jeden Monat';
      text = t.replace(m[0], ' ');
    } else {
      return null;
    }
    text = text.replace(/\s+/g, ' ').trim();
    e = parseEintrag(text, jetzt);
    var ohneUhrzeit = (e.fehler && /wann denn/i.test(e.fehler)) || (!e.fehler && e.ohneZeit);
    if (e.fehler && /wann denn/i.test(e.fehler)) { text += ' um 09:00'; e = parseEintrag(text, jetzt); }   // keine Zeit -> 9 Uhr ("09:00": nie auf 21 Uhr schieben)
    else if (ohneUhrzeit) { var e9 = parseEintrag(text + ' um 09:00', jetzt); if (!e9.fehler || spaeter) e = e9; }   // heute schon nach 9: lieber der nächste Termin als 21 Uhr
    if (e.fehler && /vorbei/i.test(e.fehler) && spaeter) e = parseEintrag(spaeter.replace(/\s+/g, ' ').trim() + (ohneUhrzeit ? ' um 09:00' : ''), jetzt);
    if (e.fehler) return { typ: 'text', text: e.fehler };
    if (!e.ende) e.ende = new Date(e.start.getTime() + AP_DAUER_MIN * 60000);
  }
  if (bisEnde && bisEnde < e.start) return { typ: 'text', text: 'Das Ende' + bisText + ' liegt vor dem ersten Termin. 🤔' };
  if (intervall > 1) regel = regel.interval(intervall);
  if (bisEnde) regel = regel.until(bisEnde);
  beschr += bisText;
  var serie = apKal().createEventSeries(e.titel, e.start, e.ende, regel, { description: AP_MARKE + ' (' + beschr + '): "' + s + '"' });
  var hinweis;
  if (e.vorher && !e.vorher.length) { serie.removeAllReminders(); hinweis = 'Ohne Erinnerung – wie gewünscht.'; }
  else hinweis = apErinnerungen(serie, e.start, e.vorher || vorher, erinnerMich);
  return { typ: 'eingetragen', serie: true, titel: e.titel, wann: '🔁 ' + beschr + ' · ab ' + apWannText(e.start, e.ende),
           hinweis: hinweis, id: serie.getId(), start: e.start.toISOString(), ende: e.ende.toISOString() };
}
function apGeburtstag(wer, wann, jetzt) {
  wer = String(wer).replace(/^(mein|meine|meiner)\s+/i, '').trim();
  wer = wer.charAt(0).toUpperCase() + wer.slice(1);
  var datumDa = /\d{1,2}\.\d{1,2}(\.|\s)|\d{1,2}\.?\s+[a-zä]{3}/i.test(wann + ' ');
  var e = parseEintrag(String(wann).replace(/^am\s+/i, '').replace(/(\d{1,2}\.\d{1,2})$/, '$1.') + ' ganztägig Geburtstag', jetzt);
  if (!datumDa || e.fehler) return { typ: 'text', text: 'Wann hat ' + wer + ' Geburtstag? Schreib z. B.: „' + wer + ' hat am 3. Mai Geburtstag“' };
  var start = new Date(e.start.getFullYear(), e.start.getMonth(), e.start.getDate(), 9, 0);   // immer 9:00, auch wenn heute schon später ist
  var titel = '🎂 ' + wer + ' hat Geburtstag';
  var serie = apKal().createEventSeries(titel, start, new Date(start.getTime() + 30 * 60000),
    CalendarApp.newRecurrence().addYearlyRule(), { description: AP_MARKE + ' (Geburtstag): ' + wer });
  serie.removeAllReminders();
  serie.addPopupReminder(0);      // am Tag um 9:00
  serie.addPopupReminder(1440);   // am Vortag um 9:00
  var tage = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  return { typ: 'eingetragen', serie: true, titel: titel,
           wann: '🔁 jedes Jahr am ' + start.getDate() + '.' + (start.getMonth() + 1) + '.',
           hinweis: 'Ich erinnere dich jedes Jahr – am Vortag und am Tag selbst um 9 Uhr. 🎉',
           id: serie.getId(), start: start.toISOString() };
}
function apNichtGefunden(q, f) {
  if (f && f.tag) {
    var wann = f.tag.einTag ? (/^(Heute|Morgen|Übermorgen)$/.test(f.tag.name) ? f.tag.name.toLowerCase() : 'am ' + f.tag.name) : f.tag.name;
    var was = f.q && !/^am /.test(f.q) ? 'keinen Termin „' + f.q.charAt(0).toUpperCase() + f.q.slice(1) + '“' : 'keinen Termin';
    return { typ: 'text', text: 'Hm, ' + wann + ' finde ich ' + was + '. 🤔' };
  }
  q = String(q || ''); q = q.charAt(0).toUpperCase() + q.slice(1);
  return { typ: 'text', text: 'Hm, einen Termin „' + q + '“ finde ich im nächsten Jahr nicht. 🤔' };
}
function apWelcher(f, verb, nachsatz) {
  return { typ: 'text', text: 'Da passen mehrere – welchen meinst du?',
           vorschlaege: f.mehrere.slice(0, 4).map(function (e) {
             var d = new Date(e.start);
             return (verb ? verb + ' ' : '') + e.titel + ' ' + apWannKurz(d, new Date()).replace(/ \d{2}:\d{2}$/, '') + (e.ganz ? '' : ' um ' + apDatumText(d).split(' um ')[1]) + (nachsatz || '');
           }) };
}
function apAbsagen(was) {
  var f = apFinde(was);
  if (!f || !f.ev) return apNichtGefunden(f ? f.q : was, f);
  if (f.mehrere) return apWelcher(f, 'Sag', ' ab');
  if (!apVonAP(f.ev)) return { typ: 'text', text: '„' + f.ev.getTitle() + '“ hast du selbst eingetragen – den lösche ich lieber nicht. Das geht im Kalender.' };
  var titel = f.ev.getTitle(), wann = f.json ? f.json.wann : apWannText(f.ev.getStartTime());
  f.ev.deleteEvent();
  return { typ: 'text', text: 'Erledigt – „' + titel + '“ (' + wann + ') ist abgesagt. ' + (f.doppelt ? 'Er stand doppelt da, einer ist noch drin.' : '👋') };
}
function apUmbenennen(was, neu) {
  var f = apFinde(was);
  if (!f || !f.ev) return apNichtGefunden(f ? f.q : was, f);
  if (f.mehrere) return apWelcher(f, '', ' umbenennen in ' + neu);
  var titel = apTitel(' ' + neu + ' ');
  if (!titel) return { typ: 'text', text: 'Wie soll der Termin denn heißen?' };
  f.ev.setTitle(titel);
  return { typ: 'geaendert', text: 'Umbenannt! ✏️', termin: apEvJson(f.ev) };
}
function apVerschieben(was, wohin, jetzt) {
  var f = apFinde(was, jetzt);
  if (!f || !f.ev) {   // kennt AP den Termin nicht, trägt es ihn auf Wunsch neu ein
    var fehlt = apNichtGefunden(f ? f.q : was, f); if (!f || !f.tag) fehlt.vorschlaege = ['Trag ein: ' + apGross(String(was).trim()) + ' ' + wohin]; return fehlt;
  }
  if (f.mehrere) return apWelcher(f, 'Verschieb', ' auf ' + wohin);
  var ev = f.ev, alt = ev.getStartTime(), dauer = ev.getEndTime() - alt;
  var w = apNormalisieren(wohin);
  var neu;
  var tagGenannt = /\s(heute|morgen|übermorgen|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|wochenende|nächste\s+woche|in\s+\S+\s+(tag|tagen|woche|wochen))\s|\d{1,2}\.\d{1,2}\.|\d{1,2}\.?\s+(jan|feb|mär|apr|mai|jun|jul|aug|sep|okt|nov|dez)/i.test(w);
  var zeitGenannt = /\d{1,2}:\d{2}|(^|\s)\d{1,2}\.\d{2}(\s|$)|\d{1,2}\s*(uhr|h\s)|\s(um|gegen|ab)\s+\S|halb\s+\S|viertel|abends|abend|morgens|nachmittags|mittags|früh/i.test(w.replace(/\d{1,2}\.\d{1,2}\.(\d{2,4})?/g, ' '));
  if (!tagGenannt && !zeitGenannt) return { typ: 'text', text: 'Auf wann soll ich „' + ev.getTitle() + '“ verschieben? Z. B. „auf Freitag 10 Uhr“' };
  if (ev.isAllDayEvent()) {   // hat keine Uhrzeit, also zählt nur der Tag
    if (!tagGenannt) return { typ: 'text', text: '„' + ev.getTitle() + '“ geht über den ganzen Tag. Auf welchen Tag soll ich es legen?' };
    var g = parseEintrag(wohin + (zeitGenannt ? '' : ' um 12:00') + ' x', new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate()));
    if (g.fehler) return { typ: 'text', text: g.fehler };
    var t0 = new Date(g.start.getFullYear(), g.start.getMonth(), g.start.getDate());
    ev.setAllDayDates(t0, new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + Math.max(1, Math.round(dauer / 86400000))));
    return { typ: 'geaendert', text: 'Verschoben! 📆' + (zeitGenannt ? ' Es bleibt ganztägig.' : ''), termin: apEvJson(ev) };
  }
  if (tagGenannt && zeitGenannt) {
    var e = parseEintrag(wohin + ' x', jetzt);
    if (e.fehler) return { typ: 'text', text: e.fehler };
    neu = e.start;
  } else if (zeitGenannt) {                    // nur Uhrzeit: gleicher Tag wie bisher
    var e2 = parseEintrag('heute ' + wohin + ' x', new Date(alt.getFullYear(), alt.getMonth(), alt.getDate(), 0, 0, 1));
    if (e2.fehler) return { typ: 'text', text: e2.fehler };
    neu = new Date(alt.getFullYear(), alt.getMonth(), alt.getDate(), e2.start.getHours(), e2.start.getMinutes());
  } else {                                     // nur Tag: gleiche Uhrzeit wie bisher
    var e3 = parseEintrag(wohin + ' um ' + alt.getHours() + ':' + ('0' + alt.getMinutes()).slice(-2) + ' x', jetzt);
    if (e3.fehler) return { typ: 'text', text: e3.fehler };
    neu = new Date(e3.start.getFullYear(), e3.start.getMonth(), e3.start.getDate(), alt.getHours(), alt.getMinutes());
  }
  if (neu <= jetzt) return { typ: 'text', text: 'Hoppla, der Zeitpunkt ist schon vorbei. 🙈' };
  ev.setTime(neu, new Date(neu.getTime() + dauer));
  return { typ: 'geaendert', text: 'Verschoben! 📆', termin: apEvJson(ev) };
}
function apVerschiebenUm(was, zahl, einheit, richtung, jetzt, nurWennGefunden) {
  var n = apZahl(zahl), e = String(einheit).toLowerCase();
  if (!n) return null;
  var min = n * (/^min/.test(e) ? 1 : /^(std|stunde|h)/.test(e) ? 60 : /^tag/.test(e) ? 1440 : 10080);
  if (/früher|vor|eher/i.test(richtung || '')) min = -min;
  var f = apFinde(was, jetzt);
  if ((!f || !f.ev) && nurWennGefunden) return null;   // "Zahnarzt 1 Stunde früher" kann auch ein neuer Eintrag sein
  if (!f || !f.ev) return apNichtGefunden(f ? f.q : was, f);
  if (f.mehrere) return apWelcher(f, 'Verschieb', ' um ' + zahl + ' ' + einheit + (richtung ? ' ' + richtung : ''));
  if (f.ev.isAllDayEvent() && min % 1440) return { typ: 'text', text: 'Ganztägige Termine verschiebe ich nur um ganze Tage.' };
  var alt = f.ev.getStartTime(), dauer = f.ev.getEndTime() - alt;
  var neu = new Date(alt.getTime() + Math.round(min) * 60000);
  if (min % 1440 === 0) neu = new Date(alt.getFullYear(), alt.getMonth(), alt.getDate() + min / 1440, alt.getHours(), alt.getMinutes());   // Zeitumstellung
  if (neu <= jetzt) return { typ: 'text', text: 'Dann wäre er schon vorbei. 🙈' };
  if (f.ev.isAllDayEvent()) f.ev.setAllDayDates(neu, new Date(neu.getFullYear(), neu.getMonth(), neu.getDate() + Math.max(1, Math.round(dauer / 86400000))));
  else f.ev.setTime(neu, new Date(neu.getTime() + dauer));
  return { typ: 'geaendert', text: (min > 0 ? 'Nach hinten geschoben! ⏩' : 'Vorgezogen! ⏪'), termin: apEvJson(f.ev) };
}
function apTagesUebersicht(tag, jetzt, frei) {
  var von = tag.von < jetzt ? jetzt : tag.von;
  var evs = apTermineLesen(von, tag.bis).filter(function (e) { return new Date(e.ende) > jetzt; });
  var name = tag.einTag ? tag.name : tag.name.charAt(0).toUpperCase() + tag.name.slice(1);
  var kurz = /^(Heute|Morgen|Übermorgen)$/.test(name) ? name : (tag.einTag ? 'Am ' + name : name);
  if (!evs.length) return { typ: 'text', text: (frei ? 'Ja! ' : '') + kurz + ' ist noch nichts eingetragen. 🌿' };
  var titel = (frei ? 'Nicht ganz – ' + kurz.charAt(0).toLowerCase() + kurz.slice(1) : kurz) + (von > tag.von ? ' steht noch an:' : ' steht an:');
  return { typ: 'liste', titel: titel, mehr: Math.max(0, evs.length - 15), eintraege: evs.slice(0, 15) };
}
function apSuche(q) {
  q = String(q || '').replace(/^(mein(e|en)?\s+)?(nächste[rns]?)\s+/i, '').replace(/^(der|die|das|den|mein|meine|meinen|termin|nach)\s+/i, '').replace(/[?„“"]/g, '').trim();
  if (!q) return { typ: 'text', text: 'Wonach soll ich suchen?' };
  var jetzt = new Date();
  var evs = apTermineLesen(new Date(jetzt.getTime() - 365 * 86400000), new Date(jetzt.getTime() + 365 * 86400000), q);   // Schnell.gs
  if (!evs.length) return { typ: 'text', text: 'Zu „' + q + '“ finde ich nichts – weder im letzten noch im nächsten Jahr. 🤔' };
  var kommend = evs.filter(function (e) { return new Date(e.ende) >= jetzt; });
  var vorbei = evs.filter(function (e) { return new Date(e.ende) < jetzt; });
  var liste = kommend.slice(0, 8).concat(vorbei.slice(-3).reverse());
  return { typ: 'liste', titel: 'Das hab ich zu „' + q + '“ gefunden:', mehr: Math.max(0, evs.length - liste.length),
           eintraege: liste };
}
var AP_EIGENE_MAX = 12;
function apEigeneListen() {
  apTuer_();
  var roh = PropertiesService.getScriptProperties().getProperty('AP_LISTEN_EIGENE');
  try { var l = roh ? JSON.parse(roh) : []; return Array.isArray(l) ? l : []; } catch (x) { return []; }
}
function apEigeneSchreiben(l) { apTuer_(); PropertiesService.getScriptProperties().setProperty('AP_LISTEN_EIGENE', JSON.stringify(l)); }
function apEigene(name) { return apEigeneListen().filter(function (x) { return x.name === name; })[0] || null; }
function apListeGibts(name) { return !!AP_LISTEN[name] || !!apEigene(name); }
function apListeTitel(name) { var e = apEigene(name); return AP_LISTEN[name] || (e ? e.titel : 'Liste'); }
function apListeFinden(titel) {
  var q = String(titel || '').toLowerCase().replace(/[„“"]/g, '').replace(/-?\s*liste$/, '').trim();
  if (!q) return null;
  var e = apEigeneListen().filter(function (x) { return x.titel.toLowerCase().replace(/-?\s*liste$/, '') === q; })[0];
  return e ? e.name : null;
}
function apListenUebersicht(text) {
  var alle = [{ name: 'einkauf', titel: 'Einkauf', eigen: false }, { name: 'todo', titel: 'To-dos', eigen: false }]
    .concat(apEigeneListen().map(function (x) { return { name: x.name, titel: x.titel, eigen: true }; }));
  alle.forEach(function (x) { x.offen = apListeLesen(x.name).filter(function (y) { return !y.erledigt; }).length; });
  var geteilt = typeof apGeteilteNamen_ === 'function' ? apGeteilteNamen_() : [];   // Teilen.gs
  alle.forEach(function (x) { if (geteilt.indexOf(x.name) >= 0) x.geteilt = true; });
  return { typ: 'listen', text: text || '', listen: alle };
}
var AP_LISTEN_RESERVIERT = /^(einkauf|einkaufs|einkaufsliste|einkaufszettel|einkaufen|liste|listen|to-?dos?|to-?do-?liste|aufgabe|aufgaben|aufgabenliste)$/i;
function apListenName_(roh, ausser) {
  var t = String(roh || '').replace(/[„“"]/g, '').replace(/\s+/g, ' ').trim();
  var ohne = t.replace(/(?:-\s*|\s+)liste$/i, '').trim().slice(0, 30);   // „Baumarkt-Liste“ heißt Baumarkt, „Packliste“ bleibt
  if (!ohne || /^(an|eine?|neue?)$/i.test(ohne)) return { fehler: 'Wie soll die Liste heißen? Zum Beispiel: „Neue Liste Baumarkt“.' };
  if (AP_LISTEN_RESERVIERT.test(t) || AP_LISTEN_RESERVIERT.test(ohne.replace(/liste$/i, ''))) return { fehler: 'Einkauf und To-dos gibt es schon. Nimm bitte einen anderen Namen.' };
  ohne = ohne.charAt(0).toUpperCase() + ohne.slice(1);
  if (apEigeneListen().some(function (x) { return x.name !== ausser && x.titel.toLowerCase().replace(/-?\s*liste$/, '') === ohne.toLowerCase().replace(/-?\s*liste$/, ''); }))
    return { fehler: 'Die Liste „' + ohne + '“ gibt es schon.' };
  return { titel: ohne };
}
function apListeAnlegen(titel) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var pr = apListenName_(titel);
    if (pr.fehler) return apListenUebersicht(pr.fehler);
    titel = pr.titel;
    var l = apEigeneListen();
    if (l.length >= AP_EIGENE_MAX) return apListenUebersicht('Mehr als ' + AP_EIGENE_MAX + ' eigene Listen gehen leider nicht.');
    var name = 'l_' + Utilities.getUuid().replace(/-/g, '').slice(0, 6);
    l.push({ name: name, titel: titel }); apEigeneSchreiben(l);
  } finally { lock.releaseLock(); }
  var r = apListenUebersicht('Neue Liste „' + titel + '“ ist da. ✨'); r.neu = name; return r;
}
function apListeEntfernen(name) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  var titel;
  try {
    var l = apEigeneListen(), e = l.filter(function (x) { return x.name === name; })[0];
    if (!e) return apListenUebersicht('Diese Liste gibt es nicht (mehr).');
    titel = e.titel;
    apEigeneSchreiben(l.filter(function (x) { return x.name !== name; }));
    PropertiesService.getScriptProperties().deleteProperty('AP_LISTE_' + name);
  } finally { lock.releaseLock(); }
  return apListenUebersicht('Liste „' + titel + '“ ist gelöscht.');
}
function apListeUmbenennen(name, titel) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var l = apEigeneListen();
    if (!l.some(function (x) { return x.name === name; })) return apListenUebersicht('Diese Liste gibt es nicht (mehr).');
    var pr = apListenName_(titel, name);
    if (pr.fehler) return apListenUebersicht(pr.fehler);
    titel = pr.titel;
    l.forEach(function (x) { if (x.name === name) x.titel = titel; }); apEigeneSchreiben(l);
  } finally { lock.releaseLock(); }
  return apListenUebersicht('Umbenannt in „' + titel + '“.');
}
var AP_WIEDER = { tag: 'täglich', woche: 'wöchentlich', monat: 'monatlich' };
function apWiederAb(wieder) {
  var d = new Date(); d.setHours(0, 0, 0, 0);
  if (wieder === 'tag') d.setDate(d.getDate() + 1);
  else if (wieder === 'woche') d.setDate(d.getDate() + 7);
  else d.setMonth(d.getMonth() + 1);
  return d.getTime();
}
function apWiederFaellig(l) {
  var jetzt = Date.now(), geaendert = false;
  l.forEach(function (x) { if (x.erledigt && x.wieder && x.wiederAb && x.wiederAb <= jetzt) { x.erledigt = false; delete x.wiederAb; delete x.plan; geaendert = true; } });   // der Platz im Tag galt für das letzte Mal
  return geaendert;
}
function apListeAktuell(name) {
  var l = apListeLesen(name);
  if (apWiederFaellig(l)) { apListeAendern(name, apWiederFaellig); l = apListeLesen(name); }
  return l;
}
function apListeLesen(name) {
  apTuer_();
  var roh = PropertiesService.getScriptProperties().getProperty('AP_LISTE_' + name);
  try { return roh ? JSON.parse(roh) : []; } catch (x) { return []; }
}
var AP_LISTE_MAX_BYTES = typeof AP_AUF_GERAET === 'undefined' ? 8000 : 900000, AP_LISTE_MAX = typeof AP_AUF_GERAET === 'undefined' ? 150 : 5000;
function apBytes_(t) { return unescape(encodeURIComponent(t)).length; }
function apListeSchreiben(name, liste) {
  apTuer_();
  var l = liste.slice(), json = JSON.stringify(l);
  while (l.length > AP_LISTE_MAX || apBytes_(json) > AP_LISTE_MAX_BYTES) {
    for (var i = 0; i < l.length && !(l[i].erledigt && !l[i].wieder); i++);
    if (i === l.length) throw new Error('liste voll');   // Robust.gs macht daraus einen verständlichen Satz
    l.splice(i, 1);
    json = JSON.stringify(l);
  }
  if (l.length !== liste.length) { liste.length = 0; Array.prototype.push.apply(liste, l); }
  PropertiesService.getScriptProperties().setProperty('AP_LISTE_' + name, json);
}
function apListeAendern(name, fn) {
  if (!apListeGibts(name)) throw new Error('unbekannte Liste');
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { var l = apListeLesen(name); var r = fn(l); apListeSchreiben(name, l); return r; }
  finally { lock.releaseLock(); }
}
function apPlanFelder_(x, w) {
  var zeit = function (t) { return typeof t === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(T([01]\d|2[0-3]):[0-5]\d)?$/.test(t); };
  var ok = { dauer: function (n) { return typeof n === 'number' && n % 1 === 0 && n >= 5 && n <= 600; }, bis: zeit, plan: zeit, frag: zeit, wichtig: function (j) { return j === true; }, zu: function (t) { return typeof t === 'string' && t.length > 0 && t.length <= 120; } };
  Object.keys(ok).forEach(function (k) {
    if (!w || !Object.prototype.hasOwnProperty.call(w, k)) return;
    if (w[k] === null || w[k] === false) delete x[k]; else if (ok[k](w[k])) x[k] = w[k];
  });
}
function apListeAntwort(name, text) {
  var l = apListeAktuell(name);
  var offen = l.filter(function (x) { return !x.erledigt; }).length, eigen = !AP_LISTEN[name], lt = apListeTitel(name);
  var leer = name === 'einkauf' ? 'Deine Einkaufsliste ist leer. 🛒✨' : eigen ? 'Auf „' + lt + '“ steht nichts mehr. ✨' : 'Keine offenen To-dos – stark! 💪';
  return { typ: 'liste2', name: name, listenTitel: lt,
           titel: text || (offen ? (name === 'einkauf' ? 'Das musst du noch kaufen:' : eigen ? 'Auf „' + lt + '“ steht:' : 'Das steht noch an:') : leer),
           eintraege: l };
}
function apListeHinzu(name, text, cid, genau) {   // cid: Kennung von der App, damit ein zweimal gesendeter Eintrag nicht doppelt landet; genau: nicht an Komma/„und“ teilen (Sicherung)
  var teile = genau ? [String(text).trim()].filter(Boolean) : String(text).replace(/^(noch\s+)/i, '').replace(/(\d),(?=\d)/g, '$1\u0001').split(/\s*,\s*|\s+und\s+/i)   // „3,50 €“ bleibt ganz
    .map(function (x) { return x.replace(/\u0001/g, ',').trim().replace(/^[-•]\s*/, ''); }).filter(Boolean)
    .map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); });
  if (!teile.length) return { typ: 'text', text: 'Was soll ich draufschreiben?' };
  var ids = [];
  apListeAendern(name, function (l) {
    if (cid && l.some(function (x) { return x.cid === cid; })) return;   // schon angekommen
    teile.forEach(function (x) { var id = Utilities.getUuid().slice(0, 8); ids.push(id); l.push({ id: id, text: x.slice(0, 300), erledigt: false, zeit: Date.now(), cid: cid ? String(cid).slice(0, 60) : undefined }); });
  });
  var was = teile.length === 1 ? '„' + teile[0] + '“ ist' : teile.length + ' Sachen sind';
  var r = apListeAntwort(name, was + (AP_LISTEN[name] ? ' auf der ' + AP_LISTEN[name] : ' auf „' + apListeTitel(name) + '“') + '. ' + (name === 'einkauf' ? '🛒' : '✅'));
  r.neueIds = ids;   // nur für „rückgängig“, apMerkeLetzten_ nimmt es wieder heraus
  return r;
}
function apRegelAus_(x) {
  var art = { tag: 'addDailyRule', woche: 'addWeeklyRule', monat: 'addMonthlyRule', jahr: 'addYearlyRule' }[String(x.art)];
  if (!art) return null;
  var r = CalendarApp.newRecurrence()[art](), w = CalendarApp.Weekday, WT = [w.SUNDAY, w.MONDAY, w.TUESDAY, w.WEDNESDAY, w.THURSDAY, w.FRIDAY, w.SATURDAY];
  var tage = Array.isArray(x.tage) ? x.tage.filter(function (t, i, a) { return WT[t] !== undefined && a.indexOf(t) === i; }) : [];
  if (x.art === 'woche' && tage.length) r = r.onlyOnWeekdays(tage.map(function (t) { return WT[t]; }));
  if (x.art === 'monat' && x.monatstag >= 1 && x.monatstag <= 31) r = r.onlyOnMonthDay(Math.floor(x.monatstag));
  if (x.alle > 1 && x.alle <= 99) r = r.interval(Math.floor(x.alle));
  var bis = x.bis ? new Date(x.bis) : null;
  if (bis && !isNaN(bis)) r = r.until(bis);
  return r;
}
function apTerminNeu(d) {
  var titel = String(d.titel || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!titel) return { typ: 'text', text: 'Wie soll der Termin heißen?' };
  var start = new Date(d.start);
  if (isNaN(start)) return { typ: 'text', text: 'Die Zeit verstehe ich nicht.' };
  var ganz = !!d.ganz;
  if (ganz) start = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  var dauer = Math.max(5, Math.min(14 * 1440, parseInt(d.dauer, 10) || AP_DAUER_MIN));
  var ende = new Date(start.getTime() + dauer * 60000);
  var vorher = Array.isArray(d.vorher) && d.vorher.length ? d.vorher : null;
  var kal = apKal(), regel = null, beschrW = '';
  if (d.wieder === 'tag') { regel = CalendarApp.newRecurrence().addDailyRule(); beschrW = 'jeden Tag'; }
  else if (d.wieder === 'woche') { regel = CalendarApp.newRecurrence().addWeeklyRule(); beschrW = 'jede Woche'; }
  else if (d.wieder === 'monat') { regel = CalendarApp.newRecurrence().addMonthlyRule(); beschrW = 'jeden Monat'; }
  else if (d.wieder === 'jahr') { regel = CalendarApp.newRecurrence().addYearlyRule(); beschrW = 'jedes Jahr'; }
  else if (d.regel && typeof d.regel === 'object') { regel = apRegelAus_(d.regel); if (!regel) return { typ: 'text', text: 'Diese Wiederholung kenne ich nicht.', fehler: true }; beschrW = 'wiederholt sich'; }
  var beschr = AP_MARKE + (beschrW ? ' (' + beschrW + ')' : '') + ': Formular in der App';
  var wann = ganz ? apTagText(start) + ' · ganztägig' : apWannText(start);
  if (regel) {
    var serie = ganz ? kal.createAllDayEventSeries(titel, start, regel, { description: beschr })
                     : kal.createEventSeries(titel, start, ende, regel, { description: beschr });
    var h = ganz ? 'Ganztägig, ohne extra Erinnerung.' : apErinnerungen(serie, start, vorher, false);
    return { typ: 'eingetragen', serie: true, titel: titel, wann: '🔁 ' + beschrW + ' · ab ' + wann, hinweis: h, id: serie.getId(), start: start.toISOString() };
  }
  if (ganz) {
    var tage = Math.max(1, Math.round(dauer / 1440));
    var ev = tage > 1 ? kal.createAllDayEvent(titel, start, new Date(start.getFullYear(), start.getMonth(), start.getDate() + tage), { description: beschr })
                      : kal.createAllDayEvent(titel, start, { description: beschr });
    return { typ: 'eingetragen', titel: titel, wann: wann, hinweis: 'Ganztägig, ohne extra Erinnerung.', id: ev.getId(), start: start.toISOString() };
  }
  var neu = apEintragSchnell(titel, start, ende, beschr, apErinnerungsPlan(start, vorher, false));   // Schnell.gs
  if (!neu) {
    var e2 = kal.createEvent(titel, start, ende, { description: beschr });
    neu = { id: e2.getId(), hinweis: apErinnerungen(e2, start, vorher, false) };
  }
  return { typ: 'eingetragen', titel: titel, wann: wann, hinweis: neu.hinweis, id: neu.id, start: start.toISOString() };
}
function apWetterApp() {
  apTuer_();
  var c = CacheService.getScriptCache(), roh = c.get('ap_wetter');
  if (roh) { try { return JSON.parse(roh); } catch (x) {} }
  var tage = apOrt_() ? apWetter_(3) : [];
  var r = { typ: 'wetter', ort: apOrtName_(), tage: tage };
  if (tage.length) c.put('ap_wetter', JSON.stringify(r), 1800);
  return r;
}
function apApi(d) {
  apTuer_();
  var a = d.aktion;
  if (a === 'termine') {
    var von = new Date(d.von), bis = new Date(d.bis);
    if (isNaN(von) || isNaN(bis) || bis - von > 45 * 86400000 || bis <= von) return { typ: 'text', text: 'Zeitraum ungültig.' };
    return { typ: 'termine', termine: apTermineGemerkt(von, bis) };   // Schnell.gs
  }
  if (a === 'aendern') {
    var ev = apHole(d.id, d.start);
    if (!ev) return { typ: 'text', text: 'Den Termin finde ich nicht mehr.' };
    if (d.titel) ev.setTitle(String(d.titel).slice(0, 200));
    if (d.neuStart) {
      var n = new Date(d.neuStart), dauer = ev.getEndTime() - ev.getStartTime();
      if (isNaN(n)) return { typ: 'text', text: 'Die Zeit verstehe ich nicht.' };
      if (ev.isAllDayEvent()) {   // ganztägig bleibt ganztägig (setTime machte daraus einen 24-Stunden-Termin)
        if (n.getHours() || n.getMinutes()) return { typ: 'text', text: 'Ganztägige Termine verschiebe ich nur um ganze Tage.' };
        var tage = Math.max(1, Math.round(dauer / 86400000));
        ev.setAllDayDates(n, new Date(n.getFullYear(), n.getMonth(), n.getDate() + tage));
      } else ev.setTime(n, new Date(n.getTime() + dauer));
    }
    if (d.dauer && !ev.isAllDayEvent()) ev.setTime(ev.getStartTime(), new Date(ev.getStartTime().getTime() + Math.max(5, Math.min(1440, Number(d.dauer) || 30)) * 60000));
    if (d.vorher) apErinnerungen(ev, ev.getStartTime(), d.vorher, true);
    return { typ: 'geaendert', text: 'Gespeichert! ✨', termin: apEvJson(ev) };
  }
  if (a === 'loeschen') {
    if (d.serie) {
      var s = CalendarApp.getEventSeriesById(String(d.id || ''));
      if (!s) return { typ: 'text', text: 'Den Eintrag finde ich nicht mehr.' };
      if (String(s.getDescription() || '').indexOf(AP_MARKE) !== 0) return { typ: 'text', text: 'Den hat nicht AP angelegt – den lösche ich lieber nicht.' };
      var st = s.getTitle(); s.deleteEventSeries();
      return { typ: 'text', text: 'Okay, „' + st + '“ ist komplett raus – auch alle Wiederholungen.' };
    }
    var e = apHole(d.id, d.start);
    if (!e) return { typ: 'text', text: 'Den Eintrag finde ich nicht mehr.' };
    if (!apVonAP(e)) return { typ: 'text', text: 'Den hat nicht AP angelegt – den lösche ich lieber nicht. Das geht im Kalender.' };
    var t = e.getTitle(); e.deleteEvent();
    return { typ: 'text', text: 'Okay, „' + t + '“ ist wieder raus.' };
  }
  if (a === 'suche') return apSuche(d.q);
  if (a === 'liste') return apListeAntwort(d.name);
  if (a === 'liste_neu') { var rn = apListeHinzu(d.name, d.text, d.cid, d.genau === true); delete rn.neueIds; return rn; }
  if (a === 'termin_neu') return apTerminNeu(d);
  if (a === 'wetter') return apWetterApp();
  if (a === 'ziele') return apZieleLesen();                  // Ziele.gs: Gewohnheiten
  if (a === 'ziele_speichern') return apZieleSpeichern(d.ziele);
  if (a === 'listen') return apListenUebersicht();
  if (a === 'liste_anlegen') return apListeAnlegen(d.titel);
  if (a === 'teilen_an' || a === 'teilen_aus' || a === 'teilen_status')   // Teilen.gs
    return typeof apTeilenApi_ === 'function' ? apTeilenApi_(d) : { typ: 'text', text: 'Zum Teilen fehlt in deinem Google-Projekt die Datei „Teilen“ (siehe „AP aktualisieren“).' };
  if (a === 'liste_loeschen') return apListeEntfernen(d.name);
  if (a === 'liste_umbenennen') return apListeUmbenennen(d.name, d.titel);
  if (a === 'liste_plan') {   // { werte: { id: felder } } für einen ganzen Plan oder { id, felder } für einen Eintrag: gilt ganz oder gar nicht, und zurück geht es mit den alten Werten
    apListeAendern(d.name, function (l) {
      var w = d.werte && typeof d.werte === 'object' ? d.werte : {}; if (d.id) { w = {}; w[d.id] = d.felder; }
      l.forEach(function (x) { if (Object.prototype.hasOwnProperty.call(w, x.id)) apPlanFelder_(x, w[x.id]); });
    });
    return apListeAntwort(d.name);
  }
  if (a === 'liste_ab' || a === 'liste_weg' || a === 'liste_aufraeumen' || a === 'liste_wieder' || a === 'liste_text') {
    apListeAendern(d.name, function (l) {
      for (var i = l.length - 1; i >= 0; i--) {
        var x = l[i];
        if (a === 'liste_aufraeumen') { if (x.erledigt && !x.wieder) l.splice(i, 1); }   // Wiederkehrende bleiben
        else if (x.id !== d.id) continue;
        else if (a === 'liste_weg') l.splice(i, 1);
        else if (a === 'liste_text') { var t = String(d.text || '').trim().slice(0, 300); if (t) x.text = t; }
        else if (a === 'liste_wieder') {
          if (AP_WIEDER[d.wieder]) { x.wieder = d.wieder; if (x.erledigt) x.wiederAb = apWiederAb(d.wieder); }   // schon abgehakt: ab jetzt zählen
          else { delete x.wieder; delete x.wiederAb; }
        }
        else {
          x.erledigt = typeof d.erledigt === 'boolean' ? d.erledigt : !x.erledigt;   // App schickt den Wunsch-Zustand mit (doppelt gesendet bleibt richtig)
          if (x.erledigt) x.erledigtAm = Date.now(); else delete x.erledigtAm;   // für die Wochen-Übersicht in der App
          if (x.erledigt && x.wieder) x.wiederAb = apWiederAb(x.wieder); else delete x.wiederAb;
        }
      }
    });
    return apListeAntwort(d.name);
  }
  return null;
}
function apSprich(r) {
  if (!r) return '';
  var w = function (x) { return String(x || '').split(' · ').join(' ').replace('🔁 ', ''); };
  if (r.typ === 'eingetragen') return 'Erledigt: ' + r.titel.replace('🎂 ', '') + ', ' + w(r.wann) + '.';
  if (r.typ === 'geaendert') return r.text.replace(/[^\wäöüÄÖÜß!.,: ]/g, '').trim() + ' ' + r.termin.titel + ', ' + w(r.termin.wann) + '.';
  if (r.typ === 'liste') return (r.eintraege.length ? r.eintraege.slice(0, 5).map(function (e) { return w(e.wann) + ': ' + e.titel; }).join('. ') : 'Nichts gefunden') + '.';
  if (r.typ === 'listen') return String(r.text || '').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim() || r.listen.map(function (x) { return x.titel; }).join(', ') + '.';
  if (r.typ === 'liste2') {
    var o = r.eintraege.filter(function (x) { return !x.erledigt; }).map(function (x) { return x.text; });
    return r.titel.replace(/[^\wäöüÄÖÜß!.,:„“ -]/g, '').trim() + (o.length ? ' ' + o.join(', ') + '.' : '');
  }
  return String(r.text || '').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();
}
var AP_PLAUDERN = [
  { art: 'wasgeht', muster: /^(na\s+)?(was\s+geht|wie\s+geht'?s|wie\s+geht\s+es\s+dir|wie\s+l(ä|ae)uft'?s|alles\s+(gut|klar|fit)|na\s+du|und\s+selbst|wie\s+ist\s+die\s+lage)/i,
    antworten: [
      'Bei mir läuft alles rund! 😊 {heute}',
      'Alles bestens, danke der Nachfrage! 🌙 {heute}',
      'Ich bin hellwach und bereit. ✨ {heute}',
      'Läuft! 👀 {heute}',
      'Mir geht’s super – und dir hoffentlich auch! {heute}',
      'Alles ruhig hier. 😌 {heute}'
    ] },
  { art: 'gruss', muster: /^(hi|hallo|hey|hoi|moin|servus|huhu|yo|na|guten\s+(morgen|tag|abend)|grüß\s+dich|gruess\s+dich)\b/i,
    antworten: [
      '{tageszeit} Schön, von dir zu hören! {heute}',
      '{tageszeit} Was darf ich mir für dich merken? {heute}',
      '{tageszeit} Ich bin da. 🌙 {heute}',
      'Hey! 👋 {heute}',
      '{tageszeit} Na, woran soll ich denken? {heute}'
    ] },
  { art: 'danke', muster: /^(danke|dankeschön|dankesch(ö|oe)n|vielen\s+dank|merci|thx|thanks|ty)\b/i,
    antworten: [
      'Gern geschehen! 💛',
      'Immer wieder gern! 😊',
      'Dafür bin ich da! 🌙',
      'Kein Ding! 👍',
      'Jederzeit! ✨'
    ] },
  { art: 'lob', muster: /^(super|cool|toll|mega|krass|geil|nice|top|perfekt|stark|wow|klasse|genial|sehr\s+gut|gut\s+gemacht|du\s+bist\s+(toll|super|der\s+beste|die\s+beste))\b/i,
    antworten: [
      'Danke! Das freut mich richtig. 😊',
      'Hehe, gern! 🌟',
      'Wir sind ein gutes Team! 🤝',
      'Oh, danke! 💛',
      'Freut mich, dass es klappt! ✨'
    ] },
  { art: 'nacht', muster: /^(gute\s+nacht|gn8|nacht|schlaf\s+gut|ich\s+geh\s+(jetzt\s+)?schlafen|bis\s+morgen)\b/i,
    antworten: [
      'Gute Nacht! Schlaf gut. 🌙 {morgen}',
      'Träum was Schönes! ✨ {morgen}',
      'Schlaf gut, bis morgen! 🦉 {morgen}',
      'Gute Nacht! 😴 {morgen}'
    ] },
  { art: 'tschuess', muster: /^(tsch(ü|ue)ss|ciao|bye|bis\s+(dann|sp(ä|ae)ter|bald)|man\s+sieht\s+sich|servus\s+bis)\b/i,
    antworten: [
      'Bis bald! 👋',
      'Ciao! Ich bin da, wenn du mich brauchst. 🌙',
      'Mach’s gut! 😊',
      'Bis später! ✨'
    ] },
  { art: 'lachen', muster: /^(haha+|hehe+|hihi+|lol|xd|😂|🤣|😄|😅)/i,
    antworten: ['😄', 'Hehe! 😊', 'Freut mich, dass du lachst! 😄', '😂'] },
  { art: 'hilfe', muster: /^(hilfe|help|wer\s+bist\s+du|was\s+kannst\s+du|was\s+machst\s+du|wie\s+geht\s+das|wie\s+funktionierst\s+du)\b/i,
    antworten: [
      'Ich bin AP, dein Assistent! 🌙\n\nSchreib mir einfach, woran ich denken soll:\n• „Morgen 9 Uhr Zahnarzt“\n• „Erinner mich in 20 Minuten an Wäsche“\n• „Freitag 15:30 Friseur“\n• „Was steht an?“\n\nIch trag es in deinen Kalender ein und dein iPhone erinnert dich.'
    ] },
  { art: 'ok', muster: /^(ok|okay|oki|alles\s+klar|passt|gut|jo|ja|jap|yes|alright|verstanden)\b/i,
    antworten: ['👍', 'Alles klar! 😊', 'Passt! ✨', 'Super! 🌙'] }
];
function apPlaudern(text, jetzt) {
  var t = String(text || '').trim().replace(/[!?.,…]+$/g, '').trim();
  if (!t || /\d/.test(t) || t.split(/\s+/).length > 6) return null;
  for (var i = 0; i < AP_PLAUDERN.length; i++) {
    var p = AP_PLAUDERN[i], m = t.match(p.muster);
    if (!m) continue;
    var rest = t.slice(m[0].length).replace(/^[\s,!?.]+/, '');
    if (rest && !AP_FUELLWORT.test(rest)) {
      var weiter = apPlaudern(rest, jetzt);            // z. B. "hey, was geht" → Antwort auf "was geht"
      if (weiter) return weiter;
      return null;                                     // "Gut essen gehen" o. ä. → kein Plaudern
    }
    return apFuellen(apZufall(p.art, p.antworten), jetzt || new Date());
  }
  return null;
}
var AP_FUELLWORT = /^((ap|du|dir|denn|so|mal|bro|digga|alter|man|leute|bei\s+dir|und\s+selbst|sehr|viel(en)?|dank|schön|nochmal|mein\s+freund|kumpel|[\u2600-\u27BF]|\uD83C[\uDF00-\uDFFF]|\uD83D[\uDC00-\uDEFF]|\uD83E[\uDD00-\uDFFF])[\s,!?.]*)+$/i;
function apOhneGruss(text) {
  return String(text || '').replace(/^\s*((hi|hallo|hey|moin|servus|huhu|yo|ok|okay|oki|ja|jo|also|und|bitte|ap)(?=[\s,!.]|$)[\s,!.]*)+/i, '');   // "AP-Test" bleibt
}
function apZufall(art, liste) {
  if (liste.length === 1) return liste[0];
  var cache = CacheService.getScriptCache(), schluessel = 'ap_letzte_' + art;
  var letzte = Number(cache.get(schluessel));
  var i;
  do { i = Math.floor(Math.random() * liste.length); } while (i === letzte);
  cache.put(schluessel, String(i), 21600);
  return liste[i];
}
function apFuellen(satz, jetzt) {
  return satz
    .replace('{tageszeit}', apTageszeitGruss(jetzt))
    .replace('{heute}', function () { return apHeuteText(jetzt); })
    .replace('{morgen}', function () { return apMorgenText(jetzt); })
    .replace(/\s+$/, '');
}
function apTageszeitGruss(jetzt) {
  var h = jetzt.getHours();
  if (h >= 5 && h < 11) return 'Guten Morgen! ☀️';
  if (h >= 11 && h < 17) return 'Hallo! 👋';
  if (h >= 17 && h < 22) return 'Guten Abend! 🌙';
  return 'Hey, Nachteule! 🦉';
}
function apHeuteText(jetzt) {
  var ende = new Date(jetzt); ende.setHours(23, 59, 59, 999);
  var evs = apKal().getEvents(jetzt, ende).filter(function (ev) { return !ev.isAllDayEvent(); });
  if (!evs.length) {
    var frei = ['Heute steht nichts mehr an – freie Bahn! 🌿', 'Dein Kalender ist für heute leer. Genieß es! ☕', 'Heute ist nichts mehr eingetragen. 😌'];
    return frei[Math.floor(Math.random() * frei.length)];
  }
  var n = evs[0], zeit = Utilities.formatDate(n.getStartTime(), Session.getScriptTimeZone(), 'HH:mm');
  var satz = 'Als Nächstes: „' + n.getTitle() + '“ um ' + zeit + ' Uhr.';
  if (evs.length > 1) satz += ' Danach noch ' + (evs.length - 1) + (evs.length === 2 ? ' Termin.' : ' Termine.');
  return satz;
}
function apMorgenText(jetzt) {
  var a = new Date(jetzt); a.setDate(a.getDate() + 1); a.setHours(0, 0, 0, 0);
  var b = new Date(a); b.setHours(23, 59, 59, 999);
  var evs = apKal().getEvents(a, b).filter(function (ev) { return !ev.isAllDayEvent(); });
  if (!evs.length) return 'Morgen ist noch nichts eingetragen.';
  var zeit = Utilities.formatDate(evs[0].getStartTime(), Session.getScriptTimeZone(), 'HH:mm');
  return 'Morgen geht’s um ' + zeit + ' Uhr los mit „' + evs[0].getTitle() + '“.';
}
var AP_CACHE_SEK = 60;   // so lange merkt sich AP ein Ergebnis (Änderungen über AP leeren ihn sofort)
function apSchnellDa_() {
  try { return typeof Calendar !== 'undefined' && !!Calendar.Events; } catch (x) { return false; }
}
function apStandardErinnerungen_() {
  var c = CacheService.getScriptCache(), roh = c.get('ap_std_erinn');
  if (roh) return JSON.parse(roh);
  var m = [];
  try {
    var k = Calendar.CalendarList.get('primary');
    m = (k.defaultReminders || []).filter(function (r) { return r.method === 'popup'; }).map(function (r) { return r.minutes; });
  } catch (x) {}
  c.put('ap_std_erinn', JSON.stringify(m), 21600);
  return m;
}
function apItemJson_(it, tz, std) {
  var ganz = !!(it.start && it.start.date);
  var start = ganz ? Utilities.parseDate(it.start.date, tz, 'yyyy-MM-dd') : new Date(it.start.dateTime);
  var ende = ganz ? Utilities.parseDate(it.end.date, tz, 'yyyy-MM-dd') : new Date(it.end.dateTime);
  var rem = it.reminders || {};
  var vorher = rem.useDefault ? std()
    : (rem.overrides || []).filter(function (r) { return r.method === 'popup'; }).map(function (r) { return r.minutes; });
  return {
    id: it.iCalUID || it.id, titel: it.summary || '',
    start: start.toISOString(), ende: ende.toISOString(),
    ganz: ganz, serie: !!it.recurringEventId,
    vonAP: String(it.description || '').indexOf(AP_MARKE) === 0, vorher: vorher,
    wann: ganz ? apTagText(start) + ' · ganztägig' : apWannText(start)
  };
}
function apTermineLesen(von, bis, q) {
  apTuer_();   // Code.gs
  if (apSchnellDa_()) {
    try {
      var tz = Session.getScriptTimeZone(), items = [], seite = null, std = null;
      var stdLaden = function () { if (!std) std = apStandardErinnerungen_(); return std; };
      do {
        var opt = {
          timeMin: von.toISOString(), timeMax: bis.toISOString(), singleEvents: true, orderBy: 'startTime',
          maxResults: 2500, fields: 'nextPageToken,items(id,iCalUID,summary,description,start,end,recurringEventId,reminders,status)'
        };
        if (q) opt.q = q;
        if (seite) opt.pageToken = seite;
        var r = apMitWiederholung(function () { return Calendar.Events.list('primary', opt); });   // Robust.gs
        items = items.concat(r.items || []);
        seite = r.nextPageToken;
      } while (seite && items.length < 5000);
      return items.filter(function (it) { return it.status !== 'cancelled' && it.start; })
        .map(function (it) { return apItemJson_(it, tz, stdLaden); });
    } catch (x) {
      console.warn('Schneller Kalender-Weg ging nicht, nehme CalendarApp: ' + x);
    }
  }
  var evs = q ? apKal().getEvents(von, bis, { search: q }) : apKal().getEvents(von, bis);
  return evs.map(apEvJson);
}
function apEintragSchnell(titel, start, ende, beschr, plan, ganz) {
  apTuer_();
  if (!apSchnellDa_()) return null;
  try {
    var tz = Session.getScriptTimeZone();
    var tag = function (d) { return Utilities.formatDate(d, tz, 'yyyy-MM-dd'); };
    var it = apMitWiederholung(function () { return Calendar.Events.insert({
      summary: titel, description: beschr,
      start: ganz ? { date: tag(start) } : { dateTime: start.toISOString() },
      end: ganz ? { date: tag(ende) } : { dateTime: ende.toISOString() },
      reminders: { useDefault: false, overrides: plan.minuten.map(function (m) { return { method: 'popup', minutes: m }; }) }
    }, 'primary', { fields: 'id,iCalUID' }); }, true);   // nur bei Limit wiederholen, sonst evtl. doppelt
    return { id: it.iCalUID || it.id, hinweis: plan.text };
  } catch (x) {
    if (apVoruebergehend_(x)) throw x;   // Robust.gs → klare Meldung, du kannst es nochmal schicken
    console.warn('Schnelles Eintragen ging nicht, nehme CalendarApp: ' + x);
    return null;
  }
}
function apStand_() { return CacheService.getScriptCache().get('ap_stand') || '0'; }
function apStandNeu() { try { CacheService.getScriptCache().put('ap_stand', String(Date.now()), 21600); } catch (x) {} }
function apTermineGemerkt(von, bis) {
  apTuer_();   // auch der Zwischenspeicher enthält Termine
  var c = CacheService.getScriptCache();
  var schl = 'ap_t_' + apStand_() + '_' + von.getTime() + '_' + bis.getTime();
  try { var roh = c.get(schl); if (roh) return JSON.parse(roh); } catch (x) {}
  var t = apTermineLesen(von, bis);
  try { var s = JSON.stringify(t); if (s.length < 90000) c.put(schl, s, AP_CACHE_SEK); } catch (x) {}
  return t;
}
function apStart(d) {
  apTuer_();
  var von = new Date(d.von), bis = new Date(d.bis);
  var r = { typ: 'start', v: AP_VERSION, name: apName_(), listen: { einkauf: apListeAktuell('einkauf'), todo: apListeAktuell('todo') } };
  if (!isNaN(von) && !isNaN(bis) && bis > von && bis - von <= 45 * 86400000) r.termine = apTermineGemerkt(von, bis);
  return r;
}
var AP_ZIELE_MAX = 12;          // so viele Gewohnheiten höchstens
var AP_ZIELE_TAGE = 120;        // so weit zurück merkt sich AP die Häkchen
var AP_FOKUS_ZEICHEN = '🎯';
function apZieleRoh_() {
  try { var r = JSON.parse(PropertiesService.getScriptProperties().getProperty('AP_ZIELE') || 'null'); if (r && Array.isArray(r.ziele)) return r; } catch (x) {}
  return { stand: 0, ziele: [] };
}
function apZielSauber_(z) {
  if (!z || typeof z !== 'object' || !/^g_[a-z0-9]{4,16}$/i.test(String(z.id || ''))) return null;
  var geaendert = Math.min(Number(z.geaendert) || 0, Date.now() + 60000);
  if (z.weg) return { id: z.id, weg: true, geaendert: geaendert };
  var name = String(z.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!name) return null;
  var tage = (Array.isArray(z.tage) ? z.tage : []).map(Number).filter(function (t, i, a) { return t >= 0 && t <= 6 && t % 1 === 0 && a.indexOf(t) === i; }).sort();
  if (tage.length === 7) tage = [];
  var grenze = apZielTag_(new Date(Date.now() - AP_ZIELE_TAGE * 86400000));
  var erledigt = (Array.isArray(z.erledigt) ? z.erledigt : []).map(String)
    .filter(function (d, i, a) { return /^\d{4}-\d\d-\d\d$/.test(d) && d >= grenze && a.indexOf(d) === i; }).sort();
  return { id: z.id, name: name, icon: String(z.icon || '').slice(0, 8), tage: tage, erledigt: erledigt, am: Math.max(0, Number(z.am) || 0), geaendert: geaendert };
}
function apZielTag_(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function apZieleLesen() {
  apTuer_();
  var r = apZieleRoh_();
  return { typ: 'ziele', stand: r.stand, ziele: r.ziele.filter(function (z) { return !z.weg; }) };
}
function apZieleSpeichern(liste) {
  apTuer_();
  if (!Array.isArray(liste)) return { typ: 'text', text: 'Das verstehe ich nicht.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var alt = apZieleRoh_(), nachId = {};
    alt.ziele.forEach(function (z) { nachId[z.id] = z; });
    liste.slice(0, 40).forEach(function (roh) {
      var z = apZielSauber_(roh);
      if (z && (!nachId[z.id] || z.geaendert >= (nachId[z.id].geaendert || 0))) nachId[z.id] = z;
    });
    var monat = Date.now() - 30 * 86400000;
    var ziele = Object.keys(nachId).map(function (k) { return nachId[k]; })
      .filter(function (z) { return !z.weg || z.geaendert > monat; });
    var aktiv = ziele.filter(function (z) { return !z.weg; });
    if (aktiv.length > AP_ZIELE_MAX) return { typ: 'text', text: 'Mehr als ' + AP_ZIELE_MAX + ' Gewohnheiten gehen nicht.', fehler: true };
    var neu = { stand: Date.now(), ziele: ziele };
    for (var tage = AP_ZIELE_TAGE; apBytes_(JSON.stringify(neu)) > 8800 && tage > 14; tage -= 14) {
      var g = apZielTag_(new Date(Date.now() - tage * 86400000));
      neu.ziele.forEach(function (z) { if (z.erledigt) z.erledigt = z.erledigt.filter(function (d) { return d >= g; }); });
    }
    PropertiesService.getScriptProperties().setProperty('AP_ZIELE', JSON.stringify(neu));
    return { typ: 'ziele', stand: neu.stand, ziele: aktiv };
  } finally { lock.releaseLock(); }
}
function apZielFaellig_(z, d) { return !z.tage || !z.tage.length || z.tage.indexOf(d.getDay()) >= 0; }
function apZielSerie_(z, bis) {
  var n = 0, d = new Date(bis.getFullYear(), bis.getMonth(), bis.getDate());
  if (z.erledigt.indexOf(apZielTag_(d)) < 0) d.setDate(d.getDate() - 1);
  for (var i = 0; i < AP_ZIELE_TAGE; i++, d.setDate(d.getDate() - 1)) {
    if (!apZielFaellig_(z, d)) continue;
    if (z.erledigt.indexOf(apZielTag_(d)) < 0) break;
    n++;
  }
  return n;
}
function apWochenRueckblick_(jetzt) {
  var bis = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 1), von = new Date(bis.getTime() - 7 * 86400000);
  var r = { fokusMin: 0, fokusBloecke: 0, termine: 0, abgehakt: 0, ziele: [] };
  apKal().getEvents(von, bis).forEach(function (e) {
    if (e.getStartTime() >= jetzt) return;
    if (String(e.getTitle()).indexOf(AP_FOKUS_ZEICHEN) === 0) { r.fokusBloecke++; r.fokusMin += Math.round((e.getEndTime() - e.getStartTime()) / 60000); }
    else if (!e.isAllDayEvent()) r.termine++;
  });
  Object.keys(AP_LISTEN).concat(apEigeneListen().map(function (l) { return l.name; })).forEach(function (n) {
    apListeLesen(n).forEach(function (x) { if (x.erledigtAm && x.erledigtAm >= von.getTime()) r.abgehakt++; });
  });
  apZieleRoh_().ziele.filter(function (z) { return !z.weg; }).forEach(function (z) {
    var soll = 0, ist = 0;
    for (var d = new Date(von); d < bis; d.setDate(d.getDate() + 1)) {
      if (!apZielFaellig_(z, d)) continue;
      soll++; if (z.erledigt.indexOf(apZielTag_(d)) >= 0) ist++;
    }
    r.ziele.push({ name: z.name, icon: z.icon, soll: soll, ist: ist, serie: apZielSerie_(z, jetzt) });
  });
  return r.fokusMin || r.termine || r.abgehakt || r.ziele.length ? r : null;
}
function apRueckblickHtml_(r) {
  var stunden = function (m) { return m >= 60 ? (Math.round(m / 6) / 10).toString().replace('.', ',') + ' Std' : m + ' Min'; };
  var kachel = function (zahl, text) {
    return '<td style="width:33%;padding:4px"><div style="background:#f5f7fc;border:1px solid #e3e8f4;border-radius:14px;padding:12px 6px;text-align:center">' +
      '<div style="font-size:22px;font-weight:800;color:#2f5bd3">' + zahl + '</div><div style="font-size:12px;color:#7b86a8;font-weight:600">' + text + '</div></div></td>';
  };
  var html = '<div style="margin-top:22px;font-size:17px;font-weight:700;color:#0d1636">Deine Woche im Rückblick ✨</div>' +
    '<table role="presentation" style="width:100%;border-collapse:collapse;margin-top:8px"><tr>' +
    kachel(r.termine, r.termine === 1 ? 'Termin' : 'Termine') +
    kachel(r.abgehakt + ' ✓', 'abgehakt') +
    kachel(r.fokusMin ? stunden(r.fokusMin) : '–', 'Fokus-Zeit') + '</tr></table>';
  r.ziele.forEach(function (z) {
    var voll = z.soll && z.ist >= z.soll, breite = z.soll ? Math.round(z.ist / z.soll * 100) : 0;
    html += '<div style="margin-top:10px;font-size:15px;color:#0d1636">' + morgenEsc_((z.icon ? z.icon + ' ' : '') + z.name) +
      '<span style="float:right;color:#7b86a8;font-size:13px">' + z.ist + '/' + z.soll + (z.serie >= 2 ? ' · 🔥 ' + z.serie : '') + (voll ? ' · 🏆' : '') + '</span></div>' +
      '<div style="height:8px;border-radius:6px;background:#e3e8f4;margin-top:5px;overflow:hidden"><div style="height:8px;width:' + breite + '%;background:' + (voll ? '#3ecf8e' : '#2f5bd3') + ';border-radius:6px"></div></div>';
  });
  return html;
}
function apRueckblickText_(r) {
  var z = ['Deine Woche im Rückblick:', '  ' + r.termine + ' Termine · ' + r.abgehakt + ' abgehakt' + (r.fokusMin ? ' · ' + r.fokusMin + ' Min Fokus' : '')];
  r.ziele.forEach(function (x) { z.push('  ' + (x.icon ? x.icon + ' ' : '') + x.name + ': ' + x.ist + '/' + x.soll + (x.serie >= 2 ? ' (🔥 ' + x.serie + ' am Stück)' : '')); });
  z.push('');
  return z;
}
var AP_DAUER_MIN = 30;   // Länge eines Eintrags im Kalender
var AP_VORHER_MIN = 30;  // Bei Terminen zusätzlich so viele Minuten vorher erinnern
var AP_MARKE = 'Von AP eingetragen';
var AP_NUR_LESEN = ['termine', 'liste', 'listen', 'suche', 'wetter', 'ziele'];   // Aktionen, die nichts ändern
function apSchluesselOk(k) {
  var richtig = PropertiesService.getScriptProperties().getProperty('AP_SCHLUESSEL');
  return !!richtig && richtig.length >= 24 && apGleich_(String(k || ''), richtig);
}
function apGleich_(a, b) {
  if (a.length !== b.length) return false;
  var x = 0;
  for (var i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
var AP_FEHL_SPERRE = 20;   // ab so vielen falschen Codes pro Stunde: Sperre
var AP_FEHL_ALARM = 10;    // ab so vielen: Warn-Mail an dich (höchstens alle 6 Stunden)
function apFehlversuch_(k) {
  k = String(k || '');
  if (!k) return 'leer';   // ohne Code (z. B. Link ohne #k) zählt nicht
  var alt = PropertiesService.getScriptProperties().getProperty('AP_SCHLUESSEL_ALT');
  if (alt && apGleich_(k, alt)) return 'alt';   // dein altes Gerät nach einem Code-Wechsel – kein Angriff
  var c = CacheService.getScriptCache(), n = Number(c.get('ap_fehl') || 0) + 1;
  c.put('ap_fehl', String(n), 3600);
  if (n >= AP_FEHL_ALARM && !c.get('ap_fehl_mail')) {
    c.put('ap_fehl_mail', '1', 21600);
    try { apAlarmMail_(n); } catch (x) { console.log('Warn-Mail ging nicht: ' + x); }
  }
  return n >= AP_FEHL_SPERRE ? 'gesperrt' : 'falsch';
}
function apAlarmMail_(n) {
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: 'AP: Viele falsche Zugangsversuche', name: 'AP',
    body: 'Hallo,\n\nan dein AP kamen in der letzten Stunde ' + n + ' Anfragen mit falschem Geheimcode.' +
      ' Deine Termine und Listen sind dabei sicher geblieben – ohne richtigen Code kommt niemand rein.\n\n' +
      'Falls du deinen Link mit Code mal weitergegeben hast oder ein Handy verloren ging: In der AP-App unter' +
      ' Farben → Sicherheit → „Geheimcode wechseln“. Danach gilt nur noch der neue Link aus der Mail.\n\n' +
      'Wenn du gerade selbst etwas ausprobiert hast, kannst du diese Mail ignorieren.' });
}
function apCodeWechseln_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var p = PropertiesService.getScriptProperties(), alt = p.getProperty('AP_SCHLUESSEL');
    if (!alt) throw new Error('AP ist noch nicht eingerichtet.');
    var k = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    p.setProperties({ AP_SCHLUESSEL: k, AP_SCHLUESSEL_ALT: alt });
    p.deleteProperty('AP_PUSH_ABOS');   // Mitteilungen: verlorene Geräte bekommen ab jetzt nichts mehr (Push.gs)
    p.deleteProperty('AP_SIRI');        // ein verlorenes Handy soll auch über Siri nichts mehr eintragen (Siri.gs)
    var links = apLinks_(k), mailOk = true;
    try { apLinksMail_(links, true); } catch (x) { mailOk = false; console.log('Links-Mail ging nicht: ' + x); }
    return { k: k, links: links, mailOk: mailOk };
  } finally {
    lock.releaseLock();
  }
}
function apBesitzer_() {
  try {
    var ich = Session.getActiveUser && Session.getActiveUser().getEmail();
    return !!ich && ich === Session.getEffectiveUser().getEmail();
  } catch (x) { return false; }
}
function neuerCode() {
  if (!apBesitzer_()) throw new Error('Nur im Editor des Besitzers.');
  var r = apCodeWechseln_();
  console.log('✅ Neuer Geheimcode ist aktiv. Der alte Link geht nicht mehr.\nAP öffnen:\n' + r.links.app + '\nSiri-Link:\n' + r.links.siri);
}
var AP_TUER = false;
function apMitTuer_(fn) {
  var vorher = AP_TUER;
  AP_TUER = true;
  try { return fn(); } finally { AP_TUER = vorher; }
}
function apTuer_() {
  if (!AP_TUER) throw new Error('AP: Zugriff nur mit Geheimcode.');
}
function apDateienFehlen_() {
  var fehlt = [];
  if (typeof apMitWiederholung !== 'function' || typeof apFehlerText !== 'function' || typeof AP_VERSION === 'undefined') fehlt.push('Robust');
  if (typeof apStart !== 'function' || typeof apTermineLesen !== 'function') fehlt.push('Schnell');
  if (typeof apTerminNeu !== 'function' || typeof apListeAktuell !== 'function') fehlt.push('Funktionen');
  if (typeof apNormalisieren !== 'function' || typeof apWannKurz !== 'function') fehlt.push('Parser');
  if (typeof apPlaudern !== 'function' || typeof apOhneGruss !== 'function') fehlt.push('Plaudern');
  if (typeof apName_ !== 'function' || typeof apEinrichten !== 'function') fehlt.push('Einrichten');
  if (typeof apWetter_ !== 'function' || typeof apMorgenMail !== 'function') fehlt.push('Mails');
  if (typeof apZieleLesen !== 'function' || typeof apWochenRueckblick_ !== 'function') fehlt.push('Ziele');
  return fehlt;
}
function apUnvollstaendigText_(fehlt) {
  var mehr = fehlt.length > 1;
  return 'Dein AP-Update ist noch nicht ganz fertig: In deinem Google-Projekt ' + (mehr ? 'fehlen die Dateien' : 'fehlt die Datei') +
    ' „' + fehlt.join('“, „') + '“ (oder ' + (mehr ? 'sie sind' : 'sie ist') + ' noch alt). Kopier sie aus der AP-Vorlage' +
    ' und stell eine neue Version bereit (Anleitung: „AP aktualisieren“). 🛠️';
}
function doPost(e) {
  var d = {};
  try { d = JSON.parse(e.postData.contents); } catch (x) {}
  if (!d || typeof d !== 'object') d = {};   // z. B. "null" als Inhalt
  var ausUrl = !d.k && !!(e && e.parameter && e.parameter.k);
  if (ausUrl) d.k = e.parameter.k;   // alter Siri-Link: ?k=…
  var siriDa = typeof apSiri_ === 'function';   // Siri.gs
  var r;
  try {
    if (typeof d.aktion === 'string' && d.aktion.indexOf('geteilt_') === 0 && !d.k)   // Freund mit Teilen-Link: nur diese eine Liste (Teilen.gs)
      r = typeof apGeteilt_ === 'function' ? apGeteilt_(d) : { typ: 'text', text: 'Diese Liste ist nicht (mehr) geteilt.', weg: true };
    else if (siriDa && apSiriCodeOk_(d.k)) r = apSiri_(d, ausUrl);   // Siri-Code: nur Neues eintragen
    else if (!apSchluesselOk(d.k)) {
      var grund = apFehlversuch_(d.k);   // zählt mit, sperrt ab vielen Versuchen, schickt dir dann eine Warnung
      r = d.aktion === 'pruefen' ? { ok: false } : { typ: 'text', text: 'Kein Zugriff.' };
      if (grund === 'alt') r.codeAlt = true;   // App sagt dann: Code wurde gewechselt, neuer Link ist in deiner Mail
      if (grund === 'gesperrt') r.gesperrt = true;
    }
    else if (ausUrl && siriDa && !apSiriAltOk_()) r = { typ: 'text', text: 'Dieser alte Siri-Link ist abgeschaltet. Nimm den neuen Kurzbefehl aus den AP-Einstellungen.' };
    else r = apMitTuer_(function () { return apAntwort_(d); });   // Code stimmt: Tür auf
    if (r && r.typ) r.sprich = apSprich(r);                                  // für Siri
  } catch (x) {
    console.error('AP-Fehler bei „' + d.aktion + '“: ' + (x && x.stack || x));
    var t = typeof apFehlerText === 'function' ? apFehlerText(x) : 'Da ist bei mir etwas schiefgelaufen. 😕 Versuch es bitte nochmal.';   // Robust.gs
    r = { typ: 'text', text: t, fehler: true, sprich: t.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim() };
    if (apVoruebergehend_(x) || /lock|zeitüberschreitung|quota|too many/i.test(String(x && x.message || x))) r.nochmal = true;   // App darf es gleich nochmal versuchen
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}
function apAntwort_(d) {
  var fehlt = apDateienFehlen_();
  if (d.aktion === 'pruefen') return { ok: true, name: typeof apName_ === 'function' ? apName_() : '', v: fehlt.length ? 0 : AP_VERSION };
  if (fehlt.length) return { typ: 'text', text: apUnvollstaendigText_(fehlt) };   // App zeigt dazu den Update-Hinweis
  if (d.aktion === 'code_neu') { var w = apCodeWechseln_(); return { ok: true, k: w.k, mailOk: w.mailOk }; }   // nicht doppelt-geschützt: Wiederholung käme mit altem Code
  if (typeof apSiriVerwalten_ === 'function' && /^siri_/.test(String(d.aktion))) return apSiriVerwalten_(d);   // Siri.gs
  if (d.aktion === 'start') return apMitWiederholung(function () { return apStart(d); });   // Schnell.gs / Robust.gs
  if (typeof apWidget_ === 'function') {   // Widget.gs (Home-Widget)
    if (d.aktion === 'widget') return apMitWiederholung(function () { return apWidget_(); });
    if (d.aktion === 'design') return apDesignSpeichern_(d);   // nur Farben merken: Termin-Zwischenspeicher bleibt gültig
  }
  if (typeof apPush_ === 'function' && /^push_/.test(String(d.aktion))) return apPush_(d);   // Push.gs (Mitteilungen aufs Handy)
  if (AP_NUR_LESEN.indexOf(d.aktion) >= 0) return apMitWiederholung(function () { return apApi(d); });
  if (d.aktion === 'stapel') return apStapel_(d);
  var r = apNurEinmal_(d, function () {   // alles andere ändert etwas
    apStandNeu();   // Zwischenspeicher ungültig (Schnell.gs) …
    var r = d.aktion === 'nachricht' ? apNachricht(d.text, d.k, d.vorher)
      : apApi(d) || { typ: 'text', text: 'Das verstehe ich nicht.' };   // Funktionen.gs
    apStandNeu();   // … und danach nochmal, falls parallel gelesen wurde
    return r;
  });
  return apHeuteDazu_(d, r);
}
function apHeuteDazu_(d, r) {
  try {
    var h = d.heute;
    if (!h || typeof h !== 'object' || !r || r.fehler || r.heute) return r;
    if (!(r.typ === 'eingetragen' || r.typ === 'geaendert' || d.aktion === 'loeschen' || d.aktion === 'aendern' || d.aktion === 'termin_neu')) return r;
    var von = new Date(h.von), bis = new Date(h.bis);
    if (isNaN(von) || isNaN(bis) || bis <= von || bis - von > 3 * 86400000) return r;
    r.heute = apTermineLesen(von, bis);   // Schnell.gs (direkt, ohne Zwischenspeicher: gerade geändert)
  } catch (x) {}   // klappt es nicht, holt die App die Termine selbst
  return r;
}
var AP_STAPEL_MAX = 25;
function apStapel_(d) {
  var liste = Array.isArray(d.auftraege) ? d.auftraege.slice(0, AP_STAPEL_MAX) : [], antworten = [];
  for (var i = 0; i < liste.length; i++) {
    var x = liste[i], a;
    if (!x || typeof x !== 'object' || Array.isArray(x) || !/^liste_/.test(String(x.aktion))) {
      antworten.push({ typ: 'text', text: 'Das verstehe ich nicht.', fehler: true });
      continue;
    }
    x.k = d.k;
    try { a = apAntwort_(x); }
    catch (e) {
      console.error('AP-Fehler im Stapel bei „' + x.aktion + '“: ' + (e && e.stack || e));
      a = { typ: 'text', text: apFehlerText(e), fehler: true };
      if (apVoruebergehend_(e) || /lock|zeitüberschreitung|quota|too many/i.test(String(e && e.message || e))) a.nochmal = true;
    }
    antworten.push(a);
    if (a && a.fehler && (a.nochmal || a.unterwegs)) break;   // Rest später nochmal
  }
  return { typ: 'stapel', antworten: antworten };
}
function apNurEinmal_(d, fn, sekunden) {   // sekunden: wie lange die Antwort gemerkt wird (sonst 6 Stunden)
  var nr = typeof d.auftrag === 'string' && /^[A-Za-z0-9_-]{6,60}$/.test(d.auftrag) ? d.auftrag : '';
  if (!nr) return fn();
  var c = CacheService.getScriptCache(), schl = 'ap_auftrag_' + String(d.aktion).slice(0, 30) + '_' + nr, alt;
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);   // nur kurz: prüfen und als "läuft" markieren, damit zwei gleiche nicht zugleich starten
  try { alt = c.get(schl); if (!alt) c.put(schl, 'laeuft', 120); } finally { lock.releaseLock(); }
  for (var i = 0; alt === 'laeuft' && i < 15; i++) { Utilities.sleep(1000); alt = c.get(schl); }   // der erste Versuch läuft noch
  if (alt === 'laeuft') return { typ: 'text', text: 'Das bearbeite ich gerade noch … ⏳ Schau gleich nochmal nach.', fehler: true };
  if (alt) { try { return JSON.parse(alt); } catch (x) {} }
  var r;
  try { r = fn(); } catch (x) { c.remove(schl); throw x; }
  try { var s = JSON.stringify(r); if (s.length < 90000) c.put(schl, s, sekunden || 21600); else c.remove(schl); } catch (x) {}
  return r;
}
function updatePruefen() {
  var fehlt = apDateienFehlen_();
  console.log(fehlt.length ? '❌ ' + apUnvollstaendigText_(fehlt) : '✅ Alle Dateien sind da (Version ' + AP_VERSION + ').');
  var dienst = false;
  try { dienst = typeof Calendar !== 'undefined' && !!Calendar.CalendarList.get('primary'); } catch (x) {}
  console.log(dienst ? '✅ Kalender-Dienst ist an (schneller Weg).'
    : '⚠️ Kalender-Dienst fehlt: links bei „Dienste“ auf ＋ → „Google Calendar API“ → Hinzufügen. AP läuft auch ohne, nur langsamer.');
  console.log(PropertiesService.getScriptProperties().getProperty('AP_SCHLUESSEL') ? '✅ AP ist eingerichtet.'
    : '⚠️ AP ist noch nicht eingerichtet: Web-App-Link öffnen und Name + Stadt eingeben.');
  var ausloeser = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  console.log(ausloeser.indexOf('apMorgenMail') >= 0 ? '✅ Morgenmail ist an.' : 'ℹ️ Morgenmail ist aus.');
  console.log(typeof apPush_ === 'function' ? '✅ Push-Erinnerungen sind möglich (Schalter in den AP-Einstellungen).' : 'ℹ️ Datei „Push“ fehlt: Erinnerungen kommen dann nicht als Mitteilung aufs Handy.');
  console.log('Zum Schluss: „Bereitstellen“ → „Bereitstellungen verwalten“ → ✏️ → Version „Neue Version“ → „Bereitstellen“. Sonst läuft noch die alte Fassung.');
}
function apNachricht(text, k, vorher) {
  if (!apSchluesselOk(k)) return { typ: 'text', text: 'Kein Zugriff.' };
  var t = String(text || '').trim();
  if (!t) return { typ: 'text', text: 'Schreib mir einfach, woran ich denken soll.' };
  if (/^(was steht an|was kommt|was ist los|termine|liste|übersicht|woche|meine termine)\??$/i.test(t)) {
    return apListe();
  }
  var letzter = apLetzterBefehl_(t);   // „Mach das rückgängig“, „stattdessen 30 Minuten vorher“ (Funktionen.gs)
  if (letzter) return letzter;
  var befehl = apBefehle(apOhneGruss(t) || t, new Date(), vorher);   // Listen, Ändern, Suche, Wiederholen … (Funktionen.gs)
  if (befehl) return apMerkeLetzten_(befehl);
  var plaudern = apPlaudern(t, new Date());          // "was geht", "danke", "gute nacht" … (Plaudern.gs)
  if (plaudern) return { typ: 'text', text: plaudern };
  return apMerkeLetzten_(apEintragen_(apOhneGruss(t) || t, vorher));  // "Hallo, morgen 9 Uhr Zahnarzt" → ohne "Hallo"
}
function apEintragen_(t, vorher) {
  var jetzt = new Date();
  if (/^(bin|sind|hab|habe|haben|was|wann|wie|wo|wer|warum|wieso|welche[rsn]?|gibt|ist|kann|kannst|weißt)\s.*\?$/i.test(t))
    return { typ: 'text', text: 'Die Frage verstehe ich noch nicht. 🤔 Frag zum Beispiel: „Was steht morgen an?“ oder „Wann ist der Zahnarzt?“' };
  var zwei = apZweiSachen(t);   // Parser.gs
  if (zwei) return { typ: 'text', text: 'Das sind zwei Sachen. Tipp an, was ich eintragen soll:', vorschlaege: zwei, einzeln: true };
  var e = parseEintrag(t, jetzt);
  var unklar = !e.fehler && e.ohneZeit ? apUnklareZeit(t) : null;
  if (unklar) {
    var ohne = t.replace(/[.!]+$/, ''), st = /arbeit|feierabend|training|sport/i.test(unklar) ? [17, 18, 19] : /abendessen/i.test(unklar) ? [19, 20, 21] : /frühstück/i.test(unklar) ? [9, 10, 11] : [14, 15, 16];
    return { typ: 'text', text: 'Wann genau ist das, ' + unklar + '?', vorschlaege: st.map(function (h) { return ohne + ' um ' + h + ' Uhr'; }) };
  }
  var kauf = e.frage === 'wann' ? apKaufArtikel(t) : null;   // „Milch und Nudeln einkaufen“ ohne Zeit (Parser.gs)
  if (kauf) return apListeHinzu('einkauf', kauf);
  if (e.fehler) {
    var f = apFehlerAntwort(e);
    if (e.frage === 'wann' && e.titel && !/\?/.test(t) && /en$/i.test(e.titel)) f.vorschlaege = [e.titel + ' auf die To-do-Liste'].concat(f.vorschlaege || []).slice(0, 4);   // „Müll rausbringen“
    return f;
  }
  var ende = e.ende || new Date(e.start.getTime() + AP_DAUER_MIN * 60000);
  var beschr = AP_MARKE + ': "' + t + '"';
  if (e.vorher) vorher = e.vorher;   // im Satz genannt ("1 Stunde vorher erinnern") schlägt den Knopf in der App
  var plan = e.vorher && !e.vorher.length ? { minuten: [], text: 'Ohne Erinnerung – wie gewünscht.' }
    : e.ganz ? apGanztagsPlan(vorher) : apErinnerungsPlan(e.start, vorher, e.erinnerung);
  var gleichzeitig = e.ganz ? [] : apUeberschneidungen(e.start, ende);   // vor dem Eintragen lesen
  var neu = apEintragSchnell(e.titel, e.start, ende, beschr, plan, e.ganz);   // Schnell.gs
  if (!neu) {   // alter Weg
    var kal = CalendarApp.getDefaultCalendar(), ev;
    if (e.ganz) {
      ev = kal.createAllDayEvent(e.titel, e.start, ende, { description: beschr });
      ev.removeAllReminders(); plan.minuten.forEach(function (m) { ev.addPopupReminder(m); });
      neu = { id: ev.getId(), hinweis: plan.text };
    } else {
      ev = kal.createEvent(e.titel, e.start, ende, { description: beschr });
      ev.removeAllReminders(); plan.minuten.forEach(function (m) { ev.addPopupReminder(m); });
      neu = { id: ev.getId(), hinweis: plan.text };
    }
  }
  var r = { typ: 'eingetragen', titel: e.titel, wann: apWannText(e.start, e.ende, e.ganz), hinweis: neu.hinweis, id: neu.id,
            start: e.start.toISOString(), ende: ende.toISOString() };
  if (e.ganz) r.ganz = true;
  if (e.annahmen && e.annahmen.length) r.annahme = e.annahmen.join(' ');
  if (gleichzeitig.length) r.warnung = apUeberschneidungText(gleichzeitig);
  return r;
}
function apFehlerAntwort(e) {
  var r = { typ: 'text', text: e.fehler };
  if (e.vorschlaege && e.vorschlaege.length) r.vorschlaege = e.vorschlaege.slice(0, 4);
  if (e.ergaenzen) r.ergaenzen = e.ergaenzen;
  return r;
}
function apGanztagsPlan(vorher) {
  var tage = (vorher || []).filter(function (m) { return m >= 1440; }).map(function (m) { return Math.round(m / 1440); })
    .filter(function (t, i, a) { return t <= 28 && a.indexOf(t) === i; }).slice(0, 3);
  if (!tage.length) return { minuten: [900], text: 'Ich erinnere dich am Vortag um 9:00.' };
  return { minuten: tage.map(function (t) { return t * 1440 - 540; }),
           text: 'Ich erinnere dich ' + tage.map(function (t) { return t === 1 ? 'am Vortag' : t + ' Tage vorher'; }).join(' und ') + ' um 9:00.' };
}
function apUeberschneidungen(start, ende) {
  try {
    if (!apSchnellDa_()) return [];
    return apTermineLesen(start, ende).filter(function (x) {
      return !x.ganz && new Date(x.start) < ende && new Date(x.ende) > start;
    }).slice(0, 3);
  } catch (x) { return []; }
}
function apUeberschneidungText(liste) {
  function hm(iso) { var d = new Date(iso); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  return 'Zur selben Zeit: ' + liste.map(function (x) { return '„' + x.titel + '“ (' + hm(x.start) + ')'; }).join(', ');
}
function apRueckgaengig(id, k) {
  if (!apSchluesselOk(k)) return 'Kein Zugriff.';
  var ev = CalendarApp.getEventById(String(id || ''));
  if (!ev) return 'Den Eintrag finde ich nicht mehr.';
  if (String(ev.getDescription() || '').indexOf(AP_MARKE) !== 0) return 'Diesen Eintrag lösche ich lieber nicht – den hat nicht AP angelegt.';
  var titel = ev.getTitle();
  ev.deleteEvent();
  return 'Okay, „' + titel + '“ ist wieder raus.';
}
function apListe() {
  var jetzt = new Date();
  var bis = new Date(jetzt.getTime() + 7 * 24 * 3600000);
  var evs = apTermineLesen(jetzt, bis);   // Schnell.gs
  if (!evs.length) return { typ: 'text', text: 'Die nächsten 7 Tage sind frei. Genieß es! 🌿' };
  return {
    typ: 'liste',
    titel: 'Das steht in den nächsten 7 Tagen an:',
    mehr: Math.max(0, evs.length - 15),
    eintraege: evs.slice(0, 15)
  };
}
function apTagText(d) {
  var heute = new Date(); heute.setHours(0, 0, 0, 0);
  var tag = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  var diff = Math.round((tag - heute) / 86400000);
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Morgen';
  if (diff === 2) return 'Übermorgen';
  return apDatumText(d).split(' um ')[0];
}
function apWannText(d, ende, ganz) {
  if (ganz) {
    var letzter = ende ? new Date(ende.getFullYear(), ende.getMonth(), ende.getDate() - 1) : d;   // nach Kalender, nicht −24 h (Zeitumstellung)
    var mehr = ende && letzter.toDateString() !== d.toDateString();
    return apTagText(d) + (mehr ? ' – ' + apTagText(letzter) : '') + ' · ganztägig';
  }
  var bis = '';
  if (ende && ende.toDateString() === d.toDateString()) bis = '–' + apDatumText(ende).split(' um ')[1];
  return apTagText(d) + ' · ' + apDatumText(d).split(' um ')[1] + bis + ' Uhr';
}
// Eine Anfrage auf einem Zustand ausführen. Antwort: { r: wie vom Google-Teil, geaendert: muss gespeichert werden }
wurzel.apGastMotor = function (zustand, d) {
  ZUSTAND = zustand; GEAENDERT = false;
  for (var k in zustand.merk) if (zustand.merk[k].bis < Date.now()) delete zustand.merk[k];
  var r = JSON.parse(doPost({ postData: { contents: JSON.stringify(d) } }).s);
  ZUSTAND = null;
  return { r: r, geaendert: GEAENDERT };
};
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
