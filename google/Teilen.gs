// ── Geteilte Listen: eine eigene Liste mit Freunden gemeinsam sehen und abhaken ──
// Kosten: 0 €. Die Liste bleibt in DEINEM Google-Projekt. Freunde bekommen einen Link mit einem
// eigenen Teilen-Schlüssel nur für diese eine Liste – nie deinen Geheimcode.
//
// Was jemand mit dem Teilen-Link kann:   diese eine Liste lesen, Einträge dazuschreiben, abhaken, löschen.
// Was er NICHT kann:                      Termine, Einkauf, To-dos, andere Listen, Name/Stadt, Code, umbenennen,
//                                         Liste löschen, neu teilen. Alles andere antwortet „Kein Zugriff.“.
// Teilen beenden: Schlüssel wird gelöscht, der alte Link geht sofort nicht mehr.
//
// Gespeichert in der Skripteigenschaft AP_TEILEN: { "<schlüssel>": { name: "l_ab12cd", seit: 1734… } }
// Alle Funktionen hier enden auf "_": google.script.run (Einrichtungsseite) kommt an keine heran.

var AP_TEILEN_MAX = 12;                       // höchstens so viele geteilte Listen
var AP_TEILEN_FORM = /^[a-f0-9]{40}$/;        // Schlüssel: 40 Zeichen hex aus Zufalls-UUIDs (rund 150 Bit)

function apTeilenLesen_() {
  apTuer_();
  var roh = PropertiesService.getScriptProperties().getProperty('AP_TEILEN');
  try { var o = roh ? JSON.parse(roh) : {}; return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (x) { return {}; }
}
function apTeilenSchreiben_(o) { apTuer_(); PropertiesService.getScriptProperties().setProperty('AP_TEILEN', JSON.stringify(o)); }
function apTeilenSchluessel_() {
  var s = '';
  while (s.length < 40) s += Utilities.getUuid().replace(/[^a-f0-9]/gi, '').toLowerCase();
  return s.slice(0, 40);
}
// Nur eigene Listen (l_…) lassen sich teilen – Einkauf und To-dos bleiben privat.
function apTeilbar_(name) { return /^l_[a-z0-9]+$/i.test(String(name || '')) && !!apEigene(name); }

// Welche eigenen Listen gerade geteilt sind (für die Listen-Leiste)
function apGeteilteNamen_() {
  var o = apTeilenLesen_(), n = [];
  Object.keys(o).forEach(function (s) { if (o[s] && n.indexOf(o[s].name) < 0) n.push(o[s].name); });
  return n;
}

// ── Für dich (mit Geheimcode, Tür offen): teilen_an / teilen_aus / teilen_status ──
function apTeilenApi_(d) {
  apTuer_();
  var name = String(d.name || '');
  if (!apTeilbar_(name)) return { typ: 'text', text: 'Teilen geht nur mit eigenen Listen. Leg z. B. „WG-Einkauf“ als neue Liste an.' };
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var o = apTeilenLesen_(), alt = Object.keys(o).filter(function (s) { return o[s] && o[s].name === name; });
    if (d.aktion === 'teilen_status') return { typ: 'geteilt', name: name, schluessel: alt[0] || '' };
    if (d.aktion === 'teilen_aus' || d.neu) {   // beenden oder neuer Link: alte Schlüssel ungültig
      alt.forEach(function (s) { delete o[s]; });
      if (d.aktion === 'teilen_aus') { apTeilenSchreiben_(o); return { typ: 'geteilt', name: name, schluessel: '', text: 'Teilen beendet. Der alte Link geht nicht mehr.' }; }
      alt = [];
    }
    if (alt.length) return { typ: 'geteilt', name: name, schluessel: alt[0] };
    // Aufräumen: Schlüssel von gelöschten Listen fallen weg
    Object.keys(o).forEach(function (s) { if (!o[s] || !apEigene(o[s].name)) delete o[s]; });
    if (Object.keys(o).length >= AP_TEILEN_MAX) return { typ: 'text', text: 'Mehr als ' + AP_TEILEN_MAX + ' geteilte Listen gehen leider nicht.' };
    var neu = apTeilenSchluessel_();
    o[neu] = { name: name, seit: Date.now() };
    apTeilenSchreiben_(o);
    return { typ: 'geteilt', name: name, schluessel: neu };
  } finally { lock.releaseLock(); }
}

// ── Für Freunde (ohne Geheimcode, nur mit Teilen-Schlüssel) ──
// Aus doPost aufgerufen, bevor der Geheimcode geprüft wird. Die Tür geht nur für genau die eine Liste auf,
// und zurück kommt nur, was ein Freund sehen darf (Titel, Einträge, Vorname des Besitzers).
var AP_GETEILT_AKTIONEN = ['geteilt_liste', 'geteilt_neu', 'geteilt_ab', 'geteilt_weg', 'geteilt_aufraeumen'];
function apGeteilt_(d) {
  var zu = { typ: 'text', text: 'Diese Liste ist nicht (mehr) geteilt.', weg: true };
  var s = typeof d.t === 'string' ? d.t : '';
  if (!AP_TEILEN_FORM.test(s) || AP_GETEILT_AKTIONEN.indexOf(d.aktion) < 0) return zu;
  return apMitTuer_(function () {
    var o = apTeilenLesen_();
    var e = Object.prototype.hasOwnProperty.call(o, s) ? o[s] : null;
    if (!e || !apTeilbar_(e.name)) return zu;   // beendet oder Liste gelöscht
    var name = e.name, wer = String(d.wer || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20);
    if (d.aktion === 'geteilt_neu') {
      var text = String(d.text || '').trim().slice(0, 300);
      if (!text) return { typ: 'text', text: 'Was soll ich draufschreiben?' };
      var cid = typeof d.cid === 'string' ? d.cid.slice(0, 60) : '';
      apListeHinzu(name, text, cid);
      if (wer) apListeAendern(name, function (l) { l.forEach(function (x) { if (!x.wer && cid && x.cid === cid) x.wer = wer; }); });
    } else if (d.aktion !== 'geteilt_liste') {
      apListeAendern(name, function (l) {
        for (var i = l.length - 1; i >= 0; i--) {
          var x = l[i];
          if (d.aktion === 'geteilt_aufraeumen') { if (x.erledigt && !x.wieder) l.splice(i, 1); continue; }
          if (x.id !== d.id) continue;
          if (d.aktion === 'geteilt_weg') l.splice(i, 1);
          else {
            x.erledigt = typeof d.erledigt === 'boolean' ? d.erledigt : !x.erledigt;
            if (x.erledigt) { x.erledigtAm = Date.now(); if (wer) x.abVon = wer; } else { delete x.erledigtAm; delete x.abVon; }
            if (x.erledigt && x.wieder) x.wiederAb = apWiederAb(x.wieder); else delete x.wiederAb;
          }
        }
      });
    }
    return apGeteiltAntwort_(name);
  });
}
// Nur diese Felder verlassen dein Google-Projekt
function apGeteiltAntwort_(name) {
  var l = apListeAktuell(name).map(function (x) {
    var r = { id: String(x.id), text: String(x.text || ''), erledigt: !!x.erledigt };
    if (x.wer) r.wer = String(x.wer);
    if (x.abVon) r.abVon = String(x.abVon);
    if (x.cid) r.cid = String(x.cid);   // damit die App ihren eigenen neuen Eintrag wiedererkennt
    if (x.wieder) r.wieder = String(x.wieder);
    return r;
  });
  return { typ: 'geteilt_liste', titel: apListeTitel(name), von: apName_() || '', eintraege: l };
}
