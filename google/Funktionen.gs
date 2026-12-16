// AP – zusätzliche Fähigkeiten: Wiederholen, Ändern/Absagen, Suche, Geburtstage,
// Einkaufs- und To-do-Liste, Termine für Heute-Seite und Kalender. Keine KI, 0 €.

var AP_SUCHFENSTER_TAGE = 90;   // so weit voraus sucht "verschieben"/"absagen"
var AP_LISTEN = { einkauf: 'Einkaufsliste', todo: 'To-do-Liste' };

// ── Hilfen ───────────────────────────────────────────────────────────────────
function apKal() { return CalendarApp.getDefaultCalendar(); }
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

// Nächsten passenden Termin zu einem Suchwort finden (z. B. "Zahnarzt")
function apFinde(suchtext) {
  var q = String(suchtext || '').toLowerCase()
    .replace(/^(den|die|das|meinen|meine|mein|termin|termine|beim|bei|mit|zum|zur|vom|von|der)\s+/g, '')
    .replace(/^(den|die|das|meinen|meine|mein|termin|beim|bei|mit|zum|zur)\s+/g, '')
    .replace(/[„“"?!.]/g, '').trim();
  if (!q) return null;
  var jetzt = new Date();
  var evs = apKal().getEvents(new Date(jetzt.getTime() - 3600000), new Date(jetzt.getTime() + AP_SUCHFENSTER_TAGE * 86400000));
  var woerter = q.split(/\s+/).filter(function (w) { return w.length >= 3; });
  var treffer = evs.filter(function (e) { return e.getTitle().toLowerCase().indexOf(q) >= 0; });
  if (!treffer.length && woerter.length) {
    treffer = evs.filter(function (e) {
      var t = e.getTitle().toLowerCase();
      return woerter.every(function (w) { return t.indexOf(w) >= 0; });
    });
  }
  return treffer.length ? { ev: treffer[0], q: q } : { ev: null, q: q };
}

// Termin zu id (+ Startzeit bei Serien) holen
function apHole(id, startIso) {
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
function apBefehle(t, jetzt, vorher) {
  var m;
  var s = t.replace(/([^\d])[.!]+$/, '$1').trim();   // "24.12." behält seinen Punkt

  // Listen anzeigen
  if (/^(was (muss|soll) ich (noch )?(ein)?kaufen|einkaufsliste|einkauf|meine einkaufsliste|zeig (mir )?(die )?einkaufsliste)\??$/i.test(s))
    return apListeAntwort('einkauf');
  if (/^(was (muss|soll) ich (noch )?(tun|machen|erledigen)|to-?dos?|meine to-?dos?|aufgaben|meine aufgaben|to-?do-?liste|zeig (mir )?(die |meine )?(to-?dos?|aufgaben))\??$/i.test(s))
    return apListeAntwort('todo');

  // Auf die Einkaufsliste
  m = s.match(/^(.+?)\s+(auf|in|zur)\s+(die\s+|meine\s+)?(einkaufsliste|liste|einkauf|einkaufszettel)$/i)
    || s.match(/^(?:kaufen|einkaufen|kauf|einkauf)[:\s]+(.+)$/i);
  if (m) return apListeHinzu('einkauf', m[1]);

  // Auf die To-do-Liste
  m = s.match(/^(?:to-?do|aufgabe|task)[:\s]+(.+)$/i)
    || s.match(/^(.+?)\s+(auf|in|zur)\s+(die\s+|meine\s+)?(to-?do-?liste|to-?dos?|aufgaben(?:liste)?)$/i);
  if (m) return apListeHinzu('todo', m[1]);

  // Suche: "Wann ist der Zahnarzt?", "Such Zahnarzt"
  m = s.match(/^wann\s+(?:ist|war|sind|waren|habe ich|hab ich|hatte ich)\s+(?:nochmal\s+|noch mal\s+)?(?:der|die|das|den|mein|meine|meinen)?\s*(.+?)\??$/i)
    || s.match(/^(?:such|suche|finde|find)\s+(?:nach\s+)?(.+)$/i);
  if (m) return apSuche(m[1]);

  // Absagen: "Friseur absagen", "sag Friseur ab", "lösche Friseur"
  m = s.match(/^(.+?)\s+(absagen|löschen|streichen|entfernen|canceln)$/i)
    || s.match(/^(?:sag|sage)\s+(.+?)\s+ab$/i)
    || s.match(/^(?:lösch|lösche|streich|streiche|entferne)\s+(.+)$/i);
  if (m) return apAbsagen(m[1]);

  // Umbenennen: "Zahnarzt umbenennen in Kieferorthopäde"
  m = s.match(/^(.+?)\s+umbenennen\s+in\s+(.+)$/i) || s.match(/^(?:benenn|benenne)\s+(.+?)\s+in\s+(.+?)\s+um$/i);
  if (m) return apUmbenennen(m[1], m[2]);

  // Verschieben: "Zahnarzt auf 10 Uhr verschieben", "verschieb Zahnarzt auf Freitag"
  m = s.match(/^(?:verschieb|verschiebe|leg|lege)\s+(.+?)\s+auf\s+(.+?)(?:\s+um)?$/i);
  if (m) return apVerschieben(m[1], m[2], jetzt);
  m = s.match(/^(.+?)\s+auf\s+(.+?)\s+(verschieben|verlegen|legen)$/i);
  if (m) return apVerschieben(m[1], m[2], jetzt);

  // Geburtstag: "Mama hat am 3. Mai Geburtstag", "Geburtstag Mama 3.5."
  m = s.match(/^(.+?)\s+hat\s+(.+?)\s+geburtstag$/i);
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
  } else if ((m = t.match(/\s(jeden|jede|jedes)\s+(zweiten|zweite|zweites|dritten|dritte|drittes|vierten|vierte|viertes)\s/i))) {
    intervall = ZW[m[2].toLowerCase()];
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
    e = parseEintrag('heute ' + rest, basis);
    if (e.fehler && /wann denn|vorbei/i.test(e.fehler)) e = parseEintrag('heute ' + rest + ' um 9:00', basis);
    if (!e.fehler && e.ohneZeit) e = parseEintrag('heute ' + rest + ' um 9:00', basis);
    if (e.fehler) return { typ: 'text', text: e.fehler };
    var h = e.start.getHours(), mi = e.start.getMinutes();
    for (var off = 0; off <= 14; off++) {
      var d = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() + off, h, mi);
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
    if (e.fehler && /wann denn/i.test(e.fehler)) { text += ' um 9:00'; e = parseEintrag(text, jetzt); }   // keine Zeit -> 9 Uhr
    else if (!e.fehler && e.ohneZeit) e = parseEintrag(text + ' um 9:00', jetzt);
    if (e.fehler && /vorbei/i.test(e.fehler) && spaeter) e = parseEintrag(spaeter.replace(/\s+/g, ' ').trim() + ' um 9:00', jetzt);
    if (e.fehler) return { typ: 'text', text: e.fehler };
    if (!e.ende) e.ende = new Date(e.start.getTime() + AP_DAUER_MIN * 60000);
  }

  if (bisEnde && bisEnde < e.start) return { typ: 'text', text: 'Das Ende' + bisText + ' liegt vor dem ersten Termin. 🤔' };
  if (intervall > 1) regel = regel.interval(intervall);
  if (bisEnde) regel = regel.until(bisEnde);
  beschr += bisText;

  var serie = apKal().createEventSeries(e.titel, e.start, e.ende, regel, { description: AP_MARKE + ' (' + beschr + '): "' + s + '"' });
  var hinweis = apErinnerungen(serie, e.start, vorher, erinnerMich);
  return { typ: 'eingetragen', serie: true, titel: e.titel, wann: '🔁 ' + beschr + ' · ab ' + apWannText(e.start, e.ende),
           hinweis: hinweis, id: serie.getId(), start: e.start.toISOString(), ende: e.ende.toISOString() };
}

// ── Geburtstage ─────────────────────────────────────────────────────────────
function apGeburtstag(wer, wann, jetzt) {
  wer = String(wer).replace(/^(mein|meine|meiner)\s+/i, '').trim();
  wer = wer.charAt(0).toUpperCase() + wer.slice(1);
  var datumDa = /\d{1,2}\.\d{1,2}(\.|\s)|\d{1,2}\.?\s+[a-zä]{3}/i.test(wann + ' ');
  var e = parseEintrag(String(wann).replace(/^am\s+/i, '').replace(/(\d{1,2}\.\d{1,2})$/, '$1.') + ' um 9 Geburtstag', jetzt);
  if (!datumDa || e.fehler) return { typ: 'text', text: 'Wann hat ' + wer + ' Geburtstag? Schreib z. B.: „' + wer + ' hat am 3. Mai Geburtstag“' };
  var start = e.start;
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
function apNichtGefunden(q) {
  return { typ: 'text', text: 'Hm, ich finde keinen Termin „' + q + '“ in den nächsten ' + Math.round(AP_SUCHFENSTER_TAGE / 30) + ' Monaten. 🤔' };
}

function apAbsagen(was) {
  var f = apFinde(was);
  if (!f || !f.ev) return apNichtGefunden(f ? f.q : was);
  if (!apVonAP(f.ev)) return { typ: 'text', text: '„' + f.ev.getTitle() + '“ hast du selbst eingetragen – den lösche ich lieber nicht. Das geht im Kalender.' };
  var titel = f.ev.getTitle(), wann = apWannText(f.ev.getStartTime());
  f.ev.deleteEvent();
  return { typ: 'text', text: 'Erledigt – „' + titel + '“ (' + wann + ') ist abgesagt. 👋' };
}

function apUmbenennen(was, neu) {
  var f = apFinde(was);
  if (!f || !f.ev) return apNichtGefunden(f ? f.q : was);
  var titel = apTitel(' ' + neu + ' ');
  if (!titel) return { typ: 'text', text: 'Wie soll der Termin denn heißen?' };
  f.ev.setTitle(titel);
  return { typ: 'geaendert', text: 'Umbenannt! ✏️', termin: apEvJson(f.ev) };
}

function apVerschieben(was, wohin, jetzt) {
  var f = apFinde(was);
  if (!f || !f.ev) return apNichtGefunden(f ? f.q : was);
  var ev = f.ev, alt = ev.getStartTime(), dauer = ev.getEndTime() - alt;
  var w = ' ' + wohin + ' ';
  var neu;
  var tagGenannt = /\s(heute|morgen|übermorgen|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|in\s+\S+\s+(tag|tagen|woche|wochen))\s|\d{1,2}\.\d{1,2}\.|\d{1,2}\.?\s+(jan|feb|mär|apr|mai|jun|jul|aug|sep|okt|nov|dez)/i.test(w);
  var zeitGenannt = /\d{1,2}[:.]\d{2}|\d{1,2}\s*(uhr|h\s)|\sum\s+\S|halb\s+\S|viertel|abends|morgens|nachmittags|mittags|früh/i.test(w);
  if (!tagGenannt && !zeitGenannt) return { typ: 'text', text: 'Auf wann soll ich „' + ev.getTitle() + '“ verschieben? Z. B. „auf Freitag 10 Uhr“' };
  if (ev.isAllDayEvent()) return { typ: 'text', text: 'Ganztägige Termine verschiebe ich lieber nicht – das geht im Kalender.' };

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

// ── Suche ───────────────────────────────────────────────────────────────────
function apSuche(q) {
  q = String(q || '').replace(/^(der|die|das|den|mein|meine|meinen|termin|nach)\s+/i, '').replace(/[?„“"]/g, '').trim();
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

// ── Listen (Einkauf / To-do) – gespeichert in den Skripteigenschaften ───────
function apListeLesen(name) {
  var roh = PropertiesService.getScriptProperties().getProperty('AP_LISTE_' + name);
  try { return roh ? JSON.parse(roh) : []; } catch (x) { return []; }
}
function apListeSchreiben(name, liste) {
  PropertiesService.getScriptProperties().setProperty('AP_LISTE_' + name, JSON.stringify(liste.slice(-150)));
}
function apListeAendern(name, fn) {
  if (!AP_LISTEN[name]) throw new Error('unbekannte Liste');
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { var l = apListeLesen(name); var r = fn(l); apListeSchreiben(name, l); return r; }
  finally { lock.releaseLock(); }
}
function apListeAntwort(name, text) {
  var l = apListeLesen(name);
  var offen = l.filter(function (x) { return !x.erledigt; }).length;
  var leer = name === 'einkauf' ? 'Deine Einkaufsliste ist leer. 🛒✨' : 'Keine offenen To-dos – stark! 💪';
  return { typ: 'liste2', name: name, titel: text || (offen ? (name === 'einkauf' ? 'Das musst du noch kaufen:' : 'Das steht noch an:') : leer),
           eintraege: l };
}
function apListeHinzu(name, text, cid) {   // cid: Kennung von der App, damit ein zweimal gesendeter Eintrag nicht doppelt landet
  var teile = String(text).replace(/^(noch\s+)/i, '').split(/\s*,\s*|\s+und\s+/i)
    .map(function (x) { return x.trim().replace(/^[-•]\s*/, ''); }).filter(Boolean)
    .map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); });
  if (!teile.length) return { typ: 'text', text: 'Was soll ich draufschreiben?' };
  apListeAendern(name, function (l) {
    if (cid && l.some(function (x) { return x.cid === cid; })) return;   // schon angekommen
    teile.forEach(function (x) { l.push({ id: Utilities.getUuid().slice(0, 8), text: x.slice(0, 120), erledigt: false, zeit: Date.now(), cid: cid ? String(cid).slice(0, 60) : undefined }); });
  });
  var was = teile.length === 1 ? '„' + teile[0] + '“ ist' : teile.length + ' Sachen sind';
  return apListeAntwort(name, was + ' auf der ' + AP_LISTEN[name] + '. ' + (name === 'einkauf' ? '🛒' : '✅'));
}

// ── Schnittstelle für die App (von doPost aufgerufen) ───────────────────────
function apApi(d) {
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
      ev.setTime(n, new Date(n.getTime() + dauer));
    }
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
  if (a === 'liste_neu') return apListeHinzu(d.name, d.text, d.cid);
  if (a === 'liste_ab' || a === 'liste_weg' || a === 'liste_aufraeumen') {
    apListeAendern(d.name, function (l) {
      for (var i = l.length - 1; i >= 0; i--) {
        if (a === 'liste_aufraeumen') { if (l[i].erledigt) l.splice(i, 1); }
        else if (l[i].id === d.id) {
          if (a === 'liste_weg') l.splice(i, 1);
          else l[i].erledigt = typeof d.erledigt === 'boolean' ? d.erledigt : !l[i].erledigt;   // App schickt den Wunsch-Zustand mit (doppelt gesendet bleibt richtig)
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
  if (r.typ === 'liste2') {
    var o = r.eintraege.filter(function (x) { return !x.erledigt; }).map(function (x) { return x.text; });
    return r.titel.replace(/[^\wäöüÄÖÜß!.,:„“ -]/g, '').trim() + (o.length ? ' ' + o.join(', ') + '.' : '');
  }
  return String(r.text || '').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();
}
