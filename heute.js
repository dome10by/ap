// AP 2.0 Glas: Licht hinter allem, Startseite „Heute“ und die Leiste.
// „Heute“ und „Chat“ teilen sich #v-chat, getrennt über data-teil. Liest nur, was AP schon im Gerät hat.
(function () {
  'use strict';
  var nav = document.querySelector('nav'), heute = $('heute'), scroller = $('chatScroll'), wurzel = document.documentElement, blick = $('v-chat');
  if (!heute || !nav || !window.apGlas) return;
  var neu = apGlas.neu, klemme = apGlas.klemme;
  function setze(e, text) { if (e.textContent !== text) e.textContent = text; }
  // Was noch nicht geladen ist, darf nicht „leer“ heißen
  function bekannt(d) { return gleicherTag(d, TAG.tag0) && !!TAG.da || !!ausGeraet(d); }
  function laedt() { return offline ? 'Keine Verbindung' : 'Lädt …'; }
  function uhrzeit(d) { return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
  function abstand(ms) { var min = Math.max(1, Math.round(ms / 60000)), std = Math.floor(min / 60), rest = min % 60; return min < 60 ? 'in ' + min + ' Min.' : 'in ' + std + ' Std.' + (rest ? ' ' + rest + ' Min.' : ''); }
  var weit = matchMedia('(min-width: 1100px)'), istBreit = weit.matches; function breit() { return istBreit; }   // gemerkt: innerWidth erzwingt jedes Mal ein Layout
  weit.addEventListener ? weit.addEventListener('change', function () { istBreit = weit.matches; }) : weit.addListener(function () { istBreit = weit.matches; });

  // ── Aufbau ──
  var kurz = neu('div', 'kopf-kurz'); kurz.setAttribute('aria-hidden', 'true'); var kTitel = neu('b'), kWann = neu('span'); kurz.append(kTitel, kWann); $('gruss').parentNode.appendChild(kurz);
  var datum = $('datumZeile');
  var vorn = neu('section', 'g-vorn'), haupt = neu('button', 'g-haupt'), lage = neu('span', 'g-lage'), uhr = neu('span', 'g-uhr'), titel = neu('span', 'g-titel'), wann = neu('span', 'g-wann'), linie = apGlas.tageslinie('g-linie');
  haupt.type = 'button'; haupt.append(lage, uhr, titel, wann); var zugE = neu('div', 'g-zug'); zugE.append(linie.e); vorn.append(haupt, zugE); scroller.insertBefore(vorn, scroller.firstChild);
  var kacheln = neu('div', 'g-kacheln'); vorn.after(kacheln);
  function kachel(name, wort) {
    var b = neu('button', 'glas g-kachel'), z = neu('span', 'g-zahl'), w = neu('span', 'g-wort', wort), t = neu('span', 'g-text'); b.type = 'button'; b.dataset.liste = name; b.append(z, w, t);
    b.onclick = function () { haptik(); fenster(name); }; kacheln.appendChild(b); return { b: b, z: z, t: t };
  }
  var kTun = kachel('todo', 'To-dos'), kKauf = kachel('einkauf', 'Einkauf');
  kTun.b.insertAdjacentHTML('afterbegin', '<svg class="g-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle cx="22" cy="22" r="19" pathLength="1"/></svg>');
  var woche = neu('div', 'glas'); woche.id = 'wochenleiste'; woche.setAttribute('role', 'group'); woche.setAttribute('aria-label', 'Die nächsten 7 Tage'); heute.after(woche);

  // ── Licht ── Von „Heute“ bis „Chat“ wandert das Leitlicht rechts hinunter bis hinter die Eingabe, das Gegenlicht links hinauf.
  var licht = new apGlas.Licht($('buehne'), [
    [[.8, .12, 1], [.02, .66, 1]],
    [[.9, .42, .95], [0, .05, .9]],
    [[.96, .79, .92], [.05, .12, .8]],
    [[.62, .97, .95], [.1, .04, .75]]
  ]);
  function sonne(d) {   // auf der Startseite steht es dort, wo die Sonne zur großen Uhrzeit steht: morgens tief, mittags hoch, abends wieder tief
    var s = window.apSonne ? apSonne(d, breit()) : [breit() ? .38 : .78, .12]; licht.ort(0, s[0], s[1]);   // bleibt ein Update auf halbem Weg hängen, läuft diese Datei kurz mit der alten Startseite
  }
  // Im Kalender steht es hinter dem gewählten Tag, in der Tagesansicht bei jetzt
  var KALORT = { monat: '#raster .tag.gewaehlt', tag: '#kalTag .jetzt' };
  function lichtKal() {
    if (ansicht === 'kal') requestAnimationFrame(function () {
      var e = KALORT[kalModus] && document.querySelector(KALORT[kalModus]), g = $('buehne').getBoundingClientRect(), r = e && e.getBoundingClientRect(); if (!r || !r.width || !g.width) return licht.ort(1, .96, kalModus === 'jahr' ? .06 : .56);
      licht.ort(1, kalModus === 'tag' ? .8 : klemme((r.left + r.width / 2 - g.left) / g.width, .06, .94), klemme((r.top + r.height / 2 - g.top) / g.height, .16, .84));
    });
  }
  // Im Chat steht es hinter der Eingabe. Hört AP zu, kommt es nach vorn, und mit der Tastatur steigt es hoch
  var hoert = false, tief = 1;
  function lichtChat() { if (!breit()) licht.ort(3, hoert ? .54 : .62, (hoert ? .84 : .97) * tief); }
  licht.folge(document.body);
  window.apBuehne = { neu: function () { licht.messen(); }, welle: function (x, y, k) { licht.welle(x, y, k); }, hoeren: function (an) { hoert = an; lichtChat(); }, boden: function (p) { tief = p; lichtChat(); }, licht: licht };

  // ── Termine ──
  var TAG = { da: false, tag0: tagAnfang(new Date()), heutige: [], morgige: [], naechster: null }, wahl = null, ansicht = 'heute', gewaehlterTag = null, zurueckUhr = 0;
  function termine() { try { var c = JSON.parse(localStorage.getItem('ap_c_heute') || 'null'); return c && c.termine ? c.termine : null; } catch (e) { return null; } }
  function lesen(l) { return (l || []).map(function (t) { return { t: t, titel: t.titel, ganz: t.ganz, start: new Date(t.start), ende: new Date(t.ende || t.start), farbe: katFarbe(t) }; }); }
  function frueher(a, b) { return a.start - b.start; }
  function einlesen() {
    var roh = termine(), jetzt = new Date(), tag0 = tagAnfang(jetzt), tag1 = plusTage(tag0, 1), tag2 = plusTage(tag0, 2), alle = lesen(roh);
    TAG = { da: roh !== null, tag0: tag0, tag1: tag1, heutige: alle.filter(function (t) { return t.start < tag1 && (t.ende > tag0 || t.start >= tag0); }), morgige: alle.filter(function (t) { return !t.ganz && t.start >= tag1 && t.start < tag2; }), naechster: alle.filter(function (t) { return !t.ganz && t.ende > jetzt && t.start < tag2; }).sort(frueher)[0] || null };
  }
  function gleicherTag(a, b) { return a && b && a.toDateString() === b.toDateString(); }
  function punkte(l) { return l.map(function (x) { return { id: x.t.id, start: x.start, ende: x.ende, farbe: x.farbe }; }); }   // für die Tageslinie
  function kalenderTag(d) { return lesen(ausGeraet(d) || []); }
  function reihe() {   // blättern: alle Uhrzeit-Termine von heute, dazu der nächste, falls er erst morgen ist
    var l = TAG.heutige.filter(function (t) { return !t.ganz && t.start >= TAG.tag0; }).sort(frueher); if (TAG.naechster && !l.some(function (t) { return t.t.id === TAG.naechster.t.id; })) l.push(TAG.naechster); return l;
  }
  function stelle(l) { var id = wahl !== null ? wahl : TAG.naechster && TAG.naechster.t.id; for (var i = 0; i < l.length; i++) if (l[i].t.id === id) return i; return -1; }

  // ── Die große Uhrzeit ──
  function schreibe() {
    if (zug || frei) return; var jetzt = new Date(), l = reihe(), i = stelle(l), t = l[i], ganz = TAG.heutige.filter(function (x) { return x.ganz; })[0], a, b, c, d;
    if (t) {
      a = uhrzeit(t.start); b = t.titel; var laeuft = t.start <= jetzt && t.ende > jetzt;
      c = t.start >= TAG.tag1 ? 'Morgen' : laeuft ? 'Läuft gerade' : t.ende <= jetzt ? 'Vorbei' : TAG.naechster && t.t.id === TAG.naechster.t.id ? 'Als Nächstes' : 'Heute';
      d = laeuft ? bisText(t.start, t.ende) : t.start > jetzt && t.start < TAG.tag1 ? abstand(t.start - jetzt) : t.ende > t.start ? bisText(t.start, t.ende) : '';
    } else { a = uhrzeit(jetzt); b = ganz ? ganz.titel : TAG.da ? 'Alles ruhig' : 'Dein Tag'; c = 'Jetzt'; d = ganz ? 'Heute, ganztägig' : TAG.da ? 'Heute und morgen steht nichts an' : offline ? 'Keine Verbindung' : 'Termine werden geladen …'; }
    bild(a, b, c, d);
    haupt.disabled = !t; vorn.classList.toggle('vorbei', c === 'Vorbei');
    var morgen = !!t && t.start >= TAG.tag1, amTag = morgen ? TAG.morgige : TAG.heutige.filter(function (x) { return !x.ganz; });
    linie.zeige({ tag: morgen ? TAG.tag1 : TAG.tag0, termine: punkte(amTag), aktiv: t && t.t.id, jetzt: morgen ? null : jetzt });
    sonne(t ? t.start : jetzt);
    setze(datum, apDatum(jetzt));
    kopf(t ? b : 'Heute', t ? a + (d ? ', ' + d : '') : datum.textContent);
  }
  function bild(a, b, c, d) { if (uhr.getAttribute('aria-label') !== a) apGlas.rolle(uhr, a); setze(lage, c); if (titel.textContent !== b) { apBew.text(titel, b); titel.classList.toggle('lang', b.length > 24); } setze(wann, d); }

  // ── Durch den Tag ziehen ── Finger auf die Tageslinie: Die große Uhrzeit läuft mit, das Licht zieht wie die Sonne, und man sieht, wo noch Luft ist.
  // In der Nähe eines Termins rastet das Licht auf seinem Punkt ein. So zeigt die Uhrzeit immer genau die Stelle, an der das Licht steht.
  // Loslassen auf einem Termin wählt ihn aus, auf freier Zeit genügt danach ein Tipp zum Eintragen. Mit der Tastatur blättern die Pfeiltasten.
  var zug = null, frei = null, freiUhr = 0;
  function dauerText(ms) { return abstand(ms).slice(3); }
  function schau(d, min, nah, genau) {
    var l = zug.l, jetzt = new Date(), hier = null, t = null, naechst = null;
    l.forEach(function (x) { var w = Math.abs(genau - x.start); if (w <= Math.max(nah, 6e5) && (!hier || w < Math.abs(genau - hier.start))) hier = x; if (x.start <= d && x.ende > d) t = x; if (!naechst && x.start > d) naechst = x; }); t = hier || t;   // hier: das Licht liegt auf seinem Punkt. Sonst: Um diese Uhrzeit läuft er noch
    if ((t && t.t.id) !== zug.id || hier !== zug.hier) { if (t && hier !== zug.hier) haptik(); zug.id = t && t.t.id; zug.hier = hier; zug.linie(zug.id); }
    zug.t = t; zug.d = d; var c = zug.morgen ? 'Morgen' : t && t.start <= jetzt && t.ende > jetzt ? 'Läuft gerade' : Math.abs(d - jetzt) < 45e4 ? 'Jetzt' : (t ? t.ende <= jetzt : d < jetzt) ? 'Vorhin' : 'Heute';
    if (hier) bild(uhrzeit(t.start), t.titel, c, bisText(t.start, t.ende));
    else if (t) bild(uhrzeit(d), t.titel, c, (t.ende <= jetzt ? 'Ging bis ' : 'Geht bis ') + uhrzeit(t.ende));
    else bild(uhrzeit(d), naechst ? 'Frei bis ' + uhrzeit(naechst.start) : 'Frei', c, naechst ? dauerText(naechst.start - d) + ', dann ' + naechst.titel : l.length ? 'Danach steht nichts mehr an' : (zug.morgen ? 'Morgen' : 'Heute') + ' steht nichts an');
    sonne(hier ? t.start : d); return hier && hier.t.id;
  }
  function freiWeg() { if (!frei) return; clearTimeout(freiUhr); frei = null; vorn.classList.remove('frei'); zieher.heim(); schreibe(); }
  var zieher = linie.ziehbar(zugE, {
    darf: function () { return TAG.da && !tor(); },
    anfang: function () {
      var l = reihe(), t = l[stelle(l)], morgen = !!t && t.start >= TAG.tag1; clearTimeout(freiUhr); if (frei) morgen = frei.morgen; frei = null; haupt.style.minHeight = haupt.offsetHeight + 'px'; vorn.classList.remove('frei', 'vorbei'); vorn.classList.add('zieht');
      zug = { morgen: morgen, id: 0, hier: null, linie: function (id) { linie.zeige({ tag: morgen ? TAG.tag1 : TAG.tag0, termine: punkte(zug.l), aktiv: id, jetzt: morgen ? null : new Date() }); }, l: (morgen ? TAG.morgige : TAG.heutige).filter(function (x) { return !x.ganz && x.start >= (morgen ? TAG.tag1 : TAG.tag0); }).sort(frueher) }; haptik();
    },
    bei: schau,
    ende: function (d) {
      var z = zug; zug = null; vorn.classList.remove('zieht'); haupt.style.minHeight = ''; if (!d) { schreibe(); return false; }
      if (z.t) { wahl = z.t.t.id; schreibe(); clearTimeout(zurueckUhr); zurueckUhr = setTimeout(function () { wahl = null; schreibe(); }, 25000); return false; }
      if (z.d < new Date() || !window.apNeuerTermin) { schreibe(); return false; }
      frei = { d: z.d, morgen: z.morgen }; haupt.disabled = false; vorn.classList.add('frei'); setze(wann, 'Antippen und hier eintragen'); freiUhr = setTimeout(freiWeg, 7000); return true;
    }
  });
  function kopf(a, b) {
    if (ansicht === 'kal') { var g = gewaehlterTag || TAG.tag0, l = gleicherTag(g, TAG.tag0) && TAG.da ? TAG.heutige : kalenderTag(g); a = tagName(g); b = !bekannt(g) ? laedt() : !l.length ? 'Nichts eingetragen' : l.length + (l.length === 1 ? ' Termin' : ' Termine'); kalBild(g, l); }
    else if (ansicht === 'liste') { a = 'Listen'; b = ''; }
    else if (ansicht === 'chat' && !breit()) { a = 'Chat'; b = ''; }
    if (ansicht === 'heute') { if (blende) return; setze(kTitel, a); setze(kWann, b); } else { apBew.text(kTitel, a); apBew.text(kWann, b); }   // auf dem Weg zur Startseite geht erst der alte Text
  }
  var kalLinie = apGlas.tageslinie('kal-linie'); $('tagTitel').after(kalLinie.e);   // im Monat: der gewählte Tag auf einen Blick, die Punkte gleiten von Tag zu Tag
  function kalBild(tag, l) { var z = l.filter(function (t) { return !t.ganz; }); kalLinie.e.hidden = !z.length; if (z.length) kalLinie.zeige({ tag: tag, termine: z.map(function (t, i) { return { id: i, start: t.start, ende: t.ende, farbe: t.farbe }; }), jetzt: gleicherTag(tag, TAG.tag0) ? new Date() : null }); }
  function blaettere(r) {
    var l = reihe(), i = klemme(stelle(l) + r, 0, l.length - 1); if (!l[i] || i === stelle(l)) return false; freiWeg(); wahl = l[i].t.id; haptik(); schreibe();
    clearTimeout(zurueckUhr); zurueckUhr = setTimeout(function () { wahl = null; schreibe(); }, 25000); return true;
  }
  haupt.onclick = function () { if (frei) { var d = frei.d; haptik(); apNeuerTermin(d, { start: d }); setTimeout(freiWeg, 500); return; } var l = reihe(), t = l[stelle(l)]; if (t) { haptik(); oeffneTermin(t.t); } };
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
    var l = listenFolge(feName), bilder = mitBildern(feName, l), bild = l.map(function (x) { return x.id + x.text; }).sort().join('|'), da = {};
    if (feStand === bild) { l.forEach(function (x) { da[x.id] = x; }); [].forEach.call(feListe.children, function (z) { var x = da[z.dataset.id]; if (x) { z.classList.toggle('erledigt', !!x.erledigt); z.firstChild.setAttribute('aria-pressed', !!x.erledigt); } }); return; }   // nur der Haken ändert sich, die Zeile bleibt liegen
    feStand = bild; feListe.textContent = '';
    l.forEach(function (x) {
      var z = neu('div', 'gk-zeile' + (x.erledigt ? ' erledigt' : '')), h = neu('button', 'haken'); z.dataset.id = x.id; h.type = 'button'; if (bilder) { h.classList.add('fassung'); h.appendChild(apSymbole.bild(x.text)); } h.appendChild(ico('haken')); h.setAttribute('aria-label', x.text); h.setAttribute('aria-pressed', !!x.erledigt);
      h.onclick = function () { haptik(true); listeAktion({ aktion: 'liste_ab', name: feName, id: x.id }); }; var tx = neu('span', 'txt'); tx.appendChild(neu('span', null, x.text)); z.append(h, tx); feListe.appendChild(z);
    });
    if (!l.length) feListe.appendChild(neu('div', 'gk-zeile gk-leer', 'Noch nichts drauf'));
  }
  feForm.onsubmit = function (e) { e.preventDefault(); var t = feFeld.value.trim(), f = document.querySelector('form[data-liste="' + feName + '"]'); if (!t) return; f.querySelector('input').value = t; f.requestSubmit(); feFeld.value = ''; };   // derselbe Weg wie in der Liste, „Milch, Eier und Brot“ wird getrennt
  feAlle.onclick = function () { blattZu(); zeigeAnsicht(feName); };

  // ── Tagesblick im Terminformular ── der gewählte Tag als Linie, der neue Termin liegt schon darin. Nur wenn AP den Tag kennt, nie geraten
  // o = { ziehen(start, fertig), darf(), sofort }: Der Termin lässt sich auf der Linie verschieben, fertig heißt losgelassen, null heißt: doch nicht
  window.apTagesblick = function (o) {
    var e = neu('div', 'tagesblick'), l = apGlas.tageslinie(), satz = neu('span', 'tb-satz'), greif = null, stand = null, ab = null; satz.setAttribute('role', 'status'); e.append(l.e, satz); e.hidden = true;
    if (o && o.ziehen) {
      greif = neu('div', 'tb-zug'); e.insertBefore(greif, satz); greif.append(l.e);
      var ziel = function (d, min) { if (!ab.nah) return d; var t = tagAnfang(ab.start), m = klemme(Math.round((ab.start.getHours() * 60 + ab.start.getMinutes() + min) / 15) * 15, 0, 1425); return min ? new Date(t.getFullYear(), t.getMonth(), t.getDate(), 0, m) : ab.start; };
      var nah = function (d) { return d >= +stand.start - 45 * 6e4 && d <= +stand.ende + 45 * 6e4; };
      l.ziehbar(greif, { punkt: false, tipp: !o.sofort, darf: function (d) { return !!stand && (!o.darf || o.darf()) && (!o.sofort || nah(d)); },   // sofort: hier gilt es gleich, also zählt nur bewusstes Ziehen am Termin selbst
        anfang: function (d) { ab = { start: stand.start, nah: nah(d) }; haptik(); },   // am Termin angefasst: er geht mit. Daneben getippt: er springt hin
        bei: function (d, min) { o.ziehen(ziel(d, min), false); }, ende: function (d, min) { o.ziehen(d ? ziel(d, min) : null, true); } });
    }
    return { e: e, zeige: function (start, ende, ohne, name) {
      stand = { start: start, ende: ende };
      var tag = start && !isNaN(start) ? tagAnfang(start) : null, istHeute = tag && gleicherTag(tag, TAG.tag0) && TAG.da;
      if (!tag || !bekannt(tag)) { e.hidden = true; return; }
      var da = (istHeute ? TAG.heutige : kalenderTag(tag)).filter(function (t) { return !t.ganz && t.t.id !== ohne; }), stoss = da.filter(function (t) { return t.start < ende && t.ende > start; })[0]; e.hidden = false;
      l.zeige({ tag: tag, termine: punkte(da).concat({ id: 'neu', start: start, ende: ende, farbe: katFarbe({ titel: name }) }), aktiv: 'neu', neu: 'neu', jetzt: istHeute ? new Date() : null }); e.classList.toggle('stoss', !!stoss);
      setze(satz, stoss ? 'Überschneidet sich mit „' + stoss.titel + '“, ' + uhrzeit(stoss.start) + ' bis ' + uhrzeit(stoss.ende) : da.length ? 'Passt, der Zeitraum ist frei' : 'An dem Tag steht sonst nichts an');
    } };
  };

  // ── Kacheln, nächste Tage, Terminliste ──
  function kacheln_() {
    [[kTun, 'todo'], [kKauf, 'einkauf']].forEach(function (p) {
      var da = !!LISTEN[p[1]], alle = LISTEN[p[1]] || [], l = alle.filter(function (x) { return !x.erledigt; }); p[0].b.classList.toggle('laedt', !da); apBew.zahl(p[0].z, da ? String(l.length) : '–'); setze(p[0].t, !da ? laedt() : l.length ? l.slice(0, 3).map(function (x) { return x.text; }).join(', ') : alle.length ? 'Alles erledigt' : 'Noch nichts drauf');
      p[0].b.setAttribute('aria-label', (p[1] === 'todo' ? 'To-dos' : 'Einkauf') + ', ' + (da ? l.length + ' offen' : laedt())); if (p[1] === 'todo') p[0].b.style.setProperty('--anteil', alle.length ? (1 - l.length / alle.length).toFixed(3) : 0);
    });
  }
  var altZahlen = window.zahlen; window.zahlen = zahlen = function () { var r = altZahlen.apply(this, arguments); kacheln_(); if (!fe.hidden && fe.classList.contains('an')) fensterFuellen(); return r; };
  function wocheZeichnen() {
    var tage = [], spur = '';
    for (var i = 0; i < 7; i++) {
      var d = plusTage(TAG.tag0, i), da = bekannt(d), l = i === 0 && TAG.da ? TAG.heutige : kalenderTag(d);
      tage.push({ d: d, l: l, da: da }); spur += tagSchluessel(d) + da + l.map(function (t) { return t.farbe; }).join(',') + '|';
    }
    if (woche.dataset.bild === spur) return; woche.dataset.bild = spur; woche.textContent = '';
    tage.forEach(function (t, n) {
      var b = neu('button', n ? '' : 'heute'), p = neu('span', 'wl-punkte'); b.type = 'button';
      t.l.slice(0, 3).forEach(function (x) { var i = neu('i'); if (x.farbe) i.style.setProperty('--kat', x.farbe); p.appendChild(i); });
      b.append(neu('span', null, TAGE[t.d.getDay()]), neu('b', null, String(t.d.getDate())), p);
      b.setAttribute('aria-label', tagName(t.d) + (t.da ? ', ' + (t.l.length ? t.l.length + (t.l.length === 1 ? ' Termin' : ' Termine') : 'nichts eingetragen') : ''));
      b.onclick = function () { haptik(); gewaehlt = t.d; monat = new Date(t.d.getFullYear(), t.d.getMonth(), 1); kalUmschalten('monat'); zeigeAnsicht('kal'); }; woche.appendChild(b);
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
  // Beim Rollen bleibt die große Uhrzeit unter dem Kopf stehen und wird kleiner, bis die kleine Zeile oben sie ablöst. So liegt nie Schrift auf Schrift
  // Auch die Zeilen darum gehen, bevor sie als halbe Wörter unter dem Kopf hängen
  var klein = 1, mass = null, zeilen = [lage, titel, wann].map(function (e) { return { e: e, oben: 0, h: 0, war: '' }; });
  function schrumpfe(r, y) {
    if (y <= 0) mass = null; else if (!mass || performance.now() - mass.z > 900) {   // höchstens einmal je Rollbewegung messen
      var h = uhr.offsetHeight, t = 0, e = uhr; if (!h || !r) return 1; for (; e && e !== r; e = e.offsetParent) t += e.offsetTop; if (!e) t -= r.offsetTop; t -= parseFloat(getComputedStyle(r).paddingTop); mass = { h: h, unten: t + h + 4 };
      zeilen.forEach(function (z) { z.oben = t + z.e.offsetTop - uhr.offsetTop; z.h = z.e.offsetHeight; });
    }
    var s = mass ? klemme((mass.unten - y) / (mass.h * .86), 0, 1) : 1; if (mass) mass.z = performance.now();
    if (s !== klein) { klein = s; uhr.style.scale = s === 1 || apBew.ruhig() ? '' : s.toFixed(4); uhr.style.opacity = s === 1 ? '' : klemme((s - .16) / .24, 0, 1).toFixed(3); uhr.style.willChange = s === 1 ? '' : 'scale'; }
    zeilen.forEach(function (z) { var o = mass ? klemme(1.15 - (y - z.oben) / (z.h * .7), 0, 1) : 1, t = o === 1 ? '' : (o * (z.e === titel && vorn.classList.contains('vorbei') ? .7 : 1)).toFixed(3); if (t !== z.war) z.e.style.opacity = z.war = t; });
    return s;
  }
  function kopfStand() {
    var r = rollend(), y = r ? r.scrollTop : 0, p = ansicht === 'heute' || breit() && ansicht === 'chat' ? klemme((.55 - schrumpfe(r, y)) / .35, 0, 1) : 1; licht.rolle(ansicht === 'chat' ? 0 : y);
    kurz.style.opacity = p; kurz.style.transform = 'translate3d(0,' + (10 * (1 - p)).toFixed(1) + 'px,0)'; $('gruss').style.opacity = datum.style.opacity = p === 1 ? 0 : klemme(1 - (y - 36) / 44, 0, 1);
  }
  document.addEventListener('scroll', function (e) { var b = e.target; if (b.classList && b.classList.contains('blatt')) b.classList.toggle('gerollt', b.scrollTop > 6); }, { passive: true, capture: true });
  document.querySelector('main').addEventListener('scroll', function (e) { if (e.target === rollend()) kopfStand(); else if (e.target.id === 'tagFenster') lichtKal(); }, { passive: true, capture: true });   // rollen die Stunden, zieht das Licht mit der Jetzt-Linie mit

  // ── Ansicht wechseln ──
  var PLAETZE = ['heute', 'kal', 'liste', 'chat'], letzteListe = 'einkauf', rollStand = { heute: 0, chat: null }, altZeige = window.zeigeAnsicht, leiste, blende;
  function einblenden(war) {
    var s = document.querySelector('.ansicht.an .scroll'); if (!s || war === ansicht) return; var r = PLAETZE.indexOf(ansicht) > PLAETZE.indexOf(war) ? 1 : -1;
    apGlas.auftritt([].filter.call(s.children, function (e) { return e.offsetParent && !e.hidden && !e.classList.contains('geht-ab'); }).slice(0, 6), r);
  }
  window.zeigeAnsicht = zeigeAnsicht = function (v) {   // das Alte geht in die eine Richtung hinaus, während das Neue aus der anderen kommt
    var ich = this, jetzt = v === 'heute' || v === 'chat' || v === 'kal' ? v : 'liste', da = document.querySelector('.ansicht.an'), beide = da === $('v-chat') && (v === 'heute' || v === 'chat'), hin = PLAETZE.indexOf(jetzt) - PLAETZE.indexOf(ansicht), r;
    if (gestartet !== 2 || v === aktiv && jetzt === ansicht || beide && (breit() || !hin)) return wechsle.call(ich, v);
    apGlas.abgang(beide ? [].slice.call(scroller.children).concat($('f'), $('tipps')) : [da], function () { r = wechsle.call(ich, v); }, { translate: (hin < 0 || !hin && v === 'einkauf' ? 34 : -34) + 'px 0' }); return r;
  };
  function wechsle(v) {
    var war = ansicht, r; if (war === 'heute' || war === 'chat') rollStand[war] = scroller.scrollTop;
    r = altZeige.call(this, v === 'heute' ? 'chat' : v); if (blick.style.animation && !blick.classList.contains('an')) blick.style.animation = '';   // war nur für den Start aus (index.html)
    ansicht = v === 'heute' || v === 'chat' || v === 'kal' ? v : 'liste'; if (ansicht === 'liste') letzteListe = v;
    if (ansicht === 'heute' || ansicht === 'chat') blick.dataset.teil = ansicht; nav.dataset.an = document.body.dataset.ansicht = ansicht; wahl = null; freiWeg(); gewaehlterTag = v === 'kal' ? kalTag() : null;
    nav.querySelectorAll('button[data-v]').forEach(function (b) { var an = b.dataset.v === (ansicht === 'liste' ? 'einkauf' : ansicht); b.classList.toggle('an', an); if (an) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (ansicht === 'chat') { if (chatKnopf.classList.contains('neu')) rollStand.chat = null; chatKnopf.classList.remove('neu'); chatKnopf.removeAttribute('aria-label'); if (war !== 'chat' && apGespraech.auf()) rollStand.chat = null; }
    if ((ansicht === 'heute' || ansicht === 'chat') && war !== ansicht && !breit()) { if (ansicht === 'chat' && rollStand.chat === null) apGespraech.buehne(false); else scroller.scrollTop = rollStand[ansicht]; }   // jede Seite behält ihre Stelle, der Chat beginnt auf seiner Bühne
    if (breit() && v === 'heute' && war === 'chat') scroller.scrollTo({ top: 0, behavior: apBew.ruhig() ? 'auto' : 'smooth' });
    var k = kurz.parentNode; k.classList.add('blendet'); clearTimeout(blende); blende = setTimeout(function () { blende = 0; k.classList.remove('blendet'); schreibe(); }, 220);   // die Begrüßung geht in die Kopfzeile über
    if (leiste) leiste.zu(PLAETZE.indexOf(ansicht)); lichtKal(); einblenden(war); schreibe(); kopfStand(); bald(); return r;
  }
  nav.querySelectorAll('.reihe button').forEach(function (b) { b.onclick = null; });
  leiste = apGlas.leiste(nav, { lage: function (x) { licht.lage.setze(x); }, wahl: function (i) {
    var v = PLAETZE[i]; haptik(); if (v === ansicht) { if (v === 'chat') { apGespraech.buehne(true); return; } if (v === 'kal' && zuHeute()) return; var s = v === 'kal' && kalModus === 'tag' ? null : rollend(); if (s) s.scrollTo({ top: 0, behavior: apBew.ruhig() ? 'auto' : 'smooth' }); else tagZuJetzt(); return; } zeigeAnsicht(v === 'liste' ? letzteListe : v);
  } });
  function kalTag() { return tagAnfang(kalModus === 'tag' ? tagDatum : gewaehlt); }
  document.addEventListener('ap-tag', function () { if (ansicht !== 'kal') return; gewaehlterTag = kalTag(); schreibe(); lichtKal(); });
  document.querySelectorAll('[data-kal]').forEach(function (b) { b.addEventListener('click', lichtKal); });

  // Neue Nachricht von AP, während man woanders ist: Punkt am Chat-Symbol
  var chatKnopf = nav.querySelector('.reihe:not(.kopie) button[data-v="chat"]');
  new MutationObserver(function (m) { if (ansicht === 'chat' || breit() || gestartet !== 2) return; if (m.some(function (x) { return [].some.call(x.addedNodes, function (z) { return z.classList && z.classList.contains('ap'); }); })) { chatKnopf.classList.add('neu'); chatKnopf.setAttribute('aria-label', 'Chat, neue Nachricht'); } }).observe($('chat'), { childList: true, subtree: true });

  // Stand jeder Liste als Text im Kopf
  document.querySelectorAll('.listenkopf').forEach(function (k) {
    var box = k.parentNode, name = (k.closest('.ansicht') || k).id.slice(2), stand = neu('span', 'hz-stand'), linie = apGlas.zaehllinie(), gleich = false; k.insertBefore(stand, k.firstChild); k.appendChild(linie.e);
    function zaehle() {
      var alle = box.querySelectorAll('.eintrag:not(.platz):not(.weg)').length, fertig = box.querySelectorAll('.eintrag.erledigt:not(.weg)').length;
      setze(stand, box.querySelector('.eintrag.platz') || /^(einkauf|todo)$/.test(name) && !LISTEN[name] ? laedt() : !alle ? 'Noch nichts drauf' : fertig === alle ? 'Alles erledigt' : (alle - fertig) + ' offen' + (fertig ? ' von ' + alle : '')); linie.zeige(fertig, alle); if (ansicht === 'liste') kopf();
    }
    new MutationObserver(function (m) { if (gleich || !m.some(function (x) { return !k.contains(x.target); })) return; gleich = true; requestAnimationFrame(function () { gleich = false; zaehle(); }); }).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    zaehle();
  });

  // Statusleiste im Browser in der Grundfarbe des Designs, auch im hellen Modus
  function leistenfarbe() { var m = document.querySelector('meta[name="theme-color"]'), c = document.createElement('canvas').getContext('2d'); if (!m || !c) return; c.fillStyle = getComputedStyle(wurzel).getPropertyValue('--g1').trim(); c.fillRect(0, 0, 1, 1); var d = c.getImageData(0, 0, 1, 1).data; m.setAttribute('content', '#' + [d[0], d[1], d[2]].map(function (x) { return x.toString(16).padStart(2, '0'); }).join('')); }
  new MutationObserver(leistenfarbe).observe(wurzel, { attributes: true, attributeFilter: ['data-thema', 'data-hell'] }); setTimeout(leistenfarbe, 900);   // nicht während des Starts

  function messen() { licht.messen(); leiste.messen(); kopfStand(); }
  addEventListener('resize', messen); new MutationObserver(function () { requestAnimationFrame(kopfStand); bald(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });   // Licht und Leiste messen sich selbst, sobald sich ihre Größe ändert
  new MutationObserver(messen).observe(wurzel, { attributes: true, attributeFilter: ['data-groesse'] });
  // AP öffnet sich: Alles ist gezeichnet, jetzt steigt es herein. Sofort bedienbar, nichts wartet auf die Bewegung
  window.apAufgehen = function () {
    if (document.hidden || document.body.classList.contains('ohne-code')) return; var l = [].filter.call(scroller.children, function (e) { return !e.hidden && (e.id !== 'chat' || breit()); }).slice(0, 7);   // ohne zu messen
    apGlas.auftritt(l, 0, 26, .55); blick.classList.add('aufgang'); setTimeout(function () { blick.classList.remove('aufgang'); }, 1100);
  };
  blick.dataset.teil = 'heute'; nav.dataset.an = document.body.dataset.ansicht = 'heute'; zeichne(); if (window.ResizeObserver) requestAnimationFrame(kopfStand); else messen();
  if (aktiv !== 'chat') zeigeAnsicht(aktiv);   // schon während des Ladens woanders hingetippt
  if (window.apAuf) apAuf();   // alles da: gleich zeigen. Schulkarte und Gespräch folgen, während ihr Teil der Seite noch dunkel ist
})();
