// ── Home-Widget: Farben aus der App merken und dem Widget (Scriptable) Termine + Listen liefern ──
// Kosten: 0 €. Die App schickt nach jedem Farbwechsel { aktion: 'design', thema, modus, akzent }.
// Das Widget fragt { aktion: 'widget' } – beides nur mit Geheimcode (doPost), wie alles andere.

var AP_THEMEN = ['mitternacht', 'sonne', 'lila', 'oled', 'ozean', 'rose', 'kaffee', 'graphit', 'aurora', 'rubin', 'gold'];
var AP_MODI = ['auto', 'hell', 'dunkel'];

// Nur bekannte Werte speichern – was anderes kommt, wird zum Standard
function apDesignSauber_(d) {
  d = d || {};
  var thema = d.thema === 'wald' ? 'aurora' : d.thema;   // Wald ging in Aurora auf
  return {
    thema: AP_THEMEN.indexOf(thema) >= 0 ? thema : 'mitternacht',
    modus: AP_MODI.indexOf(d.modus) >= 0 ? d.modus : 'auto',
    akzent: /^#[0-9a-f]{6}$/i.test(String(d.akzent || '')) ? String(d.akzent).toLowerCase() : ''
  };
}
function apDesignLesen_() {
  apTuer_();   // Code.gs
  var roh = PropertiesService.getScriptProperties().getProperty('AP_DESIGN');
  try { return apDesignSauber_(roh ? JSON.parse(roh) : null); } catch (x) { return apDesignSauber_(null); }
}
function apDesignSpeichern_(d) {
  apTuer_();
  var neu = apDesignSauber_(d), p = PropertiesService.getScriptProperties();
  if (p.getProperty('AP_DESIGN') !== JSON.stringify(neu)) p.setProperty('AP_DESIGN', JSON.stringify(neu));
  return { ok: true, design: neu };
}

// Alles fürs Widget in einer Antwort: Farben, die nächsten Termine (heute bis übermorgen), offene Einträge
function apWidget_() {
  apTuer_();
  var jetzt = new Date(), bis = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 3);
  var termine = apTermineGemerkt(jetzt, bis)   // Schnell.gs (mit Zwischenspeicher)
    .filter(function (t) { return new Date(t.ende) > jetzt; })
    .slice(0, 8)
    .map(function (t) { return { titel: t.titel, start: t.start, ende: t.ende, ganz: !!t.ganz }; });
  var offen = function (name) {
    try { return apListeAktuell(name).filter(function (x) { return !x.erledigt; }).map(function (x) { return x.text; }); }
    catch (x) { return []; }
  };
  var einkauf = offen('einkauf'), todo = offen('todo');
  return {
    typ: 'widget', design: apDesignLesen_(), name: typeof apName_ === 'function' ? apName_() : '',
    termine: termine,
    einkauf: { anzahl: einkauf.length, erste: einkauf.slice(0, 3) },
    todo: { anzahl: todo.length, erste: todo.slice(0, 3) },
    stand: jetzt.toISOString()
  };
}
