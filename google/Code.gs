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
      // cid = Kennung der App: dieselbe Änderung zweimal (Antwort ging unterwegs verloren) → nur einmal ausführen.
      // Listen nicht: die sind schon so sicher (liste_neu prüft cid selbst, Haken/Löschen setzen nur einen Zustand) und brauchen den aktuellen Stand.
      var cache = CacheService.getScriptCache(), cid = d.cid && !/^liste/.test(d.aktion) ? 'ap_cid_' + String(d.cid).slice(0, 80) : '', schon = cid && cache.get(cid);
      if (schon) r = schon === '…' ? { typ: 'text', text: 'Das ist gerade schon unterwegs …', fehler: true, unterwegs: true } : JSON.parse(schon);
      else {
        if (cid) cache.put(cid, '…', 120);
        try {
          apStandNeu();   // Zwischenspeicher ungültig (Schnell.gs) …
          if (d.aktion === 'nachricht') r = apNachricht(d.text, d.k, d.vorher);
          else r = apApi(d) || { typ: 'text', text: 'Das verstehe ich nicht.' };   // Funktionen.gs
          apStandNeu();   // … und danach nochmal, falls parallel gelesen wurde
        } catch (x) { if (cid) cache.remove(cid); throw x; }
        if (cid) try { cache.put(cid, JSON.stringify(r), 21600); } catch (x) {}
      }
    }
    if (r && r.typ) r.sprich = apSprich(r);                                  // für Siri
  } catch (x) {
    console.error('AP-Fehler bei „' + d.aktion + '“: ' + (x && x.stack || x));
    var t = apFehlerText(x);   // Robust.gs
    r = { typ: 'text', text: t, fehler: true, sprich: t.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim() };
    if (apVoruebergehend_(x) || /lock|zeitüberschreitung|quota|too many/i.test(String(x && x.message || x))) r.nochmal = true;   // App darf es gleich nochmal versuchen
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

  var jetzt = new Date();
  var e = parseEintrag(t, jetzt);
  if (e.fehler) return apFehlerAntwort(e);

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

// Parser-Fehler → Chat-Antwort, mit Vorschlägen zum Antippen
function apFehlerAntwort(e) {
  var r = { typ: 'text', text: e.fehler };
  if (e.vorschlaege && e.vorschlaege.length) r.vorschlaege = e.vorschlaege.slice(0, 4);
  if (e.ergaenzen) r.ergaenzen = e.ergaenzen;
  return r;
}

// Ganztägig: Erinnerung am Vortag um 9:00 (Google zählt bei ganztägigen Terminen ab 0:00 – 900 Min vorher = 9:00 am Vortag)
// Ganze Tage aus der App oder dem Satz ("2 Tage vorher") werden zu "… Tage vorher um 9:00"
function apGanztagsPlan(vorher) {
  var tage = (vorher || []).filter(function (m) { return m >= 1440; }).map(function (m) { return Math.round(m / 1440); })
    .filter(function (t, i, a) { return t <= 28 && a.indexOf(t) === i; }).slice(0, 3);
  if (!tage.length) return { minuten: [900], text: 'Ich erinnere dich am Vortag um 9:00.' };
  return { minuten: tage.map(function (t) { return t * 1440 - 540; }),
           text: 'Ich erinnere dich ' + tage.map(function (t) { return t === 1 ? 'am Vortag' : t + ' Tage vorher'; }).join(' und ') + ' um 9:00.' };
}

// Andere Termine im selben Zeitraum (ohne ganztägige). Kostet eine schnelle Anfrage; bei Fehler einfach keine Warnung.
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

// "Morgen · 10:00 Uhr", "Morgen · 14:00–16:00 Uhr", "Di 22.12. – Sa 26.12. · ganztägig"
function apWannText(d, ende, ganz) {
  if (ganz) {
    var letzter = ende ? new Date(ende.getFullYear(), ende.getMonth(), ende.getDate() - 1) : d;   // nicht -24 h (Zeitumstellung)
    var mehr = ende && letzter.toDateString() !== d.toDateString();
    return apTagText(d) + (mehr ? ' – ' + apTagText(letzter) : '') + ' · ganztägig';
  }
  var bis = '';
  if (ende && ende.toDateString() === d.toDateString()) bis = '–' + apDatumText(ende).split(' um ')[1];
  return apTagText(d) + ' · ' + apDatumText(d).split(' um ')[1] + bis + ' Uhr';
}
