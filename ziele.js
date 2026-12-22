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
  var bewegungAus = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function lies(k, s) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : s; } catch (e) { return s; } }
  function schreib(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function tipp(stark) { try { if (typeof haptik === 'function') haptik(stark); } catch (e) {} }
  function konto() { try { return typeof kontoKennung === 'function' ? kontoKennung() : ''; } catch (e) { return ''; } }
  function tagKey(d) { return d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()); }
  function ausKey(s) { var p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function montag(d) { var t = tagAnfang(d); return plusTage(t, -((t.getDay() + 6) % 7)); }
  function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return zz(Math.floor(s / 60)) + ':' + zz(s % 60); }
  function dauerText(m) { m = Math.round(m); return m >= 60 ? (Math.round(m / 6) / 10 + '').replace('.', ',') + ' Std' : m + ' Min'; }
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

  // ── Stil (nur CSS-Variablen der Farbthemen, passt zu jedem Design) ──
  var css = el('style');
  css.textContent = [
    '#ziele { flex: none; padding: 6px 0 2px; }',
    '#ziele .abschnitt .rechts { display: inline-flex; gap: 16px; }',
    '.zleiste { display: flex; gap: 10px; overflow-x: auto; padding: 2px 18px 8px; scrollbar-width: none; scroll-snap-type: x proximity; }',
    '.zleiste::-webkit-scrollbar { display: none; }',
    '.zchip { flex: none; width: 70px; border: 0; background: none; padding: 0; display: flex; flex-direction: column; align-items: center; gap: 5px; color: var(--text); scroll-snap-align: start; position: relative; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }',
    '.zchip .ring { width: 56px; height: 56px; position: relative; display: grid; place-items: center; border-radius: 50%; background: var(--karte); box-shadow: var(--schatten); transition: transform .18s cubic-bezier(.3,1.6,.5,1), background .25s; }',
    '.zchip .ring > svg { position: absolute; inset: 0; width: 56px; height: 56px; transform: rotate(-90deg); }',
    '.zchip .ring circle { fill: none; stroke-width: 4; }',
    '.zchip .ring .spur { stroke: var(--linie); }',
    '.zchip .ring .fort { stroke: var(--akzent); stroke-linecap: round; transition: stroke-dashoffset .45s cubic-bezier(.2,.8,.3,1); }',
    '.zchip .em { font-size: 24px; line-height: 1; position: relative; transition: transform .2s; }',
    '.zchip .em.buchst { font-size: 20px; font-weight: 800; color: var(--akzent-text); }',
    '.zchip.fertig .ring { background: rgba(var(--akzent-rgb), .16); }',
    '.zchip .haekchen { position: absolute; right: -2px; bottom: -2px; width: 20px; height: 20px; border-radius: 50%; background: var(--akzent-voll); color: var(--aufakzent, #fff); display: grid; place-items: center; transform: scale(0); transition: transform .25s cubic-bezier(.3,1.6,.5,1); border: 2px solid var(--bg); }',
    '.zchip .haekchen .ico { width: 12px; height: 12px; stroke-width: 3; }',
    '.zchip.fertig .haekchen { transform: scale(1); }',
    '.zchip .name { font-size: 12px; font-weight: 600; max-width: 74px; line-height: 1.2; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: break-word; }',
    '.zchip .serie { position: absolute; top: -4px; right: 0; font-size: 11px; font-weight: 800; background: var(--karte); border: 1px solid var(--linie); color: var(--gold); border-radius: 10px; padding: 1px 5px; z-index: 1; display: inline-flex; align-items: center; gap: 1px; }',
    '.zchip .serie .ico { width: 11px; height: 11px; fill: currentColor; stroke: none; }',
    '.zchip.frei { opacity: .5; }',
    '.zchip:active .ring { transform: scale(.92); }',
    '.zchip.plopp .ring { animation: zplopp .45s cubic-bezier(.3,1.6,.5,1); }',
    '@keyframes zplopp { 0% { transform: scale(.85); } 60% { transform: scale(1.12); } 100% { transform: scale(1); } }',
    '.zchip.neu .ring { background: none; border: 2px dashed var(--linie); box-shadow: none; color: var(--leise); }',
    '.zkarte { flex: none; display: flex; align-items: center; gap: 10px; text-align: left; border: 1px solid var(--linie); background: var(--karte); border-radius: 18px; padding: 10px 14px; box-shadow: var(--schatten); color: var(--text); scroll-snap-align: start; max-width: 240px; }',
    '.zkarte > .ico { width: 26px; height: 26px; color: var(--akzent-text); flex: none; }',
    '.zkarte b { display: block; font-size: 14px; }',
    '.zkarte span { display: block; font-size: 12px; color: var(--leise); margin-top: 1px; }',
    '.zkarte.glanz { background: linear-gradient(135deg, rgba(var(--akzent-rgb), .22), var(--karte) 75%); border-color: rgba(var(--akzent-rgb), .45); }',
    '.zkarte.laeuft { border-color: var(--akzent); }',
    '.zkarte.laeuft b { font-variant-numeric: tabular-nums; font-size: 17px; }',
    '.kopfknopf.fokus { width: auto; padding: 0 12px; gap: 5px; font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; background: rgba(var(--akzent-rgb), .3); }',
    '.kopfknopf.fokus .ico { width: 16px; height: 16px; }',
    // Blätter
    '.zblatt .unter { color: var(--leise); font-size: 14px; margin: -8px 0 14px; }',
    '.zblatt .zliste > div { background: var(--karte); border: 1px solid var(--linie); border-radius: 18px; padding: 12px 14px; margin-bottom: 10px; box-shadow: var(--schatten); }',
    '.zblatt .zkopf { display: flex; align-items: center; gap: 10px; }',
    '.zblatt .zkopf .em { font-size: 24px; width: 32px; text-align: center; }',
    '.zblatt .zkopf b { flex: 1; font-size: 16px; }',
    '.zblatt .zkopf small { display: block; font-size: 12px; color: var(--leise); font-weight: 600; }',
    '.zblatt .zkopf .bearb { border: 0; background: none; color: var(--akzent-text); font-size: 14px; font-weight: 600; padding: 6px; }',
    '.zblatt .punkte { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; margin-top: 10px; }',
    '.zblatt .punkte button { border: 0; background: none; padding: 0; display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 11px; color: var(--leise); font-weight: 600; }',
    '.zblatt .punkte i { width: 28px; height: 28px; border-radius: 50%; border: 2px solid var(--linie); display: grid; place-items: center; transition: background .2s, border-color .2s, transform .2s; }',
    '.zblatt .punkte .ja i { background: var(--akzent-voll); border-color: var(--akzent-voll); color: var(--aufakzent, #fff); }',
    '.zblatt .punkte .ja i .ico { width: 14px; height: 14px; stroke-width: 3; }',
    '.zblatt .punkte .nein i { opacity: .35; border-style: dashed; }',
    '.zblatt .punkte .heute span { color: var(--akzent-text); }',
    '.zblatt .erfolge { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }',
    '.zblatt .erfolge div { background: var(--karte); border: 1px solid var(--linie); border-radius: 16px; padding: 10px 6px; text-align: center; font-size: 12px; color: var(--leise); }',
    '.zblatt .erfolge div b { display: block; font-size: 26px; line-height: 1.2; filter: grayscale(1); opacity: .35; }',
    '.zblatt .erfolge div strong { display: block; color: var(--text); font-size: 12px; }',
    '.zblatt .erfolge div.an { border-color: rgba(var(--akzent-rgb), .5); background: linear-gradient(160deg, rgba(var(--akzent-rgb), .14), var(--karte) 70%); }',
    '.zblatt .erfolge div.an b { filter: none; opacity: 1; }',
    '.zblatt .wahl { display: flex; flex-wrap: wrap; gap: 6px; }',
    '.zblatt .wahl .pille { font-size: 15px; padding: 8px 12px; }',
    '.zblatt .wahl.icons .pille { font-size: 22px; padding: 6px 9px; line-height: 1; }',
    '.zblatt .zahlen { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin: 4px 0 6px; }',
    '.zblatt .zahlen div { background: var(--karte); border: 1px solid var(--linie); border-radius: 16px; padding: 12px; box-shadow: var(--schatten); }',
    '.zblatt .zahlen b { display: block; font-size: 26px; line-height: 1.1; color: var(--akzent-text); }',
    '.zblatt .zahlen span { font-size: 12px; color: var(--leise); font-weight: 600; }',
    '.zblatt .balken { height: 8px; border-radius: 6px; background: var(--linie); overflow: hidden; margin-top: 8px; }',
    '.zblatt .balken i { display: block; height: 100%; width: 0; background: var(--akzent); border-radius: 6px; transition: width .7s cubic-bezier(.2,.8,.3,1); }',
    '.zblatt .balken.voll i { background: var(--gruen); }',
    '.zblatt .zeilen > div { display: flex; justify-content: space-between; gap: 10px; padding: 10px 2px; border-top: 1px solid var(--linie); font-size: 15px; }',
    '.zblatt .zeilen > div:first-child { border-top: 0; }',
    '.zblatt .zeilen > div span:last-child { color: var(--leise); font-weight: 600; text-align: right; }',
    '.zblatt .zeilen > div.tippbar { cursor: pointer; }',
    '.zblatt .fsaeulen { display: flex; align-items: flex-end; gap: 8px; height: 90px; padding-top: 6px; }',
    '.zblatt .fsaeulen div { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 4px; font-size: 11px; color: var(--leise); font-weight: 600; }',
    '.zblatt .fsaeulen i { width: 100%; max-width: 28px; border-radius: 8px 8px 3px 3px; background: var(--akzent); min-height: 3px; height: 3px; transition: height .6s cubic-bezier(.2,.8,.3,1); }',
    '.zblatt .fsaeulen i.leer { background: var(--linie); }',
    '.zblatt .held { text-align: center; padding: 8px 0 14px; }',
    '.zblatt .held b { display: block; font-size: 44px; line-height: 1.05; color: var(--akzent-text); font-weight: 800; }',
    '.zblatt .held span { color: var(--leise); font-size: 14px; font-weight: 600; }',
    // Fokus-Timer
    '.fuhr { position: relative; width: 230px; height: 230px; margin: 6px auto 4px; display: grid; place-items: center; }',
    '.fuhr svg { position: absolute; inset: 0; transform: rotate(-90deg); }',
    '.fuhr circle { fill: none; stroke-width: 10; }',
    '.fuhr .spur { stroke: var(--linie); }',
    '.fuhr .fort { stroke: var(--akzent); stroke-linecap: round; transition: stroke-dashoffset .3s linear; }',
    '.fuhr.pause .fort { stroke: var(--gruen); }',
    '.fuhr .mitte { text-align: center; }',
    '.fuhr .zeit { font-size: 52px; font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: -1px; line-height: 1; }',
    '.fuhr .phase { font-size: 14px; color: var(--leise); font-weight: 600; margin-top: 6px; }',
    '.fuhr.angehalten .zeit { opacity: .45; animation: puls 1.4s ease-in-out infinite; }',
    '.fknoepfe { display: flex; justify-content: center; gap: 14px; margin-top: 10px; }',
    '.fknoepfe button { width: 64px; height: 64px; border-radius: 50%; border: 1px solid var(--linie); background: var(--karte); color: var(--text); display: grid; place-items: center; box-shadow: var(--schatten); transition: transform .14s; }',
    '.fknoepfe button.haupt { background: var(--knopf); color: var(--aufakzent, #fff); border: 0; width: 76px; height: 76px; }',
    '.fknoepfe button:active { transform: scale(.93); }',
    '.fknoepfe .ico { width: 26px; height: 26px; }',
    '.frunden { display: flex; justify-content: center; gap: 6px; margin-top: 12px; }',
    '.frunden i { width: 9px; height: 9px; border-radius: 50%; background: var(--linie); transition: background .3s, transform .3s; }',
    '.frunden i.an { background: var(--akzent); }',
    '.frunden i.jetzt { transform: scale(1.35); background: var(--akzent); }',
    '.zschalter { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 14px; margin-top: 14px; background: var(--karte); border: 1px solid var(--linie); border-radius: 14px; font-size: 15px; }',
    '.zschalter input { width: auto !important; padding: 0 !important; border: 0; transform: scale(1.25); accent-color: var(--akzent); }',
    '@media (prefers-reduced-motion: reduce) { .zchip .ring, .zchip .haekchen, .fuhr .fort, .zblatt .balken i, .zblatt .fsaeulen i { transition: none !important; animation: none !important; } }'
  ].join('\n');
  document.head.appendChild(css);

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
  var ERFOLGE = [
    ['erster', '✅', 'Erster Haken', function (s) { return s.haken >= 1; }],
    ['serie3', '🔥', '3 Tage am Stück', function (s) { return s.rekord >= 3; }],
    ['serie7', '⚡', 'Eine Woche', function (s) { return s.rekord >= 7; }],
    ['serie14', '💪', '14 Tage', function (s) { return s.rekord >= 14; }],
    ['serie30', '🏅', 'Ein Monat', function (s) { return s.rekord >= 30; }],
    ['serie100', '👑', '100 Tage', function (s) { return s.rekord >= 100; }],
    ['perfekt', '🌟', 'Perfekte Woche', function (s) { return s.perfekt; }],
    ['fokus1', '🎯', '1 Std Fokus', function (s) { return s.fokus >= 60; }],
    ['fokus10', '🧠', '10 Std Fokus', function (s) { return s.fokus >= 600; }]
  ];
  var FREI = lies('ap_erfolge', {});
  function statistik() {
    var zs = ziele(), s = { haken: 0, rekord: 0, perfekt: false, fokus: 0 };
    zs.forEach(function (z) { s.haken += z.erledigt.length; s.rekord = Math.max(s.rekord, rekord(z)); });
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
    ERFOLGE.forEach(function (e) { if (!FREI[e[0]] && e[3](s)) { FREI[e[0]] = Date.now(); neu.push(e); } });
    if (!neu.length) return;
    schreib('ap_erfolge', FREI);
    if (still) return;
    var e = neu[neu.length - 1];
    setTimeout(function () {
      toast(e[1] + ' Erfolg freigeschaltet: ' + e[2] + '!');
      if (typeof window.apKonfetti === 'function') window.apKonfetti(); else tipp(true);
    }, $('toast') && $('toast').classList.contains('an') ? 2700 : 350);   // laufende Meldung erst ausreden lassen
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

  var UMFANG = 2 * Math.PI * 25;
  function chip(z) {
    var h = tagAnfang(new Date()), fertig = hat(z, h), frei = !faellig(z, h), n = serie(z);
    var b = el('button', 'zchip' + (fertig ? ' fertig' : '') + (frei && !fertig ? ' frei' : '')); b.type = 'button';
    b.setAttribute('role', 'listitem');
    b.setAttribute('aria-pressed', fertig ? 'true' : 'false');
    b.setAttribute('aria-label', z.name + (fertig ? ', heute geschafft' : frei ? ', heute frei' : ', heute offen') + (n ? ', ' + n + ' am Stück' : '') + '. Halten für Details');
    var ring = el('div', 'ring');
    var s = svg('svg', { viewBox: '0 0 56 56', 'aria-hidden': 'true' });
    s.appendChild(svg('circle', { cx: 28, cy: 28, r: 25, class: 'spur' }));
    var fort = svg('circle', { cx: 28, cy: 28, r: 25, class: 'fort', 'stroke-dasharray': UMFANG, 'stroke-dashoffset': fertig ? 0 : UMFANG });
    s.appendChild(fort); ring.appendChild(s);
    ring.appendChild(el('span', 'em' + (z.icon ? '' : ' buchst'), z.icon || z.name.charAt(0).toUpperCase()));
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
      fort.setAttribute('stroke-dashoffset', an ? 0 : UMFANG);
      if (an && !bewegungAus) { b.classList.remove('plopp'); void b.offsetWidth; b.classList.add('plopp'); }
      setTimeout(zeichnen, 480);
      if (an) {
        var jetzt = serie(z);
        if (jetzt > vorher && [3, 7, 14, 21, 30, 50, 100, 200, 365].indexOf(jetzt) >= 0) toast('🔥 ' + jetzt + ' Tage am Stück: ' + z.name + '!');
        else if (alleGeschafft()) toast('Alle Gewohnheiten für heute geschafft! ✨');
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
    k.appendChild(ico(icon)); var w = el('div'); w.appendChild(el('b', null, t)); if (u) w.appendChild(el('span', null, u)); k.appendChild(w);
    k.onclick = klick; return k;
  }
  var zielNeuTipp = $('zielNeuTipp'), fokusTipp = $('fokusTipp');
  if (zielNeuTipp) zielNeuTipp.onclick = function () { bearbeiten(null); };
  if (fokusTipp) fokusTipp.onclick = fokusZeigen;

  function zeichnen() {
    var zs = ziele(), h = tagAnfang(new Date());
    var faelligHeute = zs.filter(function (z) { return faellig(z, h); }), geschafft = faelligHeute.filter(function (z) { return hat(z, h); });
    titel.textContent = zs.length ? 'Gewohnheiten · ' + geschafft.length + '/' + faelligHeute.length : 'Ziele';
    // Bleibt die Ziele-Leiste oberhalb des sichtbaren Verlaufs, dieselbe Nachricht im Blick halten.
    var verlauf = $('chatScroll'), position = verlauf.scrollTop;
    var hoehe = box.offsetHeight, ausgleichen = position > 0 && position >= box.offsetTop + hoehe;
    var scroll = leiste.scrollLeft;
    leiste.textContent = '';
    if (rueckblickFaellig()) leiste.appendChild(karte('rueck', 'Dein Wochenrückblick ✨', 'Schau, was du geschafft hast', function () { rueckblickZeigen(); }, 'glanz'));
    if (FOKUS) {
      var lk = karte('timer', mmss(FOKUS.rest != null ? FOKUS.rest : FOKUS.ende - Date.now()), FOKUS.phase === 'lern' ? (FOKUS.thema || 'Fokus') + ' · Block ' + FOKUS.runde + '/' + FOKUS.runden : 'Pause ☕', fokusZeigen, 'laeuft');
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
      if (!FOKUS) leiste.appendChild(karte('timer', 'Fokus-Timer', 'Lernblöcke mit Pause', fokusZeigen));
    }
    fokusLink.hidden = !zs.length || !!FOKUS;
    alleLink.hidden = !zs.length;
    box.hidden = !leiste.childElementCount;
    if (ausgleichen && box.offsetHeight !== hoehe) verlauf.scrollTop = position + box.offsetHeight - hoehe;
    leiste.scrollLeft = scroll;
  }

  // ── Blatt: alle Gewohnheiten, 7 Tage, Erfolge ──
  var blatt = el('div', 'blatt zblatt'); blatt.id = 'blattZiele'; blatt.setAttribute('role', 'dialog'); blatt.setAttribute('aria-modal', 'true'); blatt.hidden = true;
  document.body.appendChild(blatt);
  function blattNeu(t, u) {
    blatt.textContent = '';
    blatt.appendChild(el('div', 'griff'));
    var h = el('h2', null, t); h.id = 'zblattTitel'; blatt.setAttribute('aria-labelledby', 'zblattTitel'); blatt.appendChild(h);
    if (u) blatt.appendChild(el('div', 'unter', u));
    return blatt;
  }
  function zieleZeigen(fokusId) {
    var zs = ziele();
    blattNeu('Gewohnheiten', zs.length ? 'Tippe auf einen Tag, um ihn nachzutragen.' : '');
    var liste = el('div', 'zliste');
    var h = tagAnfang(new Date());
    zs.forEach(function (z) {
      var k = el('div'); k.dataset.id = z.id;
      var kp = el('div', 'zkopf');
      kp.appendChild(el('span', 'em', z.icon || '•'));
      var n = serie(z), rk = rekord(z), name = el('b', null, z.name);
      name.appendChild(el('small', null, (n ? '🔥 ' + n + ' am Stück' : 'Noch keine Serie') + (rk > n ? ' · Rekord ' + rk : '') + (z.tage && z.tage.length ? ' · ' + z.tage.map(function (t) { return TAGE[t]; }).join(', ') : '')));
      kp.appendChild(name);
      kp.appendChild(knopf('bearb', 'Ändern', function () { bearbeiten(z); }));
      k.appendChild(kp);
      var p = el('div', 'punkte');
      for (var i = 6; i >= 0; i--) (function (d) {
        var an = hat(z, d), soll = faellig(z, d);
        var b = el('button', (an ? 'ja' : soll ? '' : 'nein') + (i === 0 ? ' heute' : '')); b.type = 'button';
        b.setAttribute('aria-label', tagName(d) + ': ' + (an ? 'geschafft' : 'offen'));
        var kr = el('i'); if (an) kr.appendChild(ico('haken')); b.appendChild(kr);
        b.appendChild(el('span', null, i === 0 ? 'Heute' : TAGE[d.getDay()]));
        b.onclick = function () { var j = umschalten(z, d); tipp(j); if (j) pruefeErfolge(); zeichnen(); zieleZeigen(); };
        p.appendChild(b);
      })(plusTage(h, -i));
      k.appendChild(p);
      liste.appendChild(k);
    });
    blatt.appendChild(liste);
    blatt.appendChild(knopf('knopf', zs.length ? 'Neue Gewohnheit' : 'Erste Gewohnheit anlegen', function () { bearbeiten(null); }));
    blatt.appendChild(el('label', null, 'Erfolge'));
    var er = el('div', 'erfolge');
    ERFOLGE.forEach(function (e) {
      var d = el('div', FREI[e[0]] ? 'an' : ''); d.appendChild(el('b', null, e[1])); d.appendChild(el('strong', null, e[2]));
      if (FREI[e[0]]) { var am = new Date(FREI[e[0]]); d.appendChild(document.createTextNode(am.getDate() + '.' + (am.getMonth() + 1) + '.')); } else d.appendChild(document.createTextNode('noch offen'));
      er.appendChild(d);
    });
    blatt.appendChild(er);
    blatt.appendChild(knopf('knopf leise', 'Wochenrückblick ansehen', function () { rueckblickZeigen(); }));
    blatt.appendChild(knopf('knopf leise', 'Fokus-Timer', function () { fokusZeigen(); }));
    blattAuf(blatt);
    if (fokusId) { var ziel = blatt.querySelector('[data-id="' + fokusId + '"]'); if (ziel) ziel.scrollIntoView({ block: 'center' }); }
  }

  var SYMBOLE = ['🏃', '💪', '📚', '🧠', '💧', '🧘', '🥗', '😴', '🎸', '✍️', '🧹', '💊', '🚶', '🌱', '📵', '🦷'];
  function bearbeiten(z) {
    var neu = !z;
    var w = { name: z ? z.name : '', icon: z ? z.icon : '🏃', tage: z ? (z.tage || []).slice() : [] };
    blattNeu(neu ? 'Neue Gewohnheit' : 'Gewohnheit ändern');
    blatt.appendChild(el('label', null, 'Was willst du regelmäßig machen?'));
    var feld = el('input'); feld.value = w.name; feld.placeholder = 'z. B. Sport, Vokabeln, 2 Liter trinken'; feld.maxLength = 40; feld.setAttribute('enterkeyhint', 'done'); feld.setAttribute('aria-label', 'Name der Gewohnheit');
    blatt.appendChild(feld);
    var vorschlaege = el('div', 'wahl'); vorschlaege.style.marginTop = '8px';
    if (neu) [['Sport', '🏃'], ['Lernen', '📚'], ['Lesen', '🧠'], ['Wasser trinken', '💧'], ['Meditieren', '🧘'], ['Früh schlafen', '😴']].forEach(function (v) {
      vorschlaege.appendChild(knopf('pille', v[1] + ' ' + v[0], function () { feld.value = v[0]; w.icon = v[1]; iconsZeichnen(); }));
    });
    blatt.appendChild(vorschlaege);
    blatt.appendChild(el('label', null, 'Symbol'));
    var icons = el('div', 'wahl icons');
    function iconsZeichnen() {
      icons.textContent = '';
      SYMBOLE.forEach(function (s) { var p = knopf('pille' + (s === w.icon ? ' an' : ''), s, function () { w.icon = s; iconsZeichnen(); }); p.setAttribute('aria-label', 'Symbol ' + s); icons.appendChild(p); });
    }
    iconsZeichnen(); blatt.appendChild(icons);
    blatt.appendChild(el('label', null, 'Wann?'));
    var tage = el('div', 'wahl');
    function tageZeichnen() {
      tage.textContent = '';
      tage.appendChild(knopf('pille' + (!w.tage.length ? ' an' : ''), 'Jeden Tag', function () { w.tage = []; tageZeichnen(); }));
      [1, 2, 3, 4, 5, 6, 0].forEach(function (t) {
        tage.appendChild(knopf('pille' + (w.tage.indexOf(t) >= 0 ? ' an' : ''), TAGE[t], function () {
          var i = w.tage.indexOf(t); if (i >= 0) w.tage.splice(i, 1); else w.tage.push(t);
          if (w.tage.length === 7) w.tage = [];
          tageZeichnen();
        }));
      });
    }
    tageZeichnen(); blatt.appendChild(tage);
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
    }
    if (wechsel) { fokusSichern(); pruefeErfolge(); if (Date.now() - (FOKUS.start || 0) < 5000) gong(FOKUS.phase === 'lern'); }
    return wechsel;
  }
  function fokusEnde(f) {
    gong(true); zeichnen(); kopfZeichnen();
    var gesamt = f.runden * f.lern;
    toast('Geschafft! ' + dauerText(gesamt) + ' Fokus' + (f.kal ? ' – steht im Kalender.' : '.'));
    if (typeof window.apKonfetti === 'function') window.apKonfetti();
    pruefeErfolge();
    if (offenesBlatt === blatt && blatt.dataset.art === 'fokus') fokusZeigen();
  }
  function fokusStart() {
    tonBereit();
    var j = Date.now();
    FOKUS = { thema: EINST.thema || '', lern: EINST.lern, pause: EINST.pause, runden: EINST.runden, kal: EINST.kal, ziel: EINST.ziel || null, runde: 1, phase: 'lern', start: j, ende: j + EINST.lern * 60000, rest: null };
    fokusSichern(); tipp(true); zeichnen(); kopfZeichnen(); fokusZeigen(); laufen();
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
    var f = FOKUS;
    if (f.phase === 'lern' && min >= 5) blockFertig(f.start, min);
    FOKUS = null; fokusSichern(); tipp(); zeichnen(); kopfZeichnen(); fokusZeigen();
    if (f.phase === 'lern' && min >= 5) toast(dauerText(min) + ' Fokus gespeichert' + (f.kal ? ' – steht im Kalender.' : '.'));
    else if (f.phase === 'lern' && f.runde === 1) toast('Gestoppt. Unter 5 Minuten wird nichts eingetragen.');
  }
  var tickZeit = null;
  function laufen() { clearInterval(tickZeit); if (FOKUS) tickZeit = setInterval(fokusTick, 250); }
  function fokusTick() {
    if (!FOKUS) { clearInterval(tickZeit); document.title = 'AP'; return; }
    fokusWeiter();
    if (!FOKUS) return;
    var rest = FOKUS.rest != null ? FOKUS.rest : FOKUS.ende - Date.now(), text = mmss(rest);
    document.title = text + ' · ' + (FOKUS.phase === 'lern' ? 'Fokus' : 'Pause');
    var k = $('zFokusKarte'); if (k) { k.querySelector('b').textContent = text; k.querySelector('span').textContent = FOKUS.phase === 'lern' ? (FOKUS.thema || 'Fokus') + ' · Block ' + FOKUS.runde + '/' + FOKUS.runden : 'Pause ☕'; }
    if (kopfKnopf) kopfKnopf.lastChild.textContent = text;
    var u = blatt.querySelector('.fuhr');
    if (u && offenesBlatt === blatt) {
      var gesamt = (FOKUS.phase === 'lern' ? FOKUS.lern : FOKUS.pause) * 60000;
      u.querySelector('.zeit').textContent = text;
      u.querySelector('.fort').setAttribute('stroke-dashoffset', String(UHR * Math.min(1, Math.max(0, rest / gesamt))));
      u.querySelector('.phase').textContent = FOKUS.phase === 'lern' ? 'Lernblock ' + FOKUS.runde + ' von ' + FOKUS.runden : 'Pause · gleich Block ' + (FOKUS.runde + 1);
      u.classList.toggle('pause', FOKUS.phase === 'pause'); u.classList.toggle('angehalten', FOKUS.rest != null);
      var pk = blatt.querySelector('[data-f="pause"]'); if (pk) { pk.textContent = ''; pk.appendChild(ico(FOKUS.rest != null ? 'play' : 'pause')); pk.setAttribute('aria-label', FOKUS.rest != null ? 'Weiter' : 'Anhalten'); }
      blatt.querySelectorAll('.frunden i').forEach(function (p, i) { p.className = i + 1 < FOKUS.runde || (i + 1 === FOKUS.runde && FOKUS.phase === 'pause') ? 'an' : i + 1 === FOKUS.runde ? 'jetzt' : ''; });
    }
  }
  var UHR = 2 * Math.PI * 104;
  function heuteFokus() { var h = tagAnfang(new Date()).getTime(); return FOKUSLOG.filter(function (f) { return f.s >= h; }).reduce(function (a, f) { return a + f.m; }, 0); }
  function fokusZeigen() {
    blattNeu('Fokus-Timer', FOKUS ? (FOKUS.thema ? FOKUS.thema : 'Konzentriert bleiben – Handy weglegen 📵') : 'Lernblöcke mit Pause. Jeder geschaffte Block landet im Kalender.');
    blatt.dataset.art = 'fokus';
    if (FOKUS) {
      var u = el('div', 'fuhr');
      var s = svg('svg', { viewBox: '0 0 230 230', width: 230, height: 230, 'aria-hidden': 'true' });
      s.appendChild(svg('circle', { cx: 115, cy: 115, r: 104, class: 'spur' }));
      s.appendChild(svg('circle', { cx: 115, cy: 115, r: 104, class: 'fort', 'stroke-dasharray': UHR, 'stroke-dashoffset': UHR }));
      u.appendChild(s);
      var m = el('div', 'mitte'); m.appendChild(el('div', 'zeit', '--:--')); m.appendChild(el('div', 'phase', '')); u.appendChild(m);
      u.setAttribute('role', 'timer'); u.setAttribute('aria-live', 'off');
      blatt.appendChild(u);
      var r = el('div', 'frunden'); for (var i = 0; i < FOKUS.runden; i++) r.appendChild(el('i')); blatt.appendChild(r);
      var kn = el('div', 'fknoepfe');
      var stopp = knopf(null, null, fokusStopp); stopp.appendChild(ico('stopp')); stopp.setAttribute('aria-label', 'Stoppen');
      var pause = knopf('haupt', null, fokusPause); pause.dataset.f = 'pause';
      var plus = knopf(null, '+5', function () { if (!FOKUS) return; if (FOKUS.rest != null) FOKUS.rest += 300000; else FOKUS.ende += 300000; if (FOKUS.phase === 'lern') FOKUS.lern += 5; else FOKUS.pause += 5; fokusSichern(); fokusTick(); tipp(); });
      plus.setAttribute('aria-label', '5 Minuten mehr'); plus.style.fontWeight = '800';
      kn.appendChild(stopp); kn.appendChild(pause); kn.appendChild(plus);
      blatt.appendChild(kn);
      blattAuf(blatt); fokusTick();
      return;
    }
    blatt.appendChild(el('label', null, 'Wofür?'));
    var thema = el('input'); thema.placeholder = 'z. B. Mathe, Vokabeln, Projekt'; thema.value = EINST.thema || ''; thema.maxLength = 60; thema.setAttribute('aria-label', 'Thema'); thema.setAttribute('enterkeyhint', 'go');
    thema.oninput = function () { EINST.thema = thema.value.trim(); schreib('ap_fokus_einst', EINST); };
    thema.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); fokusStart(); } };
    blatt.appendChild(thema);
    function wahl(titelText, werte, schl, nach) {
      blatt.appendChild(el('label', null, titelText));
      var w = el('div', 'wahl');
      werte.forEach(function (v) {
        w.appendChild(knopf('pille' + (EINST[schl] === v ? ' an' : ''), v + (nach || ''), function () {
          EINST[schl] = v; schreib('ap_fokus_einst', EINST); tipp();
          w.querySelectorAll('.pille').forEach(function (p, i) { p.classList.toggle('an', werte[i] === v); });
          info.textContent = zusammenfassung();
        }));
      });
      blatt.appendChild(w);
    }
    wahl('Lernblock', [15, 25, 45, 60], 'lern', ' Min');
    wahl('Pause', [5, 10, 15], 'pause', ' Min');
    wahl('Blöcke', [1, 2, 3, 4], 'runden');
    var zs = ziele();
    if (zs.length) {
      blatt.appendChild(el('label', null, 'Zählt für Gewohnheit'));
      var gw = el('div', 'wahl');
      [{ id: null, name: 'Keine', icon: '' }].concat(zs).forEach(function (z) {
        gw.appendChild(knopf('pille' + ((EINST.ziel || null) === z.id ? ' an' : ''), (z.icon ? z.icon + ' ' : '') + z.name, function () {
          EINST.ziel = z.id; schreib('ap_fokus_einst', EINST); tipp();
          gw.querySelectorAll('.pille').forEach(function (p) { p.classList.remove('an'); }); this.classList.add('an');
        }));
      });
      blatt.appendChild(gw);
    }
    var sch = el('label', 'zschalter'); sch.style.textTransform = 'none'; sch.style.letterSpacing = '0'; sch.style.fontWeight = '600'; sch.style.color = 'var(--text)';
    sch.appendChild(el('span', null, 'Im Kalender eintragen'));
    var cb = el('input'); cb.type = 'checkbox'; cb.checked = EINST.kal !== false; cb.onchange = function () { EINST.kal = cb.checked; schreib('ap_fokus_einst', EINST); };
    sch.appendChild(cb); blatt.appendChild(sch);
    var info = el('div', 'hinweisleise'); info.style.marginTop = '12px';
    function zusammenfassung() {
      var ges = EINST.lern * EINST.runden + EINST.pause * (EINST.runden - 1), ende = new Date(Date.now() + ges * 60000);
      var h = heuteFokus();
      return 'Fertig um ' + hhmm(ende) + ' Uhr · ' + dauerText(EINST.lern * EINST.runden) + ' Fokus' + (h ? ' · heute schon ' + dauerText(h) : '');
    }
    info.textContent = zusammenfassung(); blatt.appendChild(info);
    var los = knopf('knopf', null, fokusStart); los.appendChild(ico('play')); los.appendChild(document.createTextNode(' Los geht’s'));
    los.style.display = 'flex'; los.style.alignItems = 'center'; los.style.justifyContent = 'center'; los.style.gap = '8px';
    blatt.appendChild(los);
    blattAuf(blatt);
  }
  // Knopf oben im Kopf, solange der Timer läuft (in jeder Ansicht sichtbar)
  var kopfKnopf = null;
  function kopfZeichnen() {
    var ref = $('themaKnopf');
    if (!FOKUS) { if (kopfKnopf) { kopfKnopf.remove(); kopfKnopf = null; } document.title = 'AP'; return; }
    if (!kopfKnopf && ref) {
      kopfKnopf = knopf('kopfknopf fokus', null, fokusZeigen); kopfKnopf.setAttribute('aria-label', 'Fokus-Timer');
      kopfKnopf.appendChild(ico('timer')); kopfKnopf.appendChild(document.createElement('span'));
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
    var inhalt = el('div'); blatt.appendChild(inhalt);
    blattAuf(blatt);
    function malen(termine) {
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
        var s = 0, i = 0;
        for (var k = 0; k < 7; k++) { var d = plusTage(mo, k); if (d > j) break; if (z.am && d < tagAnfang(new Date(z.am))) continue; if (faellig(z, d)) { s++; if (hat(z, d)) i++; } }
        soll += s; ist += i; return { z: z, soll: s, ist: i };
      });
      var quote = soll ? Math.round(ist / soll * 100) : 0;
      var held = el('div', 'held');
      var gesamt = normale.length + abgehakt + fokusTermine.length + ist;
      held.appendChild(el('b', null, String(gesamt)));
      held.appendChild(el('span', null, gesamt ? (laeuftNoch ? 'Sachen bisher geschafft 💪' : 'Sachen geschafft diese Woche 🎉') : 'Ruhige Woche – auch mal gut 🌿'));
      inhalt.appendChild(held);
      var zahlen = el('div', 'zahlen');
      [[normale.length, normale.length === 1 ? 'Termin wahrgenommen' : 'Termine wahrgenommen'], [abgehakt + ' ✓', 'abgehakt'], [fokusMin ? dauerText(fokusMin) : '–', 'Fokus-Zeit'], [soll ? quote + ' %' : '–', 'Gewohnheiten']].forEach(function (x) {
        var k = el('div'); k.appendChild(el('b', null, String(x[0]))); k.appendChild(el('span', null, x[1])); zahlen.appendChild(k);
      });
      inhalt.appendChild(zahlen);
      if (proZiel.length) {
        inhalt.appendChild(el('label', null, 'Gewohnheiten'));
        var zl = el('div', 'zeilen');
        proZiel.forEach(function (p) {
          var d = el('div'); d.style.flexDirection = 'column'; d.style.gap = '0';
          var oben = el('div'); oben.style.display = 'flex'; oben.style.justifyContent = 'space-between';
          var n = serie(p.z);
          oben.appendChild(el('span', null, (p.z.icon ? p.z.icon + ' ' : '') + p.z.name));
          oben.appendChild(el('span', null, p.ist + '/' + p.soll + (n >= 2 ? ' · 🔥 ' + n : '') + (p.soll && p.ist >= p.soll ? ' · 🏆' : '')));
          d.appendChild(oben);
          var bal = el('div', 'balken' + (p.soll && p.ist >= p.soll ? ' voll' : '')), fu = el('i'); bal.appendChild(fu); d.appendChild(bal);
          requestAnimationFrame(function () { requestAnimationFrame(function () { fu.style.width = (p.soll ? Math.round(p.ist / p.soll * 100) : 0) + '%'; }); });
          zl.appendChild(d);
        });
        inhalt.appendChild(zl);
      }
      if (fokusMin) {
        inhalt.appendChild(el('label', null, 'Fokus pro Tag'));
        var fs = el('div', 'fsaeulen'), max = Math.max.apply(null, proTag.concat([1]));
        proTag.forEach(function (m, i) {
          var d = el('div'), s = el('i', m ? '' : 'leer');
          d.appendChild(el('span', null, m ? String(Math.round(m)) : '')); d.appendChild(s); d.appendChild(el('span', null, TAGE[(i + 1) % 7]));
          fs.appendChild(d);
          requestAnimationFrame(function () { requestAnimationFrame(function () { s.style.height = (m ? Math.max(8, m / max * 100) : 3) + (m ? '%' : 'px'); }); });
        });
        inhalt.appendChild(fs);
      }
      var neuFrei = ERFOLGE.filter(function (e) { return FREI[e[0]] >= mo.getTime() && FREI[e[0]] < naechsterMo.getTime(); });
      if (neuFrei.length) {
        inhalt.appendChild(el('label', null, 'Neue Erfolge'));
        var er = el('div', 'erfolge');
        neuFrei.forEach(function (e) { var d = el('div', 'an'); d.appendChild(el('b', null, e[1])); d.appendChild(el('strong', null, e[2])); er.appendChild(d); });
        inhalt.appendChild(er);
      }
      // Nächste Woche
      if (termine) {
        var kommend = termine.filter(function (t) { var s = new Date(t.start); return s >= naechsterMo && s < plusTage(naechsterMo, 7) && !/^🎯/.test(t.titel); })
          .sort(function (a, b) { return new Date(a.start) - new Date(b.start); });
        inhalt.appendChild(el('label', null, 'Nächste Woche'));
        var nw = el('div', 'zeilen');
        var proT = [0, 0, 0, 0, 0, 0, 0]; kommend.forEach(function (t) { proT[(new Date(t.start).getDay() + 6) % 7]++; });
        var voll = proT.indexOf(Math.max.apply(null, proT)), frei = proT.filter(function (x) { return !x; }).length;
        var zeile = function (a, b, klick) { var d = el('div', klick ? 'tippbar' : ''); d.appendChild(el('span', null, a)); d.appendChild(el('span', null, b)); if (klick) d.onclick = klick; nw.appendChild(d); };
        if (!kommend.length) zeile('Noch nichts eingetragen', 'alles frei 🌿');
        else {
          zeile(kommend.length + (kommend.length === 1 ? ' Termin' : ' Termine'), frei + (frei === 1 ? ' freier Tag' : ' freie Tage'));
          if (proT[voll] > 1) zeile('Am meisten los', TAGE_LANG[(voll + 1) % 7] + ' · ' + proT[voll]);
          kommend.slice(0, 5).forEach(function (t) {
            var s = new Date(t.start);
            zeile(t.titel, TAGE[s.getDay()] + ' ' + (t.ganz ? 'ganztägig' : hhmm(s)), function () { if (typeof oeffneTermin === 'function') oeffneTermin(t); });
          });
          if (kommend.length > 5) zeile('… und ' + (kommend.length - 5) + ' weitere', '');
        }
        inhalt.appendChild(nw);
      }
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
        if (offenesBlatt === blatt && blatt.dataset.art === 'rueck' && r && r.termine) malen(r.termine);
      }, function () {});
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
  window.apZiele = { zeichnen: zeichnen, fokus: fokusZeigen, rueckblick: rueckblickZeigen, gewohnheiten: zieleZeigen };
})();
