// ── Eigener Siri-Code ────────────────────────────────────────────────────────
// Siri braucht nicht den Hauptcode. Der Siri-Code darf nur NEUES eintragen: Termine und Listen-Einträge.
// Er liest nichts vor, löscht nichts, ändert nichts und kommt nicht an Einstellungen. Erlaubt ist nur, was unten steht.
// Der Kurzbefehl schickt ihn im Inhalt der Anfrage, nie in der Adresse (Adressen landen in Verläufen und Protokollen).
// Der alte Siri-Link mit dem Hauptcode geht weiter, bis der Besitzer ihn in der App selbst abschaltet.

var AP_SIRI_PRO_STUNDE = 40;   // falls der Siri-Code in falsche Hände kommt: mehr Einträge pro Stunde gehen nicht
var AP_SIRI_DOPPELT_SEK = 90;  // gleicher Satz in dieser Zeit = dieselbe Bitte (Kurzbefehl ohne eigene Auftragsnummer)
var AP_SIRI_NUR_NEU = 'Über Siri kann ich nur Neues eintragen. Alles andere geht in der AP-App.';

function apSiriCodeOk_(k) {
  var richtig = PropertiesService.getScriptProperties().getProperty('AP_SIRI');
  return !!richtig && richtig.length >= 24 && apGleich_(String(k || ''), richtig);
}

// Anfrage mit Siri-Code (von doPost aufgerufen). ausUrl: Code stand in der Adresse.
function apSiri_(d, ausUrl) {
  if (ausUrl) return { typ: 'text', text: 'Der Siri-Code gehört in den neuen Kurzbefehl, nicht in einen Link.' };
  if (d.aktion && d.aktion !== 'nachricht') return { typ: 'text', text: AP_SIRI_NUR_NEU };
  var text = String(d.text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!text) return { typ: 'text', text: 'Ich habe nichts gehört. Versuch es nochmal.' };
  var eigene = typeof d.auftrag === 'string' && /^[A-Za-z0-9_-]{6,60}$/.test(d.auftrag);
  return apNurEinmal_({ aktion: 'siri', auftrag: eigene ? d.auftrag : 'satz_' + apSiriKennung_(text) }, function () {
    if (!apSiriErlaubt_()) return { typ: 'text', text: 'Das waren gerade sehr viele Einträge über Siri. Versuch es in einer Stunde nochmal.' };
    return apMitTuer_(function () {
      apStandNeu();
      var r = apSiriAntwort_(apSiriNeu_(text, new Date()));
      apStandNeu();
      return r;
    });
  }, eigene ? 0 : AP_SIRI_DOPPELT_SEK);
}

function apSiriKennung_(text) {   // kurze Kennung für einen Satz, ohne den Satz selbst zu speichern
  var a = 5381, b = 52711, s = text.toLowerCase();
  for (var i = 0; i < s.length; i++) { a = (a * 33 ^ s.charCodeAt(i)) >>> 0; b = (b * 31 + s.charCodeAt(i)) >>> 0; }
  return a.toString(36) + '_' + b.toString(36) + '_' + s.length;
}
function apSiriErlaubt_() {
  var c = CacheService.getScriptCache(), schl = 'ap_siri_' + Math.floor(Date.now() / 3600000), n = Number(c.get(schl) || 0) + 1;
  c.put(schl, String(n), 3600);
  return n <= AP_SIRI_PRO_STUNDE;
}

// Klingt der Satz nach Lesen, Löschen oder Ändern? Dann nichts tun, auch nicht als Termin eintragen.
function apSiriVerboten_(s) {
  return /^(was|wann|wie|welche[rsn]?|zeig|zeige|lies|such|suche|finde?|habe?|bin|lösche?|streiche?|entferne?|verschiebe?|verlege?|schiebe?|benenne?|ändere?|teile?)(\s|$)/i.test(s)
    || /^sage?\s+.+\s+ab$/i.test(s)
    || /\s(absagen|löschen|streichen|entfernen|canceln|verschieben|verlegen|umbenennen)$/i.test(s)
    || /\sumbenennen\s+in\s/i.test(s)
    || /\sfällt\s+(.*\s)?aus$/i.test(s)
    || /\sist\s+(jetzt|doch|erst|neu|nun|stattdessen)\s/i.test(s)
    || /\s(minuten?|min|stunden?|std|h|tage?|wochen?)\s+(später|früher|eher|nach\s+hinten|nach\s+vorne)(\s|$)/i.test(s)
    || /^(termine|meine termine|liste|listen|übersicht|woche|einkaufsliste|einkauf|to-?dos?|aufgaben)\??$/i.test(s);
}

function apSiriNeu_(text, jetzt) {
  var t = apOhneGruss(text) || text, s = t.replace(/([^\d])[.!]+$/, '$1').trim();
  if (apSiriVerboten_(s)) return { typ: 'text', text: AP_SIRI_NUR_NEU };
  var l = apAufListe_(s);                         // Funktionen.gs
  if (l) return apListeHinzu(l.name, l.text);
  return apNeuBesonderes_(s, jetzt) || apEintragen_(t);   // Geburtstag/Wiederholung, sonst normaler Termin (Code.gs)
}

// Nur zurückgeben, was gerade selbst gesagt wurde: keine anderen Termine, keine Listeninhalte, keine Kennungen.
function apSiriAntwort_(r) {
  if (!r) return { typ: 'text', text: 'Das habe ich nicht verstanden.' };
  if (r.typ === 'eingetragen') return { typ: 'eingetragen', titel: r.titel, wann: r.wann };
  if (r.typ === 'liste2') return { typ: 'text', text: r.titel };
  return { typ: 'text', text: String(r.text || 'Das habe ich nicht verstanden.') };
}

// ── Verwalten (nur mit Hauptcode, aus der App) ──
function apSiriVerwalten_(d) {
  var p = PropertiesService.getScriptProperties();
  if (d.aktion === 'siri_neu') {   // erstellen oder erneuern: der vorige Siri-Code gilt sofort nicht mehr
    var k = 'siri' + (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    p.setProperty('AP_SIRI', k);
    var r = apSiriStatus_();
    r.code = k; r.adresse = apWebAdresse_();
    return r;
  }
  if (d.aktion === 'siri_aus') p.deleteProperty('AP_SIRI');
  else if (d.aktion === 'siri_alt_aus') p.setProperty('AP_SIRI_ALT_AUS', '1');
  else if (d.aktion === 'siri_alt_an') p.deleteProperty('AP_SIRI_ALT_AUS');
  else if (d.aktion !== 'siri_status') return { typ: 'text', text: 'Das verstehe ich nicht.' };
  return apSiriStatus_();
}
function apSiriStatus_() {
  return { typ: 'siri', an: !!apEinstellung_('AP_SIRI'), altAn: !apEinstellung_('AP_SIRI_ALT_AUS'), altZuletzt: apEinstellung_('AP_SIRI_ALT_ZULETZT') };
}

// Alter Siri-Link (Hauptcode in der Adresse): geht, solange er nicht abgeschaltet ist. Merkt sich den Tag der letzten
// Nutzung, damit die App vor dem Abschalten sagen kann, ob ihn noch ein Gerät benutzt.
function apSiriAltOk_() {
  if (apEinstellung_('AP_SIRI_ALT_AUS')) return false;
  var heute = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  if (apEinstellung_('AP_SIRI_ALT_ZULETZT') !== heute) PropertiesService.getScriptProperties().setProperty('AP_SIRI_ALT_ZULETZT', heute);
  return true;
}
