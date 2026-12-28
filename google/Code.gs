// AP – persönlicher Assistent (Version für Freunde). Trägt Termine/Erinnerungen in deinen Google Kalender ein.
// Läuft bei Google: funktioniert auch, wenn der Mac aus ist. Kosten: 0 €.
// Zugang nur mit Geheimcode im Link (?k=...). Der Code steht in den Skripteigenschaften
// unter AP_SCHLUESSEL – nicht hier im Code.

var AP_DAUER_MIN = 30;   // Länge eines Eintrags im Kalender
var AP_VORHER_MIN = 30;  // Bei Terminen zusätzlich so viele Minuten vorher erinnern
var AP_MARKE = 'Von AP eingetragen';
var AP_NUR_LESEN = ['termine', 'liste', 'listen', 'suche', 'wetter', 'ziele'];   // Aktionen, die nichts ändern

function apSchluesselOk(k) {
  var richtig = PropertiesService.getScriptProperties().getProperty('AP_SCHLUESSEL');
  return !!richtig && richtig.length >= 24 && apGleich_(String(k || ''), richtig);
}
// Vergleicht Zeichen für Zeichen bis zum Ende – so verrät die Antwortzeit nicht, wie viel vom Code schon stimmt
function apGleich_(a, b) {
  if (a.length !== b.length) return false;
  var x = 0;
  for (var i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

// ── Fehlversuche: Sperre + Alarm-Mail ───────────────────────────────────────
// Der Code hat 64 zufällige Zeichen – Raten ist praktisch unmöglich. Trotzdem: Kommen in einer Stunde viele
// falsche Codes, bekommst du eine Warn-Mail (höchstens alle 6 Stunden), und ab 20 meldet AP „gesperrt“.
// Der RICHTIGE Code geht immer – so kann dich niemand aus deinem eigenen AP aussperren.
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

// ── Geheimcode wechseln ──────────────────────────────────────────────────────
// Aus der App (Knopf, mit dem alten Code) oder im Editor mit neuerCode(). Der alte Code gilt sofort nicht mehr.
// Die neuen Links kommen per Mail an dich – für deine anderen Geräte und Siri.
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
// Läuft nur, wenn du selbst im Editor bist (nicht über die Einrichtungsseite, die jeder öffnen kann).
function apBesitzer_() {
  try {
    var ich = Session.getActiveUser && Session.getActiveUser().getEmail();
    return !!ich && ich === Session.getEffectiveUser().getEmail();
  } catch (x) { return false; }
}
// ▶ Notfall (z. B. Handy weg): oben „neuerCode“ auswählen und auf „Ausführen“ klicken.
// Der alte Link geht dann sofort nicht mehr, die neuen stehen unten im Protokoll und kommen per Mail.
function neuerCode() {
  if (!apBesitzer_()) throw new Error('Nur im Editor des Besitzers.');
  var r = apCodeWechseln_();
  console.log('✅ Neuer Geheimcode ist aktiv. Der alte Link geht nicht mehr.\nAP öffnen:\n' + r.links.app + '\nSiri-Link:\n' + r.links.siri);
}

// ── Tür: an Termine und Listen nur mit Geheimcode ────────────────────────────
// Die Einrichtungsseite (doGet) kann jeder öffnen, der die Web-App-Adresse kennt. Von dort lässt sich
// mit google.script.run JEDE Funktion ohne "_" am Ende direkt aufrufen – an doPost und am Code vorbei.
// Darum fragen alle Funktionen, die Termine oder Listen lesen oder ändern, zuerst apTuer_().
// Offen ist die Tür nur in doPost nach richtigem Code und in den Mails (Zeitauslöser, gehen nur an dich).
var AP_TUER = false;
function apMitTuer_(fn) {
  var vorher = AP_TUER;
  AP_TUER = true;
  try { return fn(); } finally { AP_TUER = vorher; }
}
function apTuer_() {
  if (!AP_TUER) throw new Error('AP: Zugriff nur mit Geheimcode.');
}

// Nach einem Update fehlt manchmal eine Datei (oder sie ist noch alt). Dann klar sagen, welche –
// statt dass jede Anfrage mit einer Google-Fehlerseite scheitert. typeof geht auch bei fehlenden Namen.
function apDateienFehlen_() {
  var fehlt = [];
  if (typeof apMitWiederholung !== 'function' || typeof apFehlerText !== 'function' || typeof AP_VERSION === 'undefined') fehlt.push('Robust');
  if (typeof apStart !== 'function' || typeof apTermineLesen !== 'function') fehlt.push('Schnell');
  if (typeof apTerminNeu !== 'function' || typeof apListeAktuell !== 'function') fehlt.push('Funktionen');
  if (typeof apNormalisieren !== 'function' || typeof apWannKurz !== 'function') fehlt.push('Parser');
  if (typeof apPlaudern !== 'function' || typeof apOhneGruss !== 'function') fehlt.push('Plaudern');
  if (typeof apName_ !== 'function' || typeof apEinrichten !== 'function') fehlt.push('Einrichten');
  if (typeof ApBriefing === 'undefined') fehlt.push('Briefing');
  if (typeof apWetter_ !== 'function' || typeof apMorgenMail !== 'function' || typeof apMelden_ !== 'function') fehlt.push('Mails');
  if (typeof apZieleLesen !== 'function' || typeof apWochenRueckblick_ !== 'function') fehlt.push('Ziele');
  return fehlt;
}
function apUnvollstaendigText_(fehlt) {
  var mehr = fehlt.length > 1;
  return 'Dein AP-Update ist noch nicht ganz fertig: In deinem Google-Projekt ' + (mehr ? 'fehlen die Dateien' : 'fehlt die Datei') +
    ' „' + fehlt.join('“, „') + '“ (oder ' + (mehr ? 'sie sind' : 'sie ist') + ' noch alt). Kopier sie aus der AP-Vorlage' +
    ' und stell eine neue Version bereit (Anleitung: „AP aktualisieren“). 🛠️';
}

// Schnittstelle für die AP-App (eigene Web-App mit Symbol). Erwartet JSON:
// { aktion: 'nachricht' | 'pruefen' | 'termine' | 'aendern' | 'loeschen' | 'suche' | 'liste…', k, auftrag?, … }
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

// Antwort auf eine Anfrage mit richtigem Code (Tür ist offen)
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
  if (/^melden/.test(String(d.aktion))) return apMelden_(d);   // Mails.gs (was du als Mitteilung oder Mail bekommst)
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

// Schnell: Nach einer Termin-Änderung will die App die Heute-Leiste neu zeichnen. Statt einer
// zweiten Anfrage (≈ 1 s) schickt AP die Termine gleich mit, wenn die App darum bittet (d.heute = { von, bis }).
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

// Schnell: mehrere Listen-Änderungen (Abhaken, Hinzufügen …) in EINER Anfrage statt je ~1 s pro Haken.
// Jede einzelne behält ihre Auftragsnummer (doppelt gesendet = nur einmal ausgeführt).
// Bei einem vorübergehenden Fehler hört AP dort auf; die App schickt den Rest später nochmal.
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

// Schickt die App eine Änderung nochmal (Netz kurz weg, Antwort kam nicht an), hat sie dieselbe
// Auftragsnummer. Dann nicht nochmal ausführen, sondern die erste Antwort schicken – sonst stünde
// der Termin doppelt im Kalender. Ohne Nummer (ältere App, Siri) läuft alles wie bisher.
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

// ▶ Nach einem Update: oben „updatePruefen“ auswählen und auf „Ausführen“ klicken.
// Unten im Ausführungsprotokoll steht, ob alles da ist. Gibt nichts zurück (die Einrichtungsseite kann jeder öffnen).
function updatePruefen() {
  var fehlt = apDateienFehlen_();
  console.log(fehlt.length ? '❌ ' + apUnvollstaendigText_(fehlt) : '✅ Alle Dateien sind da (Version ' + AP_VERSION + ').');
  var dienst = false;
  try { dienst = typeof Calendar !== 'undefined' && !!Calendar.CalendarList.get('primary'); } catch (x) {}
  console.log(dienst ? '✅ Kalender-Dienst ist an (schneller Weg).'
    : '⚠️ Kalender-Dienst fehlt: links bei „Dienste“ auf ＋ → „Google Calendar API“ → Hinzufügen. AP läuft auch ohne, nur langsamer.');
  console.log(PropertiesService.getScriptProperties().getProperty('AP_SCHLUESSEL') ? '✅ AP ist eingerichtet.'
    : '⚠️ AP ist noch nicht eingerichtet: Web-App-Link öffnen und Name + Stadt eingeben.');
  var m = typeof apMeldenGesperrt_ === 'function' ? apMeldenGesperrt_(apMeldenHolen_) : null, wort = { ap: 'nur in der App', push: 'als Mitteilung', mail: 'als E-Mail' };   // stellt dabei auch ältere Auslöser um
  if (m) console.log('ℹ️ Morgenbriefing: ' + wort[m.morgen.weg] + '. Wochenübersicht: ' + wort[m.woche.weg] + '. Ändern kannst du das in AP unter Einstellungen → Mitteilungen.');
  console.log(typeof apPush_ === 'function' ? '✅ Push-Erinnerungen sind möglich (Schalter in den AP-Einstellungen).' : 'ℹ️ Datei „Push“ fehlt: Erinnerungen kommen dann nicht als Mitteilung aufs Handy.');
  console.log('Zum Schluss: „Bereitstellen“ → „Bereitstellungen verwalten“ → ✏️ → Version „Neue Version“ → „Bereitstellen“. Sonst läuft noch die alte Fassung.');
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

  var letzter = apLetzterBefehl_(t);   // „Mach das rückgängig“, „stattdessen 30 Minuten vorher“ (Funktionen.gs)
  if (letzter) return letzter;
  var befehl = apBefehle(apOhneGruss(t) || t, new Date(), vorher);   // Listen, Ändern, Suche, Wiederholen … (Funktionen.gs)
  if (befehl) return apMerkeLetzten_(befehl);

  var plaudern = apPlaudern(t, new Date());          // "was geht", "danke", "gute nacht" … (Plaudern.gs)
  if (plaudern) return { typ: 'text', text: plaudern };
  return apMerkeLetzten_(apEintragen_(apOhneGruss(t) || t, vorher));  // "Hallo, morgen 9 Uhr Zahnarzt" → ohne "Hallo"
}

// Satz verstehen und als Termin oder Einkauf eintragen (Chat und Siri.gs)
function apEintragen_(t, vorher) {
  var jetzt = new Date();
  // Eine Frage ist kein Termin: „Bin ich um 16 Uhr frei?“ darf nie etwas eintragen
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
  if (!evs.length) return { typ: 'text', text: 'In den nächsten 7 Tagen steht nichts im Kalender.' };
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
    var letzter = ende ? new Date(ende.getFullYear(), ende.getMonth(), ende.getDate() - 1) : d;   // nach Kalender, nicht −24 h (Zeitumstellung)
    var mehr = ende && letzter.toDateString() !== d.toDateString();
    return apTagText(d) + (mehr ? ' – ' + apTagText(letzter) : '') + ' · ganztägig';
  }
  var bis = '';
  if (ende && ende.toDateString() === d.toDateString()) bis = '–' + apDatumText(ende).split(' um ')[1];
  return apTagText(d) + ' · ' + apDatumText(d).split(' um ')[1] + bis + ' Uhr';
}
