// AP 2.0 Glas: Licht hinter allem, Startseite „Heute“ und die Leiste.
// „Heute“ und „Chat“ teilen sich #v-chat, getrennt über data-teil. Liest nur, was AP schon im Gerät hat.
(function () {
  'use strict';
  if (!window.apKennt) window.apKennt = function () { return 1; };   // fehlt nur, solange ein Update erst halb angekommen ist. Dann lieber kein Hinweis als ein Fehler
  var nav = document.querySelector('nav'), heute = $('heute'), scroller = $('chatScroll'), wurzel = document.documentElement, blick = $('v-chat');
  if (!heute || !nav || !window.apGlas) return;
  var neu = apGlas.neu, klemme = apGlas.klemme;
  function setze(e, text) { if (e.textContent !== text) e.textContent = text; }
  // Was noch nicht geladen ist, darf nicht „leer“ heißen
  function bekannt(d) { return gleicherTag(d, TAG.tag0) && !!TAG.da || !!ausGeraet(d); }
  function laedt() { return offline ? 'Keine Verbindung' : $('heuteKarten').querySelector('.fehlt') ? 'Klappt gerade nicht' : 'Lädt …'; }
  function uhrzeit(d) { return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
  function abstand(ms) { var min = Math.max(1, Math.round(ms / 60000)), std = Math.floor(min / 60), rest = min % 60; return min < 60 ? 'in ' + min + ' Min.' : 'in ' + std + ' Std.' + (rest ? ' ' + rest + ' Min.' : ''); }
  var weit = matchMedia('(min-width: 1100px)'), istBreit = weit.matches; function breit() { return istBreit; }   // gemerkt: innerWidth erzwingt jedes Mal ein Layout
  weit.addEventListener ? weit.addEventListener('change', function () { istBreit = weit.matches; }) : weit.addListener(function () { istBreit = weit.matches; });

  // ── Aufbau ──
  var kurz = neu('div', 'kopf-kurz'); kurz.setAttribute('aria-hidden', 'true'); var kTitel = neu('b'), kWann = neu('span'); kurz.append(kTitel, kWann); $('gruss').parentNode.appendChild(kurz);
  var datum = $('datumZeile');
  var vorn = neu('section', 'g-vorn'), haupt = neu('button', 'g-haupt'), lage = neu('span', 'g-lage'), uhr = neu('span', 'g-uhr'), titel = neu('span', 'g-titel'), wann = neu('span', 'g-wann'), linie = apGlas.tageslinie('g-linie');
  haupt.type = 'button'; haupt.append(lage, uhr, titel, wann); var zugE = neu('div', 'g-zug'), tippE = neu('span', 'g-tipp', 'Zieh das Licht durch deinen Tag'); tippE.setAttribute('aria-hidden', 'true'); zugE.append(linie.e, tippE); haupt.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight'); vorn.append(haupt, zugE); scroller.insertBefore(vorn, scroller.firstChild);
  var kacheln = neu('div', 'g-kacheln'); vorn.after(kacheln);
  function kachel(name, wort) {
    var b = neu('button', 'glas g-kachel'), z = neu('span', 'g-zahl'), w = neu('span', 'g-wort', wort), t = neu('span', 'g-text'), bild = neu('span', 'g-bild'); b.type = 'button'; b.dataset.liste = name; b.append(z, bild, w, t);
    b.onclick = function () { haptik(); fenster(name); }; kacheln.appendChild(b); return { b: b, z: z, t: t, bild: bild };
  }
  var kTun = kachel('todo', 'To-dos'), kKauf = kachel('einkauf', 'Einkauf');
  kTun.b.insertAdjacentHTML('afterbegin', '<svg class="g-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle cx="22" cy="22" r="19" pathLength="1"/></svg>');
  var woche = neu('div', 'glas'); woche.id = 'wochenleiste'; woche.setAttribute('role', 'group'); woche.setAttribute('aria-label', 'Die nächsten 7 Tage'); heute.after(woche);

  // ── Der Anfang ── Solange in AP noch nichts liegt, stehen statt leerer Kacheln drei Sätze da: links, was man schreibt, rechts, was AP daraus macht.
  // Antippen legt den Satz ins Feld, abgeschickt wird nichts von selbst. Mit dem ersten eigenen Eintrag ist dieser Anfang vorbei (ap_los in gast.js)
  var los = null, probe = !!window.apGast && apGast.stand() === 'probe';
  function anfang() {
    var an = false; try { an = !probe && !!window.apGast && apGast.an() && localStorage.getItem('ap_los') === '1' && !window.apSatzLaeuft && !sessionStorage.getItem('ap_satz'); } catch (e) {}
    if (an === !!los) return; scroller.classList.toggle('anfang', an);
    if (!an) { los.remove(); los = null; if (gestartet === 2 && ansicht === 'heute') apGlas.auftritt([kacheln, heute, woche], 0); return; }
    los = neu('section'); los.id = 'los'; var karte = neu('div', 'flaeche'), kopfE = neu('div', 'abschnitt'), sehen = neu('button', null, 'Beispiele ›');
    [['Morgen um 16 Uhr zum Friseur', function (w) { var f = katFarbe({ titel: 'Friseur' }); if (f) w.style.setProperty('--kat', f); w.append(neu('i', 'l-teil'), neu('b', null, '16:00')); }],
     ['Milch, Brot und Äpfel kaufen', function (w) { ['Milch', 'Brot', 'Äpfel'].forEach(function (x) { var f = neu('span', 'fassung klein'); f.append(apSymbole.bild(x)); w.append(f); }); }],
     ['Oma wird Samstag 80', function (w) { var f = katFarbe({ titel: 'Geburtstag' }); if (f) w.style.setProperty('--kat', f); w.append(neu('i', 'l-teil'), neu('b', null, 'Sa')); }]].forEach(function (x) {
      var b = neu('button', 'los-zeile'), w = neu('span', 'los-wird'); b.type = 'button'; w.setAttribute('aria-hidden', 'true'); x[1](w); b.append(neu('span', null, '„' + x[0].replace(/-/g, '\u2011') + '“'), w); b.onclick = function () { haptik(); apSchreib(x[0]); }; karte.append(b);
    });
    sehen.type = 'button'; sehen.setAttribute('aria-label', 'Erst mit Beispielen umsehen'); sehen.onclick = function () { haptik(); sehen.disabled = true; apGast.starten('probe').then(function () { location.replace(location.pathname); }, function (e) { sehen.disabled = false; toast(e.text || 'Das hat nicht geklappt. Versuch es nochmal.'); }); };
    kopfE.append(neu('h2', null, 'Probier einen Satz'), sehen); var viel = neu('button', 'los-viel'); viel.type = 'button'; viel.append(neu('span', null, 'Zu viel im Kopf? '), neu('b', null, 'Alles auf einmal loswerden')); viel.onclick = function () { haptik(); zeigeAnsicht('chat'); senden('Kopf leeren'); };
    los.append(kopfE, karte, viel); kacheln.before(los);
  }
  // ── AP behalten ── Nach dem ersten eigenen Eintrag schlägt AP einmal vor, auf den Home-Bildschirm zu ziehen. Weggetippt kommt das nicht wieder, der Weg steht weiter in den Einstellungen
  var heim = null;
  function behalten() {
    var art = !probe && !los && window.apGast && apGast.behalten ? apGast.behalten() : '', an = !!art && !apKennt('heim') && !!(TAG.naechster || (LISTEN.todo || []).length || (LISTEN.einkauf || []).length) && (!!heim || !TAG.naechster || !!apKennt('linie') || !!apKennt('gezeigt') && !vorn.classList.contains('zeigt'));   // erst zeigt sich das Licht, dann kommt diese Zeile. Nie beides zugleich
    if (an === !!heim) return; if (!an) { heim.remove(); heim = null; return; }
    heim = neu('section', 'flaeche'); heim.id = 'heim'; var auf = neu('button', 'hm-auf'), bild = neu('img'), t = neu('span'), zu = neu('button', 'hm-zu'); auf.type = zu.type = 'button'; bild.src = 'icon-180.png'; bild.alt = ''; bild.width = bild.height = 44;
    t.append(neu('b', null, 'Behalte AP als App'), neu('small', null, art === 'app' ? 'Öffne es in ' + (apGast.ios ? 'Safari' : 'deinem Browser') : art === 'ios' ? 'Auf deinen Home‑Bildschirm legen' : 'Mit einem Tipp installieren'));
    auf.append(bild, t, ico('rechts')); auf.onclick = function () { haptik(); apKennt('heim', 1); apGast.behalte(); behalten(); }; zu.setAttribute('aria-label', 'Nicht jetzt'); zu.append(ico('zu')); zu.onclick = function () { haptik(); apKennt('heim', 1); behalten(); };
    heim.append(auf, zu); kacheln.after(heim); if (gestartet === 2 && ansicht === 'heute') apBew.spiel(heim, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 320);
  }
  window.addEventListener('ap-behalten', function () { behalten(); });
  // Unterwegs in den Beispielen steht der Weg zum eigenen AP immer da
  if (probe) { var schild = neu('button', 'g-schild'); schild.type = 'button'; schild.append(neu('span', null, 'Beispiele'), neu('b', null, 'Selbst anfangen')); schild.onclick = function () { haptik(); schild.disabled = true; apGast.selbst().then(function () { schild.disabled = false; }); }; vorn.append(schild); var ps = document.createElement('script'); ps.src = 'probe.js'; document.head.appendChild(ps); }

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
  function geplant_() { return window.apPlan ? apPlan.punkte() : []; }   // To-dos mit Uhrzeit: offene Ringe statt gefüllter Punkte (planen.js)
  function kalenderTag(d) { return lesen(ausGeraet(d) || []); }
  function reihe() {   // blättern: alle Uhrzeit-Termine von heute, dazu der nächste, falls er erst morgen ist
    var l = TAG.heutige.filter(function (t) { return !t.ganz && t.start >= TAG.tag0; }).sort(frueher); if (TAG.naechster && !l.some(function (t) { return t.t.id === TAG.naechster.t.id; })) l.push(TAG.naechster); return l;
  }
  function stelle(l) { var id = wahl !== null ? wahl : TAG.naechster && TAG.naechster.t.id; for (var i = 0; i < l.length; i++) if (l[i].t.id === id) return i; return -1; }

  // Steht heute und morgen keine Uhrzeit mehr an, nennt AP trotzdem, was als Nächstes kommt. Ohne Google-Teil weiß es der Motor auf dem Gerät, sonst zählt, was schon geladen ist: keine zusätzliche Anfrage
  var danach = null, danachNr = 0, gesucht = false, ruhig = null;   // ruhig: was die große Fläche nennt, wenn keine Uhrzeit ansteht
  function suche() {
    var nr = ++danachNr, ab = TAG.tag1, i = 1, l = null; if (TAG.naechster || !TAG.da) { danach = null; return; }
    function erster(l) { return lesen(l).filter(function (t) { return t.start >= ab; }).sort(frueher)[0] || null; }
    function da(x) { if (nr !== danachNr) return; var neuer = !gesucht || (x && x.t.id + x.titel + +x.start) !== (danach && danach.t.id + danach.titel + +danach.start); danach = x; gesucht = true; if (neuer) schreibe(); }
    function weiter(von, n) { api({ aktion: 'termine', von: von.toISOString(), bis: plusTage(von, 44).toISOString() }).then(function (r) { var x = erster(r.termine); if (x || n > 8 || nr !== danachNr) da(x); else weiter(plusTage(von, 44), n + 1); }, function () { da(null); }); }   // höchstens ein Jahr, in Schritten: Mehr gibt der Motor nicht auf einmal her
    if (GAST) weiter(ab, 1); else { while (i < 40 && (l = ausGeraet(plusTage(TAG.tag0, i++))) && !erster(l)); da(erster(l)); }
  }
  function wannDanach(t) { return (t.start < plusTage(TAG.tag0, 2) ? 'morgen' : t.start < plusTage(TAG.tag0, 7) ? t.start.toLocaleDateString('de-DE', { weekday: 'long' }) : t.start.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })) + (t.ganz ? '' : ' um ' + uhrzeit(t.start)); }
  function zumTag(d) { gewaehlt = tagAnfang(d); monat = new Date(d.getFullYear(), d.getMonth(), 1); kalUmschalten('monat'); zeigeAnsicht('kal'); setTimeout(apTagZeigen, 420); } window.apZumTag = zumTag;   // erst steht der Kalender, dann rückt der Termin ins Bild

  // ── Die große Uhrzeit ──
  function schreibe() {
    if (zug || frei) return; var jetzt = new Date(), l = reihe(), i = stelle(l), t = l[i], ganz = TAG.heutige.filter(function (x) { return x.ganz; })[0], neben = '', a, b, c, d;
    if (t) {
      a = uhrzeit(t.start); b = t.titel; var laeuft = t.start <= jetzt && t.ende > jetzt;
      c = t.start >= TAG.tag1 ? 'Morgen' : laeuft ? 'Läuft gerade' : t.ende <= jetzt ? 'Vorbei' : TAG.naechster && t.t.id === TAG.naechster.t.id ? 'Als Nächstes' : 'Heute';
      d = laeuft ? bisText(t.start, t.ende) : t.start > jetzt && t.start < TAG.tag1 ? abstand(t.start - jetzt) : t.ende > t.start ? bisText(t.start, t.ende) : ''; neben = dazu(t, t.start >= TAG.tag1 ? TAG.morgige : TAG.heutige, laeuft ? jetzt : t.start);
    } else { a = uhrzeit(jetzt); b = ganz ? ganz.titel : TAG.da ? TAG.heutige.length ? 'Kein Termin mehr' : 'Kein Termin' : 'Dein Tag'; c = 'Jetzt'; d = ganz ? 'Heute, ganztägig' : danach ? 'Als Nächstes: ' + wannDanach(danach) + ' ' + danach.titel : TAG.da ? !gesucht ? '' : 'Heute und morgen ist nichts ' + (TAG.heutige.length ? 'weiter ' : '') + 'eingetragen' : offline ? 'Keine Verbindung' : 'Termine werden geladen …'; }
    if (t && window.apGedaechtnis) { var los = apGedaechtnis.los({ titel: t.titel, start: t.start }, jetzt); if (los) d = d ? d + ', ' + los : los.charAt(0).toUpperCase() + los.slice(1); }   // „in 1 Std., los um 17:30“: rechnet mit deinem Weg
    bild(a, b, c, d + neben);
    ruhig = t ? null : ganz || danach; haupt.disabled = !t && !ruhig; vorn.classList.toggle('vorbei', c === 'Vorbei');
    var morgen = !!t && t.start >= TAG.tag1, amTag = morgen ? TAG.morgige : TAG.heutige.filter(function (x) { return !x.ganz; });
    linie.zeige({ tag: morgen ? TAG.tag1 : TAG.tag0, termine: punkte(amTag).concat(morgen ? [] : geplant_()), aktiv: t && t.t.id, jetzt: morgen ? null : jetzt });
    sonne(t ? t.start : jetzt); vorlesen(t, l, i, c, a, b, d + neben);
    setze(datum, apDatum(jetzt));
    kopf(t ? b : 'Heute', t ? a + (d ? ', ' + d : '') : datum.textContent);
  }
  function bild(a, b, c, d) { if (uhr.getAttribute('aria-label') !== a) apGlas.rolle(uhr, a); setze(lage, c); d = d.replace(/^, g/, 'G'); if (titel.textContent !== b) { apBew.text(titel, b); titel.classList.toggle('lang', b.length > 24); } setze(wann, d); }

  // ── Zum Vorlesen ── Die große Fläche heißt so, wie ein Mensch sie vorlesen würde. Zwischenstände vom Vormachen kommen darin nie vor.
  // Die Linie ist ein Regler: Mit VoiceOver nach oben oder unten wischen (oder Pfeiltasten) blättert durch den Tag, sobald es etwas zu blättern gibt
  function merk(e, name, wert) { if (wert === null) e.removeAttribute(name); else if (e.getAttribute(name) !== String(wert)) e.setAttribute(name, wert); }
  function vorlesen(t, l, i, c, a, b, d) {
    var mehr = l.length > 1 && i >= 0; a = a.replace(/^0(?=\d)/, '').replace(/:00$/, '');   // „9 Uhr“, nicht „null neun null null“
    merk(haupt, 'aria-label', !t ? 'Jetzt ' + a + ' Uhr. ' + b + (d ? '. ' + d : '') : c === 'Läuft gerade' || c === 'Vorbei' ? c + ': ' + b + ', ' + (c === 'Vorbei' ? a + ' Uhr' : d) : (c === 'Heute' ? 'Heute' : 'Nächster Termin: ' + (c === 'Morgen' ? 'morgen' : 'heute')) + ' um ' + a + ' Uhr, ' + b + (d ? ', ' + d : ''));
    [['role', 'slider'], ['aria-label', 'Tageslinie'], ['tabindex', 0], ['aria-valuemin', 0], ['aria-valuemax', l.length - 1], ['aria-valuenow', i], ['aria-valuetext', t ? a + ' Uhr, ' + b : '']].forEach(function (x) { merk(zugE, x[0], mehr ? x[1] : null); });
  }

  // ── Durch den Tag ziehen ── Finger auf die Tageslinie: Die große Uhrzeit läuft mit, das Licht zieht wie die Sonne, und man sieht, wo noch Luft ist.
  // In der Nähe eines Termins rastet das Licht auf seinem Punkt ein. So zeigt die Uhrzeit immer genau die Stelle, an der das Licht steht.
  // Loslassen auf einem Termin wählt ihn aus, auf freier Zeit genügt danach ein Tipp zum Eintragen. Mit der Tastatur blättern die Pfeiltasten.
  var zug = null, frei = null, freiUhr = 0;
  function dauerText(ms) { return abstand(ms).slice(3); }
  function dazu(t, l, um) {   // Läuft um diese Zeit noch etwas, sagt AP es gleich dazu
    var n = l.filter(function (x) { return x.t.id !== t.t.id && !x.ganz && x.start <= um && x.ende > um && !apNurErinnern(x.t); }); return n.length ? ', gleichzeitig ' + (n.length === 1 ? n[0].titel : n.length + ' andere') : '';
  }
  function schau(d, min, nah, genau) {
    var l = zug.l, jetzt = new Date(), hier = null, t = null, naechst = null, ab = zug.tag, ganz = !zug.morgen && TAG.heutige.filter(function (x) { return x.ganz; })[0];
    l.forEach(function (x) { if (x.ende <= d && x.ende > ab) ab = x.ende; var w = Math.abs(genau - x.start); if (w <= Math.max(nah, 6e5) && (!hier || w < Math.abs(genau - hier.start))) hier = x; if (x.start <= d && x.ende > d) t = x; if (!naechst && x.start > d) naechst = x; }); t = hier || t;   // hier: das Licht liegt auf seinem Punkt. Sonst: Um diese Uhrzeit läuft er noch
    if ((t && t.t.id) !== zug.id || hier !== zug.hier) { if (t && hier !== zug.hier && !zug.vor) haptik(); zug.id = t && t.t.id; zug.hier = hier; zug.linie(zug.id); }
    zug.t = t; zug.d = d; var c = zug.morgen ? 'Morgen' : t && t.start <= jetzt && t.ende > jetzt ? 'Läuft gerade' : Math.abs(d - jetzt) < 45e4 ? 'Jetzt' : (t ? t.ende <= jetzt : d < jetzt) ? 'Vorhin' : 'Heute';
    if (hier) bild(uhrzeit(t.start), t.titel, c, bisText(t.start, t.ende) + dazu(t, l, t.start));
    else if (t) bild(uhrzeit(d), t.titel, c, (t.ende <= jetzt ? 'Ging bis ' : 'Geht bis ') + uhrzeit(t.ende) + dazu(t, l, d));
    else if (c === 'Vorhin') bild(uhrzeit(d), 'War frei', c, 'Das ist schon vorbei');
    else bild(uhrzeit(d), naechst ? 'Frei bis ' + uhrzeit(naechst.start) : 'Frei', c, naechst ? dauerText(naechst.start - d) + ', dann ' + naechst.titel : l.length ? 'Danach steht nichts mehr an' : ganz ? 'Ganztägig: ' + ganz.titel : (zug.morgen ? 'Morgen' : 'Heute') + ' steht nichts an');
    if (t) linie.spanne(t.start, t.ende, t.farbe); else linie.spanne(ab, naechst ? naechst.start : plusTage(zug.tag, 1), null, true);
    sonne(hier ? t.start : d); return hier && hier.t.id;
  }
  function freiWeg() { if (!frei) return; clearTimeout(freiUhr); frei = null; vorn.classList.remove('frei'); zieher.heim(); schreibe(); }
  var zieher = linie.ziehbar(zugE, {
    darf: function () { return TAG.da && !tor(); },
    anfang: function (d, vor) {
      var l = reihe(), t = l[stelle(l)], morgen = !!t && t.start >= TAG.tag1; clearTimeout(freiUhr); if (frei) morgen = frei.morgen; frei = null; haupt.style.minHeight = haupt.offsetHeight + 'px'; vorn.classList.remove('frei', 'vorbei'); vorn.classList.add('zieht');
      zug = { vor: vor, morgen: morgen, tag: morgen ? TAG.tag1 : TAG.tag0, id: 0, hier: null, linie: function (id) { linie.zeige({ tag: morgen ? TAG.tag1 : TAG.tag0, termine: punkte(zug.l).concat(morgen ? [] : geplant_()), aktiv: id, jetzt: morgen ? null : new Date() }); }, l: (morgen ? TAG.morgige : TAG.heutige).filter(function (x) { return !x.ganz && (x.start >= (morgen ? TAG.tag1 : TAG.tag0) || x.ende > TAG.tag0); }).sort(frueher) };   // auch was gestern Abend begonnen hat und noch läuft
      if (!vor) { haptik(); zeigUhr = clearTimeout(zeigUhr); vorn.classList.remove('zeigt'); merk(haupt, 'aria-label', null); }   // beim Ziehen gilt, was gerade dasteht
    },
    bei: schau,
    ende: function (d) {
      var z = zug; zug = null; vorn.classList.remove('zieht'); haupt.style.minHeight = ''; if (!d) { schreibe(); return false; } apKennt('linie', apKennt('linie') + 1);
      if (z.t && !reihe().some(function (x) { return x.t.id === z.t.t.id; })) { schreibe(); return false; }
      if (z.t) { wahl = z.t.t.id; schreibe(); clearTimeout(zurueckUhr); zurueckUhr = setTimeout(function () { wahl = null; schreibe(); }, 25000); return false; }
      if (z.d < new Date() || !window.apNeuerTermin) { schreibe(); return false; }
      frei = { d: z.d, morgen: z.morgen }; haupt.disabled = false; vorn.classList.add('frei'); setze(wann, 'Antippen und hier eintragen'); freiUhr = setTimeout(freiWeg, 7000); return true;
    }
  });
  // ── Entdecken ── Wer die Tageslinie noch nie angefasst hat, sieht das Licht einmal von selbst zum nächsten Termin wandern. Nur wenn gerade niemand etwas tut,
  // höchstens einmal am Tag und dreimal insgesamt. Nach dem ersten eigenen Ziehen nie wieder. Jede Berührung bricht es ab
  var zeigUhr = 0;
  function zeigen(noch) {   // kommt jemand auf der Startseite an, beginnt das Warten
    clearTimeout(zeigUhr); if (apKennt('linie') || apKennt('gezeigt') > (probe ? 0 : 2) || apKennt('gezeigtAm') === tagNr()) return;
    zeigUhr = setTimeout(function () {
      if (gestartet !== 2 || ansicht !== 'heute' || zug || frei || wahl !== null || scroller.scrollTop > 4) return;
      if (los || !TAG.naechster || document.hidden || document.querySelector('.blatt.an, #toast.an')) { if (noch !== 0) zeigen((noch || 6) - 1); return; }   // gleich vielleicht: der erste Termin entsteht gerade, eine Meldung steht noch da
      var jetzt = new Date(), l = (TAG.naechster.start >= TAG.tag1 ? TAG.morgige : TAG.heutige).filter(function (t) { return !t.ganz && t.start > jetzt; }).sort(frueher), ziel = l[Math.min(2, l.length - 1)] || TAG.naechster;
      apKennt('gezeigt', apKennt('gezeigt') + 1); apKennt('gezeigtAm', tagNr()); vorn.classList.add('zeigt'); if (apBew.ruhig() || !zieher.vormachen(ziel.start, zeigAus)) zeigAus();
    }, 2200);
  }
  function zeigAus() { clearTimeout(zeigUhr); zeigUhr = setTimeout(function () { vorn.classList.remove('zeigt'); behalten(); }, 4200); }   // der Satz bleibt noch einen Moment lesbar
  function tagNr() { return Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); }
  ['pointerdown', 'keydown', 'wheel'].forEach(function (a) { document.addEventListener(a, function (e) { if (!vorn.classList.contains('zeigt')) clearTimeout(zeigUhr); else if (zug && zug.vor) zieher.vorbei(); }, { passive: true, capture: true }); });
  function kopf(a, b) {
    if (ansicht === 'kal') { var g = gewaehlterTag || TAG.tag0, l = gleicherTag(g, TAG.tag0) && TAG.da ? TAG.heutige : kalenderTag(g); a = tagName(g); b = !bekannt(g) ? laedt() : !l.length ? 'Nichts eingetragen' : l.length > 1 ? l.length + ' Termine' : (l[0].ganz ? '' : uhrzeit(l[0].start) + ' ') + l[0].titel; kalBild(g, l); }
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
  haupt.onclick = function () { if (frei) { var d = frei.d; haptik(); apNeuerTermin(d, { start: d }); setTimeout(freiWeg, 500); return; } var l = reihe(), t = l[stelle(l)]; if (t) { haptik(); oeffneTermin(t.t); } else if (ruhig) { haptik(); oeffneTermin(ruhig.t); } };
  haupt.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (blaettere(e.key === 'ArrowRight' ? 1 : -1)) e.preventDefault(); } });
  zugE.addEventListener('keydown', function (e) { var r = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (r) { blaettere(r); e.preventDefault(); } });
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
    if (feStand === bild) { l.forEach(function (x) { da[x.id] = x; }); [].forEach.call(feListe.children, function (z) { var x = da[z.dataset.id]; if (x) { z.classList.toggle('erledigt', !!x.erledigt); z.firstChild.setAttribute('aria-checked', !!x.erledigt); } }); return; }   // nur der Haken ändert sich, die Zeile bleibt liegen
    feStand = bild; feListe.textContent = '';
    l.forEach(function (x) {
      var z = neu('div', 'gk-zeile' + (x.erledigt ? ' erledigt' : '')), h = neu('button', 'haken'); z.dataset.id = x.id; h.type = 'button'; if (bilder) { h.classList.add('fassung'); h.appendChild(apSymbole.bild(x.text)); } h.appendChild(ico('haken')); h.setAttribute('role', 'checkbox'); h.setAttribute('aria-label', x.text); h.setAttribute('aria-checked', !!x.erledigt);
      h.onclick = function () { haptik(true); listeAktion({ aktion: 'liste_ab', name: feName, id: x.id }); }; var tx = neu('span', 'txt'); tx.appendChild(neu('span', null, x.text)); tx.onclick = function () { h.click(); }; z.append(h, tx); feListe.appendChild(z);
    });
    if (!l.length) feListe.appendChild(neu('div', 'gk-zeile gk-leer', 'Noch nichts drauf'));
  }
  feForm.onsubmit = function (e) { e.preventDefault(); var t = feFeld.value.trim(), f = document.querySelector('form[data-liste="' + feName + '"]'); if (!t) return; f.querySelector('input').value = t; f.requestSubmit(); feFeld.value = ''; };   // derselbe Weg wie in der Liste, „Milch, Eier und Brot“ wird getrennt
  feAlle.onclick = function () { blattZu(); zeigeAnsicht(feName); };

  // ── Tagesblick im Terminformular ── der gewählte Tag als Linie, der neue Termin liegt schon darin. Nur wenn AP den Tag kennt, nie geraten
  // o = { ziehen(start, fertig), darf(), sofort }: Der Termin lässt sich auf der Linie verschieben, fertig heißt losgelassen, null heißt: doch nicht
  // Eine reine Erinnerung („in 20 Minuten Wäsche“) belegt keine Zeit. Sie überschneidet sich mit nichts und nichts mit ihr
  window.apNurErinnern = function (t) { return !!t && !t.ganz && !!t.vorher && t.vorher.length === 1 && !t.vorher[0] && (!t.ende || new Date(t.ende) - new Date(t.start) <= 18e5); };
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
    return { e: e, zeige: function (start, ende, ohne, name, nurErinnern) {
      stand = { start: start, ende: ende };
      var tag = start && !isNaN(start) ? tagAnfang(start) : null, istHeute = tag && gleicherTag(tag, TAG.tag0) && TAG.da;
      if (!tag || !bekannt(tag)) { e.hidden = true; return; }
      var da = (istHeute ? TAG.heutige : kalenderTag(tag)).filter(function (t) { return !t.ganz && t.t.id !== ohne && !(+t.start === +start && (t.t.vorlaeufig || t.titel === name)); }), stoss = nurErinnern ? null : da.filter(function (t) { return t.start < ende && t.ende > start && !apNurErinnern(t.t) && !/geburtstag|jahrestag|hochzeitstag/i.test(t.titel); })[0]; e.hidden = false;
      l.zeige({ tag: tag, termine: punkte(da).concat({ id: 'neu', start: start, ende: ende, farbe: katFarbe({ titel: name }) }), aktiv: 'neu', neu: 'neu', jetzt: istHeute ? new Date() : null }); e.classList.toggle('stoss', !!stoss);
      setze(satz, stoss ? 'Überschneidet sich mit „' + stoss.titel + '“, ' + uhrzeit(stoss.start) + ' bis ' + uhrzeit(stoss.ende) : nurErinnern ? '' : da.length ? 'Passt, der Zeitraum ist frei' : 'An dem Tag steht sonst nichts an');
    } };
  };

  // ── Kacheln, nächste Tage, Terminliste ──
  // Die Vorschau zeigt ganze Namen statt abgeschnittener: beim Einkauf die ersten Bilder und so viele Produkte, wie in zwei Zeilen passen,
  // bei den To-dos das oberste vollständig und, wenn Platz bleibt, das nächste. Mengen und Preise stehen erst in der Liste.
  var EINHEIT = '(?:€|euro|kg|g|gramm|kilo|mg|l|liter|ml|cl|st|stk|stück|pck|pack|packung(?:en)?|dosen?|flaschen?|bund|glas|gläser|becher|tüten?|kasten|kisten?|x)', HINTEN = new RegExp('\\s+\\d+(?:[.,]\\d+)?\\s*' + EINHEIT + '?\\.?$', 'i'), VORNE = new RegExp('^\\d+(?:[.,]\\d+)?\\s*(?:' + EINHEIT + '\\.?)?\\s+(?=\\S)', 'i');
  function nurName(t) { var s = String(t).replace(HINTEN, '').replace(VORNE, '').trim(); return /\p{L}{2}/u.test(s) ? s : String(t); }
  var stift = document.createElement('canvas').getContext('2d'), platz = 0;   // gerechnet statt gemessen: kostet kein Layout
  function umbruch(text) {
    var n = 1, x = 0, luecke = stift.measureText(' ').width; text.split(/\s+/).forEach(function (w) { var l = stift.measureText(w).width; if (x && x + luecke + l > platz) { n++; x = 0; } n += Math.ceil(l / platz) - 1; x += (x ? luecke : 0) + l % platz; }); return n;
  }
  function vorschau(name, l) {   // → Zeilen, jede für sich höchstens so breit wie die Kachel. Eine einzelne darf auf zwei umbrechen
    if (name === 'todo') return platz && l[1] && umbruch(l[0].text) === 1 ? [l[0].text, l[1].text] : [l[0].text];
    var n = l.map(function (x) { return nurName(x.text); }), aus = '', k = Math.min(n.length, 6);
    for (; k > 0; k--) { aus = k === n.length ? n.join(', ').replace(/, ([^,]*)$/, ' und $1') : n.slice(0, k).join(', ') + ' und ' + (n.length - k) + (n.length - k === 1 ? ' weiteres' : ' weitere'); if (!platz || k === 1 || umbruch(aus) <= 2) break; }
    return [aus];
  }
  if (window.ResizeObserver) new ResizeObserver(function (e) { var b = Math.floor(e[0].contentRect.width); if (!b || b === platz) return; platz = b; var c = getComputedStyle(kKauf.t); stift.font = c.fontWeight + ' ' + c.fontSize + ' ' + c.fontFamily; kacheln_(); }).observe(kKauf.t);
  document.fonts && document.fonts.ready.then(function () { if (platz) kacheln_(); });
  // Niedrige Schirme: Zahl und Wort stehen in einer Zeile. Ring und Bilder nur, wenn sie daneben noch Luft haben (auch bei großer Schrift)
  var flach = matchMedia('(max-height: 640px) and (max-width: 859px)'); if (flach.addEventListener) flach.addEventListener('change', function () { kacheln_(); });
  function passt(ziffern) { var w = platz || 137; return flach.matches ? klemme(Math.floor((w - 15 * ziffern - 102) / 17) + 1, 0, 2) : klemme(Math.floor((w - 48 - 26 * ziffern) / 25) + 1, 0, 3); }
  function kacheln_() {
    [[kTun, 'todo'], [kKauf, 'einkauf']].forEach(function (p) {
      var k = p[0], da = !!LISTEN[p[1]], alle = LISTEN[p[1]] || [], l = (da ? listenFolge(p[1]) : []).filter(function (x) { return !x.erledigt; }), sagt = !da ? [laedt()] : l.length ? vorschau(p[1], l) : [alle.length ? 'Alles erledigt' : 'Noch nichts drauf'];
      k.b.classList.toggle('laedt', !da); k.b.classList.toggle('eng', flach.matches && !!platz && platz < 91 + 15 * String(l.length).length); apBew.zahl(k.z, da ? String(l.length) : '–');
      if (k.sagt !== sagt.join('\n')) { k.sagt = sagt.join('\n'); k.t.classList.toggle('zwei', sagt.length > 1); k.t.textContent = ''; sagt.forEach(function (x) { k.t.appendChild(neu('span', null, x)); }); }
      k.t.classList.toggle('trennt', !!platz && sagt.join(' ').split(/\s+/).some(function (w) { return stift.measureText(w).width > platz; }));   // nur wenn ein Wort breiter ist als die Kachel
      k.b.setAttribute('aria-label', (p[1] === 'todo' ? 'To-dos' : 'Einkauf') + ', ' + (da ? l.length + ' offen' + (l.length ? ': ' + l.slice(0, 3).map(function (x) { return x.text; }).join(', ') : '') : laedt()));
      if (p[1] === 'todo') { k.b.style.setProperty('--anteil', alle.length ? (1 - l.length / alle.length).toFixed(3) : 0); return; }
      var b = window.apSymbole ? l.slice(0, passt(String(l.length).length)).map(function (x) { return x.text; }) : [];   // so viele, wie neben die Zahl passen
      if (k.zeigt === b.join('\n')) return; k.zeigt = b.join('\n');
      k.bild.textContent = ''; b.forEach(function (x) { var f = neu('span', 'fassung klein'); f.appendChild(apSymbole.bild(x)); k.bild.appendChild(f); });
    });
  }
  var altZahlen = window.zahlen; window.zahlen = zahlen = function () { var r = altZahlen.apply(this, arguments); kacheln_(); if (los) bald(); else if (gestartet) behalten(); if (!fe.hidden && fe.classList.contains('an')) fensterFuellen(); return r; };
  function wocheZeichnen() {
    var tage = [], spur = '';
    for (var i = 0; i < 7; i++) {
      var d = plusTage(TAG.tag0, i), da = bekannt(d), l = i === 0 && TAG.da ? TAG.heutige : kalenderTag(d);
      tage.push({ d: d, l: l, da: da }); spur += tagSchluessel(d) + da + l.length + ':' + l.map(function (t) { return t.farbe; }).join(',') + '|';   // die Anzahl gehört dazu: Ein Termin ohne Farbe sähe sonst aus wie keiner
    }
    if (woche.dataset.bild === spur) return; woche.dataset.bild = spur; woche.textContent = '';
    tage.forEach(function (t, n) {
      var b = neu('button', n ? '' : 'heute'), p = neu('span', 'wl-punkte'); b.type = 'button';
      t.l.slice(0, 3).forEach(function (x) { var i = neu('i'); if (x.farbe) i.style.setProperty('--kat', x.farbe); p.appendChild(i); });
      b.append(neu('span', null, TAGE[t.d.getDay()]), neu('b', null, String(t.d.getDate())), p);
      b.setAttribute('aria-label', tagName(t.d) + (t.da ? ', ' + (t.l.length ? t.l.length + (t.l.length === 1 ? ' Termin' : ' Termine') : 'nichts eingetragen') : ''));
      b.onclick = function () { haptik(); zumTag(t.d); }; woche.appendChild(b);
    });
  }
  var offen = false;
  function kartenOrdnen() {   // der Termin aus der großen Uhrzeit steht nicht noch einmal in der Liste
    var ganz = !reihe().length && TAG.heutige.filter(function (x) { return x.ganz; })[0], id = TAG.naechster ? TAG.naechster.t.id : ganz ? ganz.t.id : null, k = [].slice.call($('heuteKarten').querySelectorAll('.hkarte:not(.leer)')), rest = 0;
    k.forEach(function (e) { var h = !!id && e.dataset.id === String(id); e.classList.toggle('haupt', h); if (!h) rest++; });
    var alt = k.filter(function (e) { return e.classList.contains('vorbei'); }), da = $('heuteKarten').querySelector('.schon');   // ab zwei vergangenen Terminen
    if (alt.length < 2) { if (da) da.remove(); }
    else {
      if (!da) { da = neu('button', 'schon'); da.type = 'button'; da.append(neu('span'), ico('rechts')); da.onclick = function () { haptik(); offen = !offen; da.setAttribute('aria-expanded', offen); }; $('heuteKarten').insertBefore(da, $('heuteKarten').firstChild); }
      da.setAttribute('aria-expanded', offen); setze(da.firstChild, alt.length + ' schon vorbei');
    }
    var nur = !rest && (k.length > 0 || TAG.da && !$('heuteKarten').querySelector('.fehlt')); heute.classList.toggle('nurhaupt', nur); if (nur) setze($('heuteTitel'), 'Nächste 7 Tage');   // dann folgt gleich die Woche, und die Überschrift passt dazu
  }
  function tor() { return document.body.classList.contains('ohne-code'); }
  function zeichne() { if (tor()) return; einlesen(); suche(); anfang(); kartenOrdnen(); schreibe(); wocheZeichnen(); kacheln_(); behalten(); }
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
  var kurzDa = null;
  function kopfStand() {
    var r = rollend(), y = r ? r.scrollTop : 0, p = ansicht === 'heute' || breit() && ansicht === 'chat' ? klemme((.55 - schrumpfe(r, y)) / .35, 0, 1) : 1; licht.rolle(ansicht === 'chat' ? 0 : y);
    kurz.style.opacity = p; kurz.style.transform = 'translate3d(0,' + (10 * (1 - p)).toFixed(1) + 'px,0)'; $('gruss').style.opacity = datum.style.opacity = p === 1 ? 0 : klemme(1 - (y - 36) / 44, 0, 1);
    if (p > .5 !== kurzDa) { kurzDa = p > .5; kurz.setAttribute('aria-hidden', !kurzDa); $('gruss').setAttribute('aria-hidden', kurzDa); datum.setAttribute('aria-hidden', kurzDa); }   // vorgelesen wird, was zu sehen ist
  }
  document.addEventListener('scroll', function (e) { var b = e.target; if (b.classList && b.classList.contains('blatt')) b.classList.toggle('gerollt', b.scrollTop > 6); }, { passive: true, capture: true });
  document.querySelector('main').addEventListener('scroll', function (e) { if (e.target === rollend()) kopfStand(); else if (e.target.id === 'tagFenster') lichtKal(); }, { passive: true, capture: true });   // rollen die Stunden, zieht das Licht mit der Jetzt-Linie mit

  // ── Schreibfeld ── Am Handy steht es auch auf der Startseite, an derselben Stelle wie im Chat. Antippen führt in den Chat, das Feld bleibt dabei stehen.
  // Der Fokus kommt aus dem Tipp selbst, darum öffnet auch das iPhone gleich die Tastatur
  var feld = $('f'), geteilt = matchMedia('(max-width: 1099px) and (min-height: 501px), (max-width: 1099px) and (orientation: portrait)');   // dieselbe Bedingung wie im CSS (glas-app.css, Querformat)
  function insGespraech() { if (ansicht === 'heute' && !breit() && geteilt.matches && !tor()) zeigeAnsicht('chat'); }
  var getippt = 0; document.addEventListener('pointerdown', function () { getippt = Date.now(); }, { passive: true, capture: true });
  feld.addEventListener('focusin', function () { if (Date.now() - getippt < 1200) insGespraech(); }); feld.addEventListener('input', insGespraech);   // mit der Tabulatortaste kommt man vorbei, erst Schreiben führt hinein
  [feld, $('funktionen')].forEach(function (e) { e.addEventListener('click', insGespraech, true); });
  window.apSchreib = function (text) {   // einen Anfang oder ein Beispiel ins Feld legen, abschicken tut man selbst
    zeigeAnsicht('chat'); var t = $('t'); t.value = text; t.dispatchEvent(new Event('input', { bubbles: true })); t.focus({ preventScroll: true }); try { t.setSelectionRange(text.length, text.length); } catch (e) {}
  };

  // ── Ansicht wechseln ──
  var PLAETZE = ['heute', 'kal', 'liste', 'chat'], letzteListe = 'einkauf', rollStand = { heute: 0, chat: null }, altZeige = window.zeigeAnsicht, leiste, blende;
  function einblenden(war) {
    var s = document.querySelector('.ansicht.an .scroll'); if (!s || war === ansicht) return; var r = PLAETZE.indexOf(ansicht) > PLAETZE.indexOf(war) ? 1 : -1;
    apGlas.auftritt([].filter.call(s.children, function (e) { return e.offsetParent && !e.hidden && !e.classList.contains('geht-ab'); }).slice(0, 6), r);
  }
  window.zeigeAnsicht = zeigeAnsicht = function (v) {   // das Alte geht in die eine Richtung hinaus, während das Neue aus der anderen kommt
    var ich = this, jetzt = v === 'heute' || v === 'chat' || v === 'kal' ? v : 'liste', da = document.querySelector('.ansicht.an'), beide = da === $('v-chat') && (v === 'heute' || v === 'chat'), hin = PLAETZE.indexOf(jetzt) - PLAETZE.indexOf(ansicht), r;
    if (gestartet !== 2 || v === aktiv && jetzt === ansicht || beide && (breit() || !hin)) return wechsle.call(ich, v);
    apGlas.abgang(beide ? [].slice.call(scroller.children).concat(geteilt.matches ? [] : [$('f'), $('tipps')]) : [da], function () { r = wechsle.call(ich, v); }, { translate: (hin < 0 || !hin && v === 'einkauf' ? 34 : -34) + 'px 0' }); return r;
  };
  function wechsle(v) {
    var war = ansicht, r; if (war === 'heute' || war === 'chat') rollStand[war] = scroller.scrollTop;
    r = altZeige.call(this, v === 'heute' ? 'chat' : v); if (blick.style.animation && !blick.classList.contains('an')) blick.style.animation = '';   // war nur für den Start aus (index.html)
    ansicht = v === 'heute' || v === 'chat' || v === 'kal' ? v : 'liste'; if (ansicht === 'liste') letzteListe = v;
    if (ansicht === 'heute' || ansicht === 'chat') blick.dataset.teil = ansicht; nav.dataset.an = document.body.dataset.ansicht = ansicht; document.querySelector('main').setAttribute('aria-label', { heute: 'Heute', kal: 'Kalender', chat: 'Chat', einkauf: 'Einkaufsliste', todo: 'To\u2011dos' }[v] || 'Liste'); wahl = null; freiWeg(); gewaehlterTag = v === 'kal' ? kalTag() : null;
    nav.querySelectorAll('button[data-v]').forEach(function (b) { var an = b.dataset.v === (ansicht === 'liste' ? 'einkauf' : ansicht); b.classList.toggle('an', an); if (an) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (ansicht === 'chat') { if (chatKnopf.classList.contains('neu')) rollStand.chat = null; chatKnopf.classList.remove('neu'); chatKnopf.removeAttribute('aria-label'); if (war !== 'chat' && apGespraech.auf()) rollStand.chat = null; }
    if ((ansicht === 'heute' || ansicht === 'chat') && war !== ansicht && !breit()) { if (ansicht === 'chat' && rollStand.chat === null) apGespraech.buehne(false); else scroller.scrollTop = rollStand[ansicht]; }   // jede Seite behält ihre Stelle, der Chat beginnt auf seiner Bühne
    if (breit() && v === 'heute' && war === 'chat') scroller.scrollTo({ top: 0, behavior: apBew.ruhig() ? 'auto' : 'smooth' });
    var k = kurz.parentNode; k.classList.add('blendet'); clearTimeout(blende); blende = setTimeout(function () { blende = 0; k.classList.remove('blendet'); schreibe(); }, 220);   // die Begrüßung geht in die Kopfzeile über
    if (leiste) leiste.zu(PLAETZE.indexOf(ansicht)); lichtKal(); einblenden(war); schreibe(); kopfStand(); bald(); if (ansicht === 'heute') zeigen(); else { clearTimeout(zeigUhr); if (zug && zug.vor) zieher.vorbei(); vorn.classList.remove('zeigt'); } return r;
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
    apGlas.auftritt(l, 0, 26, .55); zeigen(); blick.classList.add('aufgang'); setTimeout(function () { blick.classList.remove('aufgang'); }, 1100);
  };
  // ── Zurück ── Im Browser und auf Android geht die Zurück-Geste einen Schritt zurück (Unterseite, Fenster, Startseite), statt AP zu verlassen.
  // Vom Home-Bildschirm des iPhones gestartet gibt es sie nicht. Dort bleibt der Verlauf leer, sonst finge der linke Rand Finger ab, die das Licht ziehen wollen
  if (navigator.standalone !== true) (function () {
    var da = tief(history.state), apfel = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    function tief(s) { return s && s.ap || 0; }
    function unterseite() { return offenesBlatt && offenesBlatt.querySelector('.einst-zurueck:not([hidden])'); }
    function offen() { return gestartet !== 2 || tor() ? 0 : (ansicht === 'heute' || breit() && ansicht === 'chat' ? 0 : 1) + (offenesBlatt ? 1 : 0) + (unterseite() ? 1 : 0); }
    function merken() { try { for (var n = offen(); da < n;) history.pushState({ ap: ++da }, ''); } catch (e) {} }   // je offener Ebene ein Eintrag, nie mehr als drei. Was anders geschlossen wurde, bleibt liegen und wird wieder benutzt
    function schritt() { var u = unterseite(); if (u) u.click(); else if (offenesBlatt) blattZu(); else zeigeAnsicht('heute'); }
    function schritte() { for (var i = 0; i < 3 && offen() > da; i++) schritt(); }
    ['click', 'pointerup'].forEach(function (a) { document.addEventListener(a, function () { setTimeout(merken, 60); }, { passive: true, capture: true }); });
    addEventListener('popstate', function (e) {
      var n = tief(e.state), vor = n >= da; da = n; if (vor || gestartet !== 2 || tor()) return;
      if (offen() <= da) { history.back(); return; }   // hier ist nichts mehr zu schließen: gleich weiter
      if ('hasUAVisualTransition' in e ? e.hasUAVisualTransition : apfel) apBew.ohne(schritte); else schritte();   // beim Wischen hat der Browser den Wechsel schon gezeigt
    });
  })();

  // ── Wörter unter den Symbolen ── für alle, die neu sind, und immer bei großer Schrift. Nach zehnmal Tippen kennt man die vier Plätze, dann gehen sie leise weg
  function worte() { nav.classList.toggle('worte', wurzel.dataset.groesse === 'gross' || !!apKennt('neu') && apKennt('leiste') < 10); }
  worte(); new MutationObserver(worte).observe(wurzel, { attributes: true, attributeFilter: ['data-groesse'] });
  if (apKennt('neu') && apKennt('leiste') < 10) nav.addEventListener('click', function lernt() {
    apKennt('leiste', apKennt('leiste') + 1); if (apKennt('leiste') < 10) return; nav.removeEventListener('click', lernt);
    if (wurzel.dataset.groesse !== 'gross') { nav.classList.add('gelernt'); setTimeout(function () { nav.classList.remove('gelernt'); worte(); }, 700); }
  });

  blick.dataset.teil = 'heute'; nav.dataset.an = document.body.dataset.ansicht = 'heute'; zeichne(); if (window.ResizeObserver) requestAnimationFrame(kopfStand); else messen();
  if (aktiv !== 'chat') zeigeAnsicht(aktiv);   // schon während des Ladens woanders hingetippt
  if (window.apAuf) apAuf();   // alles da: gleich zeigen. Schulkarte und Gespräch folgen, während ihr Teil der Seite noch dunkel ist
})();
