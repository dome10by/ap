// AP – Ziele: Gewohnheiten-Tracker (Serien + Erfolge), Fokus-Timer (Lernblöcke landen im Kalender)
// und Wochenrückblick (jeden Sonntag). Hängt sich wie extras.js nur von außen an index.html.
//
// Speicher im Gerät (sofort, auch offline):
//   ap_ziele      { konto, ziele: [{ id, name, icon, tage: [0–6] (leer = jeden Tag), erledigt: ['JJJJ-MM-TT'], geaendert, weg? }], offen }
//   ap_erfolge    { erfolgId: ms }   – freigeschaltete Erfolge
//   ap_fokus      laufender Timer    – überlebt Neuladen und gesperrtes Handy
//   ap_fokus_log  [{ s, m, t }]      – geschaffte Lernblöcke (Start, Minuten, Thema)
//   ap_rueck      Montag der Woche, deren Rückblick schon angesehen wurde
// Abgleich mit dem Google-Teil (Ziele.gs, Aktionen 'ziele' / 'ziele_speichern'). Ältere Google-Teile: bleibt im Gerät.
(function () {
  'use strict';
  if (!document.getElementById('heute')) return;
  var NS = 'http://www.w3.org/2000/svg';
  function lies(k, s) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : s; } catch (e) { return s; } }
  function schreib(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function tipp(stark) { try { if (typeof haptik === 'function') haptik(stark); } catch (e) {} }
  function konto() { try { return typeof kontoKennung === 'function' ? kontoKennung() : ''; } catch (e) { return ''; } }
  function tagKey(d) { return d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()); }
  function ausKey(s) { var p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function montag(d) { var t = tagAnfang(d); return plusTage(t, -((t.getDay() + 6) % 7)); }
  function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return zz(Math.floor(s / 60)) + ':' + zz(s % 60); }
  function dauerText(m, lang) { m = Math.round(m); if (m < 60) return m + ' Min'; return lang ? Math.floor(m / 60) + ' Std' + (m % 60 ? ' ' + m % 60 + ' Min' : '') : (Math.round(m / 6) / 10 + '').replace('.', ',') + ' Std'; }
  function tat(icon, name) { return window.apSymbole ? apSymbole.tat(icon, name) : el('span', null, icon || ''); }
  function bildchen(z, klasse) { var f = el('span', 'fassung' + (klasse ? ' ' + klasse : '')); f.appendChild(tat(z.icon, z.name)); return f; }
  function svg(tag, at) { var e = document.createElementNS(NS, tag); Object.keys(at || {}).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; }
  function knopf(cls, text, klick) { var b = el('button', cls, text); b.type = 'button'; if (klick) b.onclick = klick; return b; }

  // ── Icons in den SVG-Vorrat ──
  var ICONS = {
    ziel: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
    flamme: '<path d="M12 21c3.6 0 6-2.4 6-5.8 0-3.3-2.3-5.3-3.5-7.7-.4 1.7-1.3 2.8-2.5 3.3.3-2.8-.8-5.6-3.2-7.3.1 3-1.8 4.9-3 6.9-.8 1.4-1 2.4-1 3.9C4.8 18.2 8 21 12 21z"/>',
    pokal: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4.5v1.5A3 3 0 0 0 8 10.5M16 6h3.5v1.5a3 3 0 0 1-3.5 3M12 13v4M8.5 20.5h7M9.5 17h5"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M10 2.5h4M18.5 6l1.3-1.3"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3"/>',
    stopp: '<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor"/>',
    stern: '<path d="m12 3.6 2.5 5.300 5.800.700-4.300 4 1.200 5.700L12 16.400l-5.200 2.900 1.200-5.700-4.300-4 5.800-.700z"/>',
    rueck: '<path d="M4 20.5h16"/><path d="M6.5 17v-4.5M10.5 17V8.5M14.5 17v-6M18.5 17V5"/>'
  };
  (function () {
    var vorrat = document.querySelector('svg symbol') && document.querySelector('svg symbol').parentNode;
    if (!vorrat) return;
    Object.keys(ICONS).forEach(function (n) {
      if (document.getElementById('i-' + n)) return;
      var s = svg('symbol', { id: 'i-' + n, viewBox: '0 0 24 24' }); s.innerHTML = ICONS[n]; vorrat.appendChild(s);
    });
  })();


  // ── Daten ──
  var SPEICHER = lies('ap_ziele', null);
  if (!SPEICHER || SPEICHER.konto !== konto()) SPEICHER = { konto: konto(), ziele: [], offen: false };
  function ziele() { return SPEICHER.ziele.filter(function (z) { return !z.weg; }); }
  function speichern(abgleichen) {
    SPEICHER.konto = konto(); schreib('ap_ziele', SPEICHER);
    if (abgleichen) { SPEICHER.offen = true; schreib('ap_ziele', SPEICHER); clearTimeout(speichern.z); speichern.z = setTimeout(hochladen, 900); }
  }
  function neueId() { return 'g_' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6); }
  function faellig(z, d) { return !z.tage || !z.tage.length || z.tage.indexOf(d.getDay()) >= 0; }
  function hat(z, d) { return z.erledigt.indexOf(tagKey(d)) >= 0; }
  function serie(z) {
    var d = tagAnfang(new Date()), n = 0;
    if (!hat(z, d)) d = plusTage(d, -1);
    for (var i = 0; i < 400; i++, d = plusTage(d, -1)) { if (!faellig(z, d)) continue; if (!hat(z, d)) break; n++; }
    return n;
  }
  function rekord(z) {
    if (!z.erledigt.length) return 0;
    var d = ausKey(z.erledigt[0]), ende = tagAnfang(new Date()), best = 0, n = 0;
    for (; d <= ende; d = plusTage(d, 1)) {
      if (!faellig(z, d)) continue;
      if (hat(z, d)) { n++; if (n > best) best = n; } else if (!gleicherTag(d, ende)) n = 0;
    }
    return best;
  }
  function umschalten(z, d, wert) {
    var k = tagKey(d), i = z.erledigt.indexOf(k);
    var an = typeof wert === 'boolean' ? wert : i < 0;
    if (an && i < 0) { z.erledigt.push(k); z.erledigt.sort(); }
    if (!an && i >= 0) z.erledigt.splice(i, 1);
    var grenze = tagKey(plusTage(new Date(), -120));
    z.erledigt = z.erledigt.filter(function (x) { return x >= grenze; });
    z.geaendert = Date.now();
    speichern(true);
    return an;
  }

  // ── Abgleich mit dem Google-Teil ──
  var SERVER = lies('ap_ziele_server', null);   // false = alter Google-Teil (kann es nicht), sonst Zeit der letzten Prüfung
  function serverKann() { return !(SERVER && SERVER.nein && Date.now() - SERVER.zeit < 6 * 3600000); }
  // Übernimmt neue Stände in die vorhandenen Objekte (offene Blätter halten Verweise darauf)
  function uebernehmen(alt, neu) { if (!alt) return neu; Object.keys(alt).forEach(function (k) { if (k !== 'id') delete alt[k]; }); return Object.assign(alt, neu); }
  function zusammen(server, ersetzen) {
    var nachId = {}, vorher = {};
    SPEICHER.ziele.forEach(function (z) { vorher[z.id] = z; if (!ersetzen) nachId[z.id] = z; });
    (server || []).forEach(function (s) { var l = nachId[s.id]; if (!l || (s.geaendert || 0) > (l.geaendert || 0)) nachId[s.id] = uebernehmen(vorher[s.id], s); });
    SPEICHER.ziele = Object.keys(nachId).map(function (k) { return nachId[k]; }).sort(function (a, b) { return (a.am || 0) - (b.am || 0) || (a.id < b.id ? -1 : 1); });
  }
  function hochladen() {
    if (!K || !serverKann() || typeof api !== 'function') return;
    if (hochladen.laeuft) { hochladen.nochmal = true; return; }
    hochladen.laeuft = true;
    var gesendet = Date.now();
    api({ aktion: 'ziele_speichern', ziele: SPEICHER.ziele }).then(function (r) {
      hochladen.laeuft = false;
      if (!r || r.typ !== 'ziele') { if (r && r.fehler) { toast(r.text); return; } SERVER = { nein: true, zeit: Date.now() }; schreib('ap_ziele_server', SERVER); return; }
      SERVER = { zeit: Date.now() }; schreib('ap_ziele_server', SERVER);
      // Gelöschte, die der Server kennt, braucht das Gerät nicht mehr; was seitdem geändert wurde, bleibt
      var neuer = SPEICHER.ziele.filter(function (z) { return (z.geaendert || 0) > gesendet; });
      var neuerKopie = neuer.map(function (z) { return JSON.parse(JSON.stringify(z)); });
      zusammen(r.ziele, true); zusammen(neuerKopie);
      SPEICHER.offen = !!neuer.length || !!hochladen.nochmal; speichern(false);
      zeichnen();
      if (hochladen.nochmal) { hochladen.nochmal = false; hochladen(); }
    }, function () { hochladen.laeuft = false; });
  }
  function holen() {
    if (!K || !serverKann() || typeof api !== 'function' || document.hidden) return;
    if (holen.zeit && Date.now() - holen.zeit < 60000) return;
    holen.zeit = Date.now();
    api({ aktion: 'ziele' }).then(function (r) {
      if (!r || r.typ !== 'ziele') { SERVER = { nein: true, zeit: Date.now() }; schreib('ap_ziele_server', SERVER); return; }
      zusammen(r.ziele); speichern(false); zeichnen(); pruefeErfolge(true);
      if (SPEICHER.offen || SPEICHER.ziele.some(function (z) { return z.weg; })) hochladen();
    }, function () {});
  }

  // ── Erfolge ──
  // Kennung, Zeichen auf der Münze (i: = Symbol), Name, was gezählt wird, Ziel
  var ERFOLGE = [
    ['erster', 'i:haken', 'Erster Haken', 'haken', 1], ['serie3', '3', '3 Tage am Stück', 'rekord', 3], ['serie7', '7', 'Eine Woche', 'rekord', 7],
    ['serie14', '14', '14 Tage', 'rekord', 14], ['serie30', '30', 'Ein Monat', 'rekord', 30], ['serie100', '100', '100 Tage', 'rekord', 100],
    ['perfekt', 'i:stern', 'Perfekte Woche', 'perfekt', 1], ['fokus1', '1 h', '1 Std Fokus', 'fokus', 60], ['fokus10', '10 h', '10 Std Fokus', 'fokus', 600]
  ];
  var FREI = lies('ap_erfolge', {});
  function statistik() {
    var zs = ziele(), s = { haken: 0, rekord: 0, serie: 0, perfekt: false, fokus: 0 };
    zs.forEach(function (z) { s.haken += z.erledigt.length; s.rekord = Math.max(s.rekord, rekord(z)); s.serie = Math.max(s.serie, serie(z)); });
    FOKUSLOG.forEach(function (f) { s.fokus += f.m; });
    // perfekte Woche: eine der letzten 8 abgeschlossenen Wochen (Mo–So) ganz geschafft
    if (zs.length) {
      for (var w = 1; w <= 8 && !s.perfekt; w++) {
        var mo = plusTage(montag(new Date()), -7 * w), soll = 0, ist = 0;
        zs.forEach(function (z) {
          for (var i = 0; i < 7; i++) { var d = plusTage(mo, i); if (z.am && d < tagAnfang(new Date(z.am))) continue; if (faellig(z, d)) { soll++; if (hat(z, d)) ist++; } }
        });
        if (soll >= 3 && ist === soll) s.perfekt = true;
      }
    }
    return s;
  }
  function pruefeErfolge(still) {
    var s = statistik(), neu = [];
    ERFOLGE.forEach(function (e) { if (!FREI[e[0]] && +s[e[3]] >= e[4]) { FREI[e[0]] = Date.now(); neu.push(e); } });
    if (!neu.length) return;
    schreib('ap_erfolge', FREI);
    if (still) return;
    var e = neu[neu.length - 1];
    setTimeout(function () {
      toast('Erfolg freigeschaltet: ' + e[2] + '!');
      if (typeof window.apKonfetti === 'function') window.apKonfetti(); else tipp(true);
    }, $('toast') && $('toast').classList.contains('an') ? 2700 : 350);   // laufende Meldung erst ausreden lassen
  }

  // Eine Münze je Erfolg. Der Ring zeigt, wie weit es ist: gezählt wird die laufende Serie, nicht der alte Rekord
  function muenze(e, s) {
    var an = !!FREI[e[0]], d = el('div', an ? 'an' : ''), m = el('b', 'muenze'), v = svg('svg', { viewBox: '0 0 72 72', 'aria-hidden': 'true' }), hat = e[3] === 'rekord' ? s.serie : +s[e[3]], rest = e[4] - hat, am = new Date(FREI[e[0]]), teil = an ? 1 : Math.min(.97, hat / e[4]);
    v.appendChild(svg('circle', { cx: 36, cy: 36, r: 34, class: 'spur' })); if (teil > 0) v.appendChild(svg('circle', { cx: 36, cy: 36, r: 34, class: 'fort', 'stroke-dasharray': (teil * 213.6).toFixed(1) + ' 220' })); m.appendChild(v);
    m.appendChild(e[1].indexOf('i:') ? el('span', e[1].length > 2 ? 'eng' : null, e[1]) : ico(e[1].slice(2))); d.appendChild(m); d.appendChild(el('strong', null, e[2]));
    d.appendChild(document.createTextNode(an ? am.getDate() + '.' + (am.getMonth() + 1) + '.' : e[3] === 'rekord' ? 'noch ' + rest + (rest === 1 ? ' Tag' : ' Tage') : e[3] === 'fokus' ? 'noch ' + dauerText(Math.ceil(rest)) : 'noch offen')); return d;
  }

  // ── Leiste unter „Heute“ ──
  var box = el('div'); box.id = 'ziele';
  var kopf = el('div', 'abschnitt'), titel = el('span', null, 'Gewohnheiten'), rechts = el('span', 'rechts');
  var fokusLink = knopf(null, 'Fokus', function () { fokusZeigen(); });
  var alleLink = knopf(null, 'Alle ›', function () { zieleZeigen(); });
  rechts.appendChild(fokusLink); rechts.appendChild(alleLink);
  kopf.appendChild(titel); kopf.appendChild(rechts);
  var leiste = el('div', 'zleiste'); leiste.setAttribute('role', 'list');
  box.appendChild(kopf); box.appendChild(leiste);
  var heute = $('heute'); heute.parentNode.insertBefore(box, heute.nextSibling);

  var UMFANG = 2 * Math.PI * 29;
  function ringUm(muenze) {
    var r = el('div', 'ring'), s = svg('svg', { viewBox: '0 0 62 62', 'aria-hidden': 'true' }), f = svg('circle', { cx: 31, cy: 31, r: 29, class: 'fort', 'stroke-dasharray': UMFANG, 'stroke-dashoffset': UMFANG });
    s.appendChild(svg('circle', { cx: 31, cy: 31, r: 29, class: 'spur' })); s.appendChild(f); r.appendChild(s); r.appendChild(muenze); r.apTeil = function (t) { f.setAttribute('stroke-dashoffset', (UMFANG * (1 - t)).toFixed(2)); f.classList.toggle('da', t > 0); }; return r;
  }
  function chip(z) {
    var h = tagAnfang(new Date()), fertig = hat(z, h), frei = !faellig(z, h), n = serie(z);
    var b = el('button', 'zchip' + (fertig ? ' fertig' : '') + (frei && !fertig ? ' frei' : '')); b.type = 'button';
    b.setAttribute('role', 'listitem');
    b.setAttribute('aria-pressed', fertig ? 'true' : 'false');
    b.setAttribute('aria-label', z.name + (fertig ? ', heute geschafft' : frei ? ', heute frei' : ', heute offen') + (n ? ', ' + n + ' am Stück' : '') + '. Halten für Details');
    var ring = ringUm(bildchen(z)), lauf = el('span', 'lauf'); lauf.appendChild(el('i')); ring.appendChild(lauf); ring.apTeil(fertig ? 1 : 0);
    var hk = el('span', 'haekchen'); hk.appendChild(ico('haken')); ring.appendChild(hk);
    b.appendChild(ring);
    b.appendChild(el('span', 'name', z.name));
    if (n >= 2) { var sr = el('span', 'serie'); sr.appendChild(ico('flamme')); sr.appendChild(document.createTextNode(String(n))); b.appendChild(sr); }
    // Tippen = abhaken, Halten = Details
    var halten, gehalten = false;
    b.addEventListener('pointerdown', function () { gehalten = false; halten = setTimeout(function () { gehalten = true; tipp(true); zieleZeigen(z.id); }, 550); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (e) { b.addEventListener(e, function () { clearTimeout(halten); }); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    b.onclick = function () {
      if (gehalten) return;
      var vorher = serie(z), an = umschalten(z, new Date());
      tipp(an);
      b.classList.toggle('fertig', an); b.setAttribute('aria-pressed', an ? 'true' : 'false');
      ring.apTeil(an ? 1 : 0);
      if (an && !apBew.ruhig()) lauf.animate([{ rotate: '0deg', opacity: 1 }, { rotate: '324deg', opacity: 1, offset: .9 }, { rotate: '360deg', opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.35,0,.2,1)' });   // der Lichtpunkt läuft einmal um die Münze und zieht den Ring zu
      setTimeout(zeichnen, 760);
      if (an) {
        var jetzt = serie(z);
        if (jetzt > vorher && [3, 7, 14, 21, 30, 50, 100, 200, 365].indexOf(jetzt) >= 0) toast(jetzt + ' Tage am Stück: ' + z.name + '!');
        else if (alleGeschafft()) toast('Alle Gewohnheiten für heute geschafft!');
        pruefeErfolge();
      }
    };
    return b;
  }
  function alleGeschafft() {
    var h = tagAnfang(new Date()), zs = ziele().filter(function (z) { return faellig(z, h); });
    return zs.length > 1 && zs.every(function (z) { return hat(z, h); });
  }
  function karte(icon, t, u, klick, cls) {
    var k = el('button', 'zkarte' + (cls ? ' ' + cls : '')); k.type = 'button';
    if (cls === 'laeuft') { var m = el('span', 'fassung'); m.appendChild(ico(icon)); k.appendChild(ringUm(m)); } else k.appendChild(ico(icon)); var w = el('div'); w.appendChild(el('b', null, t)); if (u) w.appendChild(el('span', 'worum', u)); k.appendChild(w);
    k.onclick = klick; return k;
  }
  var zielNeuTipp = $('zielNeuTipp'), fokusTipp = $('fokusTipp');
  if (zielNeuTipp) zielNeuTipp.onclick = function () { bearbeiten(null); };
  if (fokusTipp) fokusTipp.onclick = function () { fokusZeigen(); };

  function zeichnen() {
    var zs = ziele(), h = tagAnfang(new Date());
    var faelligHeute = zs.filter(function (z) { return faellig(z, h); }), geschafft = faelligHeute.filter(function (z) { return hat(z, h); });
    titel.textContent = zs.length ? 'Gewohnheiten · ' + geschafft.length + '/' + faelligHeute.length : 'Ziele';
    // Bleibt die Ziele-Leiste oberhalb des sichtbaren Verlaufs, dieselbe Nachricht im Blick halten.
    var steht = gestartet === 2, verlauf = $('chatScroll'), position = steht ? verlauf.scrollTop : 0;   // beim Start ist noch nichts gerollt, Messen kostet da nur Zeit
    var hoehe = position > 0 ? box.offsetHeight : 0, ausgleichen = position > 0 && position >= box.offsetTop + hoehe;
    var scroll = steht ? leiste.scrollLeft : 0;
    leiste.textContent = '';
    if (rueckblickFaellig()) leiste.appendChild(karte('rueck', 'Dein Wochenrückblick', 'Schau, was du geschafft hast', function () { rueckblickZeigen(); }, 'glanz'));
    if (FOKUS) {
      var lk = karte('timer', mmss(FOKUS.rest != null ? FOKUS.rest : FOKUS.ende - Date.now()), worum(), function () { fokusZeigen(); }, 'laeuft');
      lk.id = 'zFokusKarte'; leiste.appendChild(lk);
    }
    zs.forEach(function (z) { leiste.appendChild(chip(z)); });
    if (zs.length) {
      var plus = el('button', 'zchip neu'); plus.type = 'button'; plus.setAttribute('aria-label', 'Neue Gewohnheit');
      var r = el('div', 'ring'); r.appendChild(ico('plus')); plus.appendChild(r); plus.appendChild(el('span', 'name', 'Neu'));
      plus.onclick = function () { bearbeiten(null); };
      leiste.appendChild(plus);
    } else if (!zielNeuTipp || !fokusTipp) {
      leiste.appendChild(karte('ziel', 'Gewohnheit starten', 'Sport, Lernen, Wasser …', function () { bearbeiten(null); }));
      if (!FOKUS) leiste.appendChild(karte('timer', 'Fokus-Timer', 'Lernblöcke mit Pause', function () { fokusZeigen(); }));
    }
    fokusLink.hidden = !zs.length || !!FOKUS;
    alleLink.hidden = !zs.length;
    box.hidden = !leiste.childElementCount;
    if (ausgleichen && box.offsetHeight !== hoehe) verlauf.scrollTop = position + box.offsetHeight - hoehe;
    if (scroll) leiste.scrollLeft = scroll;
  }

  // ── Blatt: alle Gewohnheiten, 7 Tage, Erfolge ──
  var blatt = el('div', 'blatt zblatt'); blatt.id = 'blattZiele'; blatt.setAttribute('role', 'dialog'); blatt.setAttribute('aria-modal', 'true'); blatt.hidden = true;
  document.body.appendChild(blatt);
  function blattNeu(t, u) {
    blatt.textContent = ''; blatt.style.minHeight = ''; blatt.classList.remove('steht');
    blatt.appendChild(el('div', 'griff'));
    var h = el('h2', null, t); h.id = 'zblattTitel'; blatt.setAttribute('aria-labelledby', 'zblattTitel'); blatt.appendChild(h);
    if (u) blatt.appendChild(el('div', 'unter', u));
    return blatt;
  }
  function erfolgeMalen(er) { var s = statistik(); er.textContent = ''; ERFOLGE.forEach(function (e) { er.appendChild(muenze(e, s)); }); }
  function zieleZeigen(fokusId) {
    var zs = ziele(), h = tagAnfang(new Date()), liste = el('div', 'zliste'), er = el('div', 'erfolge'), tage = [];
    blattNeu('Gewohnheiten', zs.length ? 'Tippe auf einen Tag, um ihn nachzutragen.' : ''); blatt.dataset.art = 'liste'; for (var i = 6; i >= 0; i--) tage.push(plusTage(h, -i));
    zs.forEach(function (z) {
      var k = el('div'), kp = el('div', 'zkopf'), name = el('b', null, z.name), info = el('small'), p = el('div', 'punkte'); k.dataset.id = z.id;
      name.appendChild(info); kp.appendChild(bildchen(z)); kp.appendChild(name); kp.appendChild(knopf('bearb', 'Ändern', function () { bearbeiten(z); })); k.appendChild(kp); k.appendChild(p); liste.appendChild(k);
      var punkte = tage.map(function (d, i) {
        var b = knopf('', null, function () { var j = umschalten(z, d); tipp(j); malen(); if (j) pruefeErfolge(); erfolgeMalen(er); zeichnen(); }), kr = el('i'); kr.appendChild(ico('haken')); b.appendChild(kr); b.appendChild(el('span', null, i === 6 ? 'Heute' : TAGE[d.getDay()])); p.appendChild(b); return b;
      });
      function malen() {   // nur Zustände ändern, nichts neu bauen: Scrollstand und Bewegung bleiben
        var n = serie(z), rk = rekord(z), kette = -1; info.textContent = ''; if (n) info.appendChild(ico('flamme'));
        info.appendChild(document.createTextNode([n ? n + ' am Stück' : 'Noch keine Serie', rk > n ? 'Rekord ' + rk : '', z.tage && z.tage.length ? z.tage.map(function (t) { return TAGE[t]; }).join(', ') : ''].filter(Boolean).join(' · ')));
        punkte.forEach(function (b, i) { var an = hat(z, tage[i]); b.className = (an ? 'ja' : faellig(z, tage[i]) ? '' : 'nein') + (i === 6 ? ' heute' : ''); b.setAttribute('aria-pressed', String(an)); b.setAttribute('aria-label', tagName(tage[i]) + ': ' + (an ? 'geschafft' : 'offen')); });
        punkte.forEach(function (b, i) { if (hat(z, tage[i])) { for (var j = kette + 1; kette >= 0 && j <= i; j++) { punkte[j].classList.add('kette'); if (i - kette > 1) punkte[j].classList.add('lose'); } kette = i; } else if (faellig(z, tage[i])) kette = -1; });   // was ohne Lücke aufeinander folgt, hängt zusammen. Freie Tage unterbrechen nicht
      }
      malen();
    });
    blatt.appendChild(liste); blatt.appendChild(knopf('knopf', zs.length ? 'Neue Gewohnheit' : 'Erste Gewohnheit anlegen', function () { bearbeiten(null); }));
    blatt.appendChild(el('label', null, 'Erfolge')); erfolgeMalen(er); blatt.appendChild(er);
    blatt.appendChild(knopf('knopf leise', 'Wochenrückblick ansehen', function () { rueckblickZeigen(); })); blatt.appendChild(knopf('knopf leise', 'Fokus-Timer', function () { fokusZeigen(); }));
    blattAuf(blatt); if (fokusId) { var ziel = blatt.querySelector('[data-id="' + fokusId + '"]'); if (ziel) ziel.scrollIntoView({ block: 'center' }); }
  }

  function bearbeiten(z) {
    var neu = !z;
    var w = { name: z ? z.name : '', icon: z ? z.icon : '🏃', tage: z ? (z.tage || []).slice() : [] };
    blattNeu(neu ? 'Neue Gewohnheit' : 'Gewohnheit ändern');
    blatt.appendChild(el('label', null, 'Was willst du regelmäßig machen?'));
    var feld = el('input'); feld.value = w.name; feld.placeholder = 'z. B. Sport oder Vokabeln'; feld.maxLength = 40; feld.setAttribute('enterkeyhint', 'done'); feld.setAttribute('aria-label', 'Name der Gewohnheit');
    blatt.appendChild(feld);
    if (neu) {
      var vorschlaege = el('div', 'wahl vorschlag');
      [['Sport', '🏃'], ['Lesen', '📚'], ['Lernen', '🧠'], ['Wasser trinken', '💧'], ['Meditieren', '🧘'], ['Früh schlafen', '😴']].forEach(function (v) {
        var p = knopf('pille mitbild', null, function () { feld.value = v[0]; w.icon = v[1]; iconsMalen(); tipp(); }); p.appendChild(tat(v[1])); p.appendChild(document.createTextNode(v[0])); vorschlaege.appendChild(p);
      });
      blatt.appendChild(vorschlaege);
    }
    blatt.appendChild(el('label', null, 'Bild'));
    var icons = el('div', 'wahl icons'), zeichen = Object.keys(window.apSymbole ? apSymbole.TUN : {}); if (w.icon && zeichen.indexOf(w.icon) < 0) zeichen.unshift(w.icon);   // ein älteres eigenes Zeichen bleibt wählbar
    icons.setAttribute('role', 'group'); icons.setAttribute('aria-label', 'Bild'); var bilder = zeichen.map(function (s) { var p = knopf('fassung', null, function () { w.icon = s; iconsMalen(); tipp(); }); p.appendChild(tat(s)); p.setAttribute('aria-label', apSymbole.TUN[s] ? apSymbole.TUN[s][1] : s); icons.appendChild(p); return p; });
    function iconsMalen() { bilder.forEach(function (p, i) { var an = zeichen[i] === w.icon; p.classList.toggle('an', an); p.setAttribute('aria-pressed', String(an)); }); }
    iconsMalen(); blatt.appendChild(icons);
    blatt.appendChild(el('label', null, 'Wann?'));
    var tage = el('div', 'wahl tage'), reihe = [1, 2, 3, 4, 5, 6, 0], alle = knopf('pille', 'Jeden Tag', function () { w.tage = []; tageMalen(); tipp(); }); tage.appendChild(alle);
    var einzeln = reihe.map(function (t) { var p = knopf('pille', TAGE[t], function () { var i = w.tage.indexOf(t); if (i >= 0) w.tage.splice(i, 1); else w.tage.push(t); if (w.tage.length === 7) w.tage = []; tageMalen(); tipp(); }); p.setAttribute('aria-label', TAGE_LANG[t]); tage.appendChild(p); return p; });
    function tageMalen() { [alle].concat(einzeln).forEach(function (p, i) { var an = i ? w.tage.indexOf(reihe[i - 1]) >= 0 : !w.tage.length; p.classList.toggle('an', an); p.setAttribute('aria-pressed', String(an)); }); }
    tageMalen(); blatt.appendChild(tage);
    blatt.appendChild(knopf('knopf', neu ? 'Anlegen' : 'Speichern', function () {
      var name = feld.value.replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!name) { feld.focus(); toast('Wie soll die Gewohnheit heißen?'); return; }
      if (neu && ziele().length >= 12) { toast('Mehr als 12 Gewohnheiten gehen nicht.'); return; }
      if (neu) { z = { id: neueId(), erledigt: [], am: Date.now() }; SPEICHER.ziele.push(z); }
      z.name = name; z.icon = w.icon; z.tage = w.tage.slice().sort(); z.geaendert = Date.now();
      speichern(true); tipp(true); zeichnen();
      zieleZeigen(z.id);
      if (neu) toast('„' + name + '“ ist dabei. Tippe unter „Heute“ zum Abhaken.');
    }));
    if (!neu) blatt.appendChild(knopf('knopf rot', 'Gewohnheit löschen', function () {
      var vorher = JSON.parse(JSON.stringify(z));
      Object.keys(z).forEach(function (k) { if (k !== 'id') delete z[k]; });
      z.weg = true; z.geaendert = Date.now();
      speichern(true); zeichnen(); blattZu();
      if (typeof window.apRueckgaengig !== 'function') toast('„' + vorher.name + '“ gelöscht');
      else window.apRueckgaengig('„' + vorher.name + '“ gelöscht', function () { Object.keys(z).forEach(function (k) { if (k !== 'id') delete z[k]; }); Object.assign(z, vorher, { geaendert: Date.now() }); speichern(true); zeichnen(); });
    }));
    if (neu) blatt.appendChild(knopf('knopf leise', 'Abbrechen', function () { ziele().length ? zieleZeigen() : blattZu(); }));
    blattAuf(blatt);
    if (neu) try { feld.focus({ preventScroll: true }); } catch (e) {}
  }

  // ── Fokus-Timer ──
  var FOKUS = lies('ap_fokus', null), FOKUSLOG = lies('ap_fokus_log', []), EINST = lies('ap_fokus_einst', { lern: 25, pause: 5, runden: 4, kal: true });
  if (FOKUS && FOKUS.konto !== konto()) FOKUS = null;
  function fokusSichern() { if (FOKUS) FOKUS.konto = konto(); schreib('ap_fokus', FOKUS); }
  var ton = null;
  function tonBereit() { try { if (!ton && (window.AudioContext || window.webkitAudioContext)) ton = new (window.AudioContext || window.webkitAudioContext)(); if (ton && ton.state === 'suspended') ton.resume(); } catch (e) {} }
  function gong(hoch) {
    tipp(true);
    if (!ton) return;
    try {
      [0, .18].forEach(function (v, i) {
        var o = ton.createOscillator(), g = ton.createGain(), t = ton.currentTime + v;
        o.type = 'sine'; o.frequency.value = (hoch ? [660, 880] : [880, 660])[i];
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .9);
        o.connect(g); g.connect(ton.destination); o.start(t); o.stop(t + 1);
      });
    } catch (e) {}
  }
  function blockFertig(start, min, still) {
    min = Math.round(min);
    if (min < 1) return;
    FOKUSLOG.push({ s: start, m: min, t: FOKUS.thema || '' });
    FOKUSLOG = FOKUSLOG.slice(-300); schreib('ap_fokus_log', FOKUSLOG);
    if (FOKUS.ziel) { var z = ziele().filter(function (x) { return x.id === FOKUS.ziel; })[0]; if (z && !hat(z, new Date(start))) umschalten(z, new Date(start), true); }
    if (FOKUS.kal && K && typeof einreihen === 'function') {
      einreihen({ aktion: 'termin_neu', titel: '🎯 ' + (FOKUS.thema || 'Fokus'), start: new Date(start).toISOString(), dauer: Math.max(5, min), vorher: [0] }, {
        ok: function (r) { if (r && r.typ === 'eingetragen' && typeof aktualisieren === 'function') aktualisieren(); },
        fehler: function () {}
      });
    }
    if (!still) pruefeErfolge();
  }
  // Holt nach, was passiert ist, während die App zu war (mehrere Blöcke und Pausen am Stück)
  function fokusWeiter() {
    var wechsel = false;
    while (FOKUS && FOKUS.rest == null && Date.now() >= FOKUS.ende) {
      wechsel = true;
      if (FOKUS.phase === 'lern') {
        blockFertig(FOKUS.start, (FOKUS.ende - FOKUS.start) / 60000, true);
        if (FOKUS.runde >= FOKUS.runden) { var fertig = FOKUS; FOKUS = null; fokusSichern(); fokusEnde(fertig); return true; }
        FOKUS.phase = 'pause'; FOKUS.start = FOKUS.ende; FOKUS.ende += FOKUS.pause * 60000;
      } else { FOKUS.runde++; FOKUS.phase = 'lern'; FOKUS.start = FOKUS.ende; FOKUS.ende += FOKUS.lern * 60000; }
      FOKUS.plus = 0; mehr.setze(0);
    }
    if (wechsel) { fokusSichern(); pruefeErfolge(); if (Date.now() - (FOKUS.start || 0) < 5000) gong(FOKUS.phase === 'lern'); }
    return wechsel;
  }
  function fokusEnde(f) {
    gong(true); zeichnen(); kopfZeichnen(); document.title = 'AP';
    var gesamt = f.runden * f.lern + (f.mehr || 0), u = offenesBlatt === blatt && blatt.dataset.art === 'fokus' && blatt.querySelector('.fuhr');
    if (u) fertigZeigen(f, gesamt, u); else toast('Geschafft! ' + dauerText(gesamt, true) + ' Fokus' + (f.kal ? ', steht im Kalender.' : '.'));
    if (typeof window.apKonfetti === 'function') { var o = u && u.getBoundingClientRect(); if (o) window.apKonfetti(o.left + o.width / 2, o.top + o.height * .4); else window.apKonfetti(); }
    pruefeErfolge();
  }
  // Der Ring schließt sich, in der Mitte steht, was geschafft ist
  function fertigZeigen(f, gesamt, u) {
    var m = u.querySelector('.mitte'), h = el('i', 'ff-haken'), ende = el('div', 'fende'); u.classList.add('fertig'); u.classList.remove('angehalten'); u.removeAttribute('role'); if (sitz) sitz.schliessen();
    m.textContent = ''; h.appendChild(ico('haken')); m.appendChild(h); m.appendChild(el('strong', null, dauerText(gesamt, true))); m.appendChild(el('span', 'phase', 'Fokus geschafft'));
    if (!apBew.ruhig()) { var von = 8 - (h.offsetTop + m.offsetTop + h.offsetHeight / 2); h.animate([{ translate: '0 ' + von + 'px', scale: .27 }, { translate: '0 0', scale: 1.08, offset: .72 }, { translate: '0 0', scale: 1 }], { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)' }); h.firstChild.animate([{ opacity: 0, scale: .3 }, { opacity: 0, scale: .3, offset: .6 }, { opacity: 1, scale: 1 }], { duration: 700, easing: 'cubic-bezier(.3,1.3,.5,1)' }); }   // der Lichtpunkt springt vom Ring in die Mitte und wird zum Haken
    ende.appendChild(knopf('knopf', 'Fertig', function () { blattZu(); })); ende.appendChild(knopf('knopf leise', 'Noch ein Block', function () { fokusStart(1); }));
    blatt.querySelector('.fknoepfe').replaceWith(ende); blatt.querySelector('.ffuss').textContent = f.kal ? (f.runden > 1 ? 'Jeder Block steht im Kalender.' : 'Steht im Kalender.') : ''; ansage('Geschafft! ' + dauerText(gesamt, true) + ' Fokus.');
  }
  function ansage(t) { var a = el('span', 'unsichtbar', t); a.setAttribute('role', 'status'); blatt.appendChild(a); }
  function fokusStart(runden) {
    tonBereit(); if (typeof runden !== 'number') runden = EINST.runden;
    var j = Date.now();
    FOKUS = { thema: EINST.thema || '', lern: EINST.lern, pause: EINST.pause, runden: runden, kal: EINST.kal, ziel: EINST.ziel || null, runde: 1, phase: 'lern', start: j, ende: j + EINST.lern * 60000, rest: null, plus: 0, mehr: 0 };
    if (document.activeElement && blatt.contains(document.activeElement)) document.activeElement.blur();
    fokusSichern(); tipp(true); zeichnen(); kopfZeichnen(); fokusZeigen(); laufen();
  }
  function fokusMehr() {   // fünf Minuten nur für diesen Block, die nächsten bleiben, wie sie waren
    if (!FOKUS) return; if (FOKUS.rest != null) FOKUS.rest += 300000; else FOKUS.ende += 300000;
    FOKUS.plus = (FOKUS.plus || 0) + 5; if (FOKUS.phase === 'lern') FOKUS.mehr = (FOKUS.mehr || 0) + 5; fokusSichern(); tipp(); mehr.ziel(FOKUS.plus); fokusTick();
    var z = blatt.querySelector('.fuhr .zeit'); if (z && !apBew.ruhig()) z.animate([{ translate: '0 -7px', opacity: .5 }, { translate: '0 0', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }
  function fokusPause() {
    if (!FOKUS) return;
    if (FOKUS.rest == null) { FOKUS.rest = FOKUS.ende - Date.now(); FOKUS.angehalten = Date.now(); }
    else { var weg = Date.now() - FOKUS.angehalten; FOKUS.ende = Date.now() + FOKUS.rest; FOKUS.start += weg; FOKUS.rest = null; tonBereit(); }
    fokusSichern(); tipp(); fokusTick();
  }
  function fokusStopp() {
    if (!FOKUS) return;
    var bis = FOKUS.rest != null ? FOKUS.angehalten : Date.now(), min = (bis - FOKUS.start) / 60000;
    var f = FOKUS, zaehlt = f.phase === 'lern' && min >= 5;
    if (zaehlt) blockFertig(f.start, min);
    FOKUS = null; fokusSichern(); tipp(); zeichnen(); kopfZeichnen(); fokusZeigen();
    if (zaehlt) toast(dauerText(min, true) + ' Fokus gespeichert' + (f.kal ? ', steht im Kalender.' : '.'));
    else rueckgaengig(f.phase === 'lern' ? 'Gestoppt. Unter 5 Minuten zählt AP nicht.' : 'Gestoppt.', function () { FOKUS = f; fokusSichern(); zeichnen(); kopfZeichnen(); laufen(); fokusTick(); if (FOKUS && offenesBlatt === blatt) fokusZeigen(); });
  }
  var tickZeit = null;
  function laufen() { clearInterval(tickZeit); if (FOKUS) tickZeit = setInterval(fokusTick, 250); }
  function fokusTick() {
    if (!FOKUS) { clearInterval(tickZeit); document.title = 'AP'; return; }
    fokusWeiter();
    if (!FOKUS) return;
    var lern = FOKUS.phase === 'lern', steht = FOKUS.rest != null, rest = steht ? FOKUS.rest : FOKUS.ende - Date.now(), text = mmss(rest), teil = Math.min(1, Math.max(0, 1 - rest / (((lern ? FOKUS.lern : FOKUS.pause) + (FOKUS.plus || 0)) * 60000)));
    document.title = text + ' · ' + (lern ? 'Fokus' : 'Pause');
    var k = $('zFokusKarte'); if (k) { setz(k.querySelector('b'), text); setz(k.querySelector('.worum'), worum()); k.querySelector('.ring').apTeil(teil); k.classList.toggle('angehalten', steht); }
    if (kopfKnopf) { setz(kopfKnopf.lastChild, text); kopfKnopf.apTeil(teil); kopfKnopf.classList.toggle('angehalten', steht); kopfKnopf.setAttribute('aria-label', (lern ? 'Fokus' : 'Pause') + (steht ? ' angehalten' : '') + ', noch ' + text + '. Timer öffnen'); }
    var u = blatt.querySelector('.fuhr'); if (!u || offenesBlatt !== blatt || !sitz) return;
    var pos = (FOKUS.runde - 1) * 2 + (lern ? 0 : 1), t = teileVon(FOKUS.lern, FOKUS.pause, FOKUS.runden); t[pos].min += mehr.x; sitz.zeige(t, pos, teil);
    setz(u.querySelector('.zeit span'), text.slice(0, -3)); setz(u.querySelector('.zeit small'), text.slice(-3));
    setz(u.querySelector('.phase'), lern ? (FOKUS.runden > 1 ? 'Block ' + FOKUS.runde + ' von ' + FOKUS.runden : 'Fokus') : 'Pause'); setz(u.querySelector('.bis'), steht ? 'Angehalten' : (lern ? 'bis ' : 'weiter um ') + hhmm(new Date(FOKUS.ende)) + ' Uhr');
    u.classList.toggle('angehalten', steht); var pk = blatt.querySelector('[data-f="pause"]'), wort = steht ? 'Weiter' : 'Anhalten';
    if (pk && pk.lastChild.textContent !== wort) { var i = pk.firstChild; i.textContent = ''; i.appendChild(ico(steht ? 'play' : 'pause')); pk.lastChild.textContent = wort; pk.setAttribute('aria-label', wort); if (!apBew.ruhig()) i.firstChild.animate([{ scale: .6, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); }
  }
  function setz(e, t) { if (e && e.textContent !== t) e.textContent = t; }
  function worum() { return FOKUS.phase === 'lern' ? (FOKUS.thema || 'Fokus') + (FOKUS.runden > 1 ? ' · Block ' + FOKUS.runde + '/' + FOKUS.runden : '') : 'Pause'; }

  // ── Die Sitzung als Linie ── Blöcke breit, Pausen schmal, der Lichtpunkt steht bei jetzt.
  // Gerade und Ring sind dieselbe Kurve, nur verschieden stark gekrümmt (p: 0 gerade, 1 rund). So biegt sie sich beim Start zum Ring und beim Stoppen wieder auf
  var sitz = null, mehr = new apBew.Zahl(0, function () { if (FOKUS && sitz && sitz.rund) fokusTick(); }, 'gross');
  function teileVon(lern, pause, runden) { var l = [], i, da; for (i = 0; i < Math.ceil(runden - .001); i++) { da = Math.min(1, runden - i); if (i) l.push({ min: pause * da, art: 1, da: da }); l.push({ min: lern * da, art: 0, da: i ? da : 0 }); } return l; }
  function sitzung(rund, alt) {   // alt: { rund, k } die Linie, aus der diese entsteht
    var e = el('div', 'sitz'), s = svg('svg', { 'aria-hidden': 'true' }), punkt = el('i', 'l-punkt'), m = null, p = rund ? 1 : 0, spalt = 1, teile = [], hier = 0, teil = 0, bieg, zu;
    var wege = ['s-lern', 's-pause', 's-lern voll', 's-pause voll'].map(function (k) { var x = svg('path', { class: k }); s.appendChild(x); return x; }); e.appendChild(s); e.appendChild(punkt);
    function form(k, r) { return r ? { x: k.left + k.width / 2, y: k.top + 8, l: Math.PI * (k.width - 16) } : { x: k.left + 7, y: k.top + k.height / 2, l: k.width - 14 }; }
    function messen() {
      if (!e.clientWidth) return; var a = form({ left: 0, top: 0, width: e.clientWidth, height: e.clientHeight }, rund), v = a;
      if (alt) { var z = apBew.lupe(blatt), n = e.getBoundingClientRect(); v = form({ left: (alt.k.left - n.left) / z, top: (alt.k.top - n.top) / z, width: alt.k.width / z, height: alt.k.height / z }, alt.rund); }
      m = rund ? [v, a] : [a, v]; malen();
    }
    function malen() {
      if (!m || !teile.length) return; function misch(n) { return m[0][n] + (m[1][n] - m[0][n]) * p; }
      var L = misch('l'), k = 2 * Math.PI * Math.min(1, Math.max(0, p)) / L, x0 = misch('x'), y0 = misch('y'), g = (13 + 5 * p) * spalt, alle = 0, luecken = p, d = ['', '', '', ''], s = 0;
      teile.forEach(function (t, i) { alle += t.min; if (i) luecken += t.da; }); var je = (L - g * luecken) / alle;
      function ort(s) { var w = k * s; return w < 1e-4 ? [x0 + s, y0] : [x0 + Math.sin(w) / k, y0 + (1 - Math.cos(w)) / k]; }
      function strich(a, b) { var w = k * (b - a), u, v, r = (1 / k).toFixed(1); if (w > 6.27) { b = a + 6.27 / k; w = 6.27; } u = ort(a); v = ort(b); return 'M' + u[0].toFixed(2) + ' ' + u[1].toFixed(2) + (w < 1e-3 ? 'L' : 'A' + r + ' ' + r + ' 0 ' + (w > Math.PI ? 1 : 0) + ' 1 ') + v[0].toFixed(2) + ' ' + v[1].toFixed(2); }
      teile.forEach(function (t, i) {
        if (i) s += g * t.da; var l = t.min * je, f = i < hier ? 1 : i === hier ? teil : 0; d[t.art] += strich(s, s + l); if (f > 0) d[t.art + 2] += strich(s, s + l * f);
        if (i === hier || i === teile.length - 1 && hier > i) { var o = ort(s + l * f); punkt.style.transform = 'translate(' + o[0].toFixed(2) + 'px,' + o[1].toFixed(2) + 'px)'; } s += l;
      });
      wege.forEach(function (w, i) { w.setAttribute('d', d[i]); });
    }
    if (window.ResizeObserver) new ResizeObserver(messen).observe(e);
    return { e: e, rund: rund, messen: messen, zeige: function (t, h, f) { teile = t; hier = h; teil = f; malen(); },
      los: function () { messen(); if (alt) { bieg = new apBew.Zahl(rund ? 0 : 1, function (x) { p = x; malen(); }, 'gross'); bieg.ziel(rund ? 1 : 0); } },
      schliessen: function () { e.classList.add('ganz'); hier = teile.length; teil = 1; zu = new apBew.Zahl(1, function (x) { spalt = Math.max(0, x); malen(); }, 'gross'); zu.ziel(0); } };
  }
  function vorher() { return sitz && sitz.e.isConnected && sitz.e.offsetWidth && offenesBlatt === blatt ? { rund: sitz.rund, k: sitz.e.getBoundingClientRect() } : null; }
  function heuteFokus() { var h = tagAnfang(new Date()).getTime(); return FOKUSLOG.filter(function (f) { return f.s >= h; }).reduce(function (a, f) { return a + f.m; }, 0); }
  function fokusZeigen() {
    var alt = vorher(), hoch = alt ? blatt.offsetHeight : 0, zs = ziele();
    blattNeu(FOKUS ? FOKUS.thema || 'Fokus' : 'Fokus-Timer'); blatt.dataset.art = 'fokus'; blatt.classList.toggle('steht', !!FOKUS); blatt.classList.toggle('frisch', !!alt); if (hoch) blatt.style.minHeight = 'min(' + hoch + 'px, 88dvh)';   // beim Starten und Stoppen bleibt das Blatt gleich hoch
    if (FOKUS) {
      var u = el('div', 'fuhr'), m = el('div', 'mitte'), z = el('div', 'zeit'), kn = el('div', 'fknoepfe'), dafuer = FOKUS.ziel && zs.filter(function (x) { return x.id === FOKUS.ziel; })[0];
      sitz = sitzung(true, alt); u.appendChild(sitz.e); m.appendChild(el('div', 'phase')); z.appendChild(el('span')); z.appendChild(el('small')); m.appendChild(z); m.appendChild(el('div', 'bis')); u.appendChild(m); u.setAttribute('role', 'timer'); u.setAttribute('aria-live', 'off'); blatt.appendChild(u);
      [['Stoppen', 'stopp', fokusStopp], ['Anhalten', 'pause', fokusPause], ['5 Min mehr', '', fokusMehr]].forEach(function (x, i) {
        var b = knopf(i === 1 ? 'haupt' : '', null, x[2]), k = el('i'); if (i === 1) b.dataset.f = 'pause'; k.appendChild(x[1] ? ico(x[1]) : el('b', null, '+5')); b.appendChild(k); b.appendChild(el('span', null, x[0])); b.setAttribute('aria-label', x[0]); kn.appendChild(b);
      });
      blatt.appendChild(kn); blatt.appendChild(el('div', 'ffuss', dafuer && FOKUS.kal ? 'Zählt für „' + dafuer.name + '“ und steht danach im Kalender.' : dafuer ? 'Zählt für „' + dafuer.name + '“.' : FOKUS.kal ? 'Jeder geschaffte Block landet im Kalender.' : ''));
      mehr.setze(FOKUS.plus || 0); blattAuf(blatt); fokusTick(); sitz.los();
      return;
    }
    blatt.appendChild(el('label', null, 'Wofür?'));
    var thema = el('input'); thema.placeholder = 'z. B. Mathe, Vokabeln, Projekt'; thema.value = EINST.thema || ''; thema.maxLength = 60; thema.setAttribute('aria-label', 'Thema'); thema.setAttribute('enterkeyhint', 'go');
    thema.oninput = function () { EINST.thema = thema.value.trim(); schreib('ap_fokus_einst', EINST); };
    thema.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); fokusStart(); } };
    blatt.appendChild(thema);
    // Drei Zahlen, eine Linie: Jede Wahl ist sofort an der Linie zu sehen
    var federn = {}, bereit = false, zeilen = el('div', 'fwahl');
    function linieMalen() { if (bereit) sitz.zeige(teileVon(federn.lern.x, federn.pause.x, federn.runden.x), 0, 0); }
    [['Lernen', 'lern', [15, 25, 45, 60]], ['Pause', 'pause', [5, 10, 15]], ['Blöcke', 'runden', [1, 2, 3, 4]]].forEach(function (x) {
      var r = el('div', 'fzeile'), w = el('div'), schl = x[1], min = schl !== 'runden'; r.dataset.f = schl; r.appendChild(el('span', null, x[0])); w.setAttribute('role', 'group'); w.setAttribute('aria-label', x[0]); federn[schl] = new apBew.Zahl(EINST[schl], linieMalen, 'gross');
      x[2].forEach(function (v) {
        var b = knopf(EINST[schl] === v ? 'an' : '', String(v), function () { EINST[schl] = v; schreib('ap_fokus_einst', EINST); tipp(); [].forEach.call(w.children, function (k) { if (k.tagName === 'BUTTON') { k.classList.toggle('an', k === b); k.setAttribute('aria-pressed', String(k === b)); } }); federn[schl].ziel(v); rechnen(); });
        if (min) b.appendChild(el('small', null, ' Min')); b.setAttribute('aria-label', v + (min ? ' Min' : v === 1 ? ' Block' : ' Blöcke')); b.setAttribute('aria-pressed', String(EINST[schl] === v)); w.appendChild(b);
      });
      r.appendChild(w); zeilen.appendChild(r); if (window.apUmschalter) apUmschalter(w);
    });
    blatt.appendChild(zeilen);
    var vor = el('div', 'fvor'), unten = el('div', 'fvor-text'), dauer = el('b'), bis = el('span'); sitz = sitzung(false, alt); vor.appendChild(sitz.e); unten.appendChild(dauer); unten.appendChild(bis); vor.appendChild(unten); blatt.appendChild(vor); bereit = true;
    function rechnen() { var n = EINST.runden; setz(dauer, dauerText(EINST.lern * n, true) + ' Fokus'); setz(bis, 'fertig um ' + hhmm(new Date(Date.now() + (EINST.lern * n + EINST.pause * (n - 1)) * 60000)) + ' Uhr'); zeilen.querySelector('[data-f="pause"]').classList.toggle('egal', n === 1); }
    if (zs.length) {
      blatt.appendChild(el('label', null, 'Zählt für'));
      var gw = el('div', 'wahl'); gw.setAttribute('role', 'group'); gw.setAttribute('aria-label', 'Zählt für');
      [{ id: null, name: 'Keine Gewohnheit' }].concat(zs).forEach(function (z) {
        var p = knopf('pille' + (z.id ? ' mitbild' : '') + ((EINST.ziel || null) === z.id ? ' an' : ''), null, function () { EINST.ziel = z.id; schreib('ap_fokus_einst', EINST); tipp(); [].forEach.call(gw.children, function (x) { x.classList.toggle('an', x === p); x.setAttribute('aria-pressed', String(x === p)); }); });
        if (z.id) p.appendChild(tat(z.icon, z.name)); p.appendChild(document.createTextNode(z.name)); p.setAttribute('aria-pressed', String((EINST.ziel || null) === z.id)); gw.appendChild(p);
      });
      blatt.appendChild(gw);
    }
    var sch = el('label', 'zschalter'), cb = el('input'); sch.appendChild(el('span', null, 'Im Kalender eintragen')); cb.type = 'checkbox'; cb.checked = EINST.kal !== false; cb.onchange = function () { EINST.kal = cb.checked; schreib('ap_fokus_einst', EINST); }; sch.appendChild(cb); blatt.appendChild(sch);
    var los = knopf('knopf mitico', null, function () { fokusStart(); }); los.appendChild(ico('play')); los.appendChild(document.createTextNode('Los geht’s')); blatt.appendChild(los);
    var h = heuteFokus(); if (h) blatt.appendChild(el('div', 'ffuss', 'Heute schon ' + dauerText(h, true) + ' geschafft.'));
    rechnen(); blattAuf(blatt); linieMalen(); sitz.los();
  }
  // Knopf oben im Kopf, solange der Timer läuft (in jeder Ansicht sichtbar)
  var kopfKnopf = null;
  function kopfZeichnen() {
    var ref = $('themaKnopf');
    if (!FOKUS) { if (kopfKnopf) { kopfKnopf.remove(); kopfKnopf = null; } document.title = 'AP'; return; }
    if (!kopfKnopf && ref) {
      kopfKnopf = knopf('kopfknopf fokus', null, function () { fokusZeigen(); });
      var s = svg('svg', { viewBox: '0 0 20 20', class: 'mini', 'aria-hidden': 'true' }), f = svg('circle', { cx: 10, cy: 10, r: 8, class: 'fort' }); s.appendChild(svg('circle', { cx: 10, cy: 10, r: 8, class: 'spur' })); s.appendChild(f); kopfKnopf.apTeil = function (t) { f.setAttribute('stroke-dasharray', (50.27 * t).toFixed(1) + ' 60'); };
      kopfKnopf.appendChild(s); kopfKnopf.appendChild(ico('pause')); kopfKnopf.appendChild(document.createElement('span')); kopfKnopf.apTeil(0);
      ref.parentNode.insertBefore(kopfKnopf, ref);
    }
  }

  // ── Wochenrückblick ──
  // Sonntag ab 16 Uhr bis Montag 12 Uhr erscheint die Karte, bis sie einmal angesehen wurde.
  function rueckWoche() { var j = new Date(); var mo = montag(j); if (j.getDay() === 1 && j.getHours() < 12) mo = plusTage(mo, -7); return mo; }
  function rueckblickFaellig() {
    var j = new Date(); if (!K) return false;
    if (!((j.getDay() === 0 && j.getHours() >= 16) || (j.getDay() === 1 && j.getHours() < 12))) return false;
    return lies('ap_rueck', '') !== tagKey(rueckWoche());
  }
  function rueckblickZeigen() {
    var mo = rueckWoche(), so = plusTage(mo, 6), naechsterMo = plusTage(mo, 7), j = new Date();
    schreib('ap_rueck', tagKey(mo)); zeichnen();
    var spanne = mo.getMonth() === so.getMonth() ? mo.getDate() + '.–' + so.getDate() + '. ' + MONATE[so.getMonth()] : mo.getDate() + '. ' + MONATE[mo.getMonth()] + ' – ' + so.getDate() + '. ' + MONATE[so.getMonth()];
    var laeuftNoch = j < plusTage(so, 1) && !(j.getDay() === 0 && j.getHours() >= 16);
    blattNeu(laeuftNoch ? 'Deine Woche bisher' : 'Dein Wochenrückblick', spanne);
    blatt.dataset.art = 'rueck';
    var held = el('div', 'held'), zahl = el('b'), satz = el('span'), zahlen = el('div', 'zahlen'), werte = [], inhalt = el('div'); zahl.setAttribute('aria-hidden', 'true'); held.appendChild(zahl); held.appendChild(satz); blatt.appendChild(held);
    ['', 'abgehakt', 'Fokus', 'Gewohnheiten'].forEach(function (n) { var k = el('div'), b = el('b'), t = el('span', null, n); k.appendChild(b); k.appendChild(t); zahlen.appendChild(k); werte.push([b, t]); });
    blatt.appendChild(zahlen); blatt.appendChild(inhalt); blattAuf(blatt);
    function gross(b, text) { b.textContent = ''; text.split(/(\d+)/).forEach(function (x) { if (x) b.appendChild(/\d/.test(x) ? document.createTextNode(x) : el('small', null, x)); }); }   // Ziffern groß, Einheiten klein
    function malen(termine, ohneNetz) {
      inhalt.textContent = '';
      var bisJetzt = Math.min(Date.now(), naechsterMo.getTime());
      var inWoche = function (t) { var s = new Date(t.start); return s >= mo && s < naechsterMo; };
      var fokusTermine = (termine || []).filter(function (t) { return inWoche(t) && /^🎯/.test(t.titel) && new Date(t.start) < j; });
      var normale = (termine || []).filter(function (t) { return inWoche(t) && !/^🎯/.test(t.titel) && !t.ganz && new Date(t.start) < j; });
      // Fokus pro Tag: aus dem Kalender (alle Geräte), sonst aus dem Gerät
      var proTag = [0, 0, 0, 0, 0, 0, 0];
      if (termine && fokusTermine.length) fokusTermine.forEach(function (t) { var s = new Date(t.start); proTag[(s.getDay() + 6) % 7] += (new Date(t.ende) - s) / 60000; });
      else FOKUSLOG.forEach(function (f) { if (f.s >= mo.getTime() && f.s < bisJetzt) proTag[(new Date(f.s).getDay() + 6) % 7] += f.m; });
      var fokusMin = proTag.reduce(function (a, b) { return a + b; }, 0);
      var abgehakt = 0;
      Object.keys(window.LISTEN || {}).forEach(function (n) { (LISTEN[n] || []).forEach(function (x) { if (x.erledigtAm && x.erledigtAm >= mo.getTime() && x.erledigtAm < naechsterMo.getTime()) abgehakt++; }); });
      var zs = ziele(), soll = 0, ist = 0, proZiel = zs.map(function (z) {
        var s = 0, i = 0, tage = [];
        for (var k = 0; k < 7; k++) { var d = plusTage(mo, k), da = hat(z, d); if (d > j) { tage.push('kommt'); continue; } if (z.am && d < tagAnfang(new Date(z.am)) && !da || !faellig(z, d)) { tage.push(da ? 'ja' : 'frei'); continue; } s++; if (da) i++; tage.push(da ? 'ja' : 'offen'); }
        soll += s; ist += i; return { z: z, soll: s, ist: i, tage: tage };
      });
      var quote = soll ? Math.round(ist / soll * 100) : 0;
      var gesamt = normale.length + abgehakt + fokusTermine.length + ist;
      zahl.hidden = !gesamt; if (gesamt) apGlas.rolle(zahl, gesamt); satz.textContent = ''; if (gesamt) satz.appendChild(el('span', 'unsichtbar', gesamt + ' ')); held.classList.toggle('leer', !gesamt);
      satz.appendChild(document.createTextNode(!gesamt ? (termine || ohneNetz ? 'Ruhige Woche. Auch mal gut.' : 'Einen Moment …') : (gesamt === 1 ? 'Sache' : 'Sachen') + (laeuftNoch ? ' bisher geschafft' : ' geschafft')));
      gross(werte[0][0], termine ? String(normale.length) : '–'); werte[0][1].textContent = termine && normale.length === 1 ? 'Termin' : 'Termine'; gross(werte[1][0], String(abgehakt)); gross(werte[2][0], fokusMin ? dauerText(fokusMin, true) : '–'); gross(werte[3][0], soll ? quote + ' %' : '–');
      if (proZiel.length) {
        inhalt.appendChild(el('label', null, 'Gewohnheiten'));
        var zl = el('div', 'rzeilen');
        proZiel.forEach(function (p) {
          var d = el('div', 'rgewohn'), n = serie(p.z), mitte = el('b', null, p.z.name), woche = el('span', 'rwoche'); if (n >= 2) { var kl = el('small'); kl.appendChild(ico('flamme')); kl.appendChild(document.createTextNode(n + ' am Stück')); mitte.appendChild(kl); }
          p.tage.forEach(function (t) { woche.appendChild(el('i', t)); }); woche.setAttribute('aria-hidden', 'true'); d.appendChild(bildchen(p.z)); d.appendChild(mitte); d.appendChild(el('span', 'rzahl', p.ist + ' von ' + p.soll)); d.appendChild(woche); zl.appendChild(d);
        });
        inhalt.appendChild(zl);
      }
      if (fokusMin) {
        inhalt.appendChild(el('label', null, 'Fokus pro Tag'));
        var fs = el('div', 'fsaeulen'), max = Math.max.apply(null, proTag.concat([1]));
        proTag.forEach(function (m, i) {
          var d = el('div'), s = el('i', m ? '' : 'leer'), r = Math.round(m); s.style.height = m ? Math.max(9, m / max * 100) + '%' : ''; d.setAttribute('aria-label', TAGE_LANG[(i + 1) % 7] + ': ' + (m ? dauerText(m, true) : 'nichts')); d.setAttribute('role', 'img');
          d.appendChild(el('span', null, m ? (r < 60 ? String(r) : Math.floor(r / 60) + ':' + zz(r % 60)) : '')); d.appendChild(s); d.appendChild(el('span', null, TAGE[(i + 1) % 7])); fs.appendChild(d);
        });
        inhalt.appendChild(fs);
      }
      var neuFrei = ERFOLGE.filter(function (e) { return FREI[e[0]] >= mo.getTime() && FREI[e[0]] < naechsterMo.getTime(); });
      if (neuFrei.length) {
        inhalt.appendChild(el('label', null, 'Neue Erfolge'));
        var er = el('div', 'erfolge');
        var st = statistik(); neuFrei.forEach(function (e) { er.appendChild(muenze(e, st)); });
        inhalt.appendChild(er);
      }
      // Nächste Woche
      if (termine) {
        var kommend = termine.filter(function (t) { var s = new Date(t.start); return s >= naechsterMo && s < plusTage(naechsterMo, 7) && !/^🎯/.test(t.titel); })
          .sort(function (a, b) { return new Date(a.start) - new Date(b.start); });
        inhalt.appendChild(el('label', null, 'Nächste Woche'));
        var nw = el('div', 'rzeilen'), proT = [0, 0, 0, 0, 0, 0, 0]; kommend.forEach(function (t) { proT[(new Date(t.start).getDay() + 6) % 7]++; });
        var voll = proT.indexOf(Math.max.apply(null, proT)), frei = proT.filter(function (x) { return !x; }).length;
        inhalt.appendChild(el('p', 'rsatz', !kommend.length ? 'Noch nichts eingetragen.' : kommend.length + (kommend.length === 1 ? ' Termin.' : ' Termine.') + (frei === 1 ? ' An einem Tag ist nichts eingetragen.' : frei ? ' An ' + frei + ' Tagen ist nichts eingetragen.' : ' Jeden Tag steht etwas an.') + (proT[voll] > 1 ? ' Am meisten ist ' + TAGE_LANG[(voll + 1) % 7] + ' los.' : '')));
        kommend.slice(0, 5).forEach(function (t) {
          var s = new Date(t.start), b = knopf('rtermin', null, function () { if (typeof oeffneTermin === 'function') oeffneTermin(t); }); b.appendChild(el('span', null, TAGE[s.getDay()])); b.appendChild(el('b', null, t.titel)); b.appendChild(el('span', null, t.ganz ? 'ganztägig' : hhmm(s))); nw.appendChild(b);
        });
        if (kommend.length > 5) nw.appendChild(el('p', 'rsatz', 'Und ' + (kommend.length - 5) + (kommend.length === 6 ? ' weiterer.' : ' weitere.')));
        if (kommend.length) inhalt.appendChild(nw);
      } else if (ohneNetz) inhalt.appendChild(el('p', 'rsatz', 'Deine Termine konnte AP gerade nicht laden. Gezählt ist, was auf diesem Gerät steht.'));
      var teilen = knopf('knopf leise', 'Rückblick teilen', function () {
        var text = 'Meine Woche (' + spanne + '): ' + normale.length + ' Termine, ' + abgehakt + ' abgehakt' + (fokusMin ? ', ' + dauerText(fokusMin) + ' Fokus' : '') + (soll ? ', Gewohnheiten ' + quote + ' %' : '') + ' 💪';
        if (navigator.share) navigator.share({ text: text }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Kopiert.'); });
      });
      inhalt.appendChild(teilen);
    }
    malen(null);
    if (K && typeof api === 'function') {
      api({ aktion: 'termine', von: mo.toISOString(), bis: plusTage(mo, 14).toISOString() }).then(function (r) {
        if (offenesBlatt === blatt && blatt.dataset.art === 'rueck' && inhalt.isConnected) malen(r && r.termine || null, !(r && r.termine));
      }, function () { if (inhalt.isConnected) malen(null, true); });
    }
  }

  // ── Start ──
  zeichnen();
  kopfZeichnen();
  if (FOKUS) { fokusWeiter(); laufen(); fokusTick(); }
  setTimeout(holen, 2500);   // nach den wichtigen Abfragen
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    if (FOKUS) { fokusWeiter(); laufen(); fokusTick(); kopfZeichnen(); }
    zeichnen(); holen();
  });
  window.addEventListener('online', function () { if (SPEICHER.offen) hochladen(); });
  // Mitternacht: neue Ringe
  (function mitternacht() { var j = new Date(), m = plusTage(tagAnfang(j), 1); setTimeout(function () { zeichnen(); mitternacht(); }, m - j + 1000); })();
  // Aus einem Satz im Chat: „Ich will jeden Tag lesen“ (verstehen.js). null = es sind schon zwölf
  var BILDER = [[/les|buch|bücher|seite/, '📚'], [/wasser|trink/, '💧'], [/lauf|jogg/, '🏃'], [/spazier|schritt|gehen|draußen/, '🚶'], [/rad/, '🚲'], [/medit|atmen|entspann|yoga/, '🧘'], [/schlaf|bett/, '😴'], [/lern|vokab|üben|sprach/, '🧠'], [/zähne|zahnseide/, '🦷'], [/schreib|tagebuch/, '✍️'], [/putz|aufräum|staubsaug/, '🧹'], [/koch|gemüse|obst|gesund|salat/, '🥗'], [/gitarre|klavier|musik|sing/, '🎸'], [/mal|zeichn/, '🎨'], [/pflanz|garten|gieß/, '🌱'], [/handy|bildschirm|offline/, '📵']];
  function anlegen(name) {
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40); var z = ziele().filter(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })[0]; if (z) return { da: true, name: z.name }; if (ziele().length >= 12) return null;
    z = { id: neueId(), erledigt: [], am: Date.now(), name: name, icon: (BILDER.filter(function (b) { return b[0].test(name.toLowerCase()); })[0] || [0, '💪'])[1], tage: [], geaendert: Date.now() };
    SPEICHER.ziele.push(z); speichern(true); zeichnen(); if (window.apRueckgaengig) setTimeout(function () { apRueckgaengig('„' + name + '“ ist dabei', function () { Object.keys(z).forEach(function (k) { if (k !== 'id') delete z[k]; }); z.weg = true; z.geaendert = Date.now(); speichern(true); zeichnen(); }); }, 700);
    return { name: name };
  }
  window.apZiele = { zeichnen: zeichnen, anlegen: anlegen, fokus: fokusZeigen, rueckblick: rueckblickZeigen, gewohnheiten: zieleZeigen };
})();
