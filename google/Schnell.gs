// ── Schnell: Termine in einem Rutsch lesen + kurzer Zwischenspeicher ─────────
// CalendarApp fragt pro Termin jede Eigenschaft einzeln bei Google an (Titel, Zeit,
// Beschreibung, Erinnerungen …). Bei 30 Terminen sind das über 200 Anfragen.
// Der erweiterte Kalender-Dienst ("Calendar", kostenlos) holt alles mit einer Anfrage.
// Ist der Dienst nicht eingeschaltet, nimmt AP automatisch den alten Weg.
// Kosten: 0 €.

var AP_CACHE_SEK = 60;   // so lange merkt sich AP ein Ergebnis (Änderungen über AP leeren ihn sofort)

function apSchnellDa_() {
  try { return typeof Calendar !== 'undefined' && !!Calendar.Events; } catch (x) { return false; }
}

// Standard-Erinnerungen des Kalenders (für Termine ohne eigene Erinnerung), 6 Std gemerkt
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

// Ein Termin aus dem Kalender-Dienst → dasselbe Format wie apEvJson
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

// Alle Termine zwischen von und bis (optional mit Suchwort q), sortiert nach Beginn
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

// Neuen Termin samt Erinnerungen mit EINER Anfrage anlegen (statt anlegen + 3–4 Erinnerungs-Anfragen).
// Gibt { id, hinweis } zurück, oder null → dann legt Code.gs ihn auf dem alten Weg an.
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
    // Bei Aussetzern (Zeitüberschreitung …) nicht auf dem alten Weg nochmal anlegen – evtl. ist er schon drin
    if (apVoruebergehend_(x)) throw x;   // Robust.gs → klare Meldung, du kannst es nochmal schicken
    console.warn('Schnelles Eintragen ging nicht, nehme CalendarApp: ' + x);
    return null;
  }
}

// ── Zwischenspeicher ─────────────────────────────────────────────────────────
// Jede Änderung über AP erhöht den "Stand", dadurch sind alte Einträge sofort ungültig.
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

// ── Start: alles für den ersten Bildschirm in einer Anfrage ──────────────────
// Heute-Leiste (von/bis aus der App) + Einkaufs- und To-do-Liste + Name
function apStart(d) {
  apTuer_();
  var von = new Date(d.von), bis = new Date(d.bis);
  var r = { typ: 'start', v: AP_VERSION, name: apName_(), listen: { einkauf: apListeAktuell('einkauf'), todo: apListeAktuell('todo') } };
  if (!isNaN(von) && !isNaN(bis) && bis > von && bis - von <= 45 * 86400000) r.termine = apTermineGemerkt(von, bis);
  return r;
}
