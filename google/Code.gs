// AP – persönlicher Assistent (Version für Freunde). Trägt Termine/Erinnerungen in deinen Google Kalender ein.
// Läuft bei Google: funktioniert auch, wenn der Mac aus ist. Kosten: 0 €.
// Zugang nur mit Geheimcode im Link (?k=...). Der Code steht in den Skripteigenschaften
// unter AP_SCHLUESSEL – nicht hier im Code.

var AP_DAUER_MIN = 30;   // Länge eines Eintrags im Kalender
var AP_VORHER_MIN = 30;  // Bei Terminen zusätzlich so viele Minuten vorher erinnern
var AP_MARKE = 'Von AP eingetragen';
var AP_NUR_LESEN = ['termine', 'liste', 'listen', 'suche', 'wetter'];   // Aktionen, die nichts ändern

function apSchluesselOk(k) {
  var richtig = PropertiesService.getScriptProperties().getProperty('AP_SCHLUESSEL');
  return !!richtig && richtig.length >= 24 && String(k || '') === richtig;
}


// Schnittstelle für die AP-App (eigene Web-App mit Symbol). Erwartet JSON:
// { aktion: 'nachricht' | 'pruefen' | 'termine' | 'aendern' | 'loeschen' | 'suche' | 'liste…', k, … }
function doPost(e) {
  var d = {};
  try { d = JSON.parse(e.postData.contents); } catch (x) {}
  if (!d.k && e && e.parameter && e.parameter.k) d.k = e.parameter.k;   // Siri-Link: ?k=…
  var r;
  try {
    if (d.aktion === 'pruefen') r = apSchluesselOk(d.k) ? { ok: true, name: apName_(), v: AP_VERSION } : { ok: false };
    else if (!apSchluesselOk(d.k)) r = { typ: 'text', text: 'Kein Zugriff.' };
    else if (d.aktion === 'start') r = apMitWiederholung(function () { return apStart(d); });   // Schnell.gs / Robust.gs
    else if (AP_NUR_LESEN.indexOf(d.aktion) >= 0) r = apMitWiederholung(function () { return apApi(d); });
    else {   // alles andere ändert etwas
      apStandNeu();   // Zwischenspeicher ungültig (Schnell.gs) …
      if (d.aktion === 'nachricht') r = apNachricht(d.text, d.k, d.vorher);
      else r = apApi(d) || { typ: 'text', text: 'Das verstehe ich nicht.' };   // Funktionen.gs
      apStandNeu();   // … und danach nochmal, falls parallel gelesen wurde
    }
    if (r && r.typ) r.sprich = apSprich(r);                                  // für Siri
  } catch (x) {
    console.error('AP-Fehler bei „' + d.aktion + '“: ' + (x && x.stack || x));
    var t = apFehlerText(x);   // Robust.gs
    r = { typ: 'text', text: t, fehler: true, sprich: t.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim() };
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

// Wird von der Chat-Seite aufgerufen.
// Antwort: { typ: 'text', text } | { typ: 'eingetragen', titel, wann, hinweis, id } | { typ: 'liste', eintraege: [{wann, titel}] }
function apNachricht(text, k, vorher) {
  if (!apSchluesselOk(k)) return { typ: 'text', text: 'Kein Zugriff.' };
  var t = String(text || '').trim();
  if (!t) return { typ: 'text', text: 'Schreib mir einfach, woran ich denken soll.' };

  if (/^(was steht an|was kommt|was ist los|termine|liste|übersicht|woche|meine termine)\??$/i.test(t)) {
    return apListe();
  }

  var befehl = apBefehle(apOhneGruss(t) || t, new Date(), vorher);   // Listen, Ändern, Suche, Wiederholen … (Funktionen.gs)
  if (befehl) return befehl;

  var plaudern = apPlaudern(t, new Date());          // "was geht", "danke", "gute nacht" … (Plaudern.gs)
  if (plaudern) return { typ: 'text', text: plaudern };
  t = apOhneGruss(t) || t;                           // "Hallo, morgen 9 Uhr Zahnarzt" → ohne "Hallo"

  var e = parseEintrag(t, new Date());
  if (e.fehler) return { typ: 'text', text: e.fehler };

  var ende = new Date(e.start.getTime() + AP_DAUER_MIN * 60000);
  var beschr = AP_MARKE + ': "' + t + '"';
  var neu = apEintragSchnell(e.titel, e.start, ende, beschr, apErinnerungsPlan(e.start, vorher, e.erinnerung));   // Schnell.gs
  if (!neu) {   // alter Weg
    var ev = CalendarApp.getDefaultCalendar().createEvent(e.titel, e.start, ende, { description: beschr });
    neu = { id: ev.getId(), hinweis: apErinnerungen(ev, e.start, vorher, e.erinnerung) };
  }
  return { typ: 'eingetragen', titel: e.titel, wann: apWannText(e.start), hinweis: neu.hinweis, id: neu.id, start: e.start.toISOString() };
}

// Löscht nur Einträge, die AP selbst angelegt hat.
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

// "Heute", "Morgen", "Mo 15.12."
function apTagText(d) {
  var heute = new Date(); heute.setHours(0, 0, 0, 0);
  var tag = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  var diff = Math.round((tag - heute) / 86400000);
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Morgen';
  if (diff === 2) return 'Übermorgen';
  return apDatumText(d).split(' um ')[0];
}

// "Morgen · 10:00 Uhr"
function apWannText(d) {
  return apTagText(d) + ' · ' + apDatumText(d).split(' um ')[1] + ' Uhr';
}
