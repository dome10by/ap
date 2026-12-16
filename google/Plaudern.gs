// AP plaudert – ohne KI. Erkennt kurze Sätze wie "was geht", "danke", "gute nacht"
// und antwortet abwechslungsreich, passend zur Tageszeit und zu deinem Kalender.
// Rückgabe: Antworttext oder null (dann ist es kein Plaudern, sondern ein Eintrag).

var AP_PLAUDERN = [
  { art: 'wasgeht', muster: /^(na\s+)?(was\s+geht|wie\s+geht'?s|wie\s+geht\s+es\s+dir|wie\s+l(ä|ae)uft'?s|alles\s+(gut|klar|fit)|na\s+du|und\s+selbst|wie\s+ist\s+die\s+lage)/i,
    antworten: [
      'Bei mir läuft alles rund! 😊 {heute}',
      'Alles bestens, danke der Nachfrage! 🌙 {heute}',
      'Ich bin hellwach und bereit. ✨ {heute}',
      'Läuft! Ich pass auf deine Termine auf. 👀 {heute}',
      'Mir geht’s super – und dir hoffentlich auch! {heute}',
      'Alles chillig hier. 😌 {heute}'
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
      'Aww, danke! 💛',
      'Freut mich, dass es klappt! ✨'
    ] },
  { art: 'nacht', muster: /^(gute\s+nacht|gn8|nacht|schlaf\s+gut|ich\s+geh\s+(jetzt\s+)?schlafen|bis\s+morgen)\b/i,
    antworten: [
      'Gute Nacht! Schlaf gut. 🌙 {morgen}',
      'Träum was Schönes! ✨ {morgen}',
      'Schlaf gut – ich pass auf. 🦉 {morgen}',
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

// Längere Sätze mit Zahlen (z. B. "hallo, morgen 9 Uhr Zahnarzt") sind kein Plaudern.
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

// Wörter, die nach einem Gruß/Dank stehen dürfen, ohne dass es ein Auftrag wird.
var AP_FUELLWORT = /^((ap|du|dir|denn|so|mal|bro|digga|alter|man|leute|bei\s+dir|und\s+selbst|sehr|viel(en)?|dank|schön|nochmal|mein\s+freund|kumpel|[\u2600-\u27BF]|\uD83C[\uDF00-\uDFFF]|\uD83D[\uDC00-\uDEFF]|\uD83E[\uDD00-\uDFFF])[\s,!?.]*)+$/i;

// Entfernt eine Begrüßung am Anfang ("Hallo, morgen 9 Uhr Zahnarzt" → "morgen 9 Uhr Zahnarzt").
function apOhneGruss(text) {
  return String(text || '').replace(/^\s*((hi|hallo|hey|moin|servus|huhu|yo|ok|okay|oki|ja|jo|also|und|bitte|ap)(?=[\s,!.]|$)[\s,!.]*)+/i, '');   // "AP-Test" bleibt
}

// Nimmt eine zufällige Antwort, aber nie zweimal hintereinander dieselbe.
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

// Was heute noch ansteht – damit die Antwort jedes Mal etwas Echtes sagt.
function apHeuteText(jetzt) {
  var ende = new Date(jetzt); ende.setHours(23, 59, 59, 999);
  var evs = CalendarApp.getDefaultCalendar().getEvents(jetzt, ende).filter(function (ev) { return !ev.isAllDayEvent(); });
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
  var evs = CalendarApp.getDefaultCalendar().getEvents(a, b).filter(function (ev) { return !ev.isAllDayEvent(); });
  if (!evs.length) return 'Morgen ist noch nichts eingetragen.';
  var zeit = Utilities.formatDate(evs[0].getStartTime(), Session.getScriptTimeZone(), 'HH:mm');
  return 'Morgen geht’s um ' + zeit + ' Uhr los mit „' + evs[0].getTitle() + '“.';
}
