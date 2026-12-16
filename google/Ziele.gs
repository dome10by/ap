// AP – Gewohnheiten (tägliche Ziele wie Sport oder Lernen) und Wochenrückblick.
// Die Gewohnheiten liegen in der Skripteigenschaft AP_ZIELE, damit Handy und PC denselben Stand haben
// und die Wochenmail sie kennt. Fokus-Blöcke aus dem Timer sind normale Termine mit „🎯“ vorne im Titel.
//
// Aufbau einer Gewohnheit:
//   { id: 'g_ab12cd', name: 'Sport', icon: '🏃', tage: [1,3,5] (leer = jeden Tag, 0 = Sonntag),
//     erledigt: ['2026-12-14', …], geaendert: ms, weg?: true }
// Zwei Geräte ändern gleichzeitig? Pro Gewohnheit gewinnt die mit dem neueren „geaendert“.
// Gelöschte bleiben 30 Tage als { id, weg: true, geaendert } stehen, damit das andere Gerät sie nicht zurückbringt.

var AP_ZIELE_MAX = 12;          // so viele Gewohnheiten höchstens
var AP_ZIELE_TAGE = 120;        // so weit zurück merkt sich AP die Häkchen
var AP_FOKUS_ZEICHEN = '🎯';

function apZieleRoh_() {
  try { var r = JSON.parse(PropertiesService.getScriptProperties().getProperty('AP_ZIELE') || 'null'); if (r && Array.isArray(r.ziele)) return r; } catch (x) {}
  return { stand: 0, ziele: [] };
}

// Prüft eine Gewohnheit aus der App und macht sie sauber (nie fremde Felder oder riesige Texte speichern)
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

// Für die App: alle Gewohnheiten (ohne gelöschte)
function apZieleLesen() {
  apTuer_();
  var r = apZieleRoh_();
  return { typ: 'ziele', stand: r.stand, ziele: r.ziele.filter(function (z) { return !z.weg; }) };
}

// Die App schickt ihre Liste (auch gelöschte). Zusammenführen, speichern, Ergebnis zurück.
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
    // Skripteigenschaften fassen ~9 KB: notfalls alte Häkchen kürzen, nie Gewohnheiten
    for (var tage = AP_ZIELE_TAGE; apBytes_(JSON.stringify(neu)) > 8800 && tage > 14; tage -= 14) {
      var g = apZielTag_(new Date(Date.now() - tage * 86400000));
      neu.ziele.forEach(function (z) { if (z.erledigt) z.erledigt = z.erledigt.filter(function (d) { return d >= g; }); });
    }
    PropertiesService.getScriptProperties().setProperty('AP_ZIELE', JSON.stringify(neu));
    return { typ: 'ziele', stand: neu.stand, ziele: aktiv };
  } finally { lock.releaseLock(); }
}

// Muss die Gewohnheit an diesem Tag gemacht werden?
function apZielFaellig_(z, d) { return !z.tage || !z.tage.length || z.tage.indexOf(d.getDay()) >= 0; }

// Serie: wie viele fällige Tage am Stück geschafft (heute zählt mit, wenn schon abgehakt; sonst ab gestern)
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

// ── Wochenrückblick für die Sonntagsmail: was in den letzten 7 Tagen geschafft wurde ──
// Läuft im Zeitauslöser (Tür ist dort offen, apWochenMail). Gibt null zurück, wenn es nichts zu erzählen gibt.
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

// HTML-Block „Deine Woche im Rückblick“ für die Mail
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
