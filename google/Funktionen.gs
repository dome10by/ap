// AP – zusätzliche Fähigkeiten: Wiederholen, Ändern/Absagen, Suche, Geburtstage,
// Einkaufs- und To-do-Liste, Termine für Heute-Seite und Kalender. Keine KI, 0 €.

var AP_SUCHFENSTER_TAGE = 90, AP_SUCHFENSTER_WEIT = 400;   // so weit voraus sucht "verschieben"/"absagen": erst in der Nähe, dann im ganzen nächsten Jahr
var AP_LISTEN = { einkauf: 'Einkaufsliste', todo: 'To-do-Liste' };

// ── Hilfen ───────────────────────────────────────────────────────────────────
function apKal() { apTuer_(); return CalendarApp.getDefaultCalendar(); }   // Tür: Code.gs
function apVonAP(ev) { return String(ev.getDescription() || '').indexOf(AP_MARKE) === 0; }

function apEvJson(ev) {
  var vorher = [];
  try { vorher = ev.getPopupReminders() || []; } catch (x) {}
  return {
    id: ev.getId(), titel: ev.getTitle(),
    start: ev.getStartTime().toISOString(), ende: ev.getEndTime().toISOString(),
    ganz: ev.isAllDayEvent(), serie: !!(ev.isRecurringEvent && ev.isRecurringEvent()),
    vonAP: apVonAP(ev), vorher: vorher,
    wann: ev.isAllDayEvent() ? apTagText(ev.getStartTime()) + ' · ganztägig' : apWannText(ev.getStartTime())
  };
}

// Erinnerungen setzen. vorher = Liste von Minuten (aus der App) oder null = wie bisher
function apErinnerungen(ev, start, vorher, nurPuenktlich) {
  var plan = apErinnerungsPlan(start, vorher, nurPuenktlich);
  ev.removeAllReminders();
  plan.minuten.forEach(function (m) { ev.addPopupReminder(m); });
  return plan.text;
}
// Welche Erinnerungen (Minuten vorher) + Satz für den Chat – ohne den Kalender anzufassen
function apErinnerungsPlan(start, vorher, nurPuenktlich) {
  if (vorher && vorher.length) {
    var v = vorher.filter(function (m) { return m > 0; });
    var min = vorher.slice(0, 5).map(function (m) { return Math.max(0, Math.min(40320, parseInt(m, 10) || 0)); })
      .filter(function (m, i, a) { return a.indexOf(m) === i; });   // doppelte raus
    // Liegen alle gewählten Zeiten schon in der Vergangenheit („in 3 Minuten“ + „30 Min vorher“), käme nie etwas: dann pünktlich
    var rest = (start.getTime() - Date.now()) / 60000;
    if (rest > 0 && min.every(function (m) { return m >= rest; })) return { minuten: min.concat([0]), text: 'Dafür ist es zu knapp, ich sag dir pünktlich Bescheid.' };
    return { minuten: min,
             text: v.length ? 'Ich sag dir ' + apVorherText(v[0]) + ' vorher Bescheid.' : 'Ich sag dir pünktlich Bescheid.' };
  }
  if (!nurPuenktlich && (start.getTime() - Date.now()) / 60000 > AP_VORHER_MIN) {
    return { minuten: [0, AP_VORHER_MIN], text: 'Ich sag dir ' + AP_VORHER_MIN + ' Minuten vorher Bescheid – und nochmal pünktlich.' };
  }
  return { minuten: [0], text: 'Ich sag dir pünktlich Bescheid.' };
}
function apVorherText(m) {
  if (m >= 1440 && m % 1440 === 0) return m === 1440 ? '1 Tag' : (m / 1440) + ' Tage';
  if (m >= 60 && m % 60 === 0) return m === 60 ? '1 Stunde' : (m / 60) + ' Stunden';
  return m + ' Minuten';
}

// Tag aus einem Satzteil holen: "morgen", "am Freitag", "am 24.12.", "diese Woche", "am Wochenende"
// Rückgabe { von, bis, name, rest } oder null. rest = Text ohne die Tagesangabe.
var AP_TAG_RE = '(?:heute|übermorgen|morgen|(?:am\\s+|nächsten\\s+|kommenden\\s+|diesen\\s+)?(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)|(?:am\\s+)?\\d{1,2}\\.\\d{1,2}\\.(?:\\d{2,4})?|(?:am\\s+)?\\d{1,2}\\.\\s*(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember))';
function apTagAus(text, jetzt) {
  var t = apNormalisieren(text), m;
  var heute = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  function tag(n) { return new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() + n); }
  var mo = (heute.getDay() + 6) % 7;   // Tage seit Montag
  if ((m = t.match(/\s(diese|dieser)\s+woche(?=[\s.,!?])/i))) return { von: heute, bis: tag(7 - mo), name: 'diese Woche', rest: t.replace(m[0], ' ') };
  if ((m = t.match(/\s(nächste|nächsten|kommende)\s+woche(?=[\s.,!?])/i))) return { von: tag(7 - mo), bis: tag(14 - mo), name: 'nächste Woche', rest: t.replace(m[0], ' ') };
  if ((m = t.match(/\s(am\s+|dieses\s+|übers\s+)?wochenende(?=[\s.,!?])/i))) {
    var sa = heute.getDay() === 0 ? tag(-1) : tag((6 - heute.getDay() + 7) % 7);
    return { von: sa < heute ? heute : sa, bis: new Date(sa.getFullYear(), sa.getMonth(), sa.getDate() + 2), name: 'am Wochenende', rest: t.replace(m[0], ' ') };
  }
  m = t.match(new RegExp('\\s' + AP_TAG_RE + '(?=[\\s.,!?])', 'i'));
  if (!m) return null;
  var e = parseEintrag(m[0] + ' um 12:00 x', new Date(heute.getFullYear(), heute.getMonth(), heute.getDate(), 0, 0, 1));
  if (e.fehler) return null;
  var von = new Date(e.start.getFullYear(), e.start.getMonth(), e.start.getDate());
  return { von: von, bis: new Date(von.getFullYear(), von.getMonth(), von.getDate() + 1), name: apTagText(von), rest: t.replace(m[0], ' '), einTag: true };
}

// Suchtext aufräumen: "das Training", "den Termin beim Zahnarzt" → "training", "zahnarzt"
function apSuchwort(text) {
  var q = String(text || '').toLowerCase().replace(/[„“"?!.,]/g, ' ').replace(/\s+/g, ' ').trim();
  for (var i = 0; i < 3; i++) q = q.replace(/^(den|die|das|dem|der|meinen|meine|mein|meinem|termin|termine|beim|bei|mit|zum|zur|vom|von|um|am|ab|heute|morgen|übermorgen)\s+/, '');
  q = q.replace(/\s+(termin|von heute|von morgen|um \d{1,2}(:\d{2})?( uhr)?|abends?|nachmittags?|vormittags?|mittags?|morgens|früh|nachts?)$/, '').trim();
  return /^(termin|termine|alles|alle|alle termine|sämtliche termine|was)$/.test(q) ? '' : q;   // "lösch alles morgen" → nachfragen, nie alles auf einmal
}

// Steckt nach Abzug der Tagesangabe noch ein Termin-Name drin? ("Training morgen" ja, "Morgen" nein)
function apHatSuchwort(text, jetzt) {
  var tag = apTagAus(text, jetzt || new Date());
  return !!apSuchwort(tag ? tag.rest : text);
}

// Nächsten passenden Termin zu einem Suchwort finden (z. B. "Zahnarzt", "das Training morgen", "den Termin am Freitag")
// Rückgabe { ev, q } – ev null, wenn nichts passt; bei mehreren Treffern am genannten Tag zusätzlich mehrere: [..]
function apFinde(suchtext, jetztArg) {
  var jetzt = jetztArg || new Date();
  var tag = apTagAus(suchtext, jetzt);
  var quelle = ' ' + (tag ? tag.rest : apNormalisieren(suchtext)) + ' ';
  var zm = quelle.match(/\s(?:um|ab)\s+(\d{1,2})(?:[:.](\d{2}))?(?:\s*uhr)?(?=\s)/i);   // "Training morgen um 18 Uhr"
  var zeit = zm ? { h: parseInt(zm[1], 10), m: zm[2] ? parseInt(zm[2], 10) : 0 } : null;
  if (zm) quelle = quelle.replace(zm[0], ' ');
  var q = apSuchwort(quelle);
  if (!q && !tag) return null;
  var von = tag ? (tag.von < jetzt ? new Date(Math.max(tag.von.getTime(), jetzt.getTime() - 12 * 3600000)) : tag.von) : new Date(jetzt.getTime() - 3600000);
  var bis = tag ? tag.bis : new Date(jetzt.getTime() + AP_SUCHFENSTER_TAGE * 86400000);
  var woerter = q ? q.split(/\s+/).filter(function (w) { return w.length >= 3; }) : [];
  function passend(evs) {
    if (!q) return evs;
    var l = evs.filter(function (e) { return e.titel.toLowerCase().indexOf(q) >= 0; });
    if (!l.length && woerter.length) l = evs.filter(function (e) { var t = e.titel.toLowerCase(); return woerter.every(function (w) { return t.indexOf(w) >= 0; }); });
    if (!l.length && woerter.length) l = evs.filter(function (e) {   // Tippfehler: "Zanarzt" findet "Zahnarzt"
      var tw = e.titel.toLowerCase().split(/[\s,.\-–:]+/);
      return woerter.every(function (w) { return tw.some(function (x) { return x.length >= 3 && apAbstand(w, x) <= (w.length >= 6 ? 2 : 1); }); });
    });
    return l;
  }
  var treffer = passend(apTermineLesen(von, bis));   // Schnell.gs: eine Anfrage statt vieler
  if (!treffer.length && !tag) treffer = passend(apTermineLesen(bis, new Date(jetzt.getTime() + AP_SUCHFENSTER_WEIT * 86400000)));   // der Urlaub im Herbst
  if (zeit) {
    var genau = treffer.filter(function (e) { var d = new Date(e.start); return !e.ganz && d.getHours() === zeit.h && d.getMinutes() === zeit.m; });
    if (!genau.length && zeit.h <= 12) genau = treffer.filter(function (e) { var d = new Date(e.start); return !e.ganz && d.getHours() === zeit.h + 12 && d.getMinutes() === zeit.m; });
    if (genau.length) treffer = genau;
  }
  var name = q || (tag ? 'am ' + tag.name : '');
  if (!treffer.length) return { ev: null, q: name, tag: tag };
  var r = { ev: apHole(treffer[0].id, treffer[0].start) || null, q: name, json: treffer[0] };
  // Doppelt eingetragen (gleicher Name, gleiche Zeit) zählt als einer: Nachfragen brächte nur zweimal dieselbe Antwort und danach dieselbe Frage
  var einzeln = treffer.filter(function (e, i) { return treffer.slice(0, i).every(function (x) { return x.titel !== e.titel || +new Date(x.start) !== +new Date(e.start); }); });
  var verschieden = einzeln.filter(function (e, i) { return einzeln.slice(0, i).every(function (x) { return x.id !== e.id; }); });
  if (!tag && verschieden.length > 1) r.mehrere = verschieden.slice(0, 6);
  if (einzeln.length > 1 && (!q || tag)) r.mehrere = einzeln.slice(0, 6);
  r.doppelt = treffer.some(function (x) { return x.id !== treffer[0].id && x.titel === treffer[0].titel && +new Date(x.start) === +new Date(treffer[0].start); });
  return r;
}

// Termin zu id (+ Startzeit bei Serien) holen
function apHole(id, startIso) {
  apTuer_();
  id = String(id || '');
  if (startIso) {
    var s = new Date(startIso);
    var evs = apKal().getEvents(new Date(s.getTime() - 60000), new Date(s.getTime() + 60000));
    for (var i = 0; i < evs.length; i++) if (evs[i].getId() === id) return evs[i];
  }
  return CalendarApp.getEventById(id);
}

// ── Befehle im Chat ─────────────────────────────────────────────────────────
// Liefert eine Antwort oder null (dann versucht AP einen normalen Eintrag).
// ── Der letzte Eintrag (10 Minuten lang), damit „rückgängig“ und „stattdessen“ einen eindeutigen Bezug haben ──
function apMerkeLetzten_(r) {
  var c = CacheService.getScriptCache();
  if (r.typ === 'eingetragen' && r.id) c.put('ap_letzter', JSON.stringify({ id: r.id, start: r.start, serie: !!r.serie, titel: r.titel }), 600);
  else if (r.neueIds) { c.put('ap_letzter', JSON.stringify({ liste: r.name, ids: r.neueIds }), 600); delete r.neueIds; }
  else if (r.typ === 'geaendert' || /abgesagt|abgehakt|gestrichen/.test(r.text || '')) c.remove('ap_letzter');   // danach wäre „der letzte“ nicht mehr eindeutig
  return r;
}
function apLetzterBefehl_(t) {
  var s = t.replace(/[.!]+$/, '').trim(), roh, l = null;
  var weg = /^(?:(?:mach|nimm|bitte)\s+)*(?:(?:den|das|die|meinen)\s+)?(?:(?:letzten?|letztes)\s*(?:eintrag|termin)?\s+|wieder\s+)*(?:rückgängig|zurück)(?:\s+machen)?$|^(?:lösch|lösche)\s+(?:den\s+)?letzten\s+(?:eintrag|termin)$/i.test(s);
  var m = s.match(/^(?:erinner|erinnere|sag)\s+(?:mich|mir)\s+(?:(?:doch|lieber|stattdessen|bitte|daran|bescheid)\s+)*(\S+)\s+(minuten?|min|stunden?|std|tage?)\s+vorher(?:\s+bescheid)?$/i);
  if (!weg && !m) return null;
  var c = CacheService.getScriptCache();
  try { roh = c.get('ap_letzter'); l = roh ? JSON.parse(roh) : null; } catch (x) {}
  if (weg) {
    if (!l) return { typ: 'text', text: 'Ich weiß gerade nicht, welchen Eintrag du meinst. Schreib zum Beispiel: „Sag Zahnarzt ab“' };
    c.remove('ap_letzter');
    if (l.liste) {
      apListeAendern(l.liste, function (x) { for (var i = x.length - 1; i >= 0; i--) if (l.ids.indexOf(x[i].id) >= 0) x.splice(i, 1); });
      return apListeAntwort(l.liste, 'Okay, ist wieder von der Liste runter.');
    }
    return apApi({ aktion: 'loeschen', id: l.id, start: l.start, serie: l.serie });
  }
  var n = apZahl(m[1]); if (!n) return null;
  if (!l || !l.id) return { typ: 'text', text: 'Welchen Termin meinst du? Trag ihn zum Beispiel so ein: „Morgen 9 Uhr Zahnarzt, 30 Minuten vorher erinnern“' };
  var min = Math.round(n * (/^min/i.test(m[2]) ? 1 : /^(std|stunde)/i.test(m[2]) ? 60 : 1440));
  var ev = l.serie ? CalendarApp.getEventSeriesById(l.id) : apHole(l.id, l.start);
  if (!ev) return { typ: 'text', text: 'Den Termin finde ich nicht mehr.' };
  apErinnerungen(ev, new Date(l.start), [min], true);
  return { typ: 'text', text: 'Okay, bei „' + l.titel + '“ sag ich dir jetzt ' + apVorherText(min) + ' vorher Bescheid. 🔔' };
}

// „Milch von der Liste streichen“, „Brot gekauft“: nur wenn genau dieser Eintrag draufsteht
function apVonListe_(s) {
  var m = s.match(/^(?:streich|streiche|lösch|lösche|nimm|entferne?)\s+(.+?)\s+von\s+(?:der|meiner)\s+(.*?)-?\s*liste(?:\s+(?:runter|weg))?$/i)
    || s.match(/^(.+?)\s+von\s+(?:der|meiner)\s+(.*?)-?\s*liste\s+(?:streichen|löschen|entfernen|nehmen|runter)$/i);
  var k = m ? null : s.match(/^(?:ich\s+(?:habe?)\s+)?(?:die\s+|das\s+|den\s+)?(.+?)\s+(?:ist\s+|sind\s+|habe?\s+ich\s+)?(?:schon\s+)?(?:gekauft|abhaken|erledigt)$/i);
  if (!m && !k) return null;
  var was = (m || k)[1].toLowerCase().trim(), name = m && m[2] ? (/^einkaufs?$/i.test(m[2]) ? 'einkauf' : /^to-?do$/i.test(m[2]) ? 'todo' : apListeFinden(m[2])) : null;
  if (m && m[2] && !name) return null;
  var namen = name ? [name] : ['einkauf', 'todo'].concat(apEigeneListen().map(function (x) { return x.name; }));
  for (var i = 0; i < namen.length; i++) {
    var da = apListeAktuell(namen[i]).filter(function (x) { return !x.erledigt && x.text.toLowerCase() === was; });
    if (da.length !== 1) continue;
    var r = apApi({ aktion: m ? 'liste_weg' : 'liste_ab', name: namen[i], id: da[0].id, erledigt: true });
    r.titel = r.text = '„' + da[0].text + '“ ist ' + (m ? 'gestrichen.' : 'abgehakt. ✅');
    return r;
  }
  return m ? { typ: 'text', text: '„' + m[1] + '“ steht nicht auf der Liste.' } : null;
}

// „Bin ich morgen um 16 Uhr frei?“
function apFreiUm_(s, jetzt) {
  var m = s.match(/^(?:bin|sind|habe?|haben)\s+(?:ich|wir)\s+(.+?)\s+(?:frei|zeit|was\s+vor|schon\s+was(?:\s+vor)?|einen\s+termin)\??$/i);
  var z = m && m[1].match(/(?:^|\s)(?:um|ab|gegen)?\s*(\d{1,2})(?:[:.](\d{2}))?\s*uhr(?=\s|$)/i);
  if (!z || +z[1] > 23) return null;
  var tag = apTagAus(m[1].replace(z[0], ' ').trim() || 'heute', jetzt);
  if (!tag || !tag.einTag || tag.rest.trim()) return null;
  var a = new Date(tag.von.getFullYear(), tag.von.getMonth(), tag.von.getDate(), +z[1], +(z[2] || 0)), b = new Date(a.getTime() + 30 * 60000);
  var evs = apTermineLesen(a, b).filter(function (e) { return !e.ganz && new Date(e.start) < b && new Date(e.ende) > a; });
  if (evs.length) return { typ: 'liste', titel: 'Nein, da hast du schon was:', mehr: 0, eintraege: evs.slice(0, 5) };
  return { typ: 'text', text: 'Ja! ' + apWannText(a) + ' ist noch frei. 🌿' };
}

function apBefehle(t, jetzt, vorher) {
  var m;
  var s = t.replace(/([^\d])[.!]+$/, '$1').trim();   // "24.12." behält seinen Punkt

  // Listen anzeigen
  if (/^(was (muss|soll) ich (noch )?(ein)?kaufen|was (brauche?|brauchen|fehlt) (ich |wir |uns |mir )?(noch )?((alles )?(vom|aus dem|im) (supermarkt|laden))?|einkaufsliste|einkauf|meine einkaufsliste|zeig (mir )?(die )?einkaufsliste)\??$/i.test(s))
    return apListeAntwort('einkauf');
  if (/^(was (muss|soll) ich (noch )?(tun|machen|erledigen)|to-?dos?|meine to-?dos?|aufgaben|meine aufgaben|to-?do-?liste|zeig (mir )?(die |meine )?(to-?dos?|aufgaben))\??$/i.test(s))
    return apListeAntwort('todo');

  // „Setz Klopapier auf die Liste“: das Befehlswort gehört nicht zum Eintrag
  if (/\s(auf|in|zur)\s+.*(liste|einkaufszettel|to-?dos?)(\s+hinzu)?$/i.test(s)) s = s.replace(/^(setze?|schreibe?|tue?|füge?|packe?|notiere?)\s+(mir\s+)?(bitte\s+)?/i, '').replace(/\s+hinzu$/i, '');

  // Eigene Listen: "neue Liste Baumarkt", "Baumarkt-Liste", "Bohrer auf die Baumarkt-Liste"
  m = s.match(/^(?:neue|erstelle|leg)\s+(?:eine\s+)?(?:neue\s+)?liste\s+(?:an\s+)?[„"]?(.+?)[“"]?(?:\s+an)?$/i);
  if (m) return apListeAnlegen(m[1]);
  m = s.match(/^(?:zeig\s+(?:mir\s+)?(?:die\s+|meine\s+)?)?(?:liste\s+)?(.+?)(?:-?\s*liste)?\??$/i);
  if (m && apListeFinden(m[1]) && (/liste/i.test(s))) return apListeAntwort(apListeFinden(m[1]));
  var neu = apAufListe_(s);
  if (neu) return apListeHinzu(neu.name, neu.text);

  var runter = apVonListe_(s) || apFreiUm_(s, jetzt);
  if (runter) return runter;

  // Suche: "Wann ist der Zahnarzt?", "Such Zahnarzt"
  m = s.match(/^wann\s+(?:ist|war|sind|waren|habe ich|hab ich|hatte ich)\s+(?:nochmal\s+|noch mal\s+)?(?:der|die|das|den|mein|meine|meinen)?\s*(.+?)\??$/i)
    || s.match(/^(?:such|suche|finde|find)\s+(?:nach\s+)?(.+)$/i);
  if (m) return apSuche(m[1]);

  // Tages-Übersicht: "Was hab ich morgen?", "Was steht am Freitag an?", "Termine nächste Woche", "Bin ich Samstag frei?"
  m = s.match(/^(?:und\s+)?(?:was\s+(?:steht|ist|hab\s+ich|habe\s+ich|haben\s+wir|kommt|mach\s+ich|liegt|läuft|geht)|hab\s+ich|habe\s+ich|bin\s+ich|termine|meine\s+termine|zeig\s+(?:mir\s+)?(?:die\s+|meine\s+)?termine(?:\s+für)?|wie\s+sieht(?:'?s|\s+es)\s+aus)\s+(.+?)\??$/i);
  if (m) {
    var tg = apTagAus(m[1], jetzt);
    var restTg = tg ? tg.rest.replace(/\s(denn|noch|so|eigentlich|alles|an|los|vor|termine|was|etwas|zeit|frei|aus|mit\s+\S+|abends?|nachmittags?|vormittags?|mittags?|morgens|früh|nachts?)(?=\s)/gi, ' ').replace(/\s(denn|noch|so|eigentlich|an|los|vor|termine|was|etwas|zeit|frei|aus)(?=\s)/gi, ' ').trim() : 'x';
    if (tg && !restTg) return apTagesUebersicht(tg, jetzt, /\s(frei|zeit)(\s|$)/i.test(' ' + m[1] + ' ') || /^bin/i.test(s));
  }

  // Relativ verschieben: "verschieb Zahnarzt um eine Stunde (nach hinten)", "Zahnarzt 30 Minuten später"
  var ZE = '(\\d+(?:[.,]5)?|eine|einen|ein|zwei|drei|vier|fünf|sechs|zehn|fünfzehn|zwanzig|dreißig|fünfundvierzig|anderthalb|eineinhalb|halbe)';
  var EH = '(minuten|minute|min|stunden|stunde|std|h|tage|tag|wochen|woche)';
  m = s.match(new RegExp('^(?:verschieb|verschiebe|verleg|verlege|schieb|schiebe)\\s+(.+?)\\s+um\\s+' + ZE + '\\s+' + EH + '(?:\\s+(nach\\s+hinten|später|nach\\s+vorne|vor|früher|eher))?$', 'i'))
    || s.match(new RegExp('^(.+?)\\s+' + ZE + '\\s+' + EH + '\\s+(später|früher|eher|nach\\s+hinten|nach\\s+vorne)(?:\\s+(?:verschieben|legen|schieben))?$', 'i'));
  if (m) m[1] = m[1].replace(/^(?:verschieb|verschiebe|verleg|verlege|schieb|schiebe)\s+/i, '');   // „Verschieb das Training eine Stunde nach hinten“
  if (m) { var um = apVerschiebenUm(m[1], m[2] === 'halbe' ? '0.5' : m[2], m[3], m[4], jetzt, !/^(verschieb|verleg|schieb)/i.test(s)); if (um) return um; }

  // "Zahnarzt ist jetzt am Freitag", "Training ist doch um 19 Uhr"
  m = s.match(/^(.+?)\s+ist\s+(?:jetzt|doch|erst|neu|nun|stattdessen)\s+(.+)$/i);
  if (m && apHatSuchwort(m[1], jetzt) && /\d|heute|morgen|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|halb|viertel|abends|früh|nachmittags/i.test(m[2]))
    return apVerschieben(m[1], m[2].replace(/^(am|um|auf)\s+(?=\S)/i, function (x) { return /^um/i.test(x) ? x : ''; }), jetzt);

  // "Training morgen fällt aus", "das Treffen fällt aus"
  m = s.match(/^(.+?)\s+fällt\s+(.*?)\s*aus$/i);
  if (m && apHatSuchwort((m[1] + ' ' + m[2]).trim(), jetzt)) return apAbsagen((m[1] + ' ' + m[2]).trim());

  // Absagen: "Friseur absagen", "sag Friseur ab", "lösche Friseur"
  m = s.match(/^(.+?)\s+(absagen|löschen|streichen|entfernen|canceln)$/i)
    || s.match(/^(?:sag|sage)\s+(.+?)\s+ab$/i)
    || s.match(/^(?:lösch|lösche|streich|streiche|entferne)\s+(.+)$/i);
  if (m) return apAbsagen(m[1]);

  // Umbenennen: "Zahnarzt umbenennen in Kieferorthopäde"
  m = s.match(/^(.+?)\s+umbenennen\s+in\s+(.+)$/i) || s.match(/^(?:benenn|benenne)\s+(.+?)\s+in\s+(.+?)\s+um$/i);
  if (m) return apUmbenennen(m[1], m[2]);

  // Verschieben: "Zahnarzt auf 10 Uhr verschieben", "verschieb Zahnarzt auf Freitag"
  m = s.match(/^(?:verschieb|verschiebe|verleg|verlege|leg|lege|schieb|schiebe)\s+(.+?)\s+(?:auf|nach)\s+(.+?)(?:\s+um)?$/i);
  if (m) return apVerschieben(m[1], m[2], jetzt);
  m = s.match(/^(.+?)\s+auf\s+(.+?)\s+(verschieben|verlegen|legen)$/i);
  if (m) return apVerschieben(m[1], m[2], jetzt);

  return apNeuBesonderes_(s, jetzt, vorher);
}

// Soll etwas auf eine Liste? Antwort { name, text } oder null (Chat und Siri.gs)
function apAufListe_(s) {
  if (/\s(auf|in|zur)\s+.*(liste|einkaufszettel|to-?dos?)(\s+hinzu)?$/i.test(s)) s = s.replace(/^(setze?|schreibe?|tue?|füge?|packe?|notiere?)\s+(mir\s+)?(bitte\s+)?/i, '').replace(/\s+hinzu$/i, '');
  var m = s.match(/^(.+?)\s+(?:auf|in|zur)\s+(?:die\s+|meine\s+)?(?:liste\s+)?(.+?)(?:-?\s*liste)$/i)
    || s.match(/^(.+?)\s+(?:auf|in|zur)\s+(?:die\s+|meine\s+)?liste\s+(.+)$/i);
  if (m && apListeFinden(m[2])) return { name: apListeFinden(m[2]), text: m[1] };
  // Auf die Einkaufsliste
  m = s.match(/^(.+?)\s+(auf|in|zur)\s+(die\s+|meine\s+|den\s+|meinen\s+)?(einkaufsliste|liste|einkauf|einkaufszettel)$/i)
    || (/\snicht$/i.test(s) ? null : s.match(/^(?:kaufen|einkaufen|kauf|einkauf)[:\s]+(?!gehen$)(.+)$/i));
  if (m) return { name: 'einkauf', text: m[1] };
  // Auf die To-do-Liste
  m = s.match(/^(?:to-?do|aufgabe|task)[:\s]+(.+)$/i)
    || s.match(/^(.+?)\s+(auf|in|zur)\s+(die\s+|meine\s+)?(to-?do-?liste|to-?dos?|aufgaben(?:liste)?)$/i);
  return m ? { name: 'todo', text: m[1] } : null;
}

// Geburtstage und Wiederholungen eintragen, sonst null (Chat und Siri.gs)
function apNeuBesonderes_(s, jetzt, vorher) {
  // Geburtstag: "Mama hat am 3. Mai Geburtstag", "Geburtstag Mama 3.5."
  var m = s.match(/^(.+?)\s+hat\s+(.+?)\s+geburtstag$/i);
  if (m) return apGeburtstag(m[1], m[2], jetzt);
  m = s.match(/^geburtstag\s+(?:von\s+)?(\S+(?:\s\S+)?)\s+(?:am\s+)?(\d.+)$/i);
  if (m) return apGeburtstag(m[1], m[2], jetzt);

  // Wiederholen: "jeden Montag 19 Uhr Müll", "täglich 8 Uhr Tabletten", "jeden 1. Miete"
  if (/(^|\s)(jeden|jede|jedes|täglich|wöchentlich|monatlich|jährlich|werktags|wochenends|montags|dienstags|mittwochs|donnerstags|freitags|samstags|sonntags)(\s|$)/i.test(s)
      || /(^|\s)alle\s+(\d+|zwei|drei|vier)\s+(tage|wochen|monate|jahre)(\s|$)/i.test(s))
    return apWiederholen(s, jetzt, vorher);

  return null;
}

// ── Wiederholen ─────────────────────────────────────────────────────────────
// "jeden Montag 19 Uhr Müll", "montags und donnerstags 18-20 Uhr Training", "werktags 7 Uhr Bus",
// "alle 2 Wochen Freitag Putzen", "jeden zweiten Tag Pflanzen gießen", "täglich 8 Uhr Tabletten bis 31.1.",
// "jeden 1. Miete", "jedes Jahr 3.5. Hochzeitstag"
var AP_WT_RE = '(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)';

function apWiederholen(s, jetzt, vorher) {
  var TAGE = AP_WOCHENTAGE;
  var KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  var WD = [CalendarApp.Weekday.SUNDAY, CalendarApp.Weekday.MONDAY, CalendarApp.Weekday.TUESDAY, CalendarApp.Weekday.WEDNESDAY,
            CalendarApp.Weekday.THURSDAY, CalendarApp.Weekday.FRIDAY, CalendarApp.Weekday.SATURDAY];
  var t = apNormalisieren(s), m;
  var erinnerMich = /\s(erinner(e|n)?\s+(mich|uns)|denk\s+(dran|daran)|vergiss\s+nicht)\s/i.test(t);
  var heute = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  function grossW(w) { return w.charAt(0).toUpperCase() + w.slice(1); }

  // Ende der Serie: "bis 31.1.", "bis zum 3. März", "bis Ende Juni", "bis Jahresende"
  var bis = null;
  if ((m = t.match(/\sbis\s+(?:zum\s+|einschließlich\s+)?(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?=[\s,!?]|\.\s)/i))) {
    var bj = m[3] ? parseInt(m[3], 10) : heute.getFullYear(); if (bj < 100) bj += 2000;
    bis = new Date(bj, parseInt(m[2], 10) - 1, parseInt(m[1], 10));
    if (!m[3] && bis < heute) bis = new Date(bj + 1, bis.getMonth(), bis.getDate());
  } else if ((m = t.match(/\sbis\s+(?:zum\s+)?(\d{1,2})\.?\s+(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)(?:\s+(\d{4}))?(?=[\s.,!?])/i))) {
    bis = new Date(m[3] ? parseInt(m[3], 10) : heute.getFullYear(), AP_MONATE.indexOf(m[2].toLowerCase()), parseInt(m[1], 10));
    if (!m[3] && bis < heute) bis = new Date(bis.getFullYear() + 1, bis.getMonth(), bis.getDate());
  } else if ((m = t.match(/\sbis\s+ende\s+(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)(?=[\s.,!?])/i))) {
    var bm = AP_MONATE.indexOf(m[1].toLowerCase());
    bis = new Date(heute.getFullYear(), bm + 1, 0);
    if (bis < heute) bis = new Date(heute.getFullYear() + 1, bm + 1, 0);
  } else if ((m = t.match(/\sbis\s+(jahresende|ende\s+des\s+jahres|silvester)(?=[\s.,!?])/i))) {
    bis = new Date(heute.getFullYear(), 11, 31);
  }
  if (m && bis) t = t.replace(m[0], ' ');
  var bisText = bis ? ' bis ' + bis.getDate() + '.' + (bis.getMonth() + 1) + '.' + bis.getFullYear() : '';
  var bisEnde = bis ? new Date(bis.getFullYear(), bis.getMonth(), bis.getDate(), 23, 59) : null;

  // Abstand: "alle 2 Wochen", "jeden zweiten Montag", "jede dritte Woche"
  var intervall = 1;
  var ZW = { zwei: 2, zweiten: 2, zweite: 2, zweites: 2, drei: 3, dritten: 3, dritte: 3, drittes: 3, vier: 4, vierten: 4, vierte: 4, viertes: 4 };
  if ((m = t.match(/\salle\s+(\d+|zwei|drei|vier)\s+(tage|wochen|monate|jahre)(?=[\s.,!?])/i))) {
    intervall = parseInt(m[1], 10) || ZW[m[1].toLowerCase()];
    var ers = { tage: ' jeden tag ', wochen: ' jede woche ', monate: ' jeden monat ', jahre: ' jedes jahr ' }[m[2].toLowerCase()];
    t = t.replace(m[0], ers);
  } else if ((m = t.match(/\s(jeden|jede|jedes)\s+(zweiten|zweite|zweites|dritten|dritte|drittes|vierten|vierte|viertes|[2-4]\.(?=\s+(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|woche|tag)\s))\s/i))) {
    intervall = ZW[m[2].toLowerCase()] || parseInt(m[2], 10);   // "jeden 2. Montag" = "jeden zweiten Montag"
    t = t.replace(m[0], ' ' + m[1] + ' ');
  }
  if (!(intervall >= 1 && intervall <= 52)) intervall = 1;

  var regel, beschr, tage = null, art = null;
  var WTLAUF = new RegExp('\\s(?:(?:jeden|jede|immer)\\s+)?' + AP_WT_RE + 's?(?:(?:\\s*,\\s*|\\s+und\\s+|\\s+&\\s+|\\s+sowie\\s+)(?:jeden\\s+)?' + AP_WT_RE + 's?)*(?=[\\s.,!?])', 'i');

  if ((m = t.match(/\s(werktags|jeden\s+werktag|an\s+werktagen|unter\s+der\s+woche|(?:von\s+)?montags?\s+bis\s+freitags?|mo\s*-\s*fr)(?=[\s.,!?])/i))) {
    tage = [1, 2, 3, 4, 5]; beschr = 'werktags'; t = t.replace(m[0], ' ');
  } else if ((m = t.match(/\s(jedes\s+wochenende|am\s+wochenende\s+immer|wochenends)(?=[\s.,!?])/i))) {
    tage = [6, 0]; beschr = 'jedes Wochenende'; t = t.replace(m[0], ' ');
  } else if ((m = t.match(WTLAUF)) && (/jeden|jede|immer/i.test(m[0]) || new RegExp(AP_WT_RE + 's(?=[\\s.,!?]|$)', 'i').test(m[0] + ' '))) {
    tage = [];
    (m[0].match(new RegExp(AP_WT_RE, 'gi')) || []).forEach(function (w) {
      var i = TAGE.indexOf(w.toLowerCase()); if (tage.indexOf(i) < 0) tage.push(i);
    });
    tage.sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7); });   // Montag zuerst
    t = t.replace(/\s(jede\s+woche|wöchentlich)(?=\s)/i, ' ');   // Platzhalter von "alle 2 Wochen"
    var namen = tage.map(function (i) { return grossW(TAGE[i]); });
    beschr = 'jeden ' + (namen.length > 1 ? namen.slice(0, -1).join(', ') + ' und ' + namen[namen.length - 1] : namen[0]);
    if (intervall > 1) beschr = 'alle ' + intervall + ' Wochen ' + tage.map(function (i) { return KURZ[i]; }).join('+');
    t = t.replace(m[0], ' ');
  } else if ((m = t.match(/\s(jeden\s+tag|täglich|jeden\s+morgen|jeden\s+abend|jede\s+nacht|jeden\s+mittag)(?=[\s.,!?])/i))) {
    art = 'tag';
    beschr = intervall > 1 ? 'alle ' + intervall + ' Tage' : 'jeden Tag';
    var tz = /morgen/i.test(m[1]) ? ' morgens ' : /abend/i.test(m[1]) ? ' abends ' : /nacht/i.test(m[1]) ? ' nachts ' : /mittag/i.test(m[1]) ? ' mittags ' : ' ';
    t = t.replace(m[0], tz);
  }

  var e, start;
  if (tage || art === 'tag') {
    // Uhrzeit und Titel aus dem Rest, dann den ersten passenden Tag ab jetzt suchen
    var rest = t.replace(/\s+/g, ' ').trim();
    var basis = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate(), 0, 0, 1);
    e = parseEintrag(rest, basis);   // "täglich ab morgen 8 Uhr", "werktags ab 1.2. 7 Uhr" – sonst ab heute
    if (e.fehler && /wann denn/i.test(e.fehler)) e = parseEintrag(rest + ' um 9:00', basis);
    else if (!e.fehler && e.ohneZeit) e = parseEintrag(rest + ' um 9:00', basis);
    if (e.fehler) e = parseEintrag('heute ' + rest + (/\d/.test(rest) ? '' : ' um 9:00'), basis);
    if (e.fehler) return { typ: 'text', text: e.fehler };
    var abTag = new Date(e.start.getFullYear(), e.start.getMonth(), e.start.getDate());
    var h = e.start.getHours(), mi = e.start.getMinutes();
    for (var off = 0; off <= 14; off++) {
      var d = new Date(abTag.getFullYear(), abTag.getMonth(), abTag.getDate() + off, h, mi);
      if (d > jetzt && (!tage || tage.indexOf(d.getDay()) >= 0)) { start = d; break; }
    }
    var dauer = e.ende ? e.ende - e.start : AP_DAUER_MIN * 60000;
    e.ende = new Date(start.getTime() + dauer);
    e.start = start;
    if (tage) {
      regel = CalendarApp.newRecurrence().addWeeklyRule().onlyOnWeekdays(tage.map(function (i) { return WD[i]; }));
    } else {
      regel = CalendarApp.newRecurrence().addDailyRule();
    }
  } else {
    var text = null, spaeter = null;
    if ((m = t.match(/\s(?:jeden|jedes)\s+(?:monat\s+)?(?:am\s+)?(\d{1,2})\.(?!\d)\s*(?:des\s+monats\s+|im\s+monat\s+)?|\smonatlich\s+am\s+(\d{1,2})\.\s/i))) {
      var n = parseInt(m[1] || m[2], 10);
      if (n < 1 || n > 31) return { typ: 'text', text: 'Den ' + n + '. gibt es nicht. 🙈' };
      regel = CalendarApp.newRecurrence().addMonthlyRule().onlyOnMonthDay(n);
      beschr = intervall > 1 ? 'alle ' + intervall + ' Monate am ' + n + '.' : 'jeden ' + n + '. im Monat';
      var dm = new Date(jetzt.getFullYear(), jetzt.getMonth(), n);
      if (dm.getDate() !== n || dm < heute) dm = new Date(jetzt.getFullYear(), jetzt.getMonth() + 1, n);
      text = t.replace(m[0], ' am ' + dm.getDate() + '.' + (dm.getMonth() + 1) + '.' + dm.getFullYear() + ' ');
      spaeter = t.replace(m[0], ' am ' + n + '.' + ((dm.getMonth() + 1) % 12 + 1) + '.' + (dm.getMonth() === 11 ? dm.getFullYear() + 1 : dm.getFullYear()) + ' ');
    } else if ((m = t.match(/\s(jedes\s+jahr|jährlich)(?=[\s.,!?])/i))) {
      regel = CalendarApp.newRecurrence().addYearlyRule(); beschr = intervall > 1 ? 'alle ' + intervall + ' Jahre' : 'jedes Jahr';
      text = t.replace(m[0], ' ');
    } else if ((m = t.match(/\s(jede\s+woche|wöchentlich)(?=[\s.,!?])/i))) {
      regel = CalendarApp.newRecurrence().addWeeklyRule(); beschr = intervall > 1 ? 'alle ' + intervall + ' Wochen' : 'jede Woche';
      text = t.replace(m[0], ' ');
    } else if ((m = t.match(/\s(jeden\s+monat|monatlich)(?=[\s.,!?])/i))) {
      regel = CalendarApp.newRecurrence().addMonthlyRule(); beschr = intervall > 1 ? 'alle ' + intervall + ' Monate' : 'jeden Monat';
      text = t.replace(m[0], ' ');
    } else {
      return null;
    }
    text = text.replace(/\s+/g, ' ').trim();
    e = parseEintrag(text, jetzt);
    var ohneUhrzeit = (e.fehler && /wann denn/i.test(e.fehler)) || (!e.fehler && e.ohneZeit);
    if (e.fehler && /wann denn/i.test(e.fehler)) { text += ' um 09:00'; e = parseEintrag(text, jetzt); }   // keine Zeit -> 9 Uhr ("09:00": nie auf 21 Uhr schieben)
    else if (ohneUhrzeit) { var e9 = parseEintrag(text + ' um 09:00', jetzt); if (!e9.fehler || spaeter) e = e9; }   // heute schon nach 9: lieber der nächste Termin als 21 Uhr
    if (e.fehler && /vorbei/i.test(e.fehler) && spaeter) e = parseEintrag(spaeter.replace(/\s+/g, ' ').trim() + (ohneUhrzeit ? ' um 09:00' : ''), jetzt);
    if (e.fehler) return { typ: 'text', text: e.fehler };
    if (!e.ende) e.ende = new Date(e.start.getTime() + AP_DAUER_MIN * 60000);
  }

  if (bisEnde && bisEnde < e.start) return { typ: 'text', text: 'Das Ende' + bisText + ' liegt vor dem ersten Termin. 🤔' };
  if (intervall > 1) regel = regel.interval(intervall);
  if (bisEnde) regel = regel.until(bisEnde);
  beschr += bisText;

  var serie = apKal().createEventSeries(e.titel, e.start, e.ende, regel, { description: AP_MARKE + ' (' + beschr + '): "' + s + '"' });
  var hinweis;
  if (e.vorher && !e.vorher.length) { serie.removeAllReminders(); hinweis = 'Ohne Erinnerung – wie gewünscht.'; }
  else hinweis = apErinnerungen(serie, e.start, e.vorher || vorher, erinnerMich);
  return { typ: 'eingetragen', serie: true, titel: e.titel, wann: '🔁 ' + beschr + ' · ab ' + apWannText(e.start, e.ende),
           hinweis: hinweis, id: serie.getId(), start: e.start.toISOString(), ende: e.ende.toISOString() };
}

// ── Geburtstage ─────────────────────────────────────────────────────────────
function apGeburtstag(wer, wann, jetzt) {
  wer = String(wer).replace(/^(mein|meine|meiner)\s+/i, '').trim();
  wer = wer.charAt(0).toUpperCase() + wer.slice(1);
  var datumDa = /\d{1,2}\.\d{1,2}(\.|\s)|\d{1,2}\.?\s+[a-zä]{3}/i.test(wann + ' ');
  var e = parseEintrag(String(wann).replace(/^am\s+/i, '').replace(/(\d{1,2}\.\d{1,2})$/, '$1.') + ' ganztägig Geburtstag', jetzt);
  if (!datumDa || e.fehler) return { typ: 'text', text: 'Wann hat ' + wer + ' Geburtstag? Schreib z. B.: „' + wer + ' hat am 3. Mai Geburtstag“' };
  var start = new Date(e.start.getFullYear(), e.start.getMonth(), e.start.getDate(), 9, 0);   // immer 9:00, auch wenn heute schon später ist
  var titel = '🎂 ' + wer + ' hat Geburtstag';
  var serie = apKal().createEventSeries(titel, start, new Date(start.getTime() + 30 * 60000),
    CalendarApp.newRecurrence().addYearlyRule(), { description: AP_MARKE + ' (Geburtstag): ' + wer });
  serie.removeAllReminders();
  serie.addPopupReminder(0);      // am Tag um 9:00
  serie.addPopupReminder(1440);   // am Vortag um 9:00
  var tage = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  return { typ: 'eingetragen', serie: true, titel: titel,
           wann: '🔁 jedes Jahr am ' + start.getDate() + '.' + (start.getMonth() + 1) + '.',
           hinweis: 'Ich erinnere dich jedes Jahr – am Vortag und am Tag selbst um 9 Uhr. 🎉',
           id: serie.getId(), start: start.toISOString() };
}

// ── Ändern ──────────────────────────────────────────────────────────────────
function apNichtGefunden(q, f) {
  if (f && f.tag) {
    var wann = f.tag.einTag ? (/^(Heute|Morgen|Übermorgen)$/.test(f.tag.name) ? f.tag.name.toLowerCase() : 'am ' + f.tag.name) : f.tag.name;
    var was = f.q && !/^am /.test(f.q) ? 'keinen Termin „' + f.q.charAt(0).toUpperCase() + f.q.slice(1) + '“' : 'keinen Termin';
    return { typ: 'text', text: 'Hm, ' + wann + ' finde ich ' + was + '. 🤔' };
  }
  q = String(q || ''); q = q.charAt(0).toUpperCase() + q.slice(1);
  return { typ: 'text', text: 'Hm, einen Termin „' + q + '“ finde ich im nächsten Jahr nicht. 🤔' };
}

// Mehrere Termine passen → nachfragen, mit Knöpfen zum Antippen
function apWelcher(f, verb, nachsatz) {
  return { typ: 'text', text: 'Da passen mehrere – welchen meinst du?',
           vorschlaege: f.mehrere.slice(0, 4).map(function (e) {
             var d = new Date(e.start);
             return (verb ? verb + ' ' : '') + e.titel + ' ' + apWannKurz(d, new Date()).replace(/ \d{2}:\d{2}$/, '') + (e.ganz ? '' : ' um ' + apDatumText(d).split(' um ')[1]) + (nachsatz || '');
           }) };
}

function apAbsagen(was) {
  var f = apFinde(was);
  if (!f || !f.ev) return apNichtGefunden(f ? f.q : was, f);
  if (f.mehrere) return apWelcher(f, 'Sag', ' ab');
  if (!apVonAP(f.ev)) return { typ: 'text', text: '„' + f.ev.getTitle() + '“ hast du selbst eingetragen – den lösche ich lieber nicht. Das geht im Kalender.' };
  var titel = f.ev.getTitle(), wann = f.json ? f.json.wann : apWannText(f.ev.getStartTime());
  f.ev.deleteEvent();
  return { typ: 'text', text: 'Erledigt – „' + titel + '“ (' + wann + ') ist abgesagt. ' + (f.doppelt ? 'Er stand doppelt da, einer ist noch drin.' : '👋') };
}

function apUmbenennen(was, neu) {
  var f = apFinde(was);
  if (!f || !f.ev) return apNichtGefunden(f ? f.q : was, f);
  if (f.mehrere) return apWelcher(f, '', ' umbenennen in ' + neu);
  var titel = apTitel(' ' + neu + ' ');
  if (!titel) return { typ: 'text', text: 'Wie soll der Termin denn heißen?' };
  f.ev.setTitle(titel);
  return { typ: 'geaendert', text: 'Umbenannt! ✏️', termin: apEvJson(f.ev) };
}

function apVerschieben(was, wohin, jetzt) {
  var f = apFinde(was, jetzt);
  if (!f || !f.ev) {   // kennt AP den Termin nicht, trägt es ihn auf Wunsch neu ein
    var fehlt = apNichtGefunden(f ? f.q : was, f); if (!f || !f.tag) fehlt.vorschlaege = ['Trag ein: ' + apGross(String(was).trim()) + ' ' + wohin]; return fehlt;
  }
  if (f.mehrere) return apWelcher(f, 'Verschieb', ' auf ' + wohin);
  var ev = f.ev, alt = ev.getStartTime(), dauer = ev.getEndTime() - alt;
  var w = apNormalisieren(wohin);
  var neu;
  var tagGenannt = /\s(heute|morgen|übermorgen|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|wochenende|nächste\s+woche|in\s+\S+\s+(tag|tagen|woche|wochen))\s|\d{1,2}\.\d{1,2}\.|\d{1,2}\.?\s+(jan|feb|mär|apr|mai|jun|jul|aug|sep|okt|nov|dez)/i.test(w);
  var zeitGenannt = /\d{1,2}:\d{2}|(^|\s)\d{1,2}\.\d{2}(\s|$)|\d{1,2}\s*(uhr|h\s)|\s(um|gegen|ab)\s+\S|halb\s+\S|viertel|abends|abend|morgens|nachmittags|mittags|früh/i.test(w.replace(/\d{1,2}\.\d{1,2}\.(\d{2,4})?/g, ' '));
  if (!tagGenannt && !zeitGenannt) return { typ: 'text', text: 'Auf wann soll ich „' + ev.getTitle() + '“ verschieben? Z. B. „auf Freitag 10 Uhr“' };
  if (ev.isAllDayEvent()) {   // hat keine Uhrzeit, also zählt nur der Tag
    if (!tagGenannt) return { typ: 'text', text: '„' + ev.getTitle() + '“ geht über den ganzen Tag. Auf welchen Tag soll ich es legen?' };
    var g = parseEintrag(wohin + (zeitGenannt ? '' : ' um 12:00') + ' x', new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate()));
    if (g.fehler) return { typ: 'text', text: g.fehler };
    var t0 = new Date(g.start.getFullYear(), g.start.getMonth(), g.start.getDate());
    ev.setAllDayDates(t0, new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + Math.max(1, Math.round(dauer / 86400000))));
    return { typ: 'geaendert', text: 'Verschoben! 📆' + (zeitGenannt ? ' Es bleibt ganztägig.' : ''), termin: apEvJson(ev) };
  }

  if (tagGenannt && zeitGenannt) {
    var e = parseEintrag(wohin + ' x', jetzt);
    if (e.fehler) return { typ: 'text', text: e.fehler };
    neu = e.start;
  } else if (zeitGenannt) {                    // nur Uhrzeit: gleicher Tag wie bisher
    var e2 = parseEintrag('heute ' + wohin + ' x', new Date(alt.getFullYear(), alt.getMonth(), alt.getDate(), 0, 0, 1));
    if (e2.fehler) return { typ: 'text', text: e2.fehler };
    neu = new Date(alt.getFullYear(), alt.getMonth(), alt.getDate(), e2.start.getHours(), e2.start.getMinutes());
  } else {                                     // nur Tag: gleiche Uhrzeit wie bisher
    var e3 = parseEintrag(wohin + ' um ' + alt.getHours() + ':' + ('0' + alt.getMinutes()).slice(-2) + ' x', jetzt);
    if (e3.fehler) return { typ: 'text', text: e3.fehler };
    neu = new Date(e3.start.getFullYear(), e3.start.getMonth(), e3.start.getDate(), alt.getHours(), alt.getMinutes());
  }
  if (neu <= jetzt) return { typ: 'text', text: 'Hoppla, der Zeitpunkt ist schon vorbei. 🙈' };
  ev.setTime(neu, new Date(neu.getTime() + dauer));
  return { typ: 'geaendert', text: 'Verschoben! 📆', termin: apEvJson(ev) };
}

// "verschieb Zahnarzt um eine Stunde", "Zahnarzt 30 Minuten später", "Training 2 Tage früher"
function apVerschiebenUm(was, zahl, einheit, richtung, jetzt, nurWennGefunden) {
  var n = apZahl(zahl), e = String(einheit).toLowerCase();
  if (!n) return null;
  var min = n * (/^min/.test(e) ? 1 : /^(std|stunde|h)/.test(e) ? 60 : /^tag/.test(e) ? 1440 : 10080);
  if (/früher|vor|eher/i.test(richtung || '')) min = -min;
  var f = apFinde(was, jetzt);
  if ((!f || !f.ev) && nurWennGefunden) return null;   // "Zahnarzt 1 Stunde früher" kann auch ein neuer Eintrag sein
  if (!f || !f.ev) return apNichtGefunden(f ? f.q : was, f);
  if (f.mehrere) return apWelcher(f, 'Verschieb', ' um ' + zahl + ' ' + einheit + (richtung ? ' ' + richtung : ''));
  if (f.ev.isAllDayEvent() && min % 1440) return { typ: 'text', text: 'Ganztägige Termine verschiebe ich nur um ganze Tage.' };
  var alt = f.ev.getStartTime(), dauer = f.ev.getEndTime() - alt;
  var neu = new Date(alt.getTime() + Math.round(min) * 60000);
  if (min % 1440 === 0) neu = new Date(alt.getFullYear(), alt.getMonth(), alt.getDate() + min / 1440, alt.getHours(), alt.getMinutes());   // Zeitumstellung
  if (neu <= jetzt) return { typ: 'text', text: 'Dann wäre er schon vorbei. 🙈' };
  if (f.ev.isAllDayEvent()) f.ev.setAllDayDates(neu, new Date(neu.getFullYear(), neu.getMonth(), neu.getDate() + Math.max(1, Math.round(dauer / 86400000))));
  else f.ev.setTime(neu, new Date(neu.getTime() + dauer));
  return { typ: 'geaendert', text: (min > 0 ? 'Nach hinten geschoben! ⏩' : 'Vorgezogen! ⏪'), termin: apEvJson(f.ev) };
}

// "Was hab ich morgen?", "Was steht am Freitag an?", "Bin ich am Wochenende frei?"
function apTagesUebersicht(tag, jetzt, frei) {
  var von = tag.von < jetzt ? jetzt : tag.von;
  var evs = apTermineLesen(von, tag.bis).filter(function (e) { return new Date(e.ende) > jetzt; });
  var name = tag.einTag ? tag.name : tag.name.charAt(0).toUpperCase() + tag.name.slice(1);
  var kurz = /^(Heute|Morgen|Übermorgen)$/.test(name) ? name : (tag.einTag ? 'Am ' + name : name);
  if (!evs.length) return { typ: 'text', text: (frei ? 'Ja! ' : '') + kurz + ' ist noch nichts eingetragen. 🌿' };
  var titel = (frei ? 'Nicht ganz – ' + kurz.charAt(0).toLowerCase() + kurz.slice(1) : kurz) + (von > tag.von ? ' steht noch an:' : ' steht an:');
  return { typ: 'liste', titel: titel, mehr: Math.max(0, evs.length - 15), eintraege: evs.slice(0, 15) };
}

// ── Suche ───────────────────────────────────────────────────────────────────
function apSuche(q) {
  q = String(q || '').replace(/^(mein(e|en)?\s+)?(nächste[rns]?)\s+/i, '').replace(/^(der|die|das|den|mein|meine|meinen|termin|nach)\s+/i, '').replace(/[?„“"]/g, '').trim();
  if (!q) return { typ: 'text', text: 'Wonach soll ich suchen?' };
  var jetzt = new Date();
  var evs = apTermineLesen(new Date(jetzt.getTime() - 365 * 86400000), new Date(jetzt.getTime() + 365 * 86400000), q);   // Schnell.gs
  if (!evs.length) return { typ: 'text', text: 'Zu „' + q + '“ finde ich nichts – weder im letzten noch im nächsten Jahr. 🤔' };
  var kommend = evs.filter(function (e) { return new Date(e.ende) >= jetzt; });
  var vorbei = evs.filter(function (e) { return new Date(e.ende) < jetzt; });
  var liste = kommend.slice(0, 8).concat(vorbei.slice(-3).reverse());
  return { typ: 'liste', titel: 'Das hab ich zu „' + q + '“ gefunden:', mehr: Math.max(0, evs.length - liste.length),
           eintraege: liste };
}

// ── Listen (Einkauf / To-do / eigene) – gespeichert in den Skripteigenschaften ─
// Eigene Listen stehen in AP_LISTEN_EIGENE als [{ name: 'l_ab12cd', titel: 'Baumarkt' }].
var AP_EIGENE_MAX = 12;
function apEigeneListen() {
  apTuer_();
  var roh = PropertiesService.getScriptProperties().getProperty('AP_LISTEN_EIGENE');
  try { var l = roh ? JSON.parse(roh) : []; return Array.isArray(l) ? l : []; } catch (x) { return []; }
}
function apEigeneSchreiben(l) { apTuer_(); PropertiesService.getScriptProperties().setProperty('AP_LISTEN_EIGENE', JSON.stringify(l)); }
function apEigene(name) { return apEigeneListen().filter(function (x) { return x.name === name; })[0] || null; }
function apListeGibts(name) { return !!AP_LISTEN[name] || !!apEigene(name); }
function apListeTitel(name) { var e = apEigene(name); return AP_LISTEN[name] || (e ? e.titel : 'Liste'); }
// Liste per Titel finden: "Baumarkt", "baumarkt-liste", "Baumarktliste"
function apListeFinden(titel) {
  var q = String(titel || '').toLowerCase().replace(/[„“"]/g, '').replace(/-?\s*liste$/, '').trim();
  if (!q) return null;
  var e = apEigeneListen().filter(function (x) { return x.titel.toLowerCase().replace(/-?\s*liste$/, '') === q; })[0];
  return e ? e.name : null;
}
function apListenUebersicht(text) {
  var alle = [{ name: 'einkauf', titel: 'Einkauf', eigen: false }, { name: 'todo', titel: 'To-dos', eigen: false }]
    .concat(apEigeneListen().map(function (x) { return { name: x.name, titel: x.titel, eigen: true }; }));
  alle.forEach(function (x) { x.offen = apListeLesen(x.name).filter(function (y) { return !y.erledigt; }).length; });
  var geteilt = typeof apGeteilteNamen_ === 'function' ? apGeteilteNamen_() : [];   // Teilen.gs
  alle.forEach(function (x) { if (geteilt.indexOf(x.name) >= 0) x.geteilt = true; });
  return { typ: 'listen', text: text || '', listen: alle };
}
// Namen für eigene Listen prüfen: ohne Anführungszeichen und „-Liste“, nicht wie Einkauf/To-dos, nicht doppelt.
// Liefert { titel } oder { fehler }.
var AP_LISTEN_RESERVIERT = /^(einkauf|einkaufs|einkaufsliste|einkaufszettel|einkaufen|liste|listen|to-?dos?|to-?do-?liste|aufgabe|aufgaben|aufgabenliste)$/i;
function apListenName_(roh, ausser) {
  var t = String(roh || '').replace(/[„“"]/g, '').replace(/\s+/g, ' ').trim();
  var ohne = t.replace(/(?:-\s*|\s+)liste$/i, '').trim().slice(0, 30);   // „Baumarkt-Liste“ heißt Baumarkt, „Packliste“ bleibt
  if (!ohne || /^(an|eine?|neue?)$/i.test(ohne)) return { fehler: 'Wie soll die Liste heißen? Zum Beispiel: „Neue Liste Baumarkt“.' };
  if (AP_LISTEN_RESERVIERT.test(t) || AP_LISTEN_RESERVIERT.test(ohne.replace(/liste$/i, ''))) return { fehler: 'Einkauf und To-dos gibt es schon. Nimm bitte einen anderen Namen.' };
  ohne = ohne.charAt(0).toUpperCase() + ohne.slice(1);
  if (apEigeneListen().some(function (x) { return x.name !== ausser && x.titel.toLowerCase().replace(/-?\s*liste$/, '') === ohne.toLowerCase().replace(/-?\s*liste$/, ''); }))
    return { fehler: 'Die Liste „' + ohne + '“ gibt es schon.' };
  return { titel: ohne };
}
function apListeAnlegen(titel) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var pr = apListenName_(titel);
    if (pr.fehler) return apListenUebersicht(pr.fehler);
    titel = pr.titel;
    var l = apEigeneListen();
    if (l.length >= AP_EIGENE_MAX) return apListenUebersicht('Mehr als ' + AP_EIGENE_MAX + ' eigene Listen gehen leider nicht.');
    var name = 'l_' + Utilities.getUuid().replace(/-/g, '').slice(0, 6);
    l.push({ name: name, titel: titel }); apEigeneSchreiben(l);
  } finally { lock.releaseLock(); }
  var r = apListenUebersicht('Neue Liste „' + titel + '“ ist da. ✨'); r.neu = name; return r;
}
function apListeEntfernen(name) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  var titel;
  try {
    var l = apEigeneListen(), e = l.filter(function (x) { return x.name === name; })[0];
    if (!e) return apListenUebersicht('Diese Liste gibt es nicht (mehr).');
    titel = e.titel;
    apEigeneSchreiben(l.filter(function (x) { return x.name !== name; }));
    PropertiesService.getScriptProperties().deleteProperty('AP_LISTE_' + name);
  } finally { lock.releaseLock(); }
  return apListenUebersicht('Liste „' + titel + '“ ist gelöscht.');
}
function apListeUmbenennen(name, titel) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var l = apEigeneListen();
    if (!l.some(function (x) { return x.name === name; })) return apListenUebersicht('Diese Liste gibt es nicht (mehr).');
    var pr = apListenName_(titel, name);
    if (pr.fehler) return apListenUebersicht(pr.fehler);
    titel = pr.titel;
    l.forEach(function (x) { if (x.name === name) x.titel = titel; }); apEigeneSchreiben(l);
  } finally { lock.releaseLock(); }
  return apListenUebersicht('Umbenannt in „' + titel + '“.');
}

// Wiederkehrende Einträge: abgehakt → tauchen am nächsten Tag / in einer Woche / im nächsten Monat wieder auf
var AP_WIEDER = { tag: 'täglich', woche: 'wöchentlich', monat: 'monatlich' };
function apWiederAb(wieder) {
  var d = new Date(); d.setHours(0, 0, 0, 0);
  if (wieder === 'tag') d.setDate(d.getDate() + 1);
  else if (wieder === 'woche') d.setDate(d.getDate() + 7);
  else d.setMonth(d.getMonth() + 1);
  return d.getTime();
}
function apWiederFaellig(l) {
  var jetzt = Date.now(), geaendert = false;
  l.forEach(function (x) { if (x.erledigt && x.wieder && x.wiederAb && x.wiederAb <= jetzt) { x.erledigt = false; delete x.wiederAb; delete x.plan; geaendert = true; } });   // der Platz im Tag galt für das letzte Mal
  return geaendert;
}

// Liste lesen und fällige Wiederholungen dabei wieder öffnen
function apListeAktuell(name) {
  var l = apListeLesen(name);
  if (apWiederFaellig(l)) { apListeAendern(name, apWiederFaellig); l = apListeLesen(name); }
  return l;
}
function apListeLesen(name) {
  apTuer_();
  var roh = PropertiesService.getScriptProperties().getProperty('AP_LISTE_' + name);
  try { return roh ? JSON.parse(roh) : []; } catch (x) { return []; }
}
// Eine Skripteigenschaft fasst nur ~9 KB, auf dem Gerät ist viel mehr Platz (AP_AUF_GERAET, siehe werkzeug/gast-umgebung.js).
// Wird es zu groß, fallen zuerst alte erledigte Einträge weg. Offenes und Wiederkehrendes verschwindet nie von selbst: Dann passt eben nichts Neues mehr dazu
var AP_LISTE_MAX_BYTES = typeof AP_AUF_GERAET === 'undefined' ? 8000 : 900000, AP_LISTE_MAX = typeof AP_AUF_GERAET === 'undefined' ? 150 : 5000;
function apBytes_(t) { return unescape(encodeURIComponent(t)).length; }
function apListeSchreiben(name, liste) {
  apTuer_();
  var l = liste.slice(), json = JSON.stringify(l);
  while (l.length > AP_LISTE_MAX || apBytes_(json) > AP_LISTE_MAX_BYTES) {
    for (var i = 0; i < l.length && !(l[i].erledigt && !l[i].wieder); i++);
    if (i === l.length) throw new Error('liste voll');   // Robust.gs macht daraus einen verständlichen Satz
    l.splice(i, 1);
    json = JSON.stringify(l);
  }
  if (l.length !== liste.length) { liste.length = 0; Array.prototype.push.apply(liste, l); }
  PropertiesService.getScriptProperties().setProperty('AP_LISTE_' + name, json);
}
function apListeAendern(name, fn) {
  if (!apListeGibts(name)) throw new Error('unbekannte Liste');
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { var l = apListeLesen(name); var r = fn(l); apListeSchreiben(name, l); return r; }
  finally { lock.releaseLock(); }
}
// AP 3.0: Dauer, Frist, geplante Zeit und Vorbereitung hängen als Zusatzfelder am Eintrag. null nimmt ein Feld weg, Unbekanntes und Kaputtes bleibt draußen
function apPlanFelder_(x, w) {
  var zeit = function (t) { return typeof t === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(T([01]\d|2[0-3]):[0-5]\d)?$/.test(t); };
  var ok = { dauer: function (n) { return typeof n === 'number' && n % 1 === 0 && n >= 5 && n <= 600; }, bis: zeit, plan: zeit, frag: zeit, wichtig: function (j) { return j === true; }, zu: function (t) { return typeof t === 'string' && t.length > 0 && t.length <= 120; } };
  Object.keys(ok).forEach(function (k) {
    if (!w || !Object.prototype.hasOwnProperty.call(w, k)) return;
    if (w[k] === null || w[k] === false) delete x[k]; else if (ok[k](w[k])) x[k] = w[k];
  });
}
function apListeAntwort(name, text) {
  var l = apListeAktuell(name);
  var offen = l.filter(function (x) { return !x.erledigt; }).length, eigen = !AP_LISTEN[name], lt = apListeTitel(name);
  var leer = name === 'einkauf' ? 'Deine Einkaufsliste ist leer. 🛒✨' : eigen ? 'Auf „' + lt + '“ steht nichts mehr. ✨' : 'Keine offenen To-dos – stark! 💪';
  return { typ: 'liste2', name: name, listenTitel: lt,
           titel: text || (offen ? (name === 'einkauf' ? 'Das musst du noch kaufen:' : eigen ? 'Auf „' + lt + '“ steht:' : 'Das steht noch an:') : leer),
           eintraege: l };
}
function apListeHinzu(name, text, cid, genau) {   // cid: Kennung von der App, damit ein zweimal gesendeter Eintrag nicht doppelt landet; genau: nicht an Komma/„und“ teilen (Sicherung)
  var teile = genau ? [String(text).trim()].filter(Boolean) : String(text).replace(/^(noch\s+)/i, '').replace(/(\d),(?=\d)/g, '$1\u0001').split(/\s*,\s*|\s+und\s+/i)   // „3,50 €“ bleibt ganz
    .map(function (x) { return x.replace(/\u0001/g, ',').trim().replace(/^[-•]\s*/, ''); }).filter(Boolean)
    .map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); });
  if (!teile.length) return { typ: 'text', text: 'Was soll ich draufschreiben?' };
  var ids = [];
  apListeAendern(name, function (l) {
    if (cid && l.some(function (x) { return x.cid === cid; })) return;   // schon angekommen
    teile.forEach(function (x) { var id = Utilities.getUuid().slice(0, 8); ids.push(id); l.push({ id: id, text: x.slice(0, 300), erledigt: false, zeit: Date.now(), cid: cid ? String(cid).slice(0, 60) : undefined }); });
  });
  var was = teile.length === 1 ? '„' + teile[0] + '“ ist' : teile.length + ' Sachen sind';
  var r = apListeAntwort(name, was + (AP_LISTEN[name] ? ' auf der ' + AP_LISTEN[name] : ' auf „' + apListeTitel(name) + '“') + '. ' + (name === 'einkauf' ? '🛒' : '✅'));
  r.neueIds = ids;   // nur für „rückgängig“, apMerkeLetzten_ nimmt es wieder heraus
  return r;
}

// Wiederholung aus einer Sicherung oder vom Gastmodus: { art, alle, tage, monatstag, bis }. Alles geprüft, sonst null.
function apRegelAus_(x) {
  var art = { tag: 'addDailyRule', woche: 'addWeeklyRule', monat: 'addMonthlyRule', jahr: 'addYearlyRule' }[String(x.art)];
  if (!art) return null;
  var r = CalendarApp.newRecurrence()[art](), w = CalendarApp.Weekday, WT = [w.SUNDAY, w.MONDAY, w.TUESDAY, w.WEDNESDAY, w.THURSDAY, w.FRIDAY, w.SATURDAY];
  var tage = Array.isArray(x.tage) ? x.tage.filter(function (t, i, a) { return WT[t] !== undefined && a.indexOf(t) === i; }) : [];
  if (x.art === 'woche' && tage.length) r = r.onlyOnWeekdays(tage.map(function (t) { return WT[t]; }));
  if (x.art === 'monat' && x.monatstag >= 1 && x.monatstag <= 31) r = r.onlyOnMonthDay(Math.floor(x.monatstag));
  if (x.alle > 1 && x.alle <= 99) r = r.interval(Math.floor(x.alle));
  var bis = x.bis ? new Date(x.bis) : null;
  if (bis && !isNaN(bis)) r = r.until(bis);
  return r;
}

// ── Termin aus dem Formular der App (ohne Text-Verstehen) ───────────────────
// { titel, start (ISO), dauer (Min), ganz, vorher: [Min], wieder: 'tag'|'woche'|'monat'|'jahr' }
function apTerminNeu(d) {
  var titel = String(d.titel || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!titel) return { typ: 'text', text: 'Wie soll der Termin heißen?' };
  var start = new Date(d.start);
  if (isNaN(start)) return { typ: 'text', text: 'Die Zeit verstehe ich nicht.' };
  var ganz = !!d.ganz;
  if (ganz) start = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  var dauer = Math.max(5, Math.min(14 * 1440, parseInt(d.dauer, 10) || AP_DAUER_MIN));
  var ende = new Date(start.getTime() + dauer * 60000);
  var vorher = Array.isArray(d.vorher) && d.vorher.length ? d.vorher : null;
  var kal = apKal(), regel = null, beschrW = '';
  if (d.wieder === 'tag') { regel = CalendarApp.newRecurrence().addDailyRule(); beschrW = 'jeden Tag'; }
  else if (d.wieder === 'woche') { regel = CalendarApp.newRecurrence().addWeeklyRule(); beschrW = 'jede Woche'; }
  else if (d.wieder === 'monat') { regel = CalendarApp.newRecurrence().addMonthlyRule(); beschrW = 'jeden Monat'; }
  else if (d.wieder === 'jahr') { regel = CalendarApp.newRecurrence().addYearlyRule(); beschrW = 'jedes Jahr'; }
  else if (d.regel && typeof d.regel === 'object') { regel = apRegelAus_(d.regel); if (!regel) return { typ: 'text', text: 'Diese Wiederholung kenne ich nicht.', fehler: true }; beschrW = 'wiederholt sich'; }
  var beschr = AP_MARKE + (beschrW ? ' (' + beschrW + ')' : '') + ': Formular in der App';
  var wann = ganz ? apTagText(start) + ' · ganztägig' : apWannText(start);
  if (regel) {
    var serie = ganz ? kal.createAllDayEventSeries(titel, start, regel, { description: beschr })
                     : kal.createEventSeries(titel, start, ende, regel, { description: beschr });
    var h = ganz ? 'Ganztägig, ohne extra Erinnerung.' : apErinnerungen(serie, start, vorher, false);
    return { typ: 'eingetragen', serie: true, titel: titel, wann: '🔁 ' + beschrW + ' · ab ' + wann, hinweis: h, id: serie.getId(), start: start.toISOString() };
  }
  if (ganz) {
    var tage = Math.max(1, Math.round(dauer / 1440));
    var ev = tage > 1 ? kal.createAllDayEvent(titel, start, new Date(start.getFullYear(), start.getMonth(), start.getDate() + tage), { description: beschr })
                      : kal.createAllDayEvent(titel, start, { description: beschr });
    return { typ: 'eingetragen', titel: titel, wann: wann, hinweis: 'Ganztägig, ohne extra Erinnerung.', id: ev.getId(), start: start.toISOString() };
  }
  var neu = apEintragSchnell(titel, start, ende, beschr, apErinnerungsPlan(start, vorher, false));   // Schnell.gs
  if (!neu) {
    var e2 = kal.createEvent(titel, start, ende, { description: beschr });
    neu = { id: e2.getId(), hinweis: apErinnerungen(e2, start, vorher, false) };
  }
  return { typ: 'eingetragen', titel: titel, wann: wann, hinweis: neu.hinweis, id: neu.id, start: start.toISOString() };
}

// ── Wetter für die App (Open-Meteo über Mails.gs, kostenlos) – 30 Min im Zwischenspeicher ──
function apWetterApp() {
  apTuer_();
  var c = CacheService.getScriptCache(), roh = c.get('ap_wetter');
  if (roh) { try { return JSON.parse(roh); } catch (x) {} }
  var tage = apOrt_() ? apWetter_(3) : [];
  var r = { typ: 'wetter', ort: apOrtName_(), tage: tage };
  if (tage.length) c.put('ap_wetter', JSON.stringify(r), 1800);
  return r;
}

// ── Schnittstelle für die App (von doPost aufgerufen) ───────────────────────
function apApi(d) {
  apTuer_();
  var a = d.aktion;
  if (a === 'termine') {
    var von = new Date(d.von), bis = new Date(d.bis);
    if (isNaN(von) || isNaN(bis) || bis - von > 45 * 86400000 || bis <= von) return { typ: 'text', text: 'Zeitraum ungültig.' };
    return { typ: 'termine', termine: apTermineGemerkt(von, bis) };   // Schnell.gs
  }
  if (a === 'aendern') {
    var ev = apHole(d.id, d.start);
    if (!ev) return { typ: 'text', text: 'Den Termin finde ich nicht mehr.' };
    if (d.titel) ev.setTitle(String(d.titel).slice(0, 200));
    if (d.neuStart) {
      var n = new Date(d.neuStart), dauer = ev.getEndTime() - ev.getStartTime();
      if (isNaN(n)) return { typ: 'text', text: 'Die Zeit verstehe ich nicht.' };
      if (ev.isAllDayEvent()) {   // ganztägig bleibt ganztägig (setTime machte daraus einen 24-Stunden-Termin)
        if (n.getHours() || n.getMinutes()) return { typ: 'text', text: 'Ganztägige Termine verschiebe ich nur um ganze Tage.' };
        var tage = Math.max(1, Math.round(dauer / 86400000));
        ev.setAllDayDates(n, new Date(n.getFullYear(), n.getMonth(), n.getDate() + tage));
      } else ev.setTime(n, new Date(n.getTime() + dauer));
    }
    if (d.dauer && !ev.isAllDayEvent()) ev.setTime(ev.getStartTime(), new Date(ev.getStartTime().getTime() + Math.max(5, Math.min(1440, Number(d.dauer) || 30)) * 60000));
    if (d.vorher) apErinnerungen(ev, ev.getStartTime(), d.vorher, true);
    return { typ: 'geaendert', text: 'Gespeichert! ✨', termin: apEvJson(ev) };
  }
  if (a === 'loeschen') {
    if (d.serie) {
      var s = CalendarApp.getEventSeriesById(String(d.id || ''));
      if (!s) return { typ: 'text', text: 'Den Eintrag finde ich nicht mehr.' };
      if (String(s.getDescription() || '').indexOf(AP_MARKE) !== 0) return { typ: 'text', text: 'Den hat nicht AP angelegt – den lösche ich lieber nicht.' };
      var st = s.getTitle(); s.deleteEventSeries();
      return { typ: 'text', text: 'Okay, „' + st + '“ ist komplett raus – auch alle Wiederholungen.' };
    }
    var e = apHole(d.id, d.start);
    if (!e) return { typ: 'text', text: 'Den Eintrag finde ich nicht mehr.' };
    if (!apVonAP(e)) return { typ: 'text', text: 'Den hat nicht AP angelegt – den lösche ich lieber nicht. Das geht im Kalender.' };
    var t = e.getTitle(); e.deleteEvent();
    return { typ: 'text', text: 'Okay, „' + t + '“ ist wieder raus.' };
  }
  if (a === 'suche') return apSuche(d.q);
  if (a === 'liste') return apListeAntwort(d.name);
  if (a === 'liste_neu') { var rn = apListeHinzu(d.name, d.text, d.cid, d.genau === true); delete rn.neueIds; return rn; }
  if (a === 'termin_neu') return apTerminNeu(d);
  if (a === 'wetter') return apWetterApp();
  if (a === 'ziele') return apZieleLesen();                  // Ziele.gs: Gewohnheiten
  if (a === 'ziele_speichern') return apZieleSpeichern(d.ziele);
  if (a === 'listen') return apListenUebersicht();
  if (a === 'liste_anlegen') return apListeAnlegen(d.titel);
  if (a === 'teilen_an' || a === 'teilen_aus' || a === 'teilen_status')   // Teilen.gs
    return typeof apTeilenApi_ === 'function' ? apTeilenApi_(d) : { typ: 'text', text: 'Zum Teilen fehlt in deinem Google-Projekt die Datei „Teilen“ (siehe „AP aktualisieren“).' };
  if (a === 'liste_loeschen') return apListeEntfernen(d.name);
  if (a === 'liste_umbenennen') return apListeUmbenennen(d.name, d.titel);
  if (a === 'liste_plan') {   // { werte: { id: felder } } für einen ganzen Plan oder { id, felder } für einen Eintrag: gilt ganz oder gar nicht, und zurück geht es mit den alten Werten
    apListeAendern(d.name, function (l) {
      var w = d.werte && typeof d.werte === 'object' ? d.werte : {}; if (d.id) { w = {}; w[d.id] = d.felder; }
      l.forEach(function (x) { if (Object.prototype.hasOwnProperty.call(w, x.id)) apPlanFelder_(x, w[x.id]); });
    });
    return apListeAntwort(d.name);
  }
  if (a === 'liste_ab' || a === 'liste_weg' || a === 'liste_aufraeumen' || a === 'liste_wieder' || a === 'liste_text') {
    apListeAendern(d.name, function (l) {
      for (var i = l.length - 1; i >= 0; i--) {
        var x = l[i];
        if (a === 'liste_aufraeumen') { if (x.erledigt && !x.wieder) l.splice(i, 1); }   // Wiederkehrende bleiben
        else if (x.id !== d.id) continue;
        else if (a === 'liste_weg') l.splice(i, 1);
        else if (a === 'liste_text') { var t = String(d.text || '').trim().slice(0, 300); if (t) x.text = t; }
        else if (a === 'liste_wieder') {
          if (AP_WIEDER[d.wieder]) { x.wieder = d.wieder; if (x.erledigt) x.wiederAb = apWiederAb(d.wieder); }   // schon abgehakt: ab jetzt zählen
          else { delete x.wieder; delete x.wiederAb; }
        }
        else {
          x.erledigt = typeof d.erledigt === 'boolean' ? d.erledigt : !x.erledigt;   // App schickt den Wunsch-Zustand mit (doppelt gesendet bleibt richtig)
          if (x.erledigt) x.erledigtAm = Date.now(); else delete x.erledigtAm;   // für die Wochen-Übersicht in der App
          if (x.erledigt && x.wieder) x.wiederAb = apWiederAb(x.wieder); else delete x.wiederAb;
        }
      }
    });
    return apListeAntwort(d.name);
  }
  return null;
}

// Kurzer Satz für Siri (Kurzbefehl liest das Feld "sprich" vor)
function apSprich(r) {
  if (!r) return '';
  var w = function (x) { return String(x || '').split(' · ').join(' ').replace('🔁 ', ''); };
  if (r.typ === 'eingetragen') return 'Erledigt: ' + r.titel.replace('🎂 ', '') + ', ' + w(r.wann) + '.';
  if (r.typ === 'geaendert') return r.text.replace(/[^\wäöüÄÖÜß!.,: ]/g, '').trim() + ' ' + r.termin.titel + ', ' + w(r.termin.wann) + '.';
  if (r.typ === 'liste') return (r.eintraege.length ? r.eintraege.slice(0, 5).map(function (e) { return w(e.wann) + ': ' + e.titel; }).join('. ') : 'Nichts gefunden') + '.';
  if (r.typ === 'listen') return String(r.text || '').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim() || r.listen.map(function (x) { return x.titel; }).join(', ') + '.';
  if (r.typ === 'liste2') {
    var o = r.eintraege.filter(function (x) { return !x.erledigt; }).map(function (x) { return x.text; });
    return r.titel.replace(/[^\wäöüÄÖÜß!.,:„“ -]/g, '').trim() + (o.length ? ' ' + o.join(', ') + '.' : '');
  }
  return String(r.text || '').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();
}
