// AP 2.0 Glas: Licht hinter allem, Startseite „Heute“ und die Leiste.
// „Heute“ und „Chat“ teilen sich #v-chat, getrennt über data-teil. Liest nur, was AP schon im Gerät hat.
(function () {
  'use strict';
  var nav = document.querySelector('nav'), heute = $('heute'), scroller = $('chatScroll'), wurzel = document.documentElement, blick = $('v-chat');
  if (!heute || !nav || !window.apGlas) return;
  var neu = apGlas.neu, klemme = apGlas.klemme;
  function setze(e, text) { if (e.textContent !== text) e.textContent = text; }
  function uhrzeit(d) { return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
  function abstand(ms) { var min = Math.max(1, Math.round(ms / 60000)), std = Math.floor(min / 60), rest = min % 60; return min < 60 ? 'in ' + min + ' Min.' : 'in ' + std + ' Std.' + (rest ? ' ' + rest + ' Min.' : ''); }
  var weit = matchMedia('(min-width: 1100px)'), istBreit = weit.matches; function breit() { return istBreit; }   // gemerkt: innerWidth erzwingt jedes Mal ein Layout
  weit.addEventListener ? weit.addEventListener('change', function () { istBreit = weit.matches; }) : weit.addListener(function () { istBreit = weit.matches; });

  // ── Aufbau ──
  var kurz = neu('div', 'kurz'); kurz.setAttribute('aria-hidden', 'true'); var kTitel = neu('b'), kWann = neu('span'); kurz.append(kTitel, kWann); $('gruss').parentNode.appendChild(kurz);
  var datum = neu('div', 'unter'); datum.id = 'datumZeile'; $('gruss').after(datum);
  var vorn = neu('section', 'g-vorn'), haupt = neu('button', 'g-haupt'), lage = neu('span', 'g-lage'), uhr = neu('span', 'g-uhr'), titel = neu('span', 'g-titel'), wann = neu('span', 'g-wann'), punkte = neu('span', 'g-punkte');
  haupt.type = 'button'; punkte.setAttribute('aria-hidden', 'true'); haupt.append(lage, uhr, titel, wann); vorn.append(haupt, punkte); scroller.insertBefore(vorn, scroller.firstChild);
  var kacheln = neu('div', 'g-kacheln'); vorn.after(kacheln);
  function kachel(name, wort) {
    var b = neu('button', 'glas g-kachel'), z = neu('span', 'g-zahl'), w = neu('span', 'g-wort', wort), t = neu('span', 'g-text'); b.type = 'button'; b.dataset.liste = name; b.append(z, w, t);
    b.onclick = function () { haptik(); fenster(name); }; kacheln.appendChild(b); return { b: b, z: z, t: t };
  }
  var kTun = kachel('todo', 'To-dos'), kKauf = kachel('einkauf', 'Einkauf');
  kTun.b.insertAdjacentHTML('afterbegin', '<svg class="g-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle cx="22" cy="22" r="19" pathLength="1"/></svg>');
  var woche = neu('div', 'glas'); woche.id = 'wochenleiste'; woche.setAttribute('role', 'group'); woche.setAttribute('aria-label', 'Die nächsten 7 Tage'); heute.after(woche);

  // ── Licht: jede Ansicht hat ihre Anordnung, dazwischen fließt es mit der Lupe ──
  var licht = new apGlas.Licht($('buehne'), [
    [[.12, .2, 1], [.95, .1, .82], [.86, .62, 1.05], [.1, .9, .9]],
    [[.9, .12, .9], [.35, -.02, .8], [.08, .55, 1.05], [.95, .92, .95]],
    [[.1, .7, .95], [.9, .88, .9], [.92, .18, 1.02], [.1, .1, .85]],
    [[.85, .85, .95], [.1, .95, .8], [.15, .2, 1.05], [.95, .3, .85]]
  ]);
  licht.folge(document.body); apGlas.druck(document.body, '.g-kachel');
  window.apBuehne = { neu: function () { licht.messen(); } };

  // ── Termine ──
  var TAG = { da: false, tag0: tagAnfang(new Date()), heutige: [], naechster: null }, wahl = null, ansicht = 'heute', gewaehlterTag = null, zurueckUhr = 0;
  function termine() { try { var c = JSON.parse(localStorage.getItem('ap_c_heute') || 'null'); return c && c.termine ? c.termine : null; } catch (e) { return null; } }
  function lesen(l) { return (l || []).map(function (t) { return { t: t, titel: t.titel, ganz: t.ganz, start: new Date(t.start), ende: new Date(t.ende || t.start), farbe: katFarbe(t) }; }); }
  function frueher(a, b) { return a.start - b.start; }
  function einlesen() {
    var roh = termine(), jetzt = new Date(), tag0 = tagAnfang(jetzt), tag1 = plusTage(tag0, 1), tag2 = plusTage(tag0, 2), alle = lesen(roh);
    TAG = { da: roh !== null, tag0: tag0, tag1: tag1, heutige: alle.filter(function (t) { return t.start < tag1 && (t.ende > tag0 || t.start >= tag0); }), naechster: alle.filter(function (t) { return !t.ganz && t.ende > jetzt && t.start < tag2; }).sort(frueher)[0] || null };
  }
  function gleicherTag(a, b) { return a && b && a.toDateString() === b.toDateString(); }
  function kalenderTag(d) { var l = []; Object.keys(MONATS_CACHE).some(function (k) { var a = new Date(k + 'T00:00'); if (a <= d && plusTage(a, 42) > d) { l = lesen(MONATS_CACHE[k].filter(function (t) { return amTag(t, d); })); return true; } }); return l; }
  function reihe() {   // blättern: alle Uhrzeit-Termine von heute, dazu der nächste, falls er erst morgen ist
    var l = TAG.heutige.filter(function (t) { return !t.ganz && t.start >= TAG.tag0; }).sort(frueher); if (TAG.naechster && !l.some(function (t) { return t.t.id === TAG.naechster.t.id; })) l.push(TAG.naechster); return l;
  }
  function stelle(l) { var id = wahl !== null ? wahl : TAG.naechster && TAG.naechster.t.id; for (var i = 0; i < l.length; i++) if (l[i].t.id === id) return i; return -1; }

  // ── Die große Uhrzeit ──
  function schreibe() {
    var jetzt = new Date(), l = reihe(), i = stelle(l), t = l[i], ganz = TAG.heutige.filter(function (x) { return x.ganz; })[0], a, b, c, d;
    if (t) {
      a = uhrzeit(t.start); b = t.titel; var laeuft = t.start <= jetzt && t.ende > jetzt;
      c = t.start >= TAG.tag1 ? 'Morgen' : laeuft ? 'Läuft gerade' : t.ende <= jetzt ? 'Vorbei' : TAG.naechster && t.t.id === TAG.naechster.t.id ? 'Als Nächstes' : 'Heute';
      d = laeuft ? bisText(t.start, t.ende) : t.start > jetzt && t.start < TAG.tag1 ? abstand(t.start - jetzt) : t.ende > t.start ? bisText(t.start, t.ende) : '';
    } else { a = uhrzeit(jetzt); b = ganz ? ganz.titel : TAG.da ? 'Alles ruhig' : 'Dein Tag'; c = 'Jetzt'; d = ganz ? 'Heute, ganztägig' : TAG.da ? 'Heute und morgen steht nichts an' : 'Termine werden geladen …'; }
    if (uhr.getAttribute('aria-label') !== a) apGlas.rolle(uhr, a); setze(lage, c); if (titel.textContent !== b) { apBew.text(titel, b); titel.classList.toggle('lang', b.length > 24); } setze(wann, d);
    haupt.disabled = !t; vorn.classList.toggle('vorbei', c === 'Vorbei');
    if (punkte.childElementCount !== (l.length > 1 ? l.length : 0)) { punkte.textContent = ''; if (l.length > 1) l.forEach(function () { punkte.appendChild(neu('i')); }); }
    [].forEach.call(punkte.children, function (p, n) { p.className = n === i ? 'an' : ''; });
    setze(datum, jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }));
    kopf(t ? b : 'Heute', t ? a + (d ? ', ' + d : '') : datum.textContent);
  }
  function kopf(a, b) {
    if (ansicht === 'kal') { var g = gewaehlterTag || TAG.tag0, l = gleicherTag(g, TAG.tag0) && TAG.da ? TAG.heutige : kalenderTag(g); a = tagName(g); b = !l.length ? 'Nichts eingetragen' : l.length + (l.length === 1 ? ' Termin' : ' Termine'); }
    else if (ansicht === 'liste') { a = 'Listen'; b = ''; }
    else if (ansicht === 'chat' && !breit()) { a = 'Chat'; b = ''; }
    setze(kTitel, a); setze(kWann, b);
  }
  function blaettere(r) {
    var l = reihe(), i = klemme(stelle(l) + r, 0, l.length - 1); if (!l[i] || i === stelle(l)) return false; wahl = l[i].t.id; haptik(); schreibe();
    clearTimeout(zurueckUhr); zurueckUhr = setTimeout(function () { wahl = null; schreibe(); }, 25000); return true;
  }
  haupt.onclick = function () { var l = reihe(), t = l[stelle(l)]; if (t) { haptik(); oeffneTermin(t.t); } };
  haupt.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (blaettere(e.key === 'ArrowRight' ? 1 : -1)) e.preventDefault(); } });
  (function () {   // wischen: die Zeile folgt dem Finger und federt zurück, die Ziffern rollen weiter
    var s = null, weg = new apBew.Zahl(0, function (x) { haupt.style.transform = x ? 'translate3d(' + x.toFixed(1) + 'px,0,0)' : ''; }, 'saftig');
    haupt.addEventListener('pointerdown', function (e) { if (!e.button && e.isPrimary) s = { x: e.clientX, y: e.clientY, id: e.pointerId, an: false }; });
    haupt.addEventListener('pointermove', function (e) { if (!s || e.pointerId !== s.id) return; var x = e.clientX - s.x, y = e.clientY - s.y; if (!s.an) { if (Math.hypot(x, y) < 8) return; if (Math.abs(y) > Math.abs(x)) { s = null; return; } s.an = true; try { haupt.setPointerCapture(s.id); } catch (_) {} } weg.setze(x * .32); });
    function aus(e) { if (!s || e.pointerId !== s.id) return; var w = s, x = e.clientX - s.x; s = null; if (!w.an) return; haupt.addEventListener('click', stumm, true); setTimeout(function () { haupt.removeEventListener('click', stumm, true); }, 60); if (e.type === 'pointerup' && Math.abs(x) > 34) blaettere(x < 0 ? 1 : -1); weg.ziel(0); }
    function stumm(e) { e.stopImmediatePropagation(); e.preventDefault(); }
    haupt.addEventListener('pointerup', aus); haupt.addEventListener('pointercancel', aus);
  })();

  // ── Fenster aus der Kachel: abhaken und eintragen, ohne die Startseite zu verlassen ──
  var fe = neu('div', 'blatt'), feName = '', feListe = neu('div', 'gk-liste'), feForm = neu('form', 'gk-neu'), feFeld = neu('input'), feOk = neu('button', 'rund'), feAlle = neu('button', 'knopf leise', 'Ganze Liste öffnen'), feTitel = neu('h2'), feStand = '';
  fe.id = 'blattKachel'; fe.hidden = true; feAlle.type = 'button'; feOk.type = 'submit'; feOk.appendChild(ico('plus')); feOk.setAttribute('aria-label', 'Hinzufügen'); feFeld.autocomplete = 'off'; feFeld.enterKeyHint = 'done'; feForm.append(feFeld, feOk);
  fe.append(neu('div', 'griff'), feTitel, feListe, feForm, feAlle); $('blattTermin').after(fe);
  function fenster(name) { feName = name; feStand = ''; feTitel.textContent = name === 'todo' ? 'To-dos' : 'Einkauf'; feFeld.value = ''; feFeld.placeholder = name === 'todo' ? 'Neues To-do' : 'Milch, Eier und Brot'; feFeld.setAttribute('aria-label', feTitel.textContent + ' ergänzen'); fensterFuellen(); blattAuf(fe); }
  function fensterFuellen() {
    var l = (LISTEN[feName] || []).slice().sort(function (a, b) { return !!a.erledigt - !!b.erledigt; }), bild = l.map(function (x) { return x.id + x.text; }).sort().join('|'), da = {};
    if (feStand === bild) { l.forEach(function (x) { da[x.id] = x; }); [].forEach.call(feListe.children, function (z) { var x = da[z.dataset.id]; if (x) { z.classList.toggle('erledigt', !!x.erledigt); z.firstChild.setAttribute('aria-pressed', !!x.erledigt); } }); return; }   // nur der Haken ändert sich, die Zeile bleibt liegen
    feStand = bild; feListe.textContent = '';
    l.forEach(function (x) {
      var z = neu('div', 'gk-zeile' + (x.erledigt ? ' erledigt' : '')), h = neu('button', 'haken'); z.dataset.id = x.id; h.type = 'button'; h.appendChild(ico('haken')); h.setAttribute('aria-label', x.text); h.setAttribute('aria-pressed', !!x.erledigt);
      h.onclick = function () { haptik(true); listeAktion({ aktion: 'liste_ab', name: feName, id: x.id }); }; z.append(h, neu('span', 'txt', x.text)); feListe.appendChild(z);
    });
    if (!l.length) feListe.appendChild(neu('div', 'gk-zeile', 'Noch nichts drauf'));
  }
  feForm.onsubmit = function (e) { e.preventDefault(); var t = feFeld.value.trim(), f = document.querySelector('form[data-liste="' + feName + '"]'); if (!t) return; f.querySelector('input').value = t; f.requestSubmit(); feFeld.value = ''; };   // derselbe Weg wie in der Liste, „Milch, Eier und Brot“ wird getrennt
  feAlle.onclick = function () { blattZu(); zeigeAnsicht(feName); };

  // ── Kacheln, nächste Tage, Terminliste ──
  function kacheln_() {
    [[kTun, 'todo'], [kKauf, 'einkauf']].forEach(function (p) {
      var alle = LISTEN[p[1]] || [], l = alle.filter(function (x) { return !x.erledigt; }); setze(p[0].z, String(l.length)); setze(p[0].t, l.length ? l.slice(0, 3).map(function (x) { return x.text; }).join(', ') : alle.length ? 'Alles erledigt' : 'Noch nichts drauf');
      p[0].b.setAttribute('aria-label', (p[1] === 'todo' ? 'To-dos' : 'Einkauf') + ', ' + l.length + ' offen'); if (p[1] === 'todo') p[0].b.style.setProperty('--anteil', alle.length ? (1 - l.length / alle.length).toFixed(3) : 0);
    });
  }
  var altZahlen = window.zahlen; window.zahlen = zahlen = function () { var r = altZahlen.apply(this, arguments); kacheln_(); if (!fe.hidden && fe.classList.contains('an')) fensterFuellen(); return r; };
  function wocheZeichnen() {
    var tage = [], spur = '', namen = Object.keys(MONATS_CACHE);
    for (var i = 0; i < 7; i++) {
      var d = plusTage(TAG.tag0, i), da = i === 0 && TAG.da || namen.some(function (k) { var a = new Date(k + 'T00:00'); return a <= d && plusTage(a, 42) > d; }), l = i === 0 && TAG.da ? TAG.heutige : kalenderTag(d);
      tage.push({ d: d, l: l, da: da }); spur += tagSchluessel(d) + da + l.map(function (t) { return t.farbe; }).join(',') + '|';
    }
    if (woche.dataset.bild === spur) return; woche.dataset.bild = spur; woche.textContent = '';
    tage.forEach(function (t, n) {
      var b = neu('button', n ? '' : 'heute'), p = neu('span', 'wl-punkte'); b.type = 'button';
      t.l.slice(0, 3).forEach(function (x) { var i = neu('i'); i.style.background = x.farbe || 'var(--tinte)'; p.appendChild(i); });
      b.append(neu('span', null, TAGE[t.d.getDay()]), neu('b', null, String(t.d.getDate())), p);
      b.setAttribute('aria-label', tagName(t.d) + (t.da ? ', ' + (t.l.length ? t.l.length + (t.l.length === 1 ? ' Termin' : ' Termine') : 'nichts eingetragen') : ''));
      b.onclick = function () { haptik(); gewaehlt = t.d; monat = new Date(t.d.getFullYear(), t.d.getMonth(), 1); zeigeAnsicht('kal'); kalUmschalten('monat'); }; woche.appendChild(b);
    });
  }
  function kartenOrdnen() {   // der Termin aus der großen Uhrzeit steht nicht noch einmal in der Liste
    var id = TAG.naechster && TAG.naechster.t.id, k = [].slice.call($('heuteKarten').querySelectorAll('.hkarte:not(.leer)')), rest = 0;
    k.forEach(function (e) { var h = !!id && e.dataset.id === String(id); e.classList.toggle('haupt', h); if (!h) rest++; });
    heute.classList.toggle('nurhaupt', !rest && (k.length > 0 || TAG.da && !$('heuteKarten').querySelector('.fehlt')));
  }
  function tor() { return document.body.classList.contains('ohne-code'); }
  function zeichne() { if (tor()) return; einlesen(); kartenOrdnen(); schreibe(); wocheZeichnen(); kacheln_(); }
  var geplant = false; function bald() { if (geplant) return; geplant = true; requestAnimationFrame(function () { geplant = false; zeichne(); }); }
  new MutationObserver(bald).observe($('heuteKarten'), { childList: true });
  document.addEventListener('ap-monate', bald); document.addEventListener('visibilitychange', function () { if (!document.hidden) zeichne(); });
  setInterval(function () { if (!document.hidden) zeichne(); }, 30000);

  // ── Kopf: Gruß oben, beim Rollen und in den anderen Ansichten die Kurzfassung ──
  function rollend() { return ansicht === 'heute' || ansicht === 'chat' ? scroller : document.querySelector('.ansicht.an .scroll'); }
  function kopfStand() {
    var r = rollend(), y = r ? r.scrollTop : 0, p = ansicht === 'heute' || breit() && ansicht === 'chat' ? klemme((y - 60) / 70, 0, 1) : 1; licht.rolle(ansicht === 'chat' ? 0 : y);
    kurz.style.opacity = klemme(p * 2 - 1, 0, 1); kurz.style.transform = 'translate3d(0,' + (10 * (1 - p)).toFixed(1) + 'px,0)'; $('gruss').style.opacity = datum.style.opacity = klemme(1 - p * 2, 0, 1);
  }
  document.addEventListener('scroll', function (e) { var b = e.target; if (b.classList && b.classList.contains('blatt')) b.classList.toggle('gerollt', b.scrollTop > 6); }, { passive: true, capture: true });
  document.querySelector('main').addEventListener('scroll', function (e) { if (e.target === rollend()) kopfStand(); }, { passive: true, capture: true });

  // ── Ansicht wechseln ──
  var PLAETZE = ['heute', 'kal', 'liste', 'chat'], letzteListe = 'einkauf', rollStand = { heute: 0, chat: null }, altZeige = window.zeigeAnsicht, leiste;
  function einblenden(war) {
    var s = document.querySelector('.ansicht.an .scroll'); if (!s || war === ansicht) return; var r = PLAETZE.indexOf(ansicht) > PLAETZE.indexOf(war) ? 1 : -1;
    apGlas.auftritt([].filter.call(s.children, function (e) { return e.offsetParent && !e.hidden; }).slice(0, 6), r);
  }
  window.zeigeAnsicht = zeigeAnsicht = function (v) {
    var war = ansicht, r; if (war === 'heute' || war === 'chat') rollStand[war] = scroller.scrollTop;
    r = altZeige.call(this, v === 'heute' ? 'chat' : v); ansicht = v === 'heute' || v === 'chat' || v === 'kal' ? v : 'liste'; if (ansicht === 'liste') letzteListe = v;
    blick.dataset.teil = ansicht === 'heute' ? 'heute' : 'chat'; nav.dataset.an = document.body.dataset.ansicht = ansicht; wahl = null; gewaehlterTag = v === 'kal' ? tagAnfang(gewaehlt) : null;
    nav.querySelectorAll('button[data-v]').forEach(function (b) { var an = b.dataset.v === (ansicht === 'liste' ? 'einkauf' : ansicht); b.classList.toggle('an', an); if (an) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (ansicht === 'chat') { if (chatKnopf.classList.contains('neu')) rollStand.chat = null; chatKnopf.classList.remove('neu'); chatKnopf.removeAttribute('aria-label'); }
    if ((ansicht === 'heute' || ansicht === 'chat') && war !== ansicht && !breit()) scroller.scrollTop = rollStand[ansicht] === null ? scroller.scrollHeight : rollStand[ansicht];   // jede Seite behält ihre Stelle, der Chat beginnt unten
    if (breit() && (v === 'heute' || v === 'chat') && (war === 'heute' || war === 'chat') && war !== ansicht) scroller.scrollTo({ top: v === 'heute' ? 0 : scroller.scrollHeight, behavior: apBew.ruhig() ? 'auto' : 'smooth' });
    if (leiste) leiste.zu(PLAETZE.indexOf(ansicht)); einblenden(war); schreibe(); kopfStand(); bald(); return r;
  };
  nav.querySelectorAll('.reihe button').forEach(function (b) { b.onclick = null; });
  leiste = apGlas.leiste(nav, { lage: function (x) { licht.lage.setze(x); }, wahl: function (i) {
    var v = PLAETZE[i]; haptik(); if (v === ansicht) { var s = rollend(); if (s) s.scrollTo({ top: v === 'chat' ? s.scrollHeight : 0, behavior: apBew.ruhig() ? 'auto' : 'smooth' }); return; } zeigeAnsicht(v === 'liste' ? letzteListe : v);
  } });
  document.addEventListener('ap-tag', function () { if (ansicht !== 'kal') return; gewaehlterTag = tagAnfang(gewaehlt); schreibe(); });

  // Neue Nachricht von AP, während man woanders ist: Punkt am Chat-Symbol
  var chatKnopf = nav.querySelector('.reihe:not(.kopie) button[data-v="chat"]');
  new MutationObserver(function (m) { if (ansicht === 'chat' || breit() || gestartet !== 2) return; if (m.some(function (x) { return [].some.call(x.addedNodes, function (z) { return z.classList && z.classList.contains('ap'); }); })) { chatKnopf.classList.add('neu'); chatKnopf.setAttribute('aria-label', 'Chat, neue Nachricht'); } }).observe($('chat'), { childList: true });

  // Stand jeder Liste als Text im Kopf
  document.querySelectorAll('.listenkopf').forEach(function (k) {
    var box = k.parentNode, stand = neu('span', 'hz-stand'), gleich = false; k.insertBefore(stand, k.firstChild);
    function zaehle() {
      var alle = box.querySelectorAll('.eintrag:not(.platz):not(.weg)').length, fertig = box.querySelectorAll('.eintrag.erledigt:not(.weg)').length;
      setze(stand, !alle ? 'Noch nichts drauf' : fertig === alle ? 'Alles erledigt' : (alle - fertig) + ' offen' + (fertig ? ' von ' + alle : '')); k.classList.toggle('leer', !fertig); if (ansicht === 'liste') kopf();
    }
    new MutationObserver(function (m) { if (gleich || !m.some(function (x) { return !k.contains(x.target); })) return; gleich = true; requestAnimationFrame(function () { gleich = false; zaehle(); }); }).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    zaehle();
  });

  // Statusleiste im Browser in der Grundfarbe des Designs, auch im hellen Modus
  function leistenfarbe() { var m = document.querySelector('meta[name="theme-color"]'), c = document.createElement('canvas').getContext('2d'); if (!m || !c) return; c.fillStyle = getComputedStyle(document.body).backgroundColor; c.fillRect(0, 0, 1, 1); var d = c.getImageData(0, 0, 1, 1).data; m.setAttribute('content', '#' + [d[0], d[1], d[2]].map(function (x) { return x.toString(16).padStart(2, '0'); }).join('')); }
  new MutationObserver(leistenfarbe).observe(wurzel, { attributes: true, attributeFilter: ['data-thema', 'data-hell'] }); setTimeout(leistenfarbe, 900);   // nicht während des Starts

  function messen() { licht.messen(); leiste.messen(); kopfStand(); }
  addEventListener('resize', messen); new MutationObserver(function () { requestAnimationFrame(kopfStand); bald(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });   // Licht und Leiste messen sich selbst, sobald sich ihre Größe ändert
  new MutationObserver(messen).observe(wurzel, { attributes: true, attributeFilter: ['data-groesse'] });
  blick.dataset.teil = 'heute'; nav.dataset.an = document.body.dataset.ansicht = 'heute'; zeichne(); if (window.ResizeObserver) requestAnimationFrame(kopfStand); else messen();
})();
