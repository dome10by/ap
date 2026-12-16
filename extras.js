// AP – Extras: kleine Zusatzfunktionen, die nur in der App laufen (kein Update am Google-Teil nötig).
// Liegt bewusst in einer eigenen Datei und hängt sich an die vorhandenen Funktionen aus index.html,
// damit sich das hier nicht mit Änderungen in index.html beißt.
//
//  1. Nächster Termin im Kopf: „Zahnarzt in 25 Min“ / „Läuft: Training · noch 20 Min“
//  2. Einkauf: „Oft gekauft“ – Vorschläge zum Antippen (lernt aus deinen Einträgen)
//  3. Liste teilen (WhatsApp, Nachrichten …) – Einkauf und To-dos
//  4. Gelöscht? „Rückgängig“ für Listeneinträge
//  5. Termin teilen (aus dem Termin-Blatt)
//  6. Konfetti, wenn alle To-dos erledigt sind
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

  // ── Stil ──
  var css = document.createElement('style');
  css.textContent = [
    '.unter { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.unter .naechst { color: #fff; font-weight: 600; }',
    '.unter .naechst svg { vertical-align: -1px; margin-right: 3px; }',
    '.unter .naechst.bald { color: #fac254; }',
    '.listenkopf .rechtsknoepfe { display: flex; gap: 14px; align-items: center; }',
    '.listenkopf .teilen { display: inline-flex; align-items: center; gap: 4px; }',
    '.oft { flex: none; display: flex; gap: 8px; overflow-x: auto; padding: 6px 14px 2px; scrollbar-width: none; align-items: center; }',
    '.oft::-webkit-scrollbar { display: none; }',
    '.oft .oftTitel { flex: none; font-size: 12px; font-weight: 700; letter-spacing: .5px; text-transform: uppercase; color: var(--leise); margin-right: 2px; }',
    '.oft button { flex: none; border: 1px dashed var(--linie); background: var(--karte); border-radius: 16px; padding: 6px 12px; font-size: 14px; box-shadow: var(--schatten); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }',
    '.oft button:active { transform: scale(.95); }',
    '.oft button .plus { color: var(--akzent); font-weight: 700; margin-right: 3px; }',
    '#rueck { position: fixed; left: 50%; bottom: calc(90px + env(safe-area-inset-bottom)); transform: translate(-50%, 20px); display: flex; align-items: center; gap: 14px;',
    '         background: #0d1636; color: #fff; padding: 8px 8px 8px 16px; border-radius: 14px; font-size: 15px; opacity: 0; pointer-events: none; transition: .25s; z-index: 21;',
    '         box-shadow: 0 8px 24px rgba(0,0,0,.35); max-width: 92%; }',
    '#rueck.an { opacity: 1; transform: translate(-50%, 0); pointer-events: auto; }',
    '#rueck span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '#rueck button { flex: none; border: 0; background: rgba(255,255,255,.12); color: #fac254; font-weight: 700; border-radius: 10px; padding: 7px 11px; font-size: 14px; }',
    '.knopf.teilenknopf { display: flex; align-items: center; justify-content: center; gap: 8px; }',
    '.konfetti { position: fixed; top: -12px; width: 9px; height: 14px; border-radius: 2px; z-index: 30; pointer-events: none; animation: konfetti 1.6s cubic-bezier(.25,.6,.4,1) forwards; }',
    '@keyframes konfetti { to { transform: translate(var(--dx), 105vh) rotate(var(--rot)); opacity: .9; } }',
    '.tastenhilfe { display: none; }',
    '@media (min-width: 860px) and (hover: hover) { .tastenhilfe { display: block; padding: 14px 12px 0; margin-top: auto; font-size: 12px; line-height: 1.7; color: var(--leise); }',
    '  .tastenhilfe kbd { font: 600 11px -apple-system, system-ui, sans-serif; border: 1px solid var(--linie); border-bottom-width: 2px; border-radius: 5px; padding: 0 5px; margin-right: 4px; } }'
  ].join('\n');
  document.head.appendChild(css);

  // ── Rückgängig-Leiste ──
  var rueck = document.createElement('div'); rueck.id = 'rueck'; rueck.setAttribute('role', 'status');
  var rueckText = document.createElement('span'), rueckKnopf = document.createElement('button');
  rueckKnopf.textContent = 'Rückgängig';
  rueck.appendChild(rueckText); rueck.appendChild(rueckKnopf);
  document.body.appendChild(rueck);
  window.apRueck = rueckZeigen;   // auch für das Verschieben in der 7-Tage-Ansicht
  function rueckZeigen(text, rueckgaengig) {
    rueckText.textContent = text;
    rueckKnopf.onclick = function () { rueck.classList.remove('an'); rueckgaengig(); };
    rueck.classList.add('an');
    var t = $('toast'); if (t) t.classList.remove('an');
    clearTimeout(rueckZeigen.z); rueckZeigen.z = setTimeout(function () { rueck.classList.remove('an'); }, 5000);
  }
  // Die normale „… gelöscht“-Meldung übernimmt jetzt die Rückgängig-Leiste
  var altToast = toast;
  window.toast = toast = function (t) {
    if (/“ gelöscht$/.test(String(t)) && rueck.classList.contains('an')) return;
    rueck.classList.remove('an');
    return altToast.apply(this, arguments);
  };

  // ── Zentrale Stelle: alle Antworten vom Google-Teil mitlesen ──
  var heuteDaten = null;                 // letzte Terminliste, die „jetzt“ abdeckt
  var altApi = api;
  // Server-Stand einer Liste (ohne die sofort angezeigten, noch unterwegs befindlichen Änderungen)
  function serverListe(name) { return (typeof BASIS !== 'undefined' && BASIS && BASIS[name]) || LISTEN[name] || []; }
  window.api = api = function (d) {
    var vorher = null, aktion = d && d.aktion;
    if (aktion === 'liste_weg') vorher = serverListe(d.name).filter(function (x) { return x.id === d.id; })[0] || null;
    if (aktion === 'liste_ab') vorher = offen(serverListe(d.name)).length;
    return altApi.apply(this, arguments).then(function (r) {
      try {
        if ((aktion === 'termine' || aktion === 'start') && r && r.termine) {
          var von = new Date(d.von), bis = new Date(d.bis), jetzt = Date.now();
          if (von <= jetzt && bis - jetzt >= 20 * 3600000) { heuteDaten = r.termine; naechsterTermin(); }
        }
        if (r && r.typ === 'liste2' && r.name === 'einkauf') oftLernen(r.eintraege);
        if (aktion === 'liste_weg' && vorher && !vorher.erledigt && !/,|\sund\s/i.test(vorher.text)) {
          var name = d.name, text = vorher.text;
          rueckZeigen('„' + text + '“ gelöscht', function () {
            if (typeof listeAktion === 'function') listeAktion({ aktion: 'liste_neu', name: name, text: text });
          });
        }
        if (aktion === 'liste_ab' && d.name === 'todo' && vorher > 0 && r && r.eintraege && !offen(r.eintraege).length) {
          setTimeout(function () { konfetti(); toast('Alle To-dos erledigt. Stark!'); }, 250);
        }
      } catch (e) {}
      return r;
    });
  };

  // ── 1. Nächster Termin im Kopf ──
  function dauerText(min) {
    if (min < 1) return 'gleich';
    if (min < 60) return 'in ' + min + ' Min';
    var h = Math.floor(min / 60), m = min % 60;
    return 'in ' + h + ' Std' + (m ? ' ' + m + ' Min' : '');
  }
  function naechsterTermin() {
    var daten = heuteDaten || (typeof HEUTE !== 'undefined' && HEUTE && HEUTE.termine);   // HEUTE: Zwischenspeicher aus index.html
    var u = $('unter'); if (!u || !daten) return;
    var jetzt = new Date(), d = jetzt;
    var datum = TAGE_LANG[d.getDay()] + ', ' + d.getDate() + '. ' + MONATE[d.getMonth()];
    var kandidaten = daten.filter(function (t) { return !t.ganz && new Date(t.ende) > jetzt && new Date(t.start) - jetzt < 18 * 3600000; })
      .sort(function (a, b) { return new Date(a.start) - new Date(b.start); });
    var t = kandidaten[0];
    u.textContent = datum;
    if (!t) { u.title = ''; return; }
    var s = new Date(t.start), e = new Date(t.ende), text, bald = false;
    if (s <= jetzt) { text = 'Läuft: ' + t.titel + ' · noch ' + dauerText(Math.ceil((e - jetzt) / 60000)).replace('in ', ''); bald = true; }
    else {
      var min = Math.round((s - jetzt) / 60000);
      text = min > 360 ? t.titel + (gleicherTag(s, jetzt) ? ' um ' : ' morgen um ') + hhmm(s) : t.titel + ' ' + dauerText(min);
      bald = min <= 30;
    }
    var span = el('span', 'naechst' + (bald ? ' bald' : ''));
    span.innerHTML = SVG.uhr; span.appendChild(document.createTextNode(text));
    // mit Termin: Datum kurz („Mi, 16.12.“), damit auf dem iPhone Platz für den Termin bleibt
    u.textContent = TAGE[d.getDay()] + ', ' + d.getDate() + '.' + (d.getMonth() + 1) + '. · '; u.appendChild(span); u.title = text;
  }
  // Heute-Leiste zeigt den gespeicherten Stand sofort und ändert sich ohne Server-Antwort mit → mitlesen
  if (typeof zeichneHeute === 'function') {
    var altZeichneHeute = zeichneHeute;
    window.zeichneHeute = zeichneHeute = function () {
      var r = altZeichneHeute.apply(this, arguments);
      try { if (HEUTE && HEUTE.termine) { heuteDaten = HEUTE.termine; naechsterTermin(); } } catch (x) {}
      return r;
    };
  }
  var altBegruessen = begruessen;
  window.begruessen = begruessen = function () { altBegruessen.apply(this, arguments); naechsterTermin(); };
  setInterval(naechsterTermin, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) naechsterTermin(); });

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
    var neu = false;
    (eintraege || []).forEach(function (x) {
      if (!x.id || /^neu-/.test(x.id) || GESEHEN.indexOf(x.id) >= 0) return;   // neu-… = noch unterwegs
      GESEHEN.push(x.id); neu = true;
      var k = schluessel(x.text); if (!k || k.length > 40) return;
      var o = OFT[k] || { t: x.text, n: 0, z: 0 };
      o.n++; o.z = Math.max(o.z, x.zeit || Date.now()); o.t = x.text;
      OFT[k] = o;
    });
    if (!neu) return;
    GESEHEN = GESEHEN.slice(-400);
    var namen = Object.keys(OFT);
    if (namen.length > 120) {   // nur die wichtigsten behalten
      namen.sort(function (a, b) { return OFT[a].n - OFT[b].n || OFT[a].z - OFT[b].z; }).slice(0, namen.length - 120).forEach(function (k) { delete OFT[k]; });
    }
    schreib('ap_oft', OFT); schreib('ap_oft_ids', GESEHEN);
  }
  function oftZeichnen() {
    oftKontoPruefen();
    var ansicht = $('v-einkauf'); if (!ansicht) return;
    var form = ansicht.querySelector('form[data-liste]');
    var leiste = $('oftLeiste');
    if (!leiste) { leiste = el('div', 'oft'); leiste.id = 'oftLeiste'; ansicht.insertBefore(leiste, form); }
    var drauf = {}; offen(LISTEN.einkauf).forEach(function (x) { drauf[schluessel(x.text)] = 1; });
    var vorschlaege = Object.keys(OFT).filter(function (k) { return !drauf[k] && !OFT[k].aus; })
      .sort(function (a, b) { return OFT[b].n - OFT[a].n || OFT[b].z - OFT[a].z; }).slice(0, 12);
    leiste.textContent = '';
    leiste.hidden = !vorschlaege.length;
    if (!vorschlaege.length) return;
    leiste.appendChild(el('span', 'oftTitel', 'Oft'));
    vorschlaege.forEach(function (k) {
      var b = el('button'); b.type = 'button';
      b.appendChild(el('span', 'plus', '+')); b.appendChild(document.createTextNode(OFT[k].t));
      b.title = 'Antippen: hinzufügen · Gedrückt halten: Vorschlag ausblenden';
      var halten = null, gehalten = false;
      b.addEventListener('pointerdown', function () { gehalten = false; halten = setTimeout(function () { gehalten = true; ausblenden(k); }, 650); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { b.addEventListener(n, function () { clearTimeout(halten); }); });
      b.addEventListener('contextmenu', function (ev) { ev.preventDefault(); if (!gehalten) { gehalten = true; ausblenden(k); } });
      b.onclick = function () {
        if (gehalten) return;
        vibrier(); b.disabled = true;
        listeAktion({ aktion: 'liste_neu', name: 'einkauf', text: OFT[k].t });
      };
      leiste.appendChild(b);
    });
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
    var auf = document.querySelector('[data-aufraeumen="' + name + '"]'); if (!auf) return;
    var kopf = auf.parentNode, gruppe = el('div', 'rechtsknoepfe');
    var b = el('button', 'teilen'); b.type = 'button'; b.innerHTML = SVG.teilen; b.appendChild(document.createTextNode('Teilen'));
    b.setAttribute('aria-label', (name === 'einkauf' ? 'Einkaufsliste' : 'To-dos') + ' teilen');
    b.onclick = function () { listeTeilen(name); };
    kopf.insertBefore(gruppe, auf); gruppe.appendChild(b); gruppe.appendChild(auf);
  });

  var altZeichneListe = zeichneListe;
  window.zeichneListe = zeichneListe = function (name) {
    var r = altZeichneListe.apply(this, arguments);
    if (name === 'einkauf') { oftLernen(LISTEN.einkauf); oftZeichnen(); }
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

  // ── 9. Deine Woche: Überblick als Blatt ──
  // Termine der nächsten 7 Tage als Balken, freie Tage, offene Listen und was du zuletzt abgehakt hast.
  css.textContent += [
    '', '.woche h2 { margin-bottom: 4px; }',
    '.woche .zahlen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 14px 0 6px; }',
    '.woche .zahlen div { background: var(--karte); border: 1px solid var(--linie); border-radius: 16px; padding: 12px 10px; text-align: center; box-shadow: var(--schatten); }',
    '.woche .zahlen b { display: block; font-size: 26px; line-height: 1.1; color: var(--akzent); }',
    '.woche .zahlen span { font-size: 12px; color: var(--leise); font-weight: 600; }',
    '.woche .balken { display: flex; align-items: flex-end; gap: 8px; height: 130px; padding: 10px 4px 0; }',
    '.woche .balken button { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; border: 0; background: none; padding: 0; gap: 5px; }',
    '.woche .balken i { display: block; width: 100%; max-width: 34px; border-radius: 9px 9px 4px 4px; background: var(--akzent); min-height: 4px; transition: height .5s cubic-bezier(.2,.8,.3,1); }',
    '.woche .balken i.leer { background: var(--linie); }',
    '.woche .balken .z { font-size: 12px; font-weight: 700; color: var(--text); }',
    '.woche .balken .t { font-size: 12px; color: var(--leise); font-weight: 600; }',
    '.woche .balken .heute .t { color: var(--akzent); }',
    '.woche .zeilen div { display: flex; justify-content: space-between; padding: 10px 2px; border-top: 1px solid var(--linie); font-size: 15px; }',
    '.woche .zeilen div:first-child { border-top: 0; }',
    '.woche .zeilen span:last-child { color: var(--leise); font-weight: 600; }',
    '.woche .zeilen div.tippbar { cursor: pointer; }'
  ].join('\n');

  // Passt zur Kalender-Ansicht mit Monat / 7 Tage / Tag, falls vorhanden – sonst Monat mit gewähltem Tag
  function kalenderAm(d, modus) {
    gewaehlt = d; monat = new Date(d.getFullYear(), d.getMonth(), 1);
    if (typeof kalUmschalten === 'function') {
      try { if (typeof tagDatum !== 'undefined') tagDatum = d; if (typeof wochenVersatz !== 'undefined') wochenVersatz = Math.floor(Math.round((tagAnfang(d) - tagAnfang(new Date())) / 86400000) / 7) * 7; } catch (e) {}   // 7-Tage-Ansicht rechnet in 0, 7, 14 …
      zeigeAnsicht('kal'); kalUmschalten(modus);
    } else zeigeAnsicht('kal');
  }
  function wocheZeigen() {
    var b = $('blattWoche');
    if (!b) { b = el('div', 'blatt woche'); b.id = 'blattWoche'; document.body.appendChild(b); }
    b.textContent = '';
    b.appendChild(el('div', 'griff'));
    b.appendChild(el('h2', null, 'Deine Woche'));
    b.appendChild(el('div', 'hinweisleise', 'Die nächsten 7 Tage auf einen Blick'));
    var inhalt = el('div'); b.appendChild(inhalt);
    inhalt.appendChild(el('div', 'leerhinweis', 'Lade …'));
    blattAuf(b);
    var h = tagAnfang(new Date());
    // 45 Tage holen (eine Anfrage): 7 davon für die Woche, alle für die nächsten Geburtstage
    api({ aktion: 'termine', von: h.toISOString(), bis: plusTage(h, 45).toISOString() }).then(function (r) {
      inhalt.textContent = '';
      var alle = (r && r.termine) || [], grenze = plusTage(h, 7);
      var termine = alle.filter(function (t) { return new Date(t.start) < grenze; });
      var geburtstage = alle.filter(function (t) { return /🎂|geburtstag/i.test(t.titel) && new Date(t.ende) > new Date(); }).slice(0, 3);
      var tage = [];
      for (var i = 0; i < 7; i++) {
        var d = plusTage(h, i);
        tage.push({ d: d, liste: termine.filter(function (t) {
          var s = new Date(t.start), e = new Date(t.ende);
          return t.ganz ? s <= d && d < e : gleicherTag(s, d);
        }) });
      }
      var zeitTermine = termine.filter(function (t) { return !t.ganz; });
      var frei = tage.filter(function (t) { return !t.liste.some(function (x) { return !x.ganz; }); }).length;
      var stunden = Math.round(zeitTermine.reduce(function (a, t) { return a + (new Date(t.ende) - new Date(t.start)); }, 0) / 360000) / 10;

      var z = el('div', 'zahlen');
      [[termine.length, termine.length === 1 ? 'Termin' : 'Termine'], [frei, frei === 1 ? 'freier Tag' : 'freie Tage'], [String(stunden).replace('.', ','), 'Std verplant']].forEach(function (x) {
        var k = el('div'); k.appendChild(el('b', null, String(x[0]))); k.appendChild(el('span', null, x[1])); z.appendChild(k);
      });
      inhalt.appendChild(z);

      var max = Math.max.apply(null, tage.map(function (t) { return t.liste.length; }).concat([1]));
      var bal = el('div', 'balken');
      tage.forEach(function (t, i) {
        var k = el('button', i === 0 ? 'heute' : ''); k.type = 'button';
        k.setAttribute('aria-label', tagName(t.d) + ': ' + t.liste.length + ' Termine');
        k.appendChild(el('span', 'z', t.liste.length ? String(t.liste.length) : ''));
        var saeule = el('i', t.liste.length ? '' : 'leer'); saeule.style.height = '4px';
        k.appendChild(saeule);
        k.appendChild(el('span', 't', i === 0 ? 'Heute' : TAGE[t.d.getDay()]));
        k.onclick = function () { blattZu(); kalenderAm(t.d, 'tag'); };
        bal.appendChild(k);
        requestAnimationFrame(function () { requestAnimationFrame(function () { saeule.style.height = (t.liste.length ? Math.max(10, t.liste.length / max * 100) : 4) + (t.liste.length ? '%' : 'px'); }); });
      });
      inhalt.appendChild(bal);
      var ww = wetterHeute();
      if (ww) {
        var w3 = el('div', 'wetter3');
        ww.rest.slice(0, 3).forEach(function (t, i) {
          var c = el('div'); c.appendChild(el('b', null, t.icon));
          c.appendChild(el('strong', null, t.max + '° / ' + t.min + '°'));
          c.appendChild(el('div', null, i === 0 ? 'Heute' : i === 1 ? 'Morgen' : TAGE_LANG[new Date(t.datum + 'T12:00').getDay()]));
          if (t.regen >= 30) c.appendChild(el('div', 'regen', '☂ ' + t.regen + ' %'));
          w3.appendChild(c);
        });
        inhalt.appendChild(w3);
        if (ww.heute.tipp) inhalt.appendChild(el('div', 'wettertipp', ww.heute.tipp + (WETTER.ort ? ' (' + WETTER.ort + ')' : '')));
      }

      var voll = tage.slice().sort(function (a, b) { return b.liste.length - a.liste.length; })[0];
      var zeilen = el('div', 'zeilen'); zeilen.style.marginTop = '14px';
      function zeile(links, rechts, klick) {
        var d = el('div', klick ? 'tippbar' : ''); d.appendChild(el('span', null, links)); d.appendChild(el('span', null, rechts));
        if (klick) d.onclick = function () { blattZu(); klick(); };
        zeilen.appendChild(d);
      }
      if (voll && voll.liste.length > 1) zeile('Vollster Tag', tagName(voll.d).replace(/, \d+\. \S+$/, '') + ' · ' + voll.liste.length + ' Termine');
      var naechsterFrei = tage.filter(function (t) { return !t.liste.length; })[0];
      if (naechsterFrei) zeile('Nächster ganz freier Tag', tagName(naechsterFrei.d).replace(/, \d+\. \S+$/, ''));
      var wocheVorbei = Date.now() - 7 * 86400000, abgehakt = 0;
      Object.keys(LISTEN).forEach(function (n) {
        (LISTEN[n] || []).forEach(function (x) { if (x.erledigtAm && x.erledigtAm > wocheVorbei) abgehakt++; });
      });
      var offenE = offen(LISTEN.einkauf).length, offenT = offen(LISTEN.todo).length;
      zeile('Offene To-dos', String(offenT), function () { zeigeAnsicht('todo'); });
      zeile('Auf der Einkaufsliste', String(offenE), function () { zeigeAnsicht('einkauf'); });
      if (abgehakt) zeile('Letzte 7 Tage abgehakt', abgehakt + ' ✓');
      geburtstage.forEach(function (t) {
        var s = new Date(t.start), tage = Math.round((tagAnfang(s) - h) / 86400000);
        var wer = String(t.titel).replace(/^🎂\s*/, '').replace(/\s*hat Geburtstag$/i, '');
        zeile('🎂 ' + wer, tage === 0 ? 'Heute!' : tage === 1 ? 'Morgen' : 'in ' + tage + ' Tagen · ' + TAGE[s.getDay()] + ' ' + s.getDate() + '.' + (s.getMonth() + 1) + '.', function () { kalenderAm(tagAnfang(s), 'tag'); });
      });
      inhalt.appendChild(zeilen);
      var zumKal = el('button', 'knopf leise', 'Im Kalender ansehen'); zumKal.type = 'button';
      zumKal.onclick = function () { blattZu(); kalenderAm(h, 'woche'); };
      inhalt.appendChild(zumKal);
    }).catch(function () { inhalt.textContent = ''; inhalt.appendChild(el('div', 'leerhinweis', FEHLER)); });
  }
  (function () {
    var kalKnopf = $('zumKalender'); if (!kalKnopf) return;
    var w = el('button', null, 'Überblick ›'); w.type = 'button'; w.id = 'zurWoche'; w.style.marginRight = '16px';
    w.onclick = wocheZeigen;
    var paar = el('span'); kalKnopf.parentNode.insertBefore(paar, kalKnopf);
    paar.appendChild(w); paar.appendChild(kalKnopf);
    var unter = $('unter'); if (unter) { unter.style.cursor = 'pointer'; unter.addEventListener('click', function () { if (K) wocheZeigen(); }); }
  })();

  // ── 10. Wetter: Karte vorne in der Heute-Leiste + 3 Tage im Überblick (Google-Teil holt es bei Open-Meteo, 0 €) ──
  css.textContent += [
    '', '#heuteKarten { scroll-padding: 0 18px; }',
    '.hkarte.wetterkarte { width: 132px; background: linear-gradient(160deg, rgba(var(--akzent-rgb, 59,108,240), .16), var(--karte) 70%); }',
    '.wetterkarte .wi { font-size: 26px; line-height: 1; }',
    '.wetterkarte .wt { font-size: 20px; font-weight: 800; margin-top: 6px; }',
    '.wetterkarte .wt small { font-size: 14px; font-weight: 600; color: var(--leise); }',
    '.wetterkarte .wx { font-size: 13px; color: var(--leise); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.woche .wetter3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 12px; }',
    '.woche .wetter3 > div { background: var(--karte); border: 1px solid var(--linie); border-radius: 14px; padding: 10px 8px; text-align: center; font-size: 13px; color: var(--leise); }',
    '.woche .wetter3 b { display: block; font-size: 24px; line-height: 1.2; }',
    '.woche .wetter3 strong { color: var(--text); font-size: 15px; }',
    '.woche .wetter3 .regen { font-size: 12px; color: var(--akzent); font-weight: 600; margin-top: 2px; }',
    '.woche .wettertipp { font-size: 14px; margin-top: 8px; color: var(--text); }'
  ].join('\n');
  var WETTER = lies('ap_wetter', null);
  function wetterKonto() { if (WETTER && WETTER.konto !== konto()) { WETTER = null; schreib('ap_wetter', null); } }
  function wetterHolen() {
    wetterKonto();
    var alt = WETTER && Date.now() - WETTER.zeit, frisch = WETTER && (WETTER.leer ? alt < 6 * 3600000 : alt < 30 * 60000);
    if (frisch || !K) return;
    api({ aktion: 'wetter' }).then(function (r) {
      WETTER = r && r.typ === 'wetter' && r.tage && r.tage.length ? { zeit: Date.now(), ort: r.ort, tage: r.tage } : { zeit: Date.now(), leer: true };
      WETTER.konto = konto();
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
    k.appendChild(el('div', 'wi', t.icon));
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

  // ── 6. Konfetti ── (auch für ziele.js: window.apKonfetti, window.apRueckgaengig)
  window.apKonfetti = function () { konfetti(); };
  window.apRueckgaengig = function (text, fn) { rueckZeigen(text, fn); };
  function konfetti() {
    vibrier();
    if (bewegungAus) return;
    var farben = ['#fac254', '#3b6cf0', '#3ecf8e', '#ff6b7d', '#a78bfa', '#ffffff'];
    for (var i = 0; i < 70; i++) {
      var c = el('i', 'konfetti');
      c.style.left = (Math.random() * 100) + 'vw';
      c.style.background = farben[i % farben.length];
      c.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
      c.style.setProperty('--rot', (Math.random() * 900 - 450) + 'deg');
      c.style.animationDelay = (Math.random() * 0.35) + 's';
      c.style.animationDuration = (1.3 + Math.random() * 0.9) + 's';
      if (Math.random() < .3) { c.style.width = c.style.height = '8px'; c.style.borderRadius = '50%'; }
      document.body.appendChild(c);
      setTimeout(function (x) { return function () { x.remove(); }; }(c), 2800);
    }
  }

  // ── 7. Tastaturkürzel (PC) ──
  var ANSICHTEN = ['chat', 'kal', 'einkauf', 'todo'];
  var nav = document.querySelector('nav');
  if (nav) {
    var hilfe = el('div', 'tastenhilfe');
    hilfe.innerHTML = '<div><kbd>/</kbd>Schreiben</div><div><kbd>T</kbd>Neuer Termin</div><div><kbd>1</kbd>–<kbd>4</kbd> Ansicht wechseln</div><div><kbd>' + (/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Strg+') + 'K</kbd>Suchen</div><div><kbd>↑</kbd>Letzte Nachricht</div>';
    nav.appendChild(hilfe);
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
  (function () {
    var q = location.search; if (!q) return;
    var v = (q.match(/[?&]v=(chat|kal|einkauf|todo)\b/) || [])[1], neu = /[?&]neu=1\b/.test(q);
    if (!v && !neu) return;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    if (!K) return;
    if (v) zeigeAnsicht(v);
    if (neu) {
      var f = v === 'einkauf' || v === 'todo' ? document.querySelector('#v-' + v + ' form input') : $('t');
      if (!v) zeigeAnsicht('chat');
      setTimeout(function () { f && f.focus(); }, 300);
    }
  })();

  // AP startet, ohne auf diese Datei zu warten. Die erste Terminabfrage lief also schon ohne uns:
  // einmal nachladen, damit der nächste Termin sofort im Kopf steht.
  if (K && typeof HEUTE !== 'undefined') naechsterTermin();          // Stand aus dem Gerät reicht
  else if (K && !heuteDaten && typeof ladeHeute === 'function') ladeHeute();
  if (LISTEN.einkauf) { oftLernen(LISTEN.einkauf); oftZeichnen(); }
})();
