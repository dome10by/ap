// AP – Was AP über heute weiß: Wetter, Hausaufgaben, Gewohnheiten, To-dos. Nutzt nur, was die App sowieso schon geladen hat, keine zusätzliche Anfrage.
// Daraus entsteht das Morgenbriefing (briefing.js, begleiter.js) und die Antwort auf „Was muss ich heute noch erledigen?“. Früher kam morgens von selbst eine Nachricht im Chat, seit 4.1 steht das Briefing einmal auf „Heute“.
(function () {
  // Reine Logik (auch für die Tests): Daten rein, Nachricht raus
  function bauen(d) {
    var z = [], t = d.termine || [], h = d.aufgaben || [], l = d.todos || [], g = d.gewohnheiten || [];
    if (d.wetter) z.push({ i: d.wetter.icon, b: d.wetter.min + '° bis ' + d.wetter.max + '°',
      t: d.wetter.tipp || (d.wetter.regen >= 30 ? d.wetter.text + ', Regen ' + d.wetter.regen + ' %' : d.wetter.text) });
    if (t.length) z.push({ i: '📅', b: zahl(t.length, 'Termin', 'Termine'), t: kurz(t.map(function (x) { return (x.zeit ? x.zeit + ' ' : '') + x.titel; }), 4), z: 'kal' });
    if (h.length) z.push({ i: '📚', b: zahl(h.length, 'Hausaufgabe', 'Hausaufgaben'), t: kurz(h, 3), z: 'schule' });
    if (l.length) z.push({ i: '✅', b: zahl(l.length, 'To-do offen', 'To-dos offen'), t: kurz(l, 3), z: 'todo' });
    if (g.length) z.push({ i: '🔥', b: zahl(g.length, 'Gewohnheit', 'Gewohnheiten'), t: kurz(g, 3) });
    return { typ: 'tagesplan', text: 'Das ist heute noch dran:', zeilen: z };
  }
  function zahl(n, eins, viele) { return n + ' ' + (n === 1 ? eins : viele); }
  function kurz(liste, max) { return liste.slice(0, max).join(' · ') + (liste.length > max ? ' · +' + (liste.length - max) + ' weitere' : ''); }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { bauen: bauen }; return; }

  if (typeof cacheLesen !== 'function') return;
  function faellig(jetzt) {   // [{ text, in: Tage bis zur Abgabe }]
    try {
      var s = (JSON.parse(localStorage.getItem('ap_schule') || '{}') || {})[kontoKennung()];
      if (!s || s.aus || !window.apSchuleLogik || !apSchuleLogik.an(s)) return [];
      return apSchuleLogik.faellig(s.aufgaben, jetzt).map(function (a) {
        return { text: [a.fach, a.text].filter(Boolean).join(': '), in: apSchuleLogik.abstand(a.bis, jetzt) };
      });
    } catch (e) { return []; }
  }
  function hausaufgaben(jetzt) { return faellig(jetzt).map(function (a) { return a.text + (a.in < 0 ? ' (überfällig)' : a.in === 0 ? ' (heute)' : ' (morgen)'); }); }
  function wetter(tag) {
    try {
      var w = JSON.parse(localStorage.getItem('ap_wetter') || 'null');
      if (!w || w.leer || w.konto !== kontoKennung()) return null;
      return (w.tage || []).filter(function (t) { return t.datum === tag; })[0] || null;
    } catch (e) { return null; }
  }

  // Gewohnheiten, die heute dran und noch nicht abgehakt sind (Speicher von ziele.js)
  function gewohnheiten(jetzt, tag) {
    try {
      var s = JSON.parse(localStorage.getItem('ap_ziele') || 'null');
      if (!s || s.konto !== kontoKennung()) return [];
      return s.ziele.filter(function (x) { return !x.weg && (!x.tage || !x.tage.length || x.tage.indexOf(jetzt.getDay()) >= 0) && (x.erledigt || []).indexOf(tag) < 0; })
        .map(function (x) { return x.name; });
    } catch (e) { return []; }
  }

  function stand(jetzt, tag, w) {
    var h0 = tagAnfang(jetzt), da = HEUTE && HEUTE.tag === tag;
    return {
      wetter: w, aufgaben: hausaufgaben(jetzt), gewohnheiten: gewohnheiten(jetzt, tag),
      termine: (da ? HEUTE.termine : []).filter(function (t) { return amTag(t, h0) && (t.ganz || new Date(t.ende) > jetzt); })
        .map(function (t) { return { zeit: t.ganz || new Date(t.start) < h0 ? '' : hhmm(new Date(t.start)), titel: t.titel }; }),
      todos: (LISTEN.todo || []).filter(function (x) { return !x.erledigt; }).map(function (x) { return x.text; })
    };
  }
  // „Was muss ich heute noch erledigen?“ (verstehen.js): derselbe Überblick für den Rest des Tages, nur was wirklich noch offen ist
  window.apRestVomTag = function () {
    var j = new Date(), r = bauen(stand(j, tagSchluessel(j), null));
    return r.zeilen.length ? r : { typ: 'text', text: 'Für heute ist nichts mehr offen.' };
  };
  window.apTagesDaten = function (j) { var tag = tagSchluessel(j), w = wetter(tag); return { wetter: w && w.tipp ? { tipp: ohneBild(w.tipp) } : null, hausaufgaben: faellig(j), gewohnheiten: gewohnheiten(j, tag) }; };
  function ohneBild(t) { return String(t).replace(/\s*[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]+/gu, '').trim(); }
  window.apWetterAm = function (d) { return wetter(tagSchluessel(d)); };   // Stand der App, null = unbekannt
})();
