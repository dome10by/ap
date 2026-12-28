// AP – Extras: kleine Zusatzfunktionen, die nur in der App laufen (kein Update am Google-Teil nötig).
// Liegt bewusst in einer eigenen Datei und hängt sich an die vorhandenen Funktionen aus index.html,
// damit sich das hier nicht mit Änderungen in index.html beißt.
//
//  2. Einkauf: „Oft gekauft“ – Vorschläge zum Antippen (lernt aus deinen Einträgen)
//  3. Liste teilen (WhatsApp, Nachrichten …) – Einkauf und To-dos
//  4. Gelöscht? „Rückgängig“ für Listeneinträge
//  5. Termin teilen (aus dem Termin-Blatt)
//  6. Funken, wenn alle To-dos erledigt sind
//  7. Tastaturkürzel am PC (/, 1–4, Strg/⌘+K, Esc, ↑ für letzte Nachricht)
//  8. Direkt-Start: ?v=einkauf | todo | kal | chat und ?neu=1 (für Homescreen-Kurzbefehle)
// 10. Wetter-Karte in der Heute-Leiste (braucht den neuen Google-Teil + Stadt aus der Einrichtung)
//  9. „Deine Woche“: Überblick über die nächsten 7 Tage (Knopf „Überblick ›“ oder Datum im Kopf antippen)
(function () {
  'use strict';
  if (typeof api !== 'function' || typeof zeichneListe !== 'function') return;   // index.html zu alt → nichts tun

  var bewegungAus = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function lies(k, s) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : s; } catch (e) { return s; } }
  function schreib(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function vibrier() { try { if (typeof haptik === 'function') haptik(); } catch (e) {} }
  function offen(l) { return (l || []).filter(function (x) { return !x.erledigt; }); }
  var SVG = {
    teilen: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
    uhr: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'
  };


  // ── Rückgängig-Leiste ── Bleibt sieben Sekunden, und länger, solange jemand darauf zeigt oder mit der Tastatur darin steht. Nach unten wischen räumt sie weg
  var rueck = document.createElement('div'); rueck.id = 'rueck'; rueck.setAttribute('role', 'status');
  var rueckText = document.createElement('span'), rueckKnopf = document.createElement('button');
  rueckKnopf.type = 'button'; rueckKnopf.textContent = 'Rückgängig';
  rueck.appendChild(rueckText); rueck.appendChild(rueckKnopf);
  document.body.appendChild(rueck);
  window.apRueck = rueckZeigen;   // auch für das Verschieben in der 7-Tage-Ansicht
  var rueckOrt = window.apBew ? new apBew.Wert([[rueck, function (y) { return { translate: '0 ' + y.toFixed(1) + 'px' }; }]], 0, .3) : null, rueckZug = null;
  function rueckWeg() { clearTimeout(rueckZeigen.z); rueck.classList.remove('an'); }
  function rueckLauf() { clearTimeout(rueckZeigen.z); if (rueck.classList.contains('an')) rueckZeigen.z = setTimeout(rueckWeg, 7000); }
  function rueckZeigen(text, rueckgaengig) {
    var m = String(text).match(/^(„.*“) (.+)$/), war = rueck.classList.contains('an'); rueckText.textContent = m ? '' : text;   // wird es eng, kürzt sich der Name. Was passiert ist, bleibt lesbar
    if (m) { var name = document.createElement('i'), was = document.createElement('b'); name.textContent = m[1]; was.textContent = m[2]; rueckText.append(name, ' ', was); }
    rueckKnopf.onclick = function () { rueckWeg(); rueckgaengig(); };
    if (rueckOrt) { rueckOrt.setze(0); if (war) apBew.spiel(rueck, [{ scale: .96 }, { scale: 1 }], 220); }
    rueck.classList.add('an'); var t = $('toast'); if (t) t.classList.remove('an'); rueckLauf();
  }
  rueck.addEventListener('pointerenter', function () { clearTimeout(rueckZeigen.z); }); rueck.addEventListener('pointerleave', function () { if (!rueckZug) rueckLauf(); }); rueck.addEventListener('focusin', function () { clearTimeout(rueckZeigen.z); }); rueck.addEventListener('focusout', rueckLauf);
  if (rueckOrt) {
    rueck.addEventListener('pointerdown', function (e) { if (e.isPrimary && e.button < 1) { rueckZug = { y: e.clientY, id: e.pointerId, an: false, t: new apBew.Tempo() }; rueckZug.t.merke(e.timeStamp, e.clientY); } });
    rueck.addEventListener('pointermove', function (e) {
      var z = rueckZug; if (!z || e.pointerId !== z.id) return; var y = e.clientY - z.y; z.t.merke(e.timeStamp, e.clientY); if (!z.an) { if (Math.abs(y) < 5) return; z.an = true; z.y += y > 0 ? 5 : -5; y = e.clientY - z.y; try { rueck.setPointerCapture(z.id); } catch (_) {} }
      rueckOrt.setze(y > 0 ? y : apBew.gummi(y, 0, 14));
    });
    var rueckLos = function (e) {
      var z = rueckZug; if (!z || e.pointerId !== z.id) return; rueckZug = null; if (!z.an) return; var y = e.clientY - z.y, v = z.t.lies(e.timeStamp);
      if (e.type === 'pointerup' && apBew.wohin(y, v, 34, 8) > 0) { rueckWeg(); rueckOrt.zu(90, { tempo: Math.max(v, 200) }); } else rueckOrt.zu(0, { tempo: v });   // die Uhr läuft weiter, sobald Finger oder Zeiger die Leiste verlassen
    };
    rueck.addEventListener('pointerup', rueckLos); rueck.addEventListener('pointercancel', rueckLos);
  }
  // Solange unten eine Meldung steht, treten die Vorschläge dahinter zurück, sonst scheinen ihre Wörter durch
  function vorschlaegeRuhen() { var l = $('oftLeiste'), t = $('toast'); if (l) l.classList.toggle('ruht', rueck.classList.contains('an') || !!t && t.classList.contains('an')); }
  if (window.MutationObserver) { var meldungsWache = new MutationObserver(vorschlaegeRuhen); [rueck, $('toast')].forEach(function (x) { if (x) meldungsWache.observe(x, { attributes: true, attributeFilter: ['class'] }); }); }
  // Die normale „… gelöscht“-Meldung übernimmt jetzt die Rückgängig-Leiste
  var altToast = toast;
  window.toast = toast = function (t) {
    if (/“ gelöscht$/.test(String(t)) && rueck.classList.contains('an')) return;
    rueck.classList.remove('an');
    return altToast.apply(this, arguments);
  };

  // Löschen und Wegräumen sind sofort umkehrbar, auch ohne Netz. Was noch wartet, wird gar nicht erst gesendet, sonst kommt es mit Haken und Wiederholung zurück
  var altAktion = listeAktion;
  window.listeAktion = listeAktion = function (d) {
    var l = LISTEN[d.name] || [], weg = d.aktion === 'liste_weg' ? l.filter(function (x) { return x.id === d.id; }) : d.aktion === 'liste_aufraeumen' ? l.filter(function (x) { return x.erledigt && !x.wieder; }) : [];
    var still = d.still; delete d.still; altAktion(d); if (d.aktion === 'liste_weg' && d.name === 'einkauf') weg.forEach(function (x) { if (!x.erledigt) oftVergessen(x.text); });
    if (weg.length && !still) rueckZeigen(weg.length > 1 ? weg.length + ' Einträge weggeräumt' : '„' + weg[0].text + '“ ' + (d.aktion === 'liste_weg' ? 'gelöscht' : 'weggeräumt'), function () { zurueckholen(d, weg); });
  };
  function zurueckholen(d, weg) {
    vibrier(); var i = SCHLANGE.indexOf(d);
    if (i >= 0 && !schlangeLaeuft) { SCHLANGE.splice(i, 1); schlangeSpeichern(); neuBerechnen(d.name); return; }
    weg.forEach(function (x) {
      var neu = { aktion: 'liste_neu', name: d.name, text: x.text, genau: true }; altAktion(neu);
      if (x.erledigt) altAktion({ aktion: 'liste_ab', name: d.name, id: neu.tmp });
      if (x.wieder) einreihen({ aktion: 'liste_wieder', name: d.name, id: neu.tmp, wieder: x.wieder });
      if (window.apPlan) apPlan.mitnehmen(d.name, x, neu.tmp);   // Dauer und Frist kommen mit zurück
    });
  }

  // ── Zentrale Stelle: alle Antworten vom Google-Teil mitlesen ──
  var altApi = api;
  // Server-Stand einer Liste (ohne die sofort angezeigten, noch unterwegs befindlichen Änderungen)
  function serverListe(name) { return (typeof BASIS !== 'undefined' && BASIS && BASIS[name]) || LISTEN[name] || []; }
  window.api = api = function (d) {
    var vorher = null, aktion = d && d.aktion;
    if (aktion === 'liste_ab') vorher = offen(serverListe(d.name)).length;
    return altApi.apply(this, arguments).then(function (r) {
      try {
        if (r && r.typ === 'liste2' && r.name === 'einkauf') oftLernen(r.eintraege);
        if (aktion === 'liste_ab' && d.name === 'todo' && vorher > 0 && r && r.eintraege && !offen(r.eintraege).length) {
          if (!document.querySelector('#l-todo .fertigfeld') || !$('l-todo').offsetParent) setTimeout(function () { window.apKonfetti(); toast('Alle To-dos erledigt. Stark!'); }, 250);   // in der Liste selbst steht der Abschluss schon da
        }
      } catch (e) {}
      return r;
    });
  };

  // ── 2. Einkauf: „Oft gekauft“ ──
  // Merkt sich lokal, wie oft du etwas auf die Liste gesetzt hast (egal ob per App, Chat oder Siri).
  // Gespeichertes gehört zu genau einem AP-Konto: bei anderem Konto neu anfangen
  function konto() { try { return typeof kontoKennung === 'function' ? kontoKennung() : ''; } catch (e) { return ''; } }
  var OFT_KONTO = lies('ap_oft_konto', '');
  var OFT = OFT_KONTO === konto() ? lies('ap_oft', {}) : {}, GESEHEN = OFT_KONTO === konto() ? lies('ap_oft_ids', []) : [];
  function oftKontoPruefen() { if (OFT_KONTO !== konto()) { OFT = {}; GESEHEN = []; OFT_KONTO = konto(); schreib('ap_oft_konto', OFT_KONTO); schreib('ap_oft', OFT); schreib('ap_oft_ids', GESEHEN); } }
  function schluessel(t) { return String(t).trim().toLowerCase(); }
  function oftLernen(eintraege) {
    oftKontoPruefen();
    var neu = false, schon = {};
    GESEHEN.forEach(function (id) { schon[id] = 1; });
    (eintraege || []).forEach(function (x) {
      if (!x.id || /^neu-/.test(x.id) || schon[x.id]) return;   // neu-… = noch unterwegs
      GESEHEN.push(x.id); schon[x.id] = 1; neu = true;
      var k = schluessel(x.text); if (!k || k.length > 40) return;
      var o = OFT[k] || { t: x.text, n: 0, z: 0 };
      o.n++; o.z = Math.max(o.z, x.zeit || Date.now()); o.t = x.text;
      OFT[k] = o;
    });
    if (!neu) return;
    GESEHEN = GESEHEN.slice(-Math.max(400, (eintraege || []).length));   // nie weniger als die Liste selbst, sonst zählt sie bei jedem Zeichnen neu
    var namen = Object.keys(OFT);
    if (namen.length > 120) {   // nur die wichtigsten behalten
      namen.sort(function (a, b) { return OFT[a].n - OFT[b].n || OFT[a].z - OFT[b].z; }).slice(0, namen.length - 120).forEach(function (k) { delete OFT[k]; });
    }
    schreib('ap_oft', OFT); schreib('ap_oft_ids', GESEHEN);
  }
  function oftVergessen(t) { var k = schluessel(t); if (!OFT[k] || OFT[k].aus) return; if (--OFT[k].n < 1) delete OFT[k]; schreib('ap_oft', OFT); oftZeichnen(); }   // ungekauft gelöscht war ein Versehen, kein Lieblingskauf
  var WAR_OFFEN = {};   // stand heute offen auf der Liste: was du eben abgehakt hast, schlägt AP nicht gleich wieder vor
  function oftZeichnen() {
    oftKontoPruefen();
    var ansicht = $('v-einkauf'); if (!ansicht) return;
    var form = ansicht.querySelector('form[data-liste]');
    var leiste = $('oftLeiste');
    if (!leiste) { leiste = el('div', 'oft'); leiste.id = 'oftLeiste'; leiste.setAttribute('role', 'group'); ansicht.insertBefore(leiste, form); vorschlaegeRuhen(); }
    var drauf = {}; (LISTEN.einkauf || []).forEach(function (x) { var k = schluessel(x.text); if (!x.erledigt) drauf[k] = WAR_OFFEN[k] = 1; else if (WAR_OFFEN[k]) drauf[k] = 1; });
    var vorschlaege = Object.keys(OFT).filter(function (k) { return !drauf[k] && !OFT[k].aus; })
      .sort(function (a, b) { return OFT[b].n - OFT[a].n || OFT[b].z - OFT[a].z; }).slice(0, 12), gelernt = vorschlaege.length;
    if (Object.keys(OFT).length < 4) ['Milch', 'Brot', 'Eier', 'Äpfel', 'Butter', 'Nudeln', 'Kaffee', 'Klopapier'].forEach(function (t) { var k = schluessel(t); if (!OFT[k] && !drauf[k]) vorschlaege.push(t); });   // noch nichts gelernt
    leiste.setAttribute('aria-label', gelernt ? 'Oft gekauft' : 'Vorschläge');
    // Dieselben Knöpfe bleiben stehen und rücken nur auf, statt alle neu zu erscheinen
    var alt = leiste.apKnoepfe || {}, folge = vorschlaege.map(function (k) { var b = alt[k]; return b && b.apText === (OFT[k] ? OFT[k].t : k) ? b : oftKnopf(k); });
    leiste.apKnoepfe = {}; vorschlaege.forEach(function (k, i) { leiste.apKnoepfe[k] = folge[i]; folge[i].disabled = false; });
    if (folge.length === leiste.children.length && folge.every(function (b, i) { return b === leiste.children[i]; })) { leiste.hidden = !folge.length; return; }
    var sichtbar = ansicht.classList.contains('an') && !leiste.hidden && leiste.offsetWidth && !apBew.ruhig(), z = sichtbar ? apBew.lupe(leiste) : 1; if (sichtbar) [].forEach.call(leiste.children, function (b) { b.apOrt = b.getBoundingClientRect().left; });
    folge.forEach(function (b, i) { if (leiste.children[i] !== b) leiste.insertBefore(b, leiste.children[i] || null); }); while (leiste.children.length > folge.length) leiste.lastChild.remove();
    leiste.hidden = !folge.length;
    if (sichtbar) folge.forEach(function (b) {
      var d = b.apOrt == null ? null : (b.apOrt - b.getBoundingClientRect().left) / z; b.apOrt = null;
      if (d === null) apBew.spiel(b, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], 200); else if (Math.abs(d) > 1) apBew.spiel(b, [{ transform: 'translateX(' + d.toFixed(1) + 'px)' }, { transform: 'none' }], 320);
    });
  }
  function oftKnopf(k) {
    var b = el('button'), text = b.apText = OFT[k] ? OFT[k].t : k; b.type = 'button'; b.textContent = text;   // nur das Wort. Bilder tragen die Sachen, die wirklich auf der Liste stehen
    b.title = 'Antippen: hinzufügen · Gedrückt halten: Vorschlag ausblenden';
    var halten = null, gehalten = false;
    b.addEventListener('pointerdown', function () { gehalten = false; halten = setTimeout(function () { gehalten = true; ausblenden(k); }, 650); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { b.addEventListener(n, function () { clearTimeout(halten); }); });
    b.addEventListener('contextmenu', function (ev) { ev.preventDefault(); if (!gehalten) { gehalten = true; ausblenden(k); } });
    b.onclick = function () {
      if (gehalten) return;
      vibrier(); b.disabled = true;
      var gleich = text.trim().toLowerCase(), da = (LISTEN.einkauf || []).filter(function (x) { return x.erledigt && x.text.trim().toLowerCase() === gleich; })[0], z = da && ZEILEN.einkauf && ZEILEN.einkauf[da.id];
      if (z) {   // liegt noch unter „Erledigt“: kommt von dort zurück, statt doppelt dazustehen
        z.e.apHaken = true; if (OFT[k]) { OFT[k].n++; OFT[k].z = Date.now(); schreib('ap_oft', OFT); }
        listeAktion({ aktion: 'liste_ab', name: 'einkauf', id: z.e.apNr }); zeigeNeue({ name: 'einkauf', tmp: da.id }); return;
      }
      var d = { aktion: 'liste_neu', name: 'einkauf', text: text, genau: true }, r = b.getBoundingClientRect(), g = 14; listeAktion(d); zeigeNeue(d, [{ nr: 0, r: { left: r.left + r.width / 2 - g / 2, top: r.top + r.height / 2 - g / 2, width: g, height: g } }]);   // ihr Bild wächst aus dem angetippten Wort
    };
    return b;
  }
  function ausblenden(k) {
    if (!OFT[k]) return;
    vibrier();
    OFT[k].aus = true; schreib('ap_oft', OFT); oftZeichnen();
    rueckZeigen('„' + OFT[k].t + '“ wird nicht mehr vorgeschlagen', function () { delete OFT[k].aus; schreib('ap_oft', OFT); oftZeichnen(); });
  }

  // ── 3. Liste teilen ──
  function teilen(titel, text) {
    if (navigator.share) return navigator.share({ title: titel, text: text }).catch(function () {});
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { toast('Kopiert – jetzt einfach einfügen.'); }, function () { toast('Teilen geht hier leider nicht.'); });
    }
    toast('Teilen geht hier leider nicht.');
  }
  function listeTeilen(name) {
    var l = offen(LISTEN[name]);
    if (!l.length) { toast(name === 'einkauf' ? 'Die Einkaufsliste ist leer.' : 'Keine offenen To-dos.'); return; }
    var titel = name === 'einkauf' ? 'Einkaufsliste' : 'To-dos';
    teilen(titel, titel + ':\n' + l.map(function (x) { return '• ' + x.text; }).join('\n'));
  }
  ['einkauf', 'todo'].forEach(function (name) {
    var platz = document.querySelector('#v-' + name + ' .rechtsknoepfe'); if (!platz) return;
    var b = el('button', 'teilen'); b.type = 'button'; b.appendChild(ico('teilen'));
    b.setAttribute('aria-label', (name === 'einkauf' ? 'Einkaufsliste' : 'To-dos') + ' teilen');
    b.onclick = function () { listeTeilen(name); };
    platz.appendChild(b);
  });

  var altZeichneListe = zeichneListe;
  window.zeichneListe = zeichneListe = function (name) {
    var r = altZeichneListe.apply(this, arguments);
    if (name === 'einkauf' && ZEILEN.einkauf) { oftLernen(LISTEN.einkauf); oftZeichnen(); }   // beim Start wartet die Liste, bis AP steht
    return r;
  };

  // ── 5. Termin teilen ──
  function terminText(t) {
    var s = new Date(t.start);
    var wann = t.ganz ? tagName(s) + ' (ganztägig)' : TAGE_LANG[s.getDay()] + ', ' + s.getDate() + '. ' + MONATE[s.getMonth()] + ' ' + s.getFullYear() + ' um ' + hhmm(s) + ' Uhr';
    return t.titel + '\n' + wann;
  }
  if (typeof oeffneTermin === 'function') {
    var altOeffne = oeffneTermin;
    window.oeffneTermin = oeffneTermin = function (t) {
      var r = altOeffne.apply(this, arguments);
      try {
        var b = $('blattTermin'), speichern = b && b.querySelector('.knopf');
        if (speichern && t && t.start) {
          var k = el('button', 'knopf leise teilenknopf'); k.type = 'button';
          k.innerHTML = SVG.teilen; k.appendChild(document.createTextNode('Termin teilen'));
          k.onclick = function () { teilen(t.titel, terminText(t)); };
          speichern.parentNode.insertBefore(k, speichern.nextSibling);
        }
      } catch (e) {}
      return r;
    };
  }

  // ── 9. Deine Woche ── Sieben Tageslinien nebeneinander, oben morgens, unten nachts.
  // Was im Gerät liegt, steht sofort da. Der Server ergänzt nur, was sich geändert hat, und die Geburtstage der nächsten Wochen.

  // Passt zur Kalender-Ansicht mit Monat / 7 Tage / Tag, falls vorhanden – sonst Monat mit gewähltem Tag
  function kalenderAm(d, modus) {
    gewaehlt = d; monat = new Date(d.getFullYear(), d.getMonth(), 1);
    if (typeof kalUmschalten === 'function') {
      try { if (typeof tagDatum !== 'undefined') tagDatum = d; if (typeof wochenVersatz !== 'undefined') wochenVersatz = Math.floor(Math.round((tagAnfang(d) - tagAnfang(new Date())) / 86400000) / 7) * 7; } catch (e) {}   // 7-Tage-Ansicht rechnet in 0, 7, 14 …
      kalUmschalten(modus); zeigeAnsicht('kal');
    } else zeigeAnsicht('kal');
  }
  function wochenbild(tage, frisch) {
    var box = el('div', 'balken' + (frisch ? ' frisch' : '')), von = 7, bis = 22, jetzt = new Date();
    function stunden(t, d) { return [(new Date(t.start) - d) / 36e5, (new Date(t.ende || t.start) - d) / 36e5].map(function (x) { return Math.max(0, Math.min(24, x)); }); }
    tage.forEach(function (t) { t.liste.forEach(function (x) { if (x.ganz) return; var h = stunden(x, t.d); von = Math.min(von, Math.floor(h[0])); bis = Math.max(bis, Math.ceil(h[1])); }); });
    function hoch(h) { return (Math.max(0, Math.min(1, (h - von) / (bis - von))) * 100).toFixed(2) + '%'; }
    [12, 18].forEach(function (h) { var m = el('i', 'wo-marke', h); m.style.setProperty('--h', parseFloat(hoch(h)) / 100); m.setAttribute('aria-hidden', 'true'); box.appendChild(m); });
    tage.forEach(function (t, i) {
      var k = el('button', i ? '' : 'heute'), l = el('span', 'wo-linie'), n = t.liste.length; k.type = 'button'; k.style.setProperty('--i', i); k.setAttribute('aria-label', tagName(t.d) + ': ' + (n ? n + (n === 1 ? ' Termin' : ' Termine') : 'nichts eingetragen'));
      t.liste.forEach(function (x) {
        if (x.ganz) { l.classList.add('ganz'); return; } var h = stunden(x, t.d), e = el('i', !i && new Date(x.ende || x.start) < jetzt ? 'vorbei' : ''), f = katFarbe(x), o = hoch(h[0]), neben = [].filter.call(l.children, function (y) { return y.style.top === o; }).length; e.style.top = o; if (f) e.style.setProperty('--kat', f); if (neben) e.style.translate = (neben % 2 ? 7 : -7) + 'px 0'; l.appendChild(e);
      });
      if (!i) { var p = el('i', 'l-punkt'); p.style.top = hoch((jetzt - t.d) / 36e5); l.appendChild(p); }
      k.appendChild(l); k.appendChild(el('small', null, i ? TAGE[t.d.getDay()] : 'Heute')); k.appendChild(el('b', null, t.d.getDate())); k.onclick = function () { blattZu(); kalenderAm(t.d, 'tag'); }; box.appendChild(k);
    });
    return box;
  }
  function wochensatz(tage) {
    function wann(t) { var n = Math.round((t.d - tage[0].d) / 864e5); return n === 0 ? 'heute' : n === 1 ? 'morgen' : TAGE_LANG[t.d.getDay()]; } function gross(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
    var frei = tage.filter(function (t) { return !t.liste.length; }), max = Math.max.apply(null, tage.map(function (t) { return t.liste.length; })), voll = tage.filter(function (t) { return t.liste.length === max; }), s = [];
    if (frei.length === 7) return 'In den nächsten sieben Tagen ist nichts eingetragen.';
    if (max > 1 && voll.length === 1) s.push(gross(wann(voll[0])) + ' ist am meisten los.');
    s.push(!frei.length ? 'Jeden Tag steht etwas an.' : frei.length === 1 ? 'Nur ' + wann(frei[0]) + ' ist nichts eingetragen.' : frei.length === 2 ? gross(wann(frei[0])) + ' und ' + wann(frei[1]) + ' ist nichts eingetragen.' : 'An ' + frei.length + ' Tagen ist nichts eingetragen, zuerst ' + (/^(heute|morgen)$/.test(wann(frei[0])) ? '' : 'am ') + wann(frei[0]) + '.');
    return s.join(' ');
  }
  function wocheZeigen() {
    var b = $('blattWoche'), h = tagAnfang(new Date()), gezeigt = '';
    if (!b) { b = el('div', 'blatt woche'); b.id = 'blattWoche'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-labelledby', 'wocheTitel'); document.body.appendChild(b); }
    b.textContent = ''; var kopf = el('div', 'blattkopf'), titel = el('h2', null, 'Deine Woche'), inhalt = el('div'); titel.id = 'wocheTitel'; kopf.appendChild(el('div', 'griff')); kopf.appendChild(titel); b.appendChild(kopf); b.appendChild(inhalt);
    function siebenTage(holen) { var l = []; for (var i = 0; i < 7; i++) { var d = plusTage(h, i), t = holen(d); if (!t) return null; l.push({ d: d, liste: t }); } return l; }
    function geburtstage(l) { return l.filter(function (t) { return /🎂|geburtstag/i.test(t.titel) && new Date(t.ende) > new Date(); }).sort(function (x, y) { return new Date(x.start) - new Date(y.start); }).filter(function (t, i, a) { return !i || a[i - 1].id !== t.id; }).slice(0, 3); }

    function male(tage, geb, frisch) {
      var neu = JSON.stringify([tage, geb]); if (neu === gezeigt) return; gezeigt = neu; inhalt.textContent = ''; fertigGeladen(inhalt);
      var alle = [], schon = {}; tage.forEach(function (t) { t.liste.forEach(function (x) { var k = x.id + '|' + x.start; if (!schon[k]) { schon[k] = 1; alle.push(x); } }); });
      var mitZeit = alle.filter(function (t) { return !t.ganz; }), frei = tage.filter(function (t) { return !t.liste.some(function (x) { return !x.ganz; }); }).length;
      var std = Math.round(mitZeit.reduce(function (a, t) { return a + (new Date(t.ende) - new Date(t.start)); }, 0) / 360000) / 10;
      inhalt.appendChild(el('p', 'wo-satz', wochensatz(tage))); inhalt.appendChild(wochenbild(tage, frisch));
      var z = el('div', 'zahlen');
      [[alle.length, '', alle.length === 1 ? 'Termin' : 'Termine'], [frei, '', 'ohne Termin'], [String(std).replace('.', ','), ' Std', 'verplant']].forEach(function (x) { var k = el('div'), n = el('b', null, x[0]); if (x[1]) n.appendChild(el('small', null, x[1])); k.appendChild(n); k.appendChild(el('span', null, x[2])); z.appendChild(k); });
      inhalt.appendChild(z);

      var ww = wetterHeute();
      if (ww) {
        var w3 = el('div', 'wetter3');
        ww.rest.slice(0, 3).forEach(function (t, i) {
          var c = el('div'), g = el('b', null, t.max + '°'); c.appendChild(window.apSymbole ? apSymbole.wetter(t.icon) : el('span', 'sy', t.icon)); g.appendChild(el('small', null, ' / ' + t.min + '°')); c.appendChild(g);
          c.appendChild(el('span', null, i === 0 ? 'Heute' : i === 1 ? 'Morgen' : TAGE_LANG[new Date(t.datum + 'T12:00').getDay()])); if (t.regen >= 30) c.appendChild(el('span', 'regen', t.regen + ' % Regen')); w3.appendChild(c);
        });
        inhalt.appendChild(w3); var tipp = String(ww.heute.tipp || '').replace(/\s*(?:[\u{1F300}-\u{1FAFF}\u2600-\u27BF]\uFE0F?)+\s*$/u, ''); if (tipp) inhalt.appendChild(el('p', 'sz-lage', tipp + (WETTER.ort ? ' (' + WETTER.ort + ')' : '')));
      }

      var zeilen = el('div', 'zeilen');
      function zeile(links, rechts, klick, bild) {
        var d = el(klick ? 'button' : 'div', 'wo-zeile'); if (klick) d.type = 'button'; if (bild) d.appendChild(bild); d.appendChild(el('span', null, links)); d.appendChild(el('span', 'wert', rechts)); if (klick) { d.appendChild(ico('rechts')); d.onclick = function () { blattZu(); klick(); }; } zeilen.appendChild(d);
      }
      var wocheVorbei = Date.now() - 7 * 86400000, abgehakt = 0; Object.keys(LISTEN).forEach(function (n) { (LISTEN[n] || []).forEach(function (x) { if (x.erledigtAm && x.erledigtAm > wocheVorbei) abgehakt++; }); });
      geb.forEach(function (t) {
        var s = new Date(t.start), n = Math.round((tagAnfang(s) - h) / 86400000), wer = String(t.titel).replace(/^🎂\s*/, '').replace(/\s*hat Geburtstag$/i, '').replace(/^Geburtstag\s+(?:von\s+)?/i, '');
        zeile(wer + ' hat Geburtstag', n <= 0 ? 'Heute' : n === 1 ? 'Morgen' : 'in ' + n + ' Tagen', function () { kalenderAm(tagAnfang(s), 'tag'); }, window.apSymbole ? apSymbole.bild('Geschenk') : null);
      });
      zeile('Offene To-dos', String(offen(LISTEN.todo).length), function () { zeigeAnsicht('todo'); }); zeile('Auf der Einkaufsliste', String(offen(LISTEN.einkauf).length), function () { zeigeAnsicht('einkauf'); });
      if (abgehakt) zeile('In den letzten 7 Tagen abgehakt', String(abgehakt)); inhalt.appendChild(zeilen);
      var zumKal = el('button', 'knopf leise', 'Im Kalender ansehen'); zumKal.type = 'button'; zumKal.onclick = function () { blattZu(); kalenderAm(h, 'woche'); }; inhalt.appendChild(zumKal);
    }

    var hier = siebenTage(function (d) { return ausGeraet(d); }), bekannt = []; Object.keys(MONATS_CACHE).forEach(function (n) { bekannt = bekannt.concat(MONATS_CACHE[n]); });
    if (hier) male(hier, geburtstage(bekannt), true); else platzhalter(inhalt, 'termin', 4);
    blattAuf(b);
    // 45 Tage holen (eine Anfrage): 7 davon für die Woche, alle für die nächsten Geburtstage
    api({ aktion: 'termine', von: h.toISOString(), bis: plusTage(h, 45).toISOString() }).then(function (r) {
      var l = (r && r.termine) || []; male(siebenTage(function (d) { return l.filter(function (t) { return amTag(t, d); }); }), geburtstage(l), !hier);
    }).catch(function () { if (!hier) { inhalt.textContent = ''; fertigGeladen(inhalt); inhalt.appendChild(el('div', 'leerhinweis', FEHLER)); } });
  }
  (function () {
    var kalKnopf = $('zumKalender'); if (!kalKnopf) return;
    var w = el('button', null, 'Überblick ›'); w.type = 'button'; w.id = 'zurWoche'; w.style.marginRight = '16px';
    w.onclick = wocheZeigen;
    var paar = el('span'); kalKnopf.parentNode.insertBefore(paar, kalKnopf);
    paar.appendChild(w); paar.appendChild(kalKnopf);
  })();

  // ── 10. Wetter: Karte vorne in der Heute-Leiste + 3 Tage im Überblick (Google-Teil holt es bei Open-Meteo, 0 €) ──
  var WETTER = lies('ap_wetter', null);
  function wetterKonto() {
    if (!WETTER || WETTER.konto === konto()) return;
    WETTER = null;
    // Ein veralteter Tab darf den Cache des neuen Kontos nicht löschen.
    var gespeichert = lies('ap_wetter', null);
    if (gespeichert && gespeichert.konto !== konto() && lies('ap_c_konto', null) === konto()) {
      try { localStorage.removeItem('ap_wetter'); } catch (e) {}
    }
  }
  wetterKonto();
  function wetterHolen() {
    wetterKonto();
    var alt = WETTER && Date.now() - WETTER.zeit, frisch = WETTER && (WETTER.leer ? alt < 6 * 3600000 : alt < 30 * 60000);
    if (frisch || !K) return;
    var anfrageKonto = konto();
    api({ aktion: 'wetter' }).then(function (r) {
      // Seit dem Abruf kann auch ein anderer Tab das Konto gewechselt oder abgemeldet haben.
      if (!K || konto() !== anfrageKonto || lies('ap_c_konto', null) !== anfrageKonto) return;
      WETTER = r && r.typ === 'wetter' && r.tage && r.tage.length ? { zeit: Date.now(), ort: r.ort, tage: r.tage } : { zeit: Date.now(), leer: true };
      WETTER.konto = anfrageKonto;
      schreib('ap_wetter', WETTER);
      wetterKarte();
    }).catch(function () {});
  }
  function wetterHeute() {
    wetterKonto();
    if (!WETTER || WETTER.leer || !WETTER.tage) return null;
    var h = new Date(), key = h.getFullYear() + '-' + zz(h.getMonth() + 1) + '-' + zz(h.getDate());
    var i = WETTER.tage.map(function (t) { return t.datum; }).indexOf(key);
    return i < 0 ? null : { heute: WETTER.tage[i], rest: WETTER.tage.slice(i) };
  }
  function wetterKarte() {
    var box = $('heuteKarten'); if (!box) return;
    var alt = box.querySelector('.wetterkarte'); if (alt) alt.remove();
    var w = wetterHeute(); if (!w) return;
    var t = w.heute, k = el('button', 'hkarte wetterkarte'); k.type = 'button';
    k.setAttribute('aria-label', 'Wetter: ' + t.text + ', ' + t.min + ' bis ' + t.max + ' Grad');
    var wi = el('div', 'wi'); wi.appendChild(window.apSymbole ? apSymbole.wetter(t.icon) : el('span', null, t.icon)); k.appendChild(wi);
    var wt = el('div', 'wt', t.max + '°'); wt.appendChild(el('small', null, ' / ' + t.min + '°')); k.appendChild(wt);
    k.appendChild(el('div', 'wx', t.regen >= 30 ? t.text + ' · ' + t.regen + ' %' : t.text));
    k.title = t.tipp || '';
    k.onclick = wocheZeigen;
    var amAnfang = box.scrollLeft < 8;
    box.insertBefore(k, box.firstChild);
    if (amAnfang) { box.scrollLeft = 0; requestAnimationFrame(function () { box.scrollLeft = 0; }); }   // Einrasten würde sonst beim alten ersten Termin bleiben
  }
  if (typeof zeichneHeute === 'function') {
    var altZeichneHeuteW = zeichneHeute;
    window.zeichneHeute = zeichneHeute = function () { var r = altZeichneHeuteW.apply(this, arguments); wetterKarte(); return r; };
  }
  wetterKarte();
  setTimeout(wetterHolen, 1500);   // nach dem Start, damit die wichtigen Abfragen zuerst laufen
  document.addEventListener('visibilitychange', function () { if (!document.hidden) wetterHolen(); });

  // ── 6. Geschafft ── (auch für ziele.js) Funken aus der Mitte, falls es keinen genaueren Ort gibt
  window.apKonfetti = function (x, y) { lichtfunken(x == null ? innerWidth / 2 : x, y == null ? innerHeight * .36 : y); };
  window.apRueckgaengig = function (text, fn) { rueckZeigen(text, fn); };

  // ── 7. Tastaturkürzel (PC) ──
  var ANSICHTEN = ['chat', 'kal', 'einkauf', 'todo'];
  var nav = document.querySelector('nav');
  if (nav) {
    var hilfe = el('div', 'tastenhilfe');
    hilfe.innerHTML = '<div><kbd>/</kbd>Schreiben</div><div><kbd>T</kbd>Neuer Termin</div><div><kbd>1</kbd>–<kbd>4</kbd> Ansicht wechseln</div><div><kbd>' + (/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Strg+') + 'K</kbd>Suchen</div><div><kbd>↑</kbd>Letzte Nachricht</div>';
    hilfe.hidden = true; nav.appendChild(hilfe);   // zieht in die Einstellungen um (einstellungen.js)
  }
  document.addEventListener('keydown', function (ev) {
    if (document.body.classList.contains('ohne-code')) return;
    var ziel = ev.target, tippt = ziel && (ziel.tagName === 'INPUT' || ziel.tagName === 'TEXTAREA' || ziel.isContentEditable);
    if ((ev.metaKey || ev.ctrlKey) && (ev.key === 'k' || ev.key === 'K')) {
      ev.preventDefault(); if (typeof blattZu === 'function') blattZu(); $('sucheKnopf').click(); return;
    }
    if (ev.key === 'Escape') { if (typeof blattZu === 'function' && offenesBlatt) { ev.preventDefault(); blattZu(); } else if (tippt) ziel.blur(); return; }
    if (tippt) {
      if (ziel.id === 't' && ev.key === 'ArrowUp' && !ziel.value) {   // letzte eigene Nachricht wieder holen
        for (var i = VERLAUF.length - 1; i >= 0; i--) if (VERLAUF[i].wer === 'ich' && VERLAUF[i].text) {
          ev.preventDefault(); ziel.value = VERLAUF[i].text;
          setTimeout(function () { try { ziel.setSelectionRange(ziel.value.length, ziel.value.length); } catch (e) {} }, 0);
          break;
        }
      }
      return;
    }
    if (ev.metaKey || ev.ctrlKey || ev.altKey || offenesBlatt) return;
    if (ev.key >= '1' && ev.key <= '4') { ev.preventDefault(); zeigeAnsicht(ANSICHTEN[+ev.key - 1]); return; }
    if (ev.key === '/' || ev.key === 'n') {
      ev.preventDefault();
      if (aktiv === 'einkauf' || aktiv === 'todo') { var i2 = document.querySelector('#v-' + aktiv + ' form input'); if (i2) { i2.focus(); return; } }
      zeigeAnsicht('chat'); $('t').focus();
    }
  });

  // ── 8. Direkt-Start über die Adresse (?v=einkauf, ?neu=1) ──
  // ?tu=jetzt | kopf | woche | tag stellt eine Frage, die nichts einträgt. ?text=… legt Text nur ins Feld: Abschicken bleibt bei dir, sonst könnte jeder Link etwas eintragen
  var FRAGEN = { jetzt: 'Was schaffe ich jetzt noch?', kopf: 'Kopf leeren', woche: 'Plane meine Woche', tag: 'Was ist heute wichtig?' };
  function start(q) {
    var v = (q.match(/[?&]v=(chat|kal|einkauf|todo)\b/) || [])[1], neu = /[?&]neu=1\b/.test(q), tu = FRAGEN[(q.match(/[?&]tu=([a-z]+)\b/) || [])[1]], text = '';
    try { text = (new URLSearchParams(q).get('text') || '').trim().slice(0, 500); } catch (e) {}
    if (!v && !neu && !tu && !text) return;
    if (location.search) try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) {}
    if (!K) return;
    if (tu) { zeigeAnsicht('chat'); if (document.readyState === 'complete') senden(tu); else window.addEventListener('load', function () { senden(tu); }); return; }
    if (text) { zeigeAnsicht('chat'); $('t').value = text; $('t').dispatchEvent(new Event('input', { bubbles: true })); setTimeout(function () { $('t').focus(); }, 300); return; }
    if (v) zeigeAnsicht(v);
    if (neu) {
      var f = v === 'einkauf' || v === 'todo' ? document.querySelector('#v-' + v + ' form input') : $('t');
      if (!v) zeigeAnsicht('chat');
      setTimeout(function () { f && f.focus(); }, 300);
    }
  }
  if (location.search) start(location.search);
  if (window.launchQueue) launchQueue.setConsumer(function (p) { var u = p && p.targetURL && new URL(p.targetURL); if (u && u.search && document.readyState === 'complete') start(u.search); });   // AP war schon offen: Das Gerät lädt dann nicht neu, sondern reicht nur die Adresse herein

  if (ZEILEN.einkauf) { oftLernen(LISTEN.einkauf); oftZeichnen(); }
})();
