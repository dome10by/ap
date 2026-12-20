// AP – Schule: Stundenplan (Fächer pro Tag) und Hausaufgaben mit Abgabedatum.
// Läuft komplett in der App, die Daten bleiben auf dem Gerät (localStorage, je AP-Konto getrennt).
// Kein Update am Google-Teil nötig, nichts geht an einen Server.
//
//  • Heute-Leiste: Karte „Schule“ mit den Fächern von heute (ab 15 Uhr: vom nächsten Schultag)
//    und Karten für Hausaufgaben, die heute/morgen fällig oder überfällig sind – mit Haken zum Abhaken
//  • Blatt „Schule“: Hausaufgaben eintragen (Fach, Aufgabe, bis wann – „Nächste Stunde“ rechnet AP aus dem Stundenplan aus),
//    abhaken mit Rückgängig, Stundenplan Mo–Fr bearbeiten
//  • Chat: „HA Mathe S. 42 bis Freitag“ oder „Hausaufgabe Deutsch Aufsatz“ landet direkt bei den Hausaufgaben
(function (wurzel) {
  'use strict';

  // ── Reine Logik (ohne Seite, auch in Node testbar) ──
  var TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], TAGE_LANG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var FAECHER = ['Mathe', 'Deutsch', 'Englisch', 'Französisch', 'Spanisch', 'Latein', 'Biologie', 'Bio', 'Chemie', 'Physik', 'Geschichte', 'Erdkunde', 'Geografie', 'Geo',
    'Politik', 'Sozialkunde', 'Wirtschaft', 'Informatik', 'Info', 'Kunst', 'Musik', 'Sport', 'Religion', 'Reli', 'Ethik', 'Philosophie', 'Technik', 'BWL', 'VWL', 'Pädagogik', 'Psychologie'];
  var SCHULSCHLUSS = 15;   // ab 15 Uhr zeigt die Heute-Leiste den nächsten Schultag

  function zz(n) { return (n < 10 ? '0' : '') + n; }
  function tag0(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function schluessel(d) { return d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()); }
  function ausSchluessel(s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function abstand(s, jetzt) { var d = ausSchluessel(s); return d ? Math.round((d - tag0(jetzt)) / 864e5) : 0; }   // ganze Kalendertage (Zeitumstellung egal)
  function klein(s) { return String(s || '').toLowerCase().trim(); }
  function leerPlan() { return { 1: [], 2: [], 3: [], 4: [], 5: [] }; }

  // Fach im Plan wiedererkennen: „mathe“ = „Mathe“, „Mathematik“ ≈ „Mathe“
  function fachGleich(a, b) {
    a = klein(a); b = klein(b);
    if (!a || !b) return false;
    if (a === b) return true;
    return a.length >= 3 && b.length >= 3 && (a.indexOf(b) === 0 || b.indexOf(a) === 0);
  }
  function alleFaecher(plan) {
    var l = [];
    for (var t = 1; t <= 5; t++) (plan && plan[t] || []).forEach(function (f) { if (!l.some(function (x) { return klein(x) === klein(f); })) l.push(f); });
    return l;
  }
  // Nächster Tag (ab morgen), an dem das Fach dran ist – sonst null
  function naechsteStunde(plan, fach, jetzt) {
    if (!fach) return null;
    for (var i = 1; i <= 14; i++) {
      var d = plus(tag0(jetzt), i), w = d.getDay();
      if (w >= 1 && w <= 5 && (plan[w] || []).some(function (f) { return fachGleich(f, fach); })) return d;
    }
    return null;
  }
  // Welcher Schultag gehört in die Heute-Leiste? Heute bis 15 Uhr, sonst der nächste Tag mit Fächern
  function schultag(plan, jetzt) {
    var start = jetzt.getHours() < SCHULSCHLUSS ? 0 : 1;
    for (var i = start; i <= start + 7; i++) {
      var d = plus(tag0(jetzt), i), w = d.getDay();
      if (w >= 1 && w <= 5 && (plan[w] || []).length) return { tag: d, abstand: i, faecher: plan[w] };
    }
    return null;
  }
  function tagWort(d, jetzt, lang) {
    var n = Math.round((tag0(d) - tag0(jetzt)) / 864e5);
    if (n === 0) return 'heute';
    if (n === 1) return 'morgen';
    if (n === -1) return 'gestern';
    if (n === 2) return 'übermorgen';
    if (n > 2 && n < 7) return lang ? TAGE_LANG[d.getDay()] : TAGE[d.getDay()];
    return (lang ? TAGE_LANG[d.getDay()] + ', ' : TAGE[d.getDay()] + ' ') + d.getDate() + '.' + (d.getMonth() + 1) + '.';
  }

  // Datum am Ende eines Textes: „bis Freitag“, „zum 19.12.“, „für morgen“, „nächste Stunde“, „in 3 Tagen“
  var WT = { sonntag: 0, so: 0, montag: 1, mo: 1, dienstag: 2, di: 2, mittwoch: 3, mi: 3, donnerstag: 4, do: 4, freitag: 5, fr: 5, samstag: 6, sa: 6 };
  var DATUM = new RegExp('(?:^|\\s+)(?:(?:bis|zum|zur|für|fuer|am|auf)\\s+)?(?:(?:den|nächsten|nächste|naechsten|kommenden|kommende)\\s+)?(' +
    'heute|morgen|übermorgen|uebermorgen|nächste\\s+stunde|nächstes\\s+mal|naechste\\s+stunde|nächste\\s+woche|naechste\\s+woche|' +
    'in\\s+\\d{1,2}\\s+tag(?:en)?|in\\s+(?:einer|1|zwei|2)\\s+wochen?|' +
    'montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|mo|di|mi|do|fr|sa|so|' +
    '\\d{1,2}\\.\\s?\\d{1,2}\\.?(?:\\d{2,4})?)\\s*[.!]?$', 'i');
  function datumAus(wort, plan, fach, jetzt) {
    var w = klein(wort).replace(/\s+/g, ' '), h = tag0(jetzt), m;
    if (w === 'heute') return { tag: h };
    if (w === 'morgen') return { tag: plus(h, 1) };
    if (w === 'übermorgen' || w === 'uebermorgen') return { tag: plus(h, 2) };
    if (/stunde|mal/.test(w)) { var n = naechsteStunde(plan, fach, jetzt); return n ? { tag: n, stunde: true } : { tag: plus(h, 1) }; }
    if (/woche/.test(w)) return { tag: plus(h, /zwei|2/.test(w) ? 14 : 7) };
    if ((m = /^in (\d+) tag/.exec(w))) return { tag: plus(h, +m[1]) };
    if (w in WT) { var diff = (WT[w] - h.getDay() + 7) % 7 || 7; return { tag: plus(h, diff) }; }
    if ((m = /^(\d{1,2})\.\s?(\d{1,2})\.?(\d{2,4})?$/.exec(w))) {
      var j = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : h.getFullYear();
      var d = new Date(j, +m[2] - 1, +m[1]);
      if (d.getMonth() !== +m[2] - 1) return null;   // 31.2. gibt es nicht
      if (!m[3] && d < h) d = new Date(j + 1, +m[2] - 1, +m[1]);   // 10.1. im Dezember = nächstes Jahr
      return { tag: d };
    }
    return null;
  }

  // „HA Mathe S. 42 Nr. 3 bis Freitag“ → { fach, text, bis, stunde }. Kein Hausaufgaben-Satz → null
  var ANFANG = /^\s*(?:hausaufgaben?|hausi|ha|hü)\s*(?::|-|–)?\s+(.+)$/i;
  function verstehe(satz, plan, jetzt) {
    var m = ANFANG.exec(String(satz || '')); if (!m) return null;
    plan = plan || leerPlan();
    var rest = m[1].trim(), fach = '', d = null, kurz = !/^\s*hausaufgabe/i.test(satz);
    if (/^(?:anzeigen|zeigen|ansehen|liste|übersicht|was|welche|offen|\?)/i.test(rest)) return null;
    // Fach: „in/für Mathe“ irgendwo oder das erste Wort, wenn es ein Fach ist
    var bekannte = alleFaecher(plan).concat(FAECHER);
    function finde(wort) { wort = String(wort || '').replace(/[:,.!]+$/, ''); for (var i = 0; i < bekannte.length; i++) if (fachGleich(wort, bekannte[i]) && klein(wort).length >= 2) return i < alleFaecher(plan).length ? bekannte[i] : gross(wort); return ''; }
    var mf = /(?:^|\s)(?:in|für|fürs|fuer)\s+([^\s,.:]+)/i.exec(rest);
    if (mf && finde(mf[1]) && !DATUM.test(' ' + mf[0].trim())) { fach = finde(mf[1]); rest = (rest.slice(0, mf.index) + rest.slice(mf.index + mf[0].length)).trim(); }
    else { var erstes = rest.split(/\s+/)[0]; if (finde(erstes)) { fach = finde(erstes); rest = rest.slice(erstes.length).replace(/^\s*[:,\-–]?\s*/, ''); } }
    var md = DATUM.exec(rest);
    if (md) { var x = datumAus(md[1], plan, fach, jetzt); if (x) { d = x; d.genannt = true; rest = rest.slice(0, md.index).trim(); } }
    if (kurz && !fach && !d) return null;   // „ha ha“ ist keine Hausaufgabe
    if (!d) { var n = naechsteStunde(plan, fach, jetzt); d = n ? { tag: n, stunde: true } : { tag: plus(tag0(jetzt), 1) }; }
    rest = rest.replace(/^\s*(?:machen|erledigen)\s*$/i, '').replace(/\s+(?:machen|erledigen)$/i, '').trim();
    return { fach: fach, text: rest ? gross(rest) : (fach ? 'Hausaufgabe' : ''), bis: schluessel(d.tag), stunde: !!d.stunde, datum: !!d.genannt };
  }
  function gross(s) { s = String(s || '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); }

  // Was zeigt die Heute-Leiste? Offene Aufgaben bis morgen (und überfällige), früheste zuerst
  function faellig(aufgaben, jetzt) {
    return (aufgaben || []).filter(function (a) { return !a.erledigt && abstand(a.bis, jetzt) <= 1; })
      .sort(function (a, b) { return a.bis < b.bis ? -1 : a.bis > b.bis ? 1 : 0; });
  }
  // Gruppen für die Liste im Blatt
  function gruppen(aufgaben, jetzt) {
    var g = [['Überfällig', []], ['Heute', []], ['Morgen', []], ['Diese Woche', []], ['Später', []], ['Erledigt', []]];
    (aufgaben || []).slice().sort(function (a, b) { return a.bis < b.bis ? -1 : a.bis > b.bis ? 1 : 0; }).forEach(function (a) {
      var n = abstand(a.bis, jetzt);
      g[a.erledigt ? 5 : n < 0 ? 0 : n === 0 ? 1 : n === 1 ? 2 : n < 7 ? 3 : 4][1].push(a);
    });
    g[5][1].reverse();
    return g.filter(function (x) { return x[1].length; });
  }

  var LOGIK = { verstehe: verstehe, naechsteStunde: naechsteStunde, schultag: schultag, faellig: faellig, gruppen: gruppen, fachGleich: fachGleich,
    alleFaecher: alleFaecher, schluessel: schluessel, tagWort: tagWort, leerPlan: leerPlan, abstand: abstand };
  if (typeof module !== 'undefined' && module.exports) { module.exports = LOGIK; return; }
  wurzel.apSchuleLogik = LOGIK;

  // ── Ab hier: in der App ──
  if (typeof zeichneHeute !== 'function' || typeof blattAuf !== 'function' || !document.getElementById('heuteKarten')) return;
  function $(id) { return document.getElementById(id); }
  function knoten(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var NS = 'http://www.w3.org/2000/svg';
  function bild(name) { var s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); var u = document.createElementNS(NS, 'use'); u.setAttribute('href', '#i-' + name); s.appendChild(u); return s; }
  function tipp(stark) { try { if (typeof haptik === 'function') haptik(stark); } catch (e) {} }
  var bewegungAus = wurzel.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Icons in den vorhandenen SVG-Vorrat
  (function () {
    var ICONS = {
      schule: '<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4.3c1.5 1.4 3.4 2.2 5.5 2.2s4-.8 5.5-2.2v-4.3M21.5 9.5v5"/>',
      heft: '<path d="M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6z"/><path d="M6 3.5v17M9.5 8h5.5M9.5 11.5h5.5"/>',
      plan: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M3.5 9.5h17M9.5 9.5v10M15 9.5v10"/>'
    };
    var vorrat = document.querySelector('svg symbol') && document.querySelector('svg symbol').parentNode; if (!vorrat) return;
    Object.keys(ICONS).forEach(function (n) {
      if (document.getElementById('i-' + n)) return;
      var s = document.createElementNS(NS, 'symbol'); s.setAttribute('id', 'i-' + n); s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = ICONS[n]; vorrat.appendChild(s);
    });
  })();

  // ── Speichern: je AP-Konto eigener Stand, nur auf diesem Gerät ──
  function konto() { try { return typeof kontoKennung === 'function' ? kontoKennung() : ''; } catch (e) { return ''; } }
  function alles() { try { return JSON.parse(localStorage.getItem('ap_schule') || '{}') || {}; } catch (e) { return {}; } }
  // Die Konto-Kennung hängt am Geheimcode. Nach einem Code-Wechsel ist es dasselbe AP (gleiche Adresse): Daten mitnehmen.
  function adr() { var t = typeof API === 'string' ? API : '', h = 5381; for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return t ? h.toString(36) : ''; }
  function laden() {
    var a = alles(), k = konto(), s = a[k], x = adr();
    if (!s && x) {
      var alt = Object.keys(a).filter(function (n) { return a[n] && a[n].adr === x; }).pop();
      if (alt) { s = a[k] = a[alt]; delete a[alt]; }
    }
    if (s && x && s.adr !== x) s.adr = x;
    if (s) try { localStorage.setItem('ap_schule', JSON.stringify(a)); } catch (e) {}
    s = s || {};
    return { adr: x, plan: s.plan || leerPlan(), aufgaben: Array.isArray(s.aufgaben) ? s.aufgaben : [], aus: !!s.aus, gesehen: !!s.gesehen };
  }
  var S = laden(), S_KONTO = konto();
  function speichern() {
    var a = alles(); a[S_KONTO] = S;
    try { localStorage.setItem('ap_schule', JSON.stringify(a)); } catch (e) {}
  }
  function aktuell() { if (S_KONTO !== konto()) { S = laden(); S_KONTO = konto(); } return S; }
  // Erledigte nach 30 Tagen still wegräumen, damit nichts ewig wächst
  (function () {
    var vor = S.aufgaben.length, jetzt = new Date();
    S.aufgaben = S.aufgaben.filter(function (a) { return !a.erledigt || abstand(a.bis, jetzt) > -30; });
    if (S.aufgaben.length !== vor) speichern();
  })();
  function benutzt() { return alleFaecher(S.plan).length > 0 || S.aufgaben.length > 0; }
  function neueId() { return 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  // ── Stil (nur Farb-Variablen der Themen) ──
  var css = document.createElement('style');
  css.textContent = [
    '.hkarte.schulkarte { background: linear-gradient(160deg, rgba(var(--akzent-rgb), .16), var(--karte) 70%); }',
    '.hkarte .zeit .ico { width: 13px; height: 13px; vertical-align: -2px; margin-right: 4px; stroke-width: 2.4; }',
    '.schulkarte .was { font-weight: 600; }',
    '.schulkarte.einrichten .was { color: var(--leise); font-weight: 500; font-size: 14px; }',
    '.hkarte.hakarte { position: relative; padding-right: 44px; cursor: pointer; }',
    '.hakarte .zeit.rot { color: var(--rot); background: var(--feld); }',
    '.hakarte .fach { display: block; margin-top: 8px; font-size: 12px; font-weight: 700; letter-spacing: .3px; color: var(--leise); text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.hakarte .fach + .was { margin-top: 1px; }',
    '.hakarte .haken { position: absolute; top: 10px; right: 10px; width: 28px; height: 28px; }',
    '.hakarte.erledigt { opacity: .55; }',
    '.hakarte.erledigt .was { text-decoration: line-through; }',
    '.hkarte.schulweg { transition: opacity .25s ease, transform .25s ease, width .3s ease .15s, margin .3s ease .15s, padding .3s ease .15s; }',
    '.hkarte.schulweg.zu { opacity: 0; transform: scale(.9); width: 0; padding-left: 0; padding-right: 0; margin-right: -10px; border-width: 0; overflow: hidden; }',
    '#blattSchule .umschalter { margin: 0 0 6px; }',
    '#blattSchule .schulteil[hidden] { display: none; }',
    '#blattSchule textarea, #blattSchule input[type=date] { width: 100%; padding: 12px 14px; border: 1px solid var(--linie); border-radius: 14px; background: var(--karte); color: var(--text); font: inherit; font-size: 17px; outline: none; }',
    '#blattSchule textarea { resize: none; min-height: 50px; line-height: 1.35; }',
    '#blattSchule textarea:focus, #blattSchule input:focus { border-color: var(--akzent); }',
    '#blattSchule .knoepfe { margin-top: 0; }',
    '#blattSchule .pille { transition: background .15s, color .15s, transform .12s; }',
    '#blattSchule .pille:active { transform: scale(.94); }',
    '#blattSchule .pille.klein { font-size: 13px; padding: 5px 10px; }',
    '#blattSchule .datumzeile { display: none; margin-top: 8px; }',
    '#blattSchule .datumzeile.an { display: block; }',
    '.ha-gruppe { margin-top: 18px; }',
    '.ha-gruppe h3 { margin: 0 0 8px; font-size: 13px; font-weight: 700; letter-spacing: .5px; text-transform: uppercase; color: var(--leise); display: flex; justify-content: space-between; align-items: baseline; }',
    '.ha-gruppe h3.rot { color: var(--rot); }',
    '.ha-gruppe h3 button { border: 0; background: none; color: var(--akzent); font-size: 14px; font-weight: 600; text-transform: none; letter-spacing: 0; padding: 0; }',
    '.ha-zeile { display: flex; align-items: center; gap: 12px; background: var(--karte); border: 1px solid var(--linie); border-radius: 16px; padding: 11px 12px 11px 14px; margin-bottom: 8px;',
    '  transition: opacity .25s ease, transform .25s ease; }',
    '.ha-zeile.neu { animation: rein .3s cubic-bezier(.2,.8,.3,1.2) backwards; }',
    '.ha-zeile.weg { opacity: 0; transform: translateX(30px); }',
    '.ha-zeile .mitte { flex: 1; min-width: 0; }',
    '.ha-zeile .t { font-size: 16px; line-height: 1.3; overflow-wrap: anywhere; }',
    '.ha-zeile .u { font-size: 13px; color: var(--leise); margin-top: 3px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }',
    '.ha-zeile .u .ff { font-weight: 700; color: var(--akzent); background: rgba(var(--akzent-rgb), .14); border-radius: 7px; padding: 1px 7px; }',
    '.ha-zeile .u .rot { color: var(--rot); font-weight: 600; }',
    '.ha-zeile.erledigt .t { text-decoration: line-through; color: var(--leise); }',
    '.ha-zeile .weg-knopf { flex: none; border: 0; background: none; color: var(--leise); padding: 6px; border-radius: 10px; }',
    '.ha-zeile .weg-knopf .ico { width: 19px; height: 19px; }',
    '.ha-leer { text-align: center; color: var(--leise); padding: 22px 10px 8px; font-size: 15px; line-height: 1.45; }',
    '.ha-leer .ico { width: 34px; height: 34px; color: var(--akzent); display: block; margin: 0 auto 8px; }',
    '.plan-tag { background: var(--karte); border: 1px solid var(--linie); border-radius: 16px; padding: 12px 14px; margin-top: 10px; }',
    '.plan-tag.heute { border-color: rgba(var(--akzent-rgb), .7); box-shadow: 0 0 0 3px rgba(var(--akzent-rgb), .14); }',
    '.plan-tag b { display: flex; justify-content: space-between; align-items: baseline; font-size: 15px; margin-bottom: 8px; }',
    '.plan-tag b small { font-size: 12px; font-weight: 600; color: var(--leise); }',
    '.plan-tag .faecher { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }',
    '.plan-tag .fachchip { display: inline-flex; align-items: center; gap: 2px; border: 1px solid var(--linie); background: var(--feld); border-radius: 14px; padding: 5px 4px 5px 11px; font-size: 14px; color: var(--text); }',
    '.plan-tag .fachchip.neu { animation: plopp .22s cubic-bezier(.3,1.6,.5,1) backwards; }',
    '.plan-tag .fachchip .nr { font-size: 11px; font-weight: 700; color: var(--leise); margin-right: 4px; }',
    '.plan-tag .fachchip button { border: 0; background: none; color: var(--leise); width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; padding: 0; font-size: 15px; line-height: 1; }',
    '.plan-tag .plus { border: 1px dashed var(--linie); background: none; color: var(--akzent); border-radius: 14px; padding: 5px 11px; font-size: 14px; font-weight: 600; }',
    '.plan-tag form { display: none; margin-top: 8px; gap: 6px; }',
    '.plan-tag form.an { display: flex; }',
    '.plan-tag form input { flex: 1; min-width: 0; padding: 9px 12px; font-size: 16px; border-radius: 12px; }',
    '.plan-tag form button { flex: none; border: 0; border-radius: 12px; padding: 0 14px; background: var(--knopf); color: var(--aufakzent, #fff); font-weight: 600; }',
    '.plan-tag .fachvorschlag { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }',
    '.plan-tag .fachvorschlag:empty { display: none; }',
    '#blattSchule label.schul-schalter { display: flex; margin: 18px 0 0; font-size: 15px; text-transform: none; letter-spacing: 0; font-weight: 500; color: var(--text); cursor: pointer; }',
    '.schul-schalter { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 18px; padding: 12px 14px; background: var(--karte); border: 1px solid var(--linie); border-radius: 16px; font-size: 15px; }',
    '.schul-schalter small { display: block; color: var(--leise); font-size: 13px; margin-top: 2px; }',
    '#blattSchule .schul-schalter input { flex: none; width: 26px; height: 26px; padding: 0; margin: 0; accent-color: var(--akzent); }',
    '.karte .ha-fach { font-size: 12px; font-weight: 700; color: var(--akzent); text-transform: uppercase; letter-spacing: .3px; }',
    '@media (prefers-reduced-motion: reduce) { .hkarte.schulweg, .ha-zeile { transition: none; } .ha-zeile.neu, .plan-tag .fachchip.neu { animation: none; } }'
  ].join('\n');
  document.head.appendChild(css);

  // ── Heute-Leiste ──
  function karteDavor(box) {
    // Nach der Wetter-Karte, vor den Terminen
    var w = box.querySelector('.wetterkarte');
    return w ? w.nextSibling : box.firstChild;
  }
  function schulKarten() {
    var box = $('heuteKarten'); if (!box) return;
    aktuell();
    box.querySelectorAll('.schulkarte, .hakarte').forEach(function (k) { k.remove(); });
    if (S.aus && !faellig(S.aufgaben, new Date()).length) return;
    var jetzt = new Date(), vor = karteDavor(box), amAnfang = box.scrollLeft < 8, neu = [];
    function rein(k) { box.insertBefore(k, vor); neu.push(k); }
    // Stundenplan-Karte
    if (!S.aus) {
      var st = schultag(S.plan, jetzt);
      if (st) {
        var k = knoten('button', 'hkarte schulkarte'); k.type = 'button';
        var z = knoten('span', 'zeit'); z.appendChild(bild('schule'));
        z.appendChild(document.createTextNode(st.abstand === 0 ? 'Schule heute' : st.abstand === 1 ? 'Schule morgen' : 'Schule ' + TAGE_LANG[st.tag.getDay()]));
        k.appendChild(z);
        k.appendChild(knoten('div', 'was', st.faecher.join(' · ')));
        k.setAttribute('aria-label', z.textContent + ': ' + st.faecher.join(', '));
        k.onclick = function () { schulBlatt('plan'); };
        rein(k);
      } else if (!benutzt() && !S.gesehen) {
        var e = knoten('button', 'hkarte schulkarte einrichten'); e.type = 'button';
        var ez = knoten('span', 'zeit'); ez.appendChild(bild('schule')); ez.appendChild(document.createTextNode('Neu: Schule')); e.appendChild(ez);
        e.appendChild(knoten('div', 'was', 'Stundenplan und Hausaufgaben eintragen'));
        e.onclick = function () { S.gesehen = true; speichern(); schulBlatt('plan'); };
        rein(e);
      }
    }
    // Fällige Hausaufgaben
    faellig(S.aufgaben, jetzt).slice(0, 6).forEach(function (a) { rein(haKarte(a, jetzt)); });
    if (amAnfang) box.scrollLeft = 0;
    return neu;
  }
  function haKarte(a, jetzt) {
    var n = abstand(a.bis, jetzt);
    var k = knoten('div', 'hkarte hakarte'); k.dataset.id = a.id;
    k.setAttribute('role', 'button'); k.tabIndex = 0;
    var z = knoten('span', 'zeit' + (n < 0 ? ' rot' : '')); z.appendChild(bild('heft'));
    z.appendChild(document.createTextNode(n < 0 ? 'Überfällig' : n === 0 ? 'Heute fällig' : 'Bis morgen'));
    k.appendChild(z);
    if (a.fach) k.appendChild(knoten('span', 'fach', a.fach));
    k.appendChild(knoten('div', 'was', a.text || a.fach));
    k.setAttribute('aria-label', 'Hausaufgabe ' + (a.fach ? a.fach + ': ' : '') + a.text + ', ' + z.textContent);
    var h = knoten('button', 'haken'); h.type = 'button'; h.appendChild(bild('haken')); h.setAttribute('aria-label', 'Erledigt');
    h.onclick = function (ev) {
      ev.stopPropagation();
      k.classList.add('erledigt'); tipp(true);
      erledigen(a.id, true, true);
      setTimeout(function () {
        k.classList.add('schulweg'); void k.offsetWidth; k.classList.add('zu');
        setTimeout(function () { if (k.parentNode) k.remove(); }, bewegungAus ? 0 : 480);
      }, bewegungAus ? 0 : 380);
    };
    k.appendChild(h);
    k.onclick = function () { schulBlatt('ha'); };
    k.onkeydown = function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); schulBlatt('ha'); } };
    return k;
  }
  var altZeichneHeute = zeichneHeute;
  wurzel.zeichneHeute = zeichneHeute = function () { var r = altZeichneHeute.apply(this, arguments); try { schulKarten(); } catch (e) {} return r; };
  // Auch ohne Server-Antwort (z. B. offline beim ersten Start) – und um Mitternacht/15 Uhr neu sortieren
  schulKarten();
  var letzterStand = '';
  function standJetzt() { var d = new Date(); return schluessel(d) + (d.getHours() < SCHULSCHLUSS ? 'v' : 'n'); }
  letzterStand = standJetzt();
  setInterval(function () { if (standJetzt() !== letzterStand) { letzterStand = standJetzt(); schulKarten(); } }, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && standJetzt() !== letzterStand) { letzterStand = standJetzt(); schulKarten(); } });

  // ── Aufgaben ändern ──
  function erledigen(id, an, mitRueck) {
    aktuell();
    var a = S.aufgaben.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    a.erledigt = an; speichern();
    if (mitRueck && an && typeof wurzel.apRueck === 'function') {
      wurzel.apRueck('„' + (a.text || a.fach) + '“ erledigt', function () { erledigen(id, false); schulKarten(); if (blattOffen()) zeichneAufgaben(); });
    }
    if (an && !S.aufgaben.some(function (x) { return !x.erledigt; }) && mitRueck) setTimeout(function () { toast('Alle Hausaufgaben erledigt! 🎉'); }, 5200);
  }
  function hinzufuegen(fach, text, bis) {
    aktuell();
    var a = { id: neueId(), fach: String(fach || '').trim().slice(0, 30), text: String(text || '').trim().slice(0, 200), bis: bis, erledigt: false, neu: Date.now() };
    S.aufgaben.push(a); S.gesehen = true; speichern();
    schulKarten();
    return a;
  }
  function loeschen(id) {
    aktuell();
    var i = -1; S.aufgaben.forEach(function (x, j) { if (x.id === id) i = j; }); if (i < 0) return;
    var weg = S.aufgaben.splice(i, 1)[0]; speichern(); schulKarten();
    if (typeof wurzel.apRueck === 'function') wurzel.apRueck('„' + (weg.text || weg.fach) + '“ gelöscht', function () { S.aufgaben.splice(i, 0, weg); speichern(); schulKarten(); if (blattOffen()) zeichneAufgaben(); });
  }

  // ── Blatt „Schule“ ──
  var blatt = knoten('div', 'blatt'); blatt.id = 'blattSchule'; blatt.hidden = true;
  blatt.setAttribute('role', 'dialog'); blatt.setAttribute('aria-modal', 'true'); blatt.setAttribute('aria-labelledby', 'schulTitel');
  document.body.appendChild(blatt);
  function blattOffen() { return blatt.classList.contains('an'); }
  var teil = 'ha';
  // Für die Suche (suche.js)
  wurzel.apHausaufgaben = function () { return aktuell().aufgaben.map(function (a) { return { text: a.text || a.fach || '', fach: a.fach || '', erledigt: !!a.erledigt, auf: function () { setTimeout(function () { schulBlatt('ha'); }, 300); } }; }); };
  function schulBlatt(welcher) {
    aktuell();
    teil = welcher || (alleFaecher(S.plan).length ? 'ha' : 'plan');
    blatt.textContent = '';
    var kopf = knoten('div', 'blattkopf'); kopf.appendChild(knoten('div', 'griff'));
    var h2 = knoten('h2'); h2.id = 'schulTitel'; h2.appendChild(bild('schule')); h2.appendChild(document.createTextNode('Schule')); kopf.appendChild(h2);
    var um = knoten('div', 'umschalter');
    var kHa = knoten('button', null, 'Hausaufgaben'), kPl = knoten('button', null, 'Stundenplan'); kHa.type = kPl.type = 'button';
    um.appendChild(kHa); um.appendChild(kPl); kopf.appendChild(um);
    blatt.appendChild(kopf);
    var tHa = knoten('div', 'schulteil'), tPl = knoten('div', 'schulteil');
    tHa.id = 'schulHa'; tPl.id = 'schulPlan';
    blatt.appendChild(tHa); blatt.appendChild(tPl);
    function zeigen(w) {
      teil = w; tipp();
      kHa.classList.toggle('an', w === 'ha'); kPl.classList.toggle('an', w === 'plan');
      tHa.hidden = w !== 'ha'; tPl.hidden = w !== 'plan';
      if (w === 'ha') aufgabenTeil(tHa); else planTeil(tPl);
    }
    kHa.onclick = function () { if (teil !== 'ha') zeigen('ha'); };
    kPl.onclick = function () { if (teil !== 'plan') zeigen('plan'); };
    zeigen(teil);
    blattAuf(blatt);
  }
  wurzel.apSchule = schulBlatt;

  // Hausaufgaben-Teil: oben eintragen, darunter die Liste
  var liste = null;
  function aufgabenTeil(box) {
    box.textContent = '';
    var jetzt = new Date(), faecher = alleFaecher(S.plan), wahl = { fach: '', bis: '', stunde: false };
    box.appendChild(knoten('label', null, 'Was ist auf?'));
    var feld = knoten('textarea'); feld.rows = 1; feld.maxLength = 200; feld.placeholder = 'z. B. Mathe S. 42 Nr. 3';
    feld.setAttribute('enterkeyhint', 'done'); feld.setAttribute('aria-label', 'Hausaufgabe');
    box.appendChild(feld);
    // Fach
    var fachZeile = null;
    if (faecher.length) {
      box.appendChild(knoten('label', null, 'Fach'));
      fachZeile = knoten('div', 'knoepfe');
      faecher.forEach(function (f) {
        var p = knoten('button', 'pille', f); p.type = 'button';
        p.onclick = function () { wahl.fach = wahl.fach === f ? '' : f; tipp(); fachMalen(); bisPillen(true); };
        fachZeile.appendChild(p);
      });
      box.appendChild(fachZeile);
    }
    function fachMalen() { if (fachZeile) Array.prototype.forEach.call(fachZeile.children, function (p) { p.classList.toggle('an', p.textContent === wahl.fach); }); }
    // Bis wann
    box.appendChild(knoten('label', null, 'Bis wann?'));
    var bisZeile = knoten('div', 'knoepfe'); box.appendChild(bisZeile);
    var datumZeile = knoten('div', 'datumzeile'), datum = knoten('input'); datum.type = 'date'; datum.setAttribute('aria-label', 'Datum');
    datumZeile.appendChild(datum); box.appendChild(datumZeile);
    datum.onchange = function () { if (datum.value) { wahl.bis = datum.value; wahl.stunde = false; bisMalen(); } };
    var optionen = [];
    function bisPillen(fachGeaendert) {
      bisZeile.textContent = ''; optionen = [];
      var h = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
      var ns = naechsteStunde(S.plan, wahl.fach, jetzt);
      if (ns) optionen.push(['Nächste Stunde · ' + tagWort(ns, jetzt), schluessel(ns), true]);
      var morgen = schluessel(new Date(h.getFullYear(), h.getMonth(), h.getDate() + 1));
      if (!ns || schluessel(ns) !== morgen) optionen.push(['Morgen', morgen]);
      for (var i = 2, n = 0; i < 9 && n < 3; i++) {
        var d = new Date(h.getFullYear(), h.getMonth(), h.getDate() + i);
        if (d.getDay() === 0 || d.getDay() === 6) continue;
        if (ns && schluessel(d) === schluessel(ns)) continue;
        optionen.push([TAGE_LANG[d.getDay()], schluessel(d)]); n++;
      }
      optionen.push(['Datum …', '']);
      optionen.forEach(function (o) {
        var p = knoten('button', 'pille', o[0]); p.type = 'button';
        p.onclick = function () {
          tipp();
          if (!o[1]) { datumZeile.classList.add('an'); try { datum.showPicker(); } catch (e) { datum.focus(); } if (datum.value) { wahl.bis = datum.value; wahl.stunde = false; } bisMalen(); return; }
          datumZeile.classList.remove('an'); wahl.bis = o[1]; wahl.stunde = !!o[2]; bisMalen();
        };
        bisZeile.appendChild(p);
      });
      // Standard: nächste Stunde, sonst morgen. Wurde selbst gewählt, bleibt die Wahl (außer „nächste Stunde“ eines anderen Fachs)
      if (!wahl.bis || (fachGeaendert && !wahl.selbst)) { wahl.bis = optionen[0][1]; wahl.stunde = !!optionen[0][2]; }
      bisMalen();
    }
    function bisMalen() {
      var getroffen = false;
      Array.prototype.forEach.call(bisZeile.children, function (p, i) {
        var o = optionen[i], an = o[1] ? o[1] === wahl.bis && !getroffen : !optionen.some(function (x) { return x[1] && x[1] === wahl.bis; });
        if (an && o[1]) getroffen = true;
        p.classList.toggle('an', an);
        if (!o[1] && an && wahl.bis) p.textContent = tagWort(ausSchluessel(wahl.bis), jetzt, true);
        else if (!o[1]) p.textContent = 'Datum …';
      });
    }
    bisPillen();
    // Tippen in „Mathe S. 42“ erkennt das Fach von selbst
    feld.addEventListener('input', function () {
      feld.style.height = 'auto'; feld.style.height = Math.min(feld.scrollHeight + 2, 140) + 'px';
      if (wahl.selbstFach) return;
      var x = verstehe('HA ' + feld.value, S.plan, jetzt), f = x && x.fach && faecher.filter(function (y) { return fachGleich(y, x.fach); })[0];
      if ((f || '') !== wahl.fach && (f || wahl.auto)) { wahl.fach = f || ''; wahl.auto = !!f; fachMalen(); bisPillen(true); }
    });
    if (fachZeile) fachZeile.addEventListener('click', function () { wahl.selbstFach = true; });
    bisZeile.addEventListener('click', function () { wahl.selbst = true; });
    var ok = knoten('button', 'knopf', 'Eintragen'); ok.type = 'button';
    function eintragen() {
      var roh = feld.value.trim(); if (!roh) { feld.focus(); return; }
      var x = verstehe('HA ' + roh, S.plan, jetzt) || { text: roh };
      var fach = wahl.fach || x.fach || '', text = x.text || roh;
      // „Mathe S. 42“ mit gewähltem Fach Mathe → Text „S. 42“ (Fach steht ja schon dabei)
      if (wahl.fach && x.fach && !fachGleich(x.fach, wahl.fach)) text = roh;
      var bis = !wahl.selbst && x.datum ? x.bis : wahl.bis;   // „… bis Freitag“ im Text zählt, außer es wurde selbst ein Tag gewählt
      var a = hinzufuegen(fach, text, bis); tipp(true);
      feld.value = ''; feld.style.height = '';
      wahl.selbstFach = false; wahl.selbst = false; wahl.auto = false;
      zeichneAufgaben(a.id);
      toast('Notiert · bis ' + tagWort(ausSchluessel(bis), jetzt, true) + ' 📚');
    }
    ok.onclick = eintragen;
    feld.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); eintragen(); } });
    box.appendChild(ok);
    liste = knoten('div', 'ha-liste'); box.appendChild(liste);
    zeichneAufgaben();
    if (!faecher.length) box.appendChild(knoten('div', 'hinweisleise', 'Tipp: Trag unter „Stundenplan“ deine Fächer ein – dann rechnet AP „bis zur nächsten Stunde“ selbst aus.'));
    box.appendChild(knoten('div', 'hinweisleise', 'Geht auch im Chat: „HA Mathe S. 42 bis Freitag“. Alles bleibt nur auf diesem Gerät.'));
  }
  function zeichneAufgaben(neuId) {
    if (!liste) return;
    var jetzt = new Date(); liste.textContent = '';
    var g = gruppen(S.aufgaben, jetzt);
    if (!g.length || (g.length === 1 && g[0][0] === 'Erledigt' && !g[0][1].length)) {
      var l = knoten('div', 'ha-leer'); l.appendChild(bild('heft'));
      l.appendChild(document.createTextNode('Keine Hausaufgaben offen. Frei! 🙌'));
      liste.appendChild(l); return;
    }
    if (!g.some(function (x) { return x[0] !== 'Erledigt'; })) { var l2 = knoten('div', 'ha-leer'); l2.appendChild(bild('heft')); l2.appendChild(document.createTextNode('Alles erledigt. Stark! 🙌')); liste.appendChild(l2); }
    g.forEach(function (gr) {
      var w = knoten('div', 'ha-gruppe'), h = knoten('h3', gr[0] === 'Überfällig' ? 'rot' : null); h.appendChild(document.createTextNode(gr[0] + ' · ' + gr[1].length));
      if (gr[0] === 'Erledigt') {
        var weg = knoten('button', null, 'Wegräumen'); weg.type = 'button';
        weg.onclick = function () { S.aufgaben = S.aufgaben.filter(function (a) { return !a.erledigt; }); speichern(); tipp(); zeichneAufgaben(); };
        h.appendChild(weg);
      }
      w.appendChild(h);
      gr[1].forEach(function (a) { w.appendChild(haZeile(a, jetzt, a.id === neuId)); });
      liste.appendChild(w);
    });
  }
  function haZeile(a, jetzt, neu) {
    var n = abstand(a.bis, jetzt), z = knoten('div', 'ha-zeile' + (a.erledigt ? ' erledigt' : '') + (neu ? ' neu' : ''));
    var h = knoten('button', 'haken'); h.type = 'button'; h.appendChild(bild('haken')); h.setAttribute('aria-label', a.erledigt ? 'Wieder offen' : 'Erledigt');
    h.onclick = function () {
      var an = !a.erledigt; tipp(an);
      z.classList.toggle('erledigt', an);
      erledigen(a.id, an, an);
      schulKarten();
      setTimeout(function () { z.classList.add('weg'); setTimeout(function () { zeichneAufgaben(); }, bewegungAus ? 0 : 230); }, bewegungAus ? 0 : 420);
    };
    z.appendChild(h);
    var m = knoten('div', 'mitte');
    m.appendChild(knoten('div', 't', a.text || a.fach));
    var u = knoten('div', 'u');
    if (a.fach) u.appendChild(knoten('span', 'ff', a.fach));
    u.appendChild(knoten('span', !a.erledigt && n < 0 ? 'rot' : null, (n < 0 && !a.erledigt ? 'war fällig ' : 'bis ') + tagWort(ausSchluessel(a.bis), jetzt, true)));
    m.appendChild(u); z.appendChild(m);
    var x = knoten('button', 'weg-knopf'); x.type = 'button'; x.setAttribute('aria-label', 'Löschen'); x.appendChild(bild('muell'));
    x.onclick = function () { tipp(); z.classList.add('weg'); setTimeout(function () { loeschen(a.id); zeichneAufgaben(); }, bewegungAus ? 0 : 220); };
    z.appendChild(x);
    return z;
  }

  // Stundenplan-Teil: Mo–Fr, Fächer als Chips, „+ Fach“ öffnet ein kleines Feld mit Vorschlägen
  function planTeil(box) {
    box.textContent = '';
    var jetzt = new Date(), heuteW = jetzt.getDay();
    box.appendChild(knoten('div', 'hinweisleise', 'Trag pro Tag deine Fächer in der richtigen Reihenfolge ein. Doppelstunde? Einfach zweimal.'));
    for (var t = 1; t <= 5; t++) box.appendChild(planTag(t, t === heuteW));
    var s = knoten('label', 'schul-schalter'), txt = knoten('span');
    txt.appendChild(document.createTextNode('In der Heute-Leiste zeigen'));
    txt.appendChild(knoten('small', null, 'Aus = Ferien. Fällige Hausaufgaben siehst du trotzdem.'));
    var cb = knoten('input'); cb.type = 'checkbox'; cb.checked = !S.aus; cb.setAttribute('switch', '');
    cb.onchange = function () { S.aus = !cb.checked; speichern(); tipp(); schulKarten(); };
    s.appendChild(txt); s.appendChild(cb); box.appendChild(s);
  }
  function planTag(t, istHeute) {
    var w = knoten('div', 'plan-tag' + (istHeute ? ' heute' : ''));
    var b = knoten('b', null, TAGE_LANG[t]); var anz = knoten('small'); b.appendChild(anz); w.appendChild(b);
    var chips = knoten('div', 'faecher'); w.appendChild(chips);
    var f = knoten('form'), inp = knoten('input'), ok = knoten('button', null, 'Dazu');
    inp.placeholder = 'Fach, z. B. Mathe'; inp.maxLength = 30; inp.setAttribute('enterkeyhint', 'done'); inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('aria-label', 'Fach für ' + TAGE_LANG[t]);
    f.appendChild(inp); f.appendChild(ok); w.appendChild(f);
    var vor = knoten('div', 'fachvorschlag'); w.appendChild(vor);
    function malen(neuIndex) {
      chips.textContent = '';
      var l = S.plan[t] || [];
      anz.textContent = l.length ? l.length + (l.length === 1 ? ' Stunde' : ' Stunden') : 'frei';
      l.forEach(function (fach, i) {
        var c = knoten('span', 'fachchip' + (i === neuIndex ? ' neu' : ''));
        c.appendChild(knoten('span', 'nr', String(i + 1)));
        c.appendChild(document.createTextNode(fach));
        var x = knoten('button', null, '×'); x.type = 'button'; x.setAttribute('aria-label', fach + ' entfernen');
        x.onclick = function () { S.plan[t].splice(i, 1); speichern(); tipp(); malen(); schulKarten(); };
        c.appendChild(x); chips.appendChild(c);
      });
      var p = knoten('button', 'plus', '+ Fach'); p.type = 'button';
      p.onclick = function () {
        document.querySelectorAll('#schulPlan .plan-tag form.an').forEach(function (x) { if (x !== f) { x.classList.remove('an'); x.nextSibling.textContent = ''; } });
        f.classList.add('an'); vorschlaege(); inp.focus();
      };
      chips.appendChild(p);
    }
    function vorschlaege() {
      vor.textContent = '';
      var bekannt = alleFaecher(S.plan), q = klein(inp.value);
      var liste = bekannt.concat(FAECHER.filter(function (x) { return !bekannt.some(function (y) { return fachGleich(x, y); }) && ['Bio', 'Geo', 'Info', 'Reli', 'Geografie'].indexOf(x) < 0; }));
      liste.filter(function (x) { return !q || klein(x).indexOf(q) === 0; }).slice(0, 8).forEach(function (x) {
        var pl = knoten('button', 'pille klein', x); pl.type = 'button';
        pl.onclick = function () { dazu(x); };
        vor.appendChild(pl);
      });
    }
    function dazu(fach) {
      fach = gross(String(fach || '').trim()).slice(0, 30); if (!fach) return;
      var bekannt = alleFaecher(S.plan).filter(function (x) { return klein(x) === klein(fach); })[0];   // gleiche Schreibweise wie an anderen Tagen
      S.plan[t] = (S.plan[t] || []).concat([bekannt || fach]); S.gesehen = true; speichern(); tipp();
      inp.value = ''; malen(S.plan[t].length - 1); vorschlaege(); schulKarten(); inp.focus();
    }
    inp.addEventListener('input', vorschlaege);
    f.onsubmit = function (ev) { ev.preventDefault(); if (inp.value.trim()) dazu(inp.value); else { f.classList.remove('an'); vor.textContent = ''; } };
    malen();
    return w;
  }

  // ── Chat: „HA Mathe S. 42 bis Freitag“ ──
  if (typeof senden === 'function' && typeof zeile === 'function') {
    var altSenden = senden;
    wurzel.senden = senden = function (text) {
      if (/^\s*(?:meine\s+|zeig\s+(?:mir\s+)?(?:meine\s+)?)?(?:hausaufgaben|ha|stundenplan)(?:\s+(?:anzeigen|zeigen|ansehen))?\s*\??\s*$/i.test(text)) {
        sag(text, 'ich'); var plan = /stundenplan/i.test(text); sag(plan ? 'Hier ist dein Stundenplan 🗓️' : 'Hier sind deine Hausaufgaben 📚');
        if (typeof sendenZustand === 'function') sendenZustand();
        setTimeout(function () { schulBlatt(plan ? 'plan' : 'ha'); }, 250); return;
      }
      var x = verstehe(text, aktuell().plan, new Date());
      if (!x || !x.text) return altSenden.apply(this, arguments);
      tipp(true);
      sag(text, 'ich'); merke({ wer: 'ich', text: text, zeit: Date.now() });
      var a = hinzufuegen(x.fach, x.text, x.bis), jetzt = new Date();
      var wann = 'bis ' + tagWort(ausSchluessel(x.bis), jetzt, true) + (x.stunde ? ' (nächste ' + x.fach + '-Stunde)' : '');
      var b = zeile('ap');
      b.appendChild(document.createTextNode('Hausaufgabe notiert! 📚'));
      var k = knoten('div', 'karte tippbar');
      if (a.fach) k.appendChild(knoten('div', 'ha-fach', a.fach));
      k.appendChild(knoten('b', null, a.text));
      var info = knoten('div', 'info'); info.appendChild(bild('heft')); info.appendChild(document.createTextNode(wann)); k.appendChild(info);
      k.onclick = function () { schulBlatt('ha'); };
      b.appendChild(k);
      var kn = knoten('div', 'knoepfe'), r = knoten('button', 'pille', 'Doch nicht'); r.type = 'button';
      r.onclick = function () { aktuell(); S.aufgaben = S.aufgaben.filter(function (y) { return y.id !== a.id; }); speichern(); schulKarten(); kn.remove(); k.style.opacity = '.45'; toast('Wieder raus.'); };
      kn.appendChild(r); b.appendChild(kn);
      if (typeof uhr === 'function') uhr(b);
      merke({ wer: 'ap', r: { typ: 'text', text: '📚 Hausaufgabe notiert: ' + (a.fach ? a.fach + ' – ' : '') + a.text + ' · ' + wann }, zeit: Date.now() });
      if (typeof nachUnten === 'function') nachUnten();
      // Vorschau unter dem Feld wieder zu
      var f = $('t'); if (f) setTimeout(function () { f.dispatchEvent(new Event('input')); }, 0);
    };
  }
  // Live-Vorschau beim Tippen (eingabe.js zeigt sonst einen Termin an)
  (function () {
    var f = $('t'); if (!f) return;
    function vorschau() {
      var v = $('vorschau'); if (!v) return;
      var x = verstehe(f.value.trim(), S.plan, new Date()); if (!x || !x.text) return;
      v.textContent = '';
      var z = knoten('span', 'vz', '📚'), t = knoten('span', 'vt');
      t.appendChild(document.createTextNode('Hausaufgabe '));
      t.appendChild(knoten('b', null, (x.fach ? x.fach + ': ' : '') + x.text));
      t.appendChild(document.createTextNode(' · '));
      t.appendChild(knoten('i', null, 'bis ' + tagWort(ausSchluessel(x.bis), new Date(), true)));
      v.appendChild(z); v.appendChild(t); v.classList.remove('warn'); v.classList.add('an');
    }
    f.addEventListener('input', vorschau); f.addEventListener('focus', vorschau);
  })();
  // Tipp-Knopf über der Eingabe
  (function () {
    var tipps = $('tippMenue') || $('tipps'); if (!tipps || tipps.querySelector('[data-schule]')) return;
    var k = knoten('button'); k.type = 'button'; k.dataset.text = 'HA '; k.dataset.schule = '1';
    k.appendChild(bild('heft')); k.appendChild(document.createTextNode('Hausaufgabe …'));
    k.onclick = function () {
      var f = $('t'); if (!f) return;
      f.value = 'HA '; f.dispatchEvent(new Event('input')); f.focus();
    };
    if (tipps.id === 'tippMenue') tipps.appendChild(knoten('h3', null, 'Schule'));
    tipps.appendChild(k);
  })();
})(typeof window !== 'undefined' ? window : this);
