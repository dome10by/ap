// AP – Tagesplan am Morgen: beim ersten Öffnen zwischen 4 und 12 Uhr fasst AP den Tag in einer Chat-Nachricht zusammen.
// Nutzt nur, was die App sowieso schon geladen hat (Heute-Leiste, To-dos, Wetter, Hausaufgaben). Keine zusätzliche Anfrage.
// Aus- und einschalten: Einstellungen → „Tagesplan am Morgen“.
(function () {
  var VON = 4, BIS = 12, WETTER_WARTEN = 6000;

  // Reine Logik (auch für die Tests): Daten rein, Nachricht raus
  function bauen(d) {
    var z = [], t = d.termine || [], h = d.aufgaben || [], l = d.todos || [], g = d.gewohnheiten || [];
    if (d.wetter) z.push({ i: d.wetter.icon, b: d.wetter.min + '° bis ' + d.wetter.max + '°',
      t: d.wetter.tipp || (d.wetter.regen >= 30 ? d.wetter.text + ', Regen ' + d.wetter.regen + ' %' : d.wetter.text) });
    if (t.length) z.push({ i: '📅', b: zahl(t.length, 'Termin', 'Termine'), t: kurz(t.map(function (x) { return (x.zeit ? x.zeit + ' ' : '') + x.titel; }), 4), z: 'kal' });
    else z.push({ i: '🌿', b: 'Keine Termine', t: 'Der Tag gehört dir.', z: 'kal' });
    if (h.length) z.push({ i: '📚', b: zahl(h.length, 'Hausaufgabe', 'Hausaufgaben'), t: kurz(h, 3), z: 'schule' });
    if (l.length) z.push({ i: '✅', b: zahl(l.length, 'To-do offen', 'To-dos offen'), t: kurz(l, 3), z: 'todo' });
    if (g.length) z.push({ i: '🔥', b: zahl(g.length, 'Gewohnheit', 'Gewohnheiten'), t: kurz(g, 3) });
    return { typ: 'tagesplan', text: 'Guten Morgen' + (d.name ? ', ' + d.name : '') + '! Das ist dein Tag:', zeilen: z };
  }
  function zahl(n, eins, viele) { return n + ' ' + (n === 1 ? eins : viele); }
  function kurz(liste, max) { return liste.slice(0, max).join(' · ') + (liste.length > max ? ' · +' + (liste.length - max) + ' weitere' : ''); }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { bauen: bauen }; return; }

  if (typeof zeige !== 'function' || typeof cacheLesen !== 'function') return;
  function aus() { try { return localStorage.getItem('ap_tagesplan') === 'aus'; } catch (e) { return false; } }
  // Gemerkt im Konto-Zwischenspeicher: anderes Konto = eigener Tagesplan
  function dran() {
    var j = new Date();
    return !!K && !aus() && j.getHours() >= VON && j.getHours() < BIS && cacheLesen('tagesplan') !== tagSchluessel(j);
  }
  function hausaufgaben(jetzt) {
    try {
      var s = (JSON.parse(localStorage.getItem('ap_schule') || '{}') || {})[kontoKennung()];
      if (!s || s.aus || !window.apSchuleLogik || !apSchuleLogik.an(s)) return [];
      return apSchuleLogik.faellig(s.aufgaben, jetzt).map(function (a) {
        var n = apSchuleLogik.abstand(a.bis, jetzt);
        return [a.fach, a.text].filter(Boolean).join(': ') + (n < 0 ? ' (überfällig)' : n === 0 ? ' (heute)' : ' (morgen)');
      });
    } catch (e) { return []; }
  }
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

  var uhrwerk = null, seit = 0;
  function pruefen() {
    clearTimeout(uhrwerk);
    if (document.hidden || !dran()) { seit = 0; return; }
    var jetzt = new Date(), tag = tagSchluessel(jetzt), w = wetter(tag);
    var bereit = HEUTE && HEUTE.tag === tag && LISTEN.todo;   // Stand von heute, nicht der gespeicherte von gestern
    if (bereit && !seit) seit = Date.now();
    var tippt = !!document.querySelector('#chat .tippt');      // nicht zwischen Frage und Antwort
    if (!bereit || tippt || (!GAST && !w && Date.now() - seit < WETTER_WARTEN)) { uhrwerk = setTimeout(pruefen, 700); return; }
    seit = 0;
    cacheSchreiben('tagesplan', tag);
    var r = bauen(stand(jetzt, tag, w)); if (r.zeilen.length === 1 && r.zeilen[0].b === 'Keine Termine') return;   // nichts zu sagen: dann auch kein Punkt am Chat
    zeige(zeile('ap'), r); merke({ wer: 'ap', r: r, zeit: Date.now() });
  }
  function stand(jetzt, tag, w) {
    var h0 = tagAnfang(jetzt), da = HEUTE && HEUTE.tag === tag;
    return {
      name: apName().trim(), wetter: w, aufgaben: hausaufgaben(jetzt), gewohnheiten: gewohnheiten(jetzt, tag),
      termine: (da ? HEUTE.termine : []).filter(function (t) { return amTag(t, h0) && (t.ganz || new Date(t.ende) > jetzt); })
        .map(function (t) { return { zeit: t.ganz || new Date(t.start) < h0 ? '' : hhmm(new Date(t.start)), titel: t.titel }; }),
      todos: (LISTEN.todo || []).filter(function (x) { return !x.erledigt; }).map(function (x) { return x.text; })
    };
  }
  // „Was muss ich heute noch erledigen?“ (verstehen.js): derselbe Überblick für den Rest des Tages, nur was wirklich noch offen ist
  window.apRestVomTag = function () {
    var j = new Date(), d = stand(j, tagSchluessel(j), null), r = bauen(d); if (!d.termine.length) r.zeilen = r.zeilen.filter(function (z) { return z.b !== 'Keine Termine'; });
    return r.zeilen.length ? Object.assign(r, { text: 'Das ist heute noch dran:' }) : { typ: 'text', text: 'Für heute ist nichts mehr offen.' };
  };
  window.apWetterAm = function (d) { return wetter(tagSchluessel(d)); };   // Stand der App, null = unbekannt
  document.addEventListener('visibilitychange', function () { setTimeout(pruefen, 300); });
  window.addEventListener('online', function () { setTimeout(pruefen, 300); });
  setInterval(function () { if (!uhrwerk || !seit) pruefen(); }, 60000);   // AP blieb über Nacht offen

  // Schalter in den Einstellungen
  var widget = document.querySelector('#blattThema .widgetbox');
  if (widget) {
    var vor = widget.previousElementSibling, reihe = el('label', 'schul-schalter'), an = el('input'); reihe.id = 'tagesplanWahl'; an.type = 'checkbox'; an.setAttribute('switch', ''); an.checked = !aus();
    an.onchange = function () { try { localStorage.setItem('ap_tagesplan', an.checked ? 'an' : 'aus'); } catch (e) {} haptik(); pruefen(); };
    reihe.appendChild(el('span', null, 'Tagesplan am Morgen')); reihe.appendChild(an);
    [reihe, el('div', 'hinweisleise', 'Beim ersten Öffnen am Morgen zeigt dir AP ' + (GAST ? 'deine Termine und To‑dos' : 'Wetter, Termine und To-dos') + ' in einer Nachricht.')].forEach(function (x) { vor.parentNode.insertBefore(x, vor); });
  }
  document.addEventListener('DOMContentLoaded', pruefen);   // schule.js lädt mit defer
  if (document.readyState === 'complete') pruefen();
})();
