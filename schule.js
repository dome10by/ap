// AP – Schule: Stundenplan (Fächer pro Tag) und Hausaufgaben mit Abgabedatum.
// Läuft komplett in der App, die Daten bleiben auf dem Gerät (localStorage, je AP-Konto getrennt).
// Kein Update am Google-Teil nötig, nichts geht an einen Server.
//
//  • Von Haus aus aus, denn nicht jeder geht zur Schule. Schalter in den Einstellungen unter „Schule“ (S.an).
//    Ist er aus, ist nirgends etwas davon zu sehen. Wer schon Einträge hat, behält alles, ohne etwas einzustellen.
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
  // Ist der Bereich an? Ohne eigene Wahl zählt, ob schon etwas drinsteht
  function an(s) { return !!s && (typeof s.an === 'boolean' ? s.an : alleFaecher(s.plan).length > 0 || (s.aufgaben || []).length > 0); }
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
  // Oder das Fach zuerst: „Mathe Hausaufgabe S. 45 bis Freitag“, „In Deutsch HA: Aufsatz“, „Englisch Vokabeln lernen bis Montag“
  var FACH_VORN = /^\s*(?:(?:in|für|fürs)\s+)?([a-zäöüß]{2,}?)(?:[\s-]*hausaufgaben?|[\s-]+(?:hausi|ha|hü))\s*(?::|-|–)?(?:\s+(.+))?$/i, STOFF = /^\s*([a-zäöüß]{2,})\s*:?\s+((?:(?:im\s+)?(?:buch|arbeitsheft|ah)\s+)?(?:s\.|seiten?|nr\.?|nummer|aufgaben?)\s*\d.*|(?:vokabeln|arbeitsblatt|ab|aufsatz|gedicht)\b.*)$/i;
  function verstehe(satz, plan, jetzt) {
    plan = plan || leerPlan(); satz = String(satz || '');
    var vorn = FACH_VORN.exec(satz) || STOFF.exec(satz); if (vorn && alleFaecher(plan).concat(FAECHER).some(function (f) { return fachGleich(vorn[1], f); })) satz = 'Hausaufgabe ' + vorn[1] + ' ' + (vorn[2] || '');
    var m = ANFANG.exec(satz); if (!m) return null;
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
  // Im Chat: Mit Uhrzeit ist es ein Termin („Hausaufgaben machen morgen 17 Uhr“). Ist Schule aus, zählt nur Eindeutiges: „HA …“ oder ein Fach.
  var UHRZEIT = /\b\d{1,2}(?::\d\d)?\s*uhr\b|\b\d{1,2}:\d\d\b|\bum\s+(?:\d|halb|viertel)/i;
  function ausChat(satz, plan, jetzt, eingeschaltet) {
    var x = UHRZEIT.test(satz) ? null : verstehe(satz, plan, jetzt);
    return x && x.text && (eingeschaltet || x.fach || !/^\s*hausaufgabe/i.test(satz)) ? x : null;
  }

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

  var LOGIK = { an: an, ausChat: ausChat, verstehe: verstehe, naechsteStunde: naechsteStunde, schultag: schultag, faellig: faellig, gruppen: gruppen, fachGleich: fachGleich,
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
    return { adr: x, plan: s.plan || leerPlan(), aufgaben: Array.isArray(s.aufgaben) ? s.aufgaben : [], aus: !!s.aus, gesehen: !!s.gesehen, an: an(s) };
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
    einAus();
    if (!S.an || S.aus && !faellig(S.aufgaben, new Date()).length) return;
    var jetzt = new Date(), vor = karteDavor(box), amAnfang = null, neu = [];
    function rein(k) { if (amAnfang === null) amAnfang = box.scrollLeft < 8; box.insertBefore(k, vor); neu.push(k); }   // scrollLeft erzwingt ein Layout, deshalb nur lesen, wenn wirklich eine Karte kommt
    // Stundenplan-Karte
    if (!S.aus) {
      var st = schultag(S.plan, jetzt);
      if (st) {
        var k = knoten('button', 'hkarte schulkarte'); k.type = 'button';
        var wann = st.abstand === 0 ? 'Schule heute' : st.abstand === 1 ? 'Schule morgen' : 'Schule am ' + TAGE_LANG[st.tag.getDay()];
        k.appendChild(schulbild('schule')); k.appendChild(knoten('div', 'was', st.faecher.join(', '))); k.appendChild(knoten('span', 'fach', wann));
        k.setAttribute('aria-label', wann + ': ' + st.faecher.join(', '));
        k.onclick = function () { schulBlatt('plan'); };
        rein(k);
      } else if (!benutzt() && !S.gesehen) {
        var e = knoten('button', 'hkarte schulkarte einrichten'); e.type = 'button';
        e.appendChild(schulbild('schule')); e.appendChild(knoten('div', 'was', 'Stundenplan und Hausaufgaben')); e.appendChild(knoten('span', 'fach', 'Einmal eintragen, dann steht hier dein Schultag'));
        e.onclick = function () { S.gesehen = true; speichern(); schulBlatt('plan'); };
        rein(e);
      }
    }
    // Fällige Hausaufgaben
    faellig(S.aufgaben, jetzt).slice(0, 6).forEach(function (a) { rein(haKarte(a, jetzt)); });
    if (amAnfang) box.scrollLeft = 0;
    return neu;
  }
  function schulbild(name) { var z = knoten('span', 'zeit'); z.appendChild(wurzel.apSymbole ? apSymbole.eigen(name) : bild(name)); return z; }
  function haKarte(a, jetzt) {
    var n = abstand(a.bis, jetzt);
    var k = knoten('div', 'hkarte hakarte'); k.dataset.id = a.id;
    k.setAttribute('role', 'button'); k.tabIndex = 0;
    var wann = n < 0 ? 'überfällig' : n === 0 ? 'heute fällig' : 'bis morgen', u = knoten('span', 'fach', a.fach && a.text ? a.fach + ', ' : 'Hausaufgabe, ');
    k.appendChild(schulbild('heft')); k.appendChild(knoten('div', 'was', a.text || a.fach)); u.appendChild(knoten('span', n < 0 ? 'rot' : null, wann)); k.appendChild(u);
    k.setAttribute('aria-label', 'Hausaufgabe ' + (a.fach ? a.fach + ': ' : '') + a.text + ', ' + wann);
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

  // ── Der Schalter ── Plus-Menü und Einstellungen folgen S.an, die Suche und der Tagesplan fragen selbst
  var menueTeile = (function () {
    var tipps = $('tippMenue') || $('tipps'), k = knoten('button'); if (!tipps) return null;
    k.type = 'button'; k.dataset.text = 'HA '; k.dataset.schule = '1'; k.appendChild(bild('heft')); k.appendChild(document.createTextNode('Hausaufgabe …'));
    k.onclick = function () { var f = $('t'); if (!f) return; f.value = 'HA '; f.dispatchEvent(new Event('input')); f.focus(); };
    return { ort: tipps, teile: tipps.id === 'tippMenue' ? [knoten('h3', null, 'Schule'), k] : [k] };
  })();
  var einst = (function () {
    var box = knoten('div', 'schul-einst'), s = knoten('label', 'schul-schalter'), t = knoten('span', null, 'Stundenplan und Hausaufgaben'), cb = knoten('input'), wege = knoten('div', 'einst-menue');
    t.appendChild(knoten('small', null, 'Dein Schultag und fällige Hausaufgaben stehen dann auf der Startseite.')); cb.type = 'checkbox'; cb.setAttribute('switch', '');
    cb.onchange = function () { aktuell(); S.an = cb.checked; if (S.an && !benutzt()) S.gesehen = false; speichern(); tipp(); schulKarten(); };
    s.appendChild(t); s.appendChild(cb); box.appendChild(s);
    function weg(symbol, name, unter, teil) {
      var z = knoten('button', 'einst-zeile'), n = knoten('span', 'ez-text'), w = knoten('span', 'ez-wert'); z.type = 'button';
      n.appendChild(knoten('b', null, name)); n.appendChild(knoten('small', null, unter)); [bild(symbol), n, w, bild('rechts')].forEach(function (e) { z.appendChild(e); });
      z.onclick = function () { tipp(); schulBlatt(teil); }; wege.appendChild(z); return w;
    }
    weg('plan', 'Stundenplan', 'Deine Fächer von Montag bis Freitag', 'plan'); var offen = weg('heft', 'Hausaufgaben', 'Eintragen, abhaken, nachsehen', 'ha');
    var info = knoten('div', 'hinweisleise'); box.appendChild(wege); box.appendChild(info);
    return { box: box, cb: cb, wege: wege, offen: offen, info: info };
  })();
  function einAus() {
    if (menueTeile) menueTeile.teile.forEach(function (e) { if (S.an && !e.isConnected) menueTeile.ort.appendChild(e); else if (!S.an && e.isConnected) e.remove(); });
    var n = S.aufgaben.filter(function (a) { return !a.erledigt; }).length;
    einst.cb.checked = S.an; einst.wege.hidden = !S.an; einst.offen.textContent = n ? n + ' offen' : '';
    einst.info.textContent = !S.an && benutzt() ? 'Deine Fächer und Hausaufgaben sind noch da. Schalte ein, dann siehst du sie wieder.' : 'Alles bleibt nur auf diesem Gerät.';
  }
  wurzel.apSchuleAn = function () { return aktuell().an; };
  wurzel.apSchulPlan = function () { var s = aktuell(); return an(s) ? s.plan : null; };   // für den Lernplan: an welchen Tagen Schule ist
  if (wurzel.apEinstSeite) apEinstSeite('schule', einst.box);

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
    if (an && !S.aufgaben.some(function (x) { return !x.erledigt; }) && mitRueck) setTimeout(function () { toast('Alle Hausaufgaben erledigt'); }, 5200);
  }
  function hinzufuegen(fach, text, bis) {
    aktuell();
    var a = { id: neueId(), fach: String(fach || '').trim().slice(0, 30), text: String(text || '').trim().slice(0, 200), bis: bis, erledigt: false, neu: Date.now() };
    S.aufgaben.push(a); S.gesehen = S.an = true; speichern();   // wer etwas einträgt, benutzt den Bereich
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
  wurzel.apHausaufgaben = function () { return (aktuell().an ? S.aufgaben : []).map(function (a) { return { text: a.text || a.fach || '', fach: a.fach || '', erledigt: !!a.erledigt, auf: function () { setTimeout(function () { schulBlatt('ha'); }, 300); } }; }); };
  function schulBlatt(welcher) {
    aktuell();
    teil = welcher || (alleFaecher(S.plan).length ? 'ha' : 'plan');
    blatt.textContent = '';
    var kopf = knoten('div', 'blattkopf'); kopf.appendChild(knoten('div', 'griff'));
    var h2 = knoten('h2'); h2.id = 'schulTitel'; h2.appendChild(bild('schule')); h2.appendChild(document.createTextNode('Schule')); kopf.appendChild(h2);
    var um = knoten('div', 'umschalter');
    var kHa = knoten('button', null, 'Hausaufgaben'), kPl = knoten('button', null, 'Stundenplan'); kHa.type = kPl.type = 'button';
    um.setAttribute('role', 'group'); um.setAttribute('aria-label', 'Schule'); um.appendChild(kHa); um.appendChild(kPl); var kPr = wurzel.apLernen ? knoten('button', null, 'Prüfungen') : null; if (kPr) { kPr.type = 'button'; um.appendChild(kPr); } kopf.appendChild(um); if (wurzel.apUmschalter) apUmschalter(um);
    blatt.appendChild(kopf);
    var tHa = knoten('div', 'schulteil'), tPl = knoten('div', 'schulteil');
    tHa.id = 'schulHa'; tPl.id = 'schulPlan';
    blatt.appendChild(tHa); blatt.appendChild(tPl); var tPr = knoten('div', 'schulteil'); tPr.id = 'schulPruefungen'; if (kPr) blatt.appendChild(tPr);
    function zeigen(w) {
      teil = w; tipp();
      [[kHa, 'ha'], [kPl, 'plan'], [kPr, 'pruefung']].filter(function (x) { return x[0]; }).forEach(function (x) { x[0].classList.toggle('an', w === x[1]); x[0].setAttribute('aria-pressed', String(w === x[1])); });
      tHa.hidden = w !== 'ha'; tPl.hidden = w !== 'plan'; tPr.hidden = w !== 'pruefung';
      if (w === 'ha') aufgabenTeil(tHa); else if (w === 'plan') planTeil(tPl); else apLernen.uebersicht(tPr);
    }
    kHa.onclick = function () { if (teil !== 'ha') zeigen('ha'); };
    kPl.onclick = function () { if (teil !== 'plan') zeigen('plan'); }; if (kPr) kPr.onclick = function () { if (teil !== 'pruefung') zeigen('pruefung'); };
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
    var bisZeile = knoten('div', 'knoepfe gitter'); box.appendChild(bisZeile);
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
        var p = knoten('button', 'pille' + (o[2] ? ' breit' : ''), o[0]); p.type = 'button';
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
      toast('Notiert · bis ' + tagWort(ausSchluessel(bis), jetzt, true));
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
      l.appendChild(document.createTextNode('Keine Hausaufgaben offen. Frei!'));
      liste.appendChild(l); return;
    }
    if (!g.some(function (x) { return x[0] !== 'Erledigt'; })) { var l2 = knoten('div', 'ha-leer'); l2.appendChild(bild('heft')); l2.appendChild(document.createTextNode('Alles erledigt. Stark!')); liste.appendChild(l2); }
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
  var ordnen;
  function haZeile(a, jetzt, neu) {
    var n = abstand(a.bis, jetzt), z = knoten('div', 'ha-zeile' + (a.erledigt ? ' erledigt' : '') + (neu ? ' neu' : ''));
    var h = knoten('button', 'haken'); h.type = 'button'; h.appendChild(bild('haken')); h.setAttribute('aria-label', a.erledigt ? 'Wieder offen' : 'Erledigt');
    h.onclick = function () {
      var an = !a.erledigt; tipp(an);
      z.classList.toggle('erledigt', an);
      erledigen(a.id, an, an);
      schulKarten();
      clearTimeout(ordnen); ordnen = setTimeout(function () { if (blattOffen()) zeichneAufgaben(); }, 450);   // erst sortieren, wenn niemand mehr tippt
    };
    z.appendChild(h);
    var m = knoten('div', 'mitte');
    m.appendChild(knoten('div', 't', a.text || a.fach));
    var u = knoten('div', 'u');
    if (a.fach) u.appendChild(knoten('span', 'ff', a.fach));
    u.appendChild(knoten('span', !a.erledigt && n < 0 ? 'rot' : null, (n < 0 && !a.erledigt ? 'war fällig ' : 'bis ') + tagWort(ausSchluessel(a.bis), jetzt, true)));
    m.appendChild(u); z.appendChild(m);
    var x = knoten('button', 'weg-knopf'); x.type = 'button'; x.setAttribute('aria-label', 'Löschen'); x.appendChild(bild('muell'));
    x.onclick = function () { var ort = z.getBoundingClientRect(); tipp(); loeschen(a.id); zeichneAufgaben(); apBew.geist(z, ort); };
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
      S.plan[t] = (S.plan[t] || []).concat([bekannt || fach]); S.gesehen = S.an = true; speichern(); tipp();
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
      var ein = aktuell().an, zeig = /^\s*(?:meine\s+|zeig\s+(?:mir\s+)?(?:meine\s+)?)?(hausaufgaben|ha|stundenplan)(?:\s+(?:anzeigen|zeigen|ansehen))?\s*\??\s*$/i.exec(text);
      if (zeig && (ein || !/^ha$/i.test(zeig[1]))) {   // ein bloßes „ha“ ist ohne Schule nur ein Lachen
        sag(text, 'ich'); var plan = /stundenplan/i.test(text); sag(plan ? 'Hier ist dein Stundenplan.' : 'Hier sind deine Hausaufgaben.');
        if (typeof sendenZustand === 'function') sendenZustand();
        schulBlatt(plan ? 'plan' : 'ha'); return;
      }
      var x = ausChat(text, S.plan, new Date(), ein);
      if (!x) return altSenden.apply(this, arguments);
      tipp(true);
      sag(text, 'ich'); merke({ wer: 'ich', text: text, zeit: Date.now() });
      var a = hinzufuegen(x.fach, x.text, x.bis), jetzt = new Date();
      var wann = 'bis ' + tagWort(ausSchluessel(x.bis), jetzt, true) + (x.stunde ? ' (nächste ' + x.fach + '-Stunde)' : '');
      var b = sag(ein ? 'Hausaufgabe notiert.' : 'Hausaufgabe notiert. „Schule“ ist dafür jetzt an, ausschalten kannst du es in den Einstellungen.'), k = knoten('button', 'karte klein tippbar'), was = knoten('span', 'k-was'), f = knoten('span', 'fassung klein'); k.type = 'button';
      f.appendChild(bild('heft')); was.appendChild(knoten('b', null, a.text)); was.appendChild(knoten('span', null, (a.fach ? a.fach + ', ' : '') + wann)); k.appendChild(f); k.appendChild(was);
      k.onclick = function () { schulBlatt('ha'); };
      b.appendChild(k);
      var kn = knoten('div', 'knoepfe'), r = knoten('button', 'pille leise', 'Doch nicht'); r.type = 'button';
      r.onclick = function () { aktuell(); S.aufgaben = S.aufgaben.filter(function (y) { return y.id !== a.id; }); if (!ein && !benutzt()) S.an = false; speichern(); schulKarten(); kn.remove(); k.remove(); apGespraech.satz(b, 'Ist wieder raus.'); };
      kn.appendChild(r); b.appendChild(kn);
      merke({ wer: 'ap', r: { typ: 'text', text: 'Hausaufgabe notiert: ' + (a.fach ? a.fach + ' – ' : '') + a.text + ' · ' + wann }, zeit: Date.now() });
      if (typeof nachUnten === 'function') nachUnten();
      // Vorschau unter dem Feld wieder zu
      var f = $('t'); if (f) setTimeout(function () { f.dispatchEvent(new Event('input')); }, 0);
    };
  }
  // Live-Vorschau beim Tippen (eingabe.js zeigt sonst einen Termin an)
  (function () {
    var f = $('t'); if (!f) return;
    function vorschau() {
      if (!window.apVorschau) return;
      var x = ausChat(f.value.trim(), aktuell().plan, new Date(), S.an); if (!x) return;
      var t = knoten('span'); t.appendChild(document.createTextNode('Hausaufgabe '));
      t.appendChild(knoten('b', null, (x.fach ? x.fach + ': ' : '') + x.text));
      t.appendChild(document.createTextNode(' · '));
      t.appendChild(knoten('i', null, 'bis ' + tagWort(ausSchluessel(x.bis), new Date(), true)));
      apVorschau(bild('heft'), t.innerHTML);
    }
    f.addEventListener('input', vorschau); f.addEventListener('focus', vorschau);
  })();
})(typeof window !== 'undefined' ? window : this);
