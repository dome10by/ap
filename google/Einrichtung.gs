// ── Einrichtung ──────────────────────────────────────────────────────────────
// Wer AP zum ersten Mal öffnet, sieht hier die Einrichtungsseite: Name und Stadt
// eingeben, fertig. AP erzeugt dann einen eigenen Geheimcode, schaltet die
// Morgen- und Wochenmail ein und schickt dir deine Links per Mail.
// Alles bleibt in deinem eigenen Google-Konto. Kosten: 0 €.

var AP_APP_ADRESSE = 'https://dome10by.github.io/ap/';

function apEinstellung_(n) { return PropertiesService.getScriptProperties().getProperty(n) || ''; }
function apName_() { return apEinstellung_('AP_NAME'); }
function apKomma_() { return apName_() ? ', ' + apName_() : ''; }   // "Guten Morgen, Lisa"
function apLeer_() { return apName_() ? ' ' + apName_() : ''; }     // "Moin Lisa"
function apOrt_() { try { return JSON.parse(apEinstellung_('AP_ORT')); } catch (e) { return null; } }
function apOrtName_() { var o = apOrt_(); return o ? o.name : ''; }

function apWebAdresse_() { return ScriptApp.getService().getUrl().replace(/\/dev$/, '/exec'); }

function apLinks_(k) {
  var u = apWebAdresse_();
  return { app: AP_APP_ADRESSE + '#u=' + encodeURIComponent(u) + '&k=' + k, siri: u + '?k=' + k };
}

function doGet(e) {
  var k = e && e.parameter ? e.parameter.k : '';
  var seite = HtmlService.createTemplateFromFile('Einrichtung');
  var zustand = !apEinstellung_('AP_SCHLUESSEL') ? 'neu' : apSchluesselOk(k) ? 'fertig' : 'zu';
  if (zustand === 'zu') apFehlversuch_(k);
  // '<' maskieren, damit ein Name mit </script> die Seite nicht kaputt macht
  seite.daten = JSON.stringify({ zustand: zustand, links: zustand === 'fertig' ? apLinks_(k) : null, name: zustand === 'fertig' ? apName_() : '' }).replace(/</g, '\\u003c');
  return seite.evaluate().setTitle('AP einrichten')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Sucht die Stadt fürs Wetter (Open-Meteo, kostenlos, ohne Anmeldung).
function apOrtSuchen_(stadt) {
  var url = 'https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&name=' + encodeURIComponent(stadt);
  var r = JSON.parse(UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText());
  var o = r.results && r.results[0];
  return o ? { name: o.name, lat: Math.round(o.latitude * 100) / 100, lon: Math.round(o.longitude * 100) / 100 } : null;
}

// Wird von der Einrichtungsseite aufgerufen. Geht nur einmal (danach braucht es den Geheimcode).
function apEinrichten(eingabe) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var p = PropertiesService.getScriptProperties();
    if (p.getProperty('AP_SCHLUESSEL')) throw new Error('AP ist schon eingerichtet.');
    var name = String(eingabe && eingabe.name || '').trim().slice(0, 30);
    var stadt = String(eingabe && eingabe.stadt || '').trim().slice(0, 60);
    var ort = stadt ? apOrtSuchen_(stadt) : null;
    if (stadt && !ort) throw new Error('Die Stadt „' + stadt + '“ finde ich nicht. Schreib bitte nur den Namen der Stadt.');

    var k = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    p.setProperties({ AP_NAME: name, AP_ORT: ort ? JSON.stringify(ort) : '', AP_SCHLUESSEL: k });
    apMailsEinschalten_();
    var links = apLinks_(k);
    var mailOk = true;
    try { apLinksMail_(links); } catch (x) { mailOk = false; console.log('Links-Mail ging nicht: ' + x); }
    // Die Links (mit Geheimcode) gehen nur per Mail an den Besitzer. So bringt es einem Fremden nichts,
    // falls er die Einrichtungsseite vor dir öffnet. Nur wenn die Mail nicht rausging, zeigt die Seite sie.
    return { links: mailOk ? null : links, name: name, ort: ort ? ort.name : '', mailOk: mailOk };
  } finally {
    lock.releaseLock();
  }
}

// Morgenmail täglich 7 Uhr, Wochenmail sonntags 18 Uhr.
function apMailsEinschalten_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['apMorgenMail', 'apWochenMail'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  var tz = Session.getScriptTimeZone();
  ScriptApp.newTrigger('apMorgenMail').timeBased().everyDays(1).atHour(7).nearMinute(0).inTimezone(tz).create();
  ScriptApp.newTrigger('apWochenMail').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(18).nearMinute(0).inTimezone(tz).create();
}

// Schickt dir deine Links, damit du sie auf jedem Gerät öffnen kannst.
function apLinksMail_(links, gewechselt) {
  var knopf = function (href, text) {
    return '<a href="' + href + '" style="display:inline-block;background:#0d1636;color:#fff;text-decoration:none;padding:13px 22px;border-radius:14px;font-weight:700;margin:6px 0">' + text + '</a>';
  };
  var html = '<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;max-width:520px;margin:auto;color:#0d1636">' +
    '<h2 style="margin:0 0 6px">Hallo' + morgenEsc_(apLeer_()) + (gewechselt ? ', dein neuer AP-Code ist aktiv! &#128272;</h2>' : ', AP ist bereit! &#10024;</h2>') +
    (gewechselt ? '<p style="color:#66729a;line-height:1.5">Der alte Link geht ab jetzt nicht mehr. Öffne auf deinen anderen Geräten einmal den Knopf unten, und trag den neuen Siri-Link im Kurzbefehl ein. Warst du das nicht? Dann wechsle den Code gleich nochmal in der App (Farben → Sicherheit).</p>' : '') +
    '<p style="color:#66729a;line-height:1.5">Hebe diese Mail gut auf. Mit dem Knopf öffnest du AP auf jedem Gerät – Handy oder PC.</p>' +
    knopf(links.app, 'AP öffnen') +
    '<h3 style="margin:26px 0 4px">&#128241; Auf dem iPhone</h3><p style="margin:0;line-height:1.5">Knopf oben in <b>Safari</b> öffnen → unten auf <b>Teilen</b> → <b>Zum Home-Bildschirm</b>.</p>' +
    '<h3 style="margin:18px 0 4px">&#129302; Auf Android</h3><p style="margin:0;line-height:1.5">Knopf in <b>Chrome</b> öffnen → Menü (⋮) → <b>App installieren</b>.</p>' +
    '<h3 style="margin:18px 0 4px">&#128187; Auf dem PC</h3><p style="margin:0;line-height:1.5">Knopf in <b>Chrome</b> oder <b>Edge</b> öffnen → oben in der Adressleiste auf <b>Installieren</b>. Am Mac in Safari: <b>Ablage → Zum Dock hinzufügen</b>.</p>' +
    '<h3 style="margin:18px 0 4px">&#127897;&#65039; Siri (nur iPhone)</h3><p style="margin:0;line-height:1.5">Lade den Kurzbefehl: <a href="' + AP_APP_ADRESSE + 'AP.shortcut">AP-Kurzbefehl</a>. Beim Hinzufügen fragt er nach deinem Siri-Link – das ist dieser hier (lange drücken → Kopieren):</p>' +
    '<p style="background:#f2f4fa;border-radius:10px;padding:10px;font-size:12px;word-break:break-all">' + links.siri + '</p>' +
    '<p style="color:#9aa3bf;font-size:12px;margin-top:24px">Gib diese Links nicht weiter – wer sie hat, kann in deinen Kalender schreiben.</p></div>';
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: gewechselt ? 'Dein neuer AP-Code' : 'Deine AP-Links', name: 'AP', htmlBody: html.replace(/[^\x00-\x7F]/g, function (c) { return '&#' + c.codePointAt(0) + ';'; }),
    body: (gewechselt ? 'Dein neuer AP-Code ist aktiv, der alte Link geht nicht mehr.' : 'AP ist bereit!') + '\n\nAP öffnen: ' + links.app + '\n\nSiri-Link: ' + links.siri + '\n\nGib diese Links nicht weiter.' });
}

// Schickt die Links nochmal an dich selbst (nur an den Besitzer – niemand sonst bekommt sie).
function apLinksNochmal() {
  var k = apEinstellung_('AP_SCHLUESSEL');
  if (!k) throw new Error('AP ist noch nicht eingerichtet.');
  // Höchstens alle 10 Minuten: Den Knopf kann jeder drücken, der die Adresse kennt – so wird daraus keine Mailflut
  var c = CacheService.getScriptCache();
  if (c.get('ap_links_mail')) throw new Error('Die Mail ist schon unterwegs. Schau in ein paar Minuten in dein Postfach – auch unter „Gesendet“.');
  apLinksMail_(apLinks_(k));
  c.put('ap_links_mail', '1', 600);
  return true;   // keine Mailadresse zurückgeben – die Seite kann jeder öffnen
}

// ▶ Notfall: Links verloren? Oben diese Funktion auswählen und auf „Ausführen“ klicken.
// Die Links stehen dann unten im Ausführungsprotokoll und kommen nochmal per Mail.
function meineLinks() {
  var k = apEinstellung_('AP_SCHLUESSEL');
  if (!k) { console.log('AP ist noch nicht eingerichtet. Öffne zuerst deinen Web-App-Link (Bereitstellen → Bereitstellungen verwalten).'); return; }
  var links = apLinks_(k);
  console.log('AP öffnen (diesen Link am Handy/PC öffnen):\n' + links.app);
  console.log('Siri-Link:\n' + links.siri);
  var c = CacheService.getScriptCache();
  if (c.get('ap_links_mail')) { console.log('Die Links-Mail ging vor ein paar Minuten schon raus.'); return; }
  try { apLinksMail_(links); c.put('ap_links_mail', '1', 600); console.log('Die Links sind auch per Mail unterwegs an ' + Session.getEffectiveUser().getEmail()); }
  catch (x) { console.log('Mail ging nicht: ' + x); }
}
