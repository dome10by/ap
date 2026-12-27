// AP – Ohne Konto auf diesem Gerät und „Mit Beispielen umsehen“. Außerdem die erste Seite (oberflaeche).
//  • Alles liegt in der IndexedDB dieses Browsers (Datenbank „ap-gast“) und verlässt das Gerät nicht.
//  • gast-motor.js (erzeugt aus google/*.gs) beantwortet die Anfragen, die sonst an Google gehen.
//  • Lesen, Ausführen und Speichern passieren in EINER Transaktion: Erst wenn gespeichert ist, kommt die Antwort.
//    So kann auch ein zweiter offener Tab nichts überschreiben.
// ap_gast: 'konto' = AP-Konto (gleicher Motor, konto.js gleicht mit dem Server ab), '1' = ohne Konto, 'probe' = Beispiele, 'alt' = Einträge ohne Konto liegen noch hier, AP ist aber verbunden.
(function () {
  'use strict';
  var CODE = 'GASTaufDiesemGeraet0123456789abc';   // kein Geheimnis: gilt nur für den Motor auf diesem Gerät
  function stand() { try { return localStorage.getItem('ap_gast') || ''; } catch (e) { return ''; } }
  function setze(v) { try { if (v) localStorage.setItem('ap_gast', v); else localStorage.removeItem('ap_gast'); } catch (e) {} }
  var db = null, motor = null;

  function oeffnen() {
    if (db) return db;
    db = new Promise(function (ja, nein) {
      var r = indexedDB.open('ap-gast', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('stand'); };
      r.onsuccess = function () { r.result.onversionchange = r.result.onclose = function () { try { r.result.close(); } catch (e) {} db = null; }; ja(r.result); };
      r.onerror = r.onblocked = function () { nein(r.error || new Error('gesperrt')); };
    });
    db.catch(function () { db = null; });
    return db;
  }
  function laden() {
    if (motor) return motor;
    motor = new Promise(function (ja, nein) {
      if (window.apGastMotor) return ja();
      var s = document.createElement('script'); s.src = 'gast-motor.js'; s.onload = ja; s.onerror = function () { s.remove(); nein(new Error('motor')); };
      document.head.appendChild(s);
    });
    motor.catch(function () { motor = null; });
    return motor;
  }
  function leer() { return { version: 1, props: { AP_SCHLUESSEL: CODE }, termine: [], merk: {} }; }
  // fn(zustand) → { r, geaendert }. Läuft synchron in der Transaktion.
  function mitStand(name, fn, ohneMotor) {
    return Promise.all([oeffnen(), ohneMotor || laden()]).then(function (x) {
      return new Promise(function (ja, nein) {
        var tx = x[0].transaction('stand', 'readwrite'), s = tx.objectStore('stand'), aus;
        s.get(name).onsuccess = function (e) {
          var z = e.target.result || leer();
          try { aus = fn(z); } catch (f) { nein(f); tx.abort(); return; }
          if (aus.geaendert) { s.put(z, name); if (name !== 'probe' && etwasDa(z)) neuHier(false); }
        };
        tx.oncomplete = function () { ja(aus.r); };
        tx.onerror = tx.onabort = function () { nein(tx.error || new Error('speichern')); };
      });
    });
  }
  // ap_los: In AP liegt noch nichts. Dann beginnt die Startseite mit drei Sätzen zum Antippen (heute.js). Der erste eigene Eintrag beendet das für immer, egal auf welchem Weg er kommt
  function neuHier(ja) { try { if (ja) localStorage.setItem('ap_los', '1'); else localStorage.removeItem('ap_los'); } catch (e) {} }
  function anfang() { return mitStand(welcher(), function (z) { return { r: !etwasDa(z) }; }, true).then(neuHier, function () {}); }
  function welcher() { return stand() === 'konto' ? apKonto.satz() : stand() === 'probe' ? 'probe' : 'gast'; }
  // Wo Eigenes liegt. Wer sich gerade die Beispiele ansieht, kommt von diesem Gerät oder aus seinem Konto
  function heimat() { var von = ''; try { von = localStorage.getItem('ap_probe_von'); } catch (e) {} return stand() === 'konto' || stand() !== '1' && von === 'konto' && window.apKonto && apKonto.id() ? apKonto.satz() : 'gast'; }
  var NOCH_NICHT = { teilen: 'Listen teilen geht hier noch nicht.', push: 'Mitteilungen bei geschlossener App gibt es hier noch nicht.', siri: 'Siri geht hier noch nicht.' };
  var NUR_OFFEN = 'Erinnert dich nur, wenn AP dann offen ist';
  function anfrage(d, name) {
    var art = /^(teilen|push|siri)_/.exec(d.aktion || '');
    if (art) return Promise.resolve({ typ: 'text', text: NOCH_NICHT[art[1]] });
    var konto = !name && stand() === 'konto';
    return mitStand(name || welcher(), function (z) { var x = apGastMotor(z, Object.assign({}, d, { k: CODE })); if (x.geaendert && x.r && /^🎂/.test(x.r.titel || '')) { x.r.titel = x.r.titel.replace(/^🎂\s*/, ''); z.termine.forEach(function (t) { t.titel = String(t.titel).replace(/^🎂\s*/, ''); }); } return { r: { r: x.r, neu: x.geaendert }, geaendert: x.geaendert }; }).then(function (x) {
      var r = x.r; if (konto && x.neu) apKonto.anstossen();
      (r.antworten || [r]).forEach(function (a) {   // Ehrlich bleiben: Hier gibt es (noch) keinen Server, der bei geschlossener App erinnert. Und Google hat mit nichts davon zu tun
        if (!a) return; if (a.typ === 'eingetragen' && /Bescheid|erinnere/.test(a.hinweis || '')) { a.puenktlich = /^Ich sag dir pünktlich Bescheid\.$/.test(a.hinweis); a.hinweis = stand() === 'probe' ? 'Ein Beispiel, erinnert dich nicht' : NUR_OFFEN; a.nurOffen = true; }
        if (typeof a.text === 'string') a.text = a.fehler && /Google|AP-Script/.test(a.text) ? 'Das hat gerade nicht geklappt. Versuch es gleich nochmal.' : a.text.replace('Ich trag es in deinen Kalender ein und dein iPhone erinnert dich.', 'Ich trage es ein und erinnere dich, wenn AP dann offen ist.').replace(/ vorher Bescheid\. 🔔$/, stand() === 'probe' ? ' vorher Bescheid. Beispiele erinnern aber nicht.' : ' vorher Bescheid, wenn AP dann offen ist.');
      });
      return r;
    }, function (e) {
      console.warn('AP-Gast: ' + (e && e.name || e));
      return { typ: 'text', fehler: true, text: e && e.message === 'motor' ? 'Dafür brauche ich einmal kurz Internet. Versuch es gleich nochmal.' : 'Ich kann auf diesem Gerät gerade nicht speichern. ' + (e && e.name === 'QuotaExceededError' ? 'Mach bitte etwas Platz frei.' : 'Schließ AP und öffne es neu, nicht in einem privaten Fenster.') };
    });
  }
  function loeschen(name) {
    return oeffnen().then(function (d) { return new Promise(function (ja, nein) { var tx = d.transaction('stand', 'readwrite'); tx.objectStore('stand').delete(name); tx.oncomplete = ja; tx.onerror = tx.onabort = nein; }); });
  }
  // ── Beispiele ── Eigener Datensatz, nie vermischt mit echten Einträgen. muster merkt sich, was von AP stammt.
  // Wer sich umsieht und dabei schon Eigenes einträgt, nimmt genau das mit, wenn er selbst anfängt.
  var ALTE_MUSTER = ['Zahnarzt', 'Training', 'Essen mit Lisa', 'Milch', 'Brot', 'Äpfel', 'Pflanzen gießen', 'Fahrrad aufpumpen'];   // Beispiele von vor ap-38 haben noch keinen Merker
  function punkte(z, fn) { Object.keys(z.props).forEach(function (k) { if (k.indexOf('AP_LISTE_') === 0) fn(k, JSON.parse(z.props[k] || '[]')); }); }
  function muster(z) { var m = {}; z.termine.forEach(function (t) { m[t.id] = t.titel; }); punkte(z, function (k, l) { l.forEach(function (e) { m[e.id] = e.text; }); }); return m; }
  function eigenes(z) {
    var g = { termine: [], props: {} }, fremd = function (id, text) { return z.muster ? z.muster[id] === text : ALTE_MUSTER.indexOf(text) >= 0; };
    g.termine = z.termine.filter(function (t) { return !fremd(t.id, t.titel); });
    punkte(z, function (k, l) { l = l.filter(function (e) { return !fremd(e.id, e.text); }); if (l.length) g.props[k] = JSON.stringify(l); });
    ['AP_LISTEN_EIGENE', 'AP_ZIELE'].forEach(function (k) { if (z.props[k]) g.props[k] = z.props[k]; });
    return g;
  }
  function planung(z, h) {   // ein Tag wie im echten Leben: Zwei Sachen sind heute schon liegen geblieben, eine hat eine Frist. So lässt sich „Ich hab verschlafen“ ausprobieren
    var k = 'AP_LISTE_todo', l = JSON.parse(z.props[k] || '[]'), zz = function (n) { return ('0' + n).slice(-2); }, tag = function (n) { var d = new Date(h.getFullYear(), h.getMonth(), h.getDate() + n); return d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()); }, st = Math.min(20, Math.max(9, h.getHours()));
    var f = { 'Paket zur Post bringen': { plan: tag(0) + 'T' + zz(st - 1) + ':00', dauer: 30 }, 'Bewerbung abschicken': { bis: tag(2), dauer: 45, wichtig: true }, 'Wäsche waschen': { plan: tag(0) + 'T' + zz(st - 1) + ':30', dauer: 20 } };
    l.forEach(function (e) { var x = f[e.text]; if (x) Object.keys(x).forEach(function (y) { e[y] = x[y]; }); }); z.props[k] = JSON.stringify(l);
  }
  function beispiele() {
    var h = new Date(), t = function (n, st, mi) { return new Date(h.getFullYear(), h.getMonth(), h.getDate() + n, st, mi || 0).toISOString(); };
    var l = [{ aktion: 'termin_neu', titel: 'Zahnarzt', start: t(1, 9) }, { aktion: 'termin_neu', titel: 'Training', start: t(h.getHours() < 17 ? 0 : 1, 18), dauer: 90, wieder: 'woche' }, { aktion: 'termin_neu', titel: 'Essen mit Lisa', start: t(3, 19, 30), dauer: 120 },
      { aktion: 'liste_neu', name: 'einkauf', text: 'Milch, Brot, Äpfel' }, { aktion: 'liste_neu', name: 'todo', text: 'Paket zur Post bringen' }, { aktion: 'liste_neu', name: 'todo', text: 'Bewerbung abschicken' }, { aktion: 'liste_neu', name: 'todo', text: 'Wäsche waschen' }, { aktion: 'liste_neu', name: 'todo', text: 'Pflanzen gießen' }, { aktion: 'liste_neu', name: 'todo', text: 'Fahrrad aufpumpen' }];
    return l.reduce(function (p, d) { return p.then(function () { return anfrage(d, 'probe'); }); }, loeschen('probe')).then(function (r) {
      return r && r.fehler ? r : mitStand('probe', function (z) { planung(z, h); z.muster = muster(z); return { r: r, geaendert: true }; }, true);
    });
  }
  function etwasDa(z) { return z.termine.length > 0 || Object.keys(z.props).some(function (k) { if (!/^AP_(LISTE|ZIELE)/.test(k)) return false; try { var v = JSON.parse(z.props[k]) || []; return (v.ziele || v).length > 0; } catch (e) { return true; } }); }
  function skript(q) { return new Promise(function (ja, nein) { var s = document.createElement('script'); s.src = q; s.onload = ja; s.onerror = function () { s.remove(); nein(new Error('laden')); }; document.head.appendChild(s); }); }
  function daten() { return (window.ApKontoDaten ? Promise.resolve() : skript('konto-daten.js')).then(function () { return ApKontoDaten; }); }
  // Einträge dazulegen, die hier noch fehlen: alle auf einmal oder keiner. Verspricht, wie viel dazukam
  function dazu(x, name) {
    return daten().then(function (D) { return mitStand(name || heimat(), function (z) { return { r: D.umfang(D.dazulegen(z, x)), geaendert: true }; }, true); }).then(function (u) { if (stand() === 'konto') apKonto.anstossen(); return u; });
  }
  // Ein Datensatz zieht in einen anderen um. Lesen, Dazulegen und Löschen sind EINE Transaktion: Auch mit einem zweiten offenen Fenster kommt nichts doppelt an und nichts geht verloren
  function umziehen(von, nach, auswahl) {
    return Promise.all([oeffnen(), daten()]).then(function (x) {
      return new Promise(function (ja, nein) {
        var tx = x[0].transaction('stand', 'readwrite'), s = tx.objectStore('stand'), da = false;
        s.get(von).onsuccess = function (e) {
          var q = e.target.result; if (!q) return;
          s.get(nach).onsuccess = function (f) {
            var z = f.target.result || leer();
            try { x[1].dazulegen(z, auswahl ? auswahl(q) : q); } catch (g) { nein(g); tx.abort(); return; }
            s.put(z, nach); s.delete(von); da = etwasDa(z);
          };
        };
        tx.oncomplete = function () { if (da) neuHier(false); ja(); };
        tx.onerror = tx.onabort = function () { nein(tx.error || new Error('speichern')); };
      });
    });
  }
  // Schluss mit den Beispielen: Eigenes kommt zu den Einträgen, von denen aus jemand sich umgesehen hat (Konto oder dieses Gerät)
  function probeEnde(danach) {
    if (!danach && stand() !== 'probe') return Promise.resolve();   // ein zweites Fenster hat die Beispiele schon beendet
    var ziel = heimat();
    return umziehen('probe', ziel, eigenes).then(function () { setze(danach || (ziel === 'gast' ? '1' : 'konto')); try { localStorage.removeItem('ap_probe_von'); } catch (e) {} });
  }
  // „Selbst anfangen“ in den Einstellungen und auf der Startseite. Der Verlauf handelt von den Beispielen und geht mit ihnen, Name und Aussehen bleiben
  function selbst() {
    if (stand() !== 'probe') { location.replace(location.pathname); return Promise.resolve(); }
    return probeEnde().then(anfang).then(function () {
      try { Object.keys(localStorage).forEach(function (n) { if (/^ap_(c_|verlauf)/.test(n)) localStorage.removeItem(n); }); } catch (e) {} nachher('Die Beispiele sind weg. Jetzt gehört AP dir.');
      location.replace(location.pathname);
    }, function () { toast('Das hat nicht geklappt. Versuch es nochmal.'); });
  }
  // Was AP sagt, sobald es neu geladen ist
  function nachher(t) { try { sessionStorage.setItem('ap_sagt', t); } catch (e) {} }
  // ── Der erste Satz ── Wer auf der ersten Seite schon geschrieben hat und sich dann doch anmeldet, verliert ihn nicht: Er übersteht Google, die Mail-App und ein Neuladen, eine Stunde lang
  function satzNehmen() { var w = null; try { w = JSON.parse(localStorage.getItem('ap_satz_offen') || 'null'); localStorage.removeItem('ap_satz_offen'); } catch (e) {} return w && Date.now() - w.zeit < 3600000 ? String(w.text || '') : ''; }
  function satzWeiter(t) { t = t || satzNehmen(); if (t) try { localStorage.removeItem('ap_satz_offen'); sessionStorage.setItem('ap_satz', t); } catch (e) {} }   // AP führt ihn gleich aus (index.html, ersterSatz)
  // art: 'gast' oder 'probe'. Prüft zuerst, ob dieses Gerät überhaupt speichern kann. zuerst: was noch vor dem Start geschehen muss (Mitgebrachtes einsetzen)
  function starten(art, zuerst) {
    var von = stand();
    return (art === 'probe' ? beispiele() : anfrage({ aktion: 'pruefen' }, 'gast')).then(function (r) {
      if (r && r.fehler) { var f = new Error('speicher'); f.text = r.text; throw f; }
      return zuerst && zuerst();
    }).then(function () {
      setze(art === 'probe' ? 'probe' : '1'); if (window.apKennt && !apKennt('neu')) apKennt('neu', 1);
      try { localStorage.setItem('ap_willkommen', '1'); localStorage.setItem('ap_neu', window.apNeuStand || '999'); if (art === 'gast') localStorage.removeItem('ap_probe_von'); else if (von !== 'probe') localStorage.setItem('ap_probe_von', von); } catch (e) {}   // direkt zur Heute-Ansicht, ohne Rundgang
      if (art === 'gast' && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});   // Browser soll nicht aufräumen
      if (art === 'gast') return anfang();
    });
  }
  // Nach dem Verbinden mit einem AP-Link: Eigene Einträge bleiben liegen und lassen sich übernehmen. Beispiele verschwinden.
  function verlassen() {
    var s = stand(); if (s === 'konto') setze('');   // Daten und Anmeldung bleiben, beim nächsten Anmelden geht es weiter
    neuHier(false); if (s !== '1' && s !== 'probe') return Promise.resolve();
    setze('alt');   // gilt sofort, der Rest läuft nach. Liegt am Ende nichts Eigenes da, gibt es auch nichts zu übernehmen
    return (s === 'probe' ? probeEnde('alt') : Promise.resolve()).then(function () {
      return mitStand('gast', function (z) { return { r: etwasDa(z) }; }, true);
    }).then(function (etwas) { if (!etwas) setze(''); }, function () {});
  }
  window.apGast = {
    stand: stand, CODE: CODE, anfrage: anfrage, starten: starten, anfang: anfang, verlassen: verlassen, selbst: selbst, probeEnde: probeEnde,
    an: function () { return stand() === '1' || stand() === 'probe' || stand() === 'konto'; },
    setze: setze, datensatz: function (name, fn) { return mitStand(name, fn, true); }, datensatzWeg: loeschen, satz: welcher, heimat: heimat, daten: daten, dazu: dazu, umziehen: umziehen, nachher: nachher, satzWeiter: satzWeiter,
    serien: function () { return mitStand(welcher(), function (z) { return { r: z.termine.filter(function (t) { return t.regel; }) }; }); },
    weg: function () { return loeschen(welcher()).then(function () { setze(''); }); }
  };

  // ── Wo läuft AP gerade? ── Name der App, in deren eingebautem Browser AP gerade steckt, sonst ''. installiert: vom Home-Bildschirm geöffnet
  apGast.imApp = function () { var m = navigator.userAgent.match(/musical_ly|trill_|BytedanceWebview|TikTok|ultralite|Instagram|FBAN|FBAV|FB_IAB|Snapchat|Pinterest/i), n = m ? m[0].toLowerCase() : ''; return !n ? '' : /^fb/.test(n) ? 'Facebook' : /instagram|snapchat|pinterest/.test(n) ? m[0] : 'TikTok'; };
  apGast.ios = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  apGast.installiert = function () { return !!navigator.standalone || matchMedia('(display-mode: standalone)').matches; };
  // ── AP behalten ── Home-Bildschirm, richtiger Browser oder Installation, je nachdem, was hier fehlt. '' heißt: alles gut so
  apGast.behalten = function () { var s = stand(); return s !== '1' && s !== 'konto' || apGast.installiert() ? '' : apGast.imApp() ? 'app' : apGast.ios ? 'ios' : apGast.prompt ? 'knopf' : ''; };
  apGast.behalte = function () { var p = apGast.prompt; if (p) { apGast.prompt = null; p.prompt(); return; } apGast.heim().then(function (h) { h.zeigen(); }, function () { toast('Keine Verbindung. Versuch es gleich nochmal.'); }); };
  apGast.heim = function () { return window.apHeim ? Promise.resolve(apHeim) : skript('mitnehmen.js').then(function () { return apHeim; }); };
  window.addEventListener('beforeinstallprompt', function (e) { if (!apGast.an()) return; e.preventDefault(); apGast.prompt = e; window.dispatchEvent(new Event('ap-behalten')); });   // AP fragt selbst, und zwar erst, wenn schon etwas drinsteht
  apGast.adresse = function (fertig) { var a = location.origin + location.pathname; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(a).then(function () { fertig(true); }, function () { fertig(false); }); else fertig(false); };

  // Von index.html direkt beim Start aufgerufen, damit die Knöpfe ab dem ersten Bild reagieren
  apGast.oberflaeche = function () {
    var $ = function (id) { return document.getElementById(id); }, haus = $('einrichten'), innen = haus && haus.firstElementChild, wege = $('anWege'), konto = $('anKonto'), mail = $('anMail'), note = $('anNote'), helfer = $('anNoteKnopf'), zurueck = $('anZurueck');
    if (!konto || !helfer || !$('anPwZeigen')) return;   // mitten im Update kann kurz noch die alte Seite im Speicher liegen. AP selbst muss dann trotzdem starten.
    var noteOrt = helfer.nextElementSibling, hier = wege, drin = false, dahinter = false, wache = false, lahm = 0;
    // Eine Meldung hat einen Zustand ('laeuft', 'fehler' oder nichts) und, wo es einen gibt, den nächsten Schritt: knopf = [Text, Funktion]
    function sage(text, art, knopf) {
      clearTimeout(lahm); note.removeAttribute('data-lang'); if (text && art === 'laeuft') lahm = setTimeout(function () { if (note.textContent !== text) return; note.setAttribute('data-lang', ''); note.textContent = text + ' Das dauert länger als sonst.'; }, 7000);   // schlechter Empfang: Ein Knopf, der sich nur dreht, sieht kaputt aus
      note.dataset.art = text && art || ''; note.textContent = text || ''; helfer.hidden = !text || !knopf; if (knopf) { helfer.textContent = knopf[0]; helfer.onclick = knopf[1]; }
      if (text && art !== 'laeuft' && note.scrollIntoView) note.scrollIntoView({ block: 'nearest' }); platz();
    }
    // ── Platz über der Tastatur ── Sie liegt über dem unteren Teil der Seite. Die rückt so weit nach, dass zum Feld auch Meldung und Knopf zu sehen sind
    var vv = window.visualViewport, platzUhr = 0;
    function platz() {
      clearTimeout(platzUhr); var f = document.activeElement, zu = vv && vv.scale < 1.05 && hier && hier !== wege && document.body.classList.contains('ohne-code') && f && f.tagName === 'INPUT' && hier.contains(f) ? Math.round(document.documentElement.clientHeight - vv.height) : 0; if (zu < 120) zu = 0;
      haus.style.paddingBottom = zu ? zu + 'px' : ''; if (!zu) return;
      var ziel = !helfer.hidden ? helfer : note.textContent ? note : hier.querySelector('button[type=submit]'), unten = vv.offsetTop + vv.height, weg = ziel ? Math.min(ziel.getBoundingClientRect().bottom + 12 - unten, f.getBoundingClientRect().top - vv.offsetTop - 34) : 0;
      if (weg > 1) haus.scrollTo({ top: haus.scrollTop + weg / (haus.getBoundingClientRect().width / haus.offsetWidth || 1), behavior: apBew.ruhig() ? 'auto' : 'smooth' });
    }
    function platzBald(ms) { clearTimeout(platzUhr); platzUhr = setTimeout(platz, ms); }   // erst rückt das Handy selbst, dann AP um den Rest. Beim Verlassen des Felds kommt erst noch der Klick auf den Knopf an
    if (vv) { vv.addEventListener('resize', function () { platzBald(90); }); haus.addEventListener('focusin', function () { platzBald(320); }); haus.addEventListener('focusout', function () { platzBald(90); }); }
    function tiefe(x) { return !x ? 0 : x === wege ? 0 : x === konto ? 1 : x === mail || x === $('anLink') ? 2 : 3; }
    // ── Schritte ── Es ist immer genau einer zu sehen, x = null: AP arbeitet gerade. drin: AP läuft schon und wurde aus den Einstellungen geöffnet, dann führt „Zurück“ am Ende wieder hinein
    function davor(x) { return x === konto ? drin ? null : wege : tiefe(x) === 2 ? konto : tiefe(x) > 2 ? mail : null; }
    function blick(x) {
      var war = hier, r = tiefe(x) > tiefe(war) ? 1 : -1, h = innen.querySelector('h1'), alt = h.offsetWidth && h.getBoundingClientRect(); hier = x;
      haus.querySelectorAll('.an-teil').forEach(function (b) { b.hidden = b !== x; }); sage(''); haus.scrollTop = 0;
      innen.classList.toggle('holt', !x); innen.classList.toggle('tief', tiefe(x) > 0); innen.classList.toggle('fragt', tiefe(x) > 1);
      zurueck.hidden = !x || x === wege || !!x.apFest; zurueck.setAttribute('aria-label', x === konto && drin ? 'Zurück zu AP' : 'Zurück');
      // Meldungen stehen im Formular direkt unter den Feldern, sonst unten auf der Seite
      var vor = x && x.querySelector('button[type=submit]') || (x === konto ? konto.querySelector('.an-hell') : noteOrt); vor.parentNode.insertBefore(note, vor); vor.parentNode.insertBefore(helfer, vor);
      if (window.apVorfuehrung) apVorfuehrung[x === wege ? 'los' : 'halt']();
      if (x === konto) ort();
      if (war && x && x !== war) { var ueber = x.querySelector('h2') || h; ueber.tabIndex = -1; ueber.focus({ preventScroll: true }); }   // Tastatur und Vorlesen stehen am Anfang des neuen Schritts, nicht im verschwundenen
      if (x === war || !x || !window.apBew) return;
      apBew.spiel(x, [{ opacity: 0, transform: 'translateX(' + r * 46 + 'px)' }, { opacity: 1, transform: 'none' }], 300);
      var neu = h.offsetWidth && h.getBoundingClientRect(); if (alt && neu && alt.height !== neu.height) apBew.spiel(h, [{ transform: 'translateY(' + (alt.bottom - neu.bottom).toFixed(1) + 'px) scale(' + (alt.height / neu.height).toFixed(3) + ')' }, { transform: 'none' }], 340);
      if (tiefe(x) > 0 && !wache) try { history.pushState({ an: 1 }, ''); wache = true; } catch (e) {}   // auch die Zurück-Geste des Geräts geht nur einen Schritt zurück, statt AP zu verlassen
    }
    function geheZurueck() {
      if (!hier || hier.apFest) return; if (hier.apZurueck) { hier.apZurueck(); return; }
      var z = davor(hier); if (z) { blick(z); return; } if (!drin) return;
      drin = false; apKonto.abbruch();
      if (dahinter) { var alt = wache; wache = false; if (alt) history.back(); setTimeout(function () { location.replace(location.pathname); }, alt ? 80 : 0); return; }   // AP ist hinter dieser Seite gestartet und hat sich noch nie gezeigt
      document.body.classList.remove('ohne-code'); blick(wege);
    }
    // Die Anmeldeseite über einem AP, das hier schon läuft: aus den Einstellungen geöffnet oder zurück von Google und der Mail-App. „Zurück“ führt am Ende wieder hinein
    function auf() { if (!window.K) return; drin = true; if (!window.gestartet) apGast.vorne = dahinter = true; if (typeof blattZu === 'function') blattZu(); document.body.classList.add('ohne-code'); }
    // Der Knopf wirkt sofort und beliebig schnell hintereinander. Der Eintrag im Verlauf (für die Zurück-Geste) wird erst entfernt, wenn man wieder ganz vorne ist
    zurueck.onclick = function () { geheZurueck(); if (wache && (!document.body.classList.contains('ohne-code') || !tiefe(hier))) { wache = false; history.back(); } };
    window.addEventListener('popstate', function () { if (!wache) return; wache = false; if (!document.body.classList.contains('ohne-code') || !hier) return; var x = hier; geheZurueck(); if (hier === x && tiefe(x) > 0 || tiefe(hier) > 0 && !wache) try { history.pushState({ an: 1 }, ''); wache = true; } catch (e) {} });
    window.apAnmeldeBlick = function (was, ja) { drin = false; if (ja) auf(); apKonto.art(false); blick(was === 'link' ? $('anLink') : was === 'mail' ? mail : drin ? konto : wege); };
    function ohne() { return drin ? ['Ohne Konto weitermachen', function () { hier = konto; geheZurueck(); }] : ['Ohne Konto loslegen', function () { los('gast'); }]; }
    var angemeldet = apKonto.anmeldeseite({ blick: blick, sage: sage, ohne: ohne, auf: auf });
    try { wache = !!(history.state && history.state.an); } catch (e) {}   // nach dem Neuladen steht der Eintrag im Verlauf schon da
    $('anAlterLink').onclick = function () { blick($('anLink')); };
    $('anAnmelden').onclick = function () { apKonto.art($('anAnmelden').dataset.neu === '1'); blick(konto); };

    // ── Loslegen ── satz: Wer schon auf der ersten Seite geschrieben hat, findet seinen Satz gleich in AP wieder (index.html, ersterSatz)
    var bringt = null;   // verspricht, was von einem anderen Gerät mitkam (mitnehmen.js). Wer schneller tippt, als es ausgepackt ist, verliert nichts: Das Loslegen wartet darauf
    function los(art, satz) {
      var b = [$('anGast'), $('anAnmelden'), $('anProbe'), helfer]; b.forEach(function (x) { x.disabled = true; }); if (art === 'gast') $('anGast').classList.add('arbeitet'); sage('Einen Moment …', 'laeuft');
      return Promise.resolve(art === 'gast' ? bringt : null).then(function (x) {
        return starten(art, x && function () { return apHeim.einsetzen(x).then(nachher); });
      }).then(function () { satzWeiter(satz); location.replace(location.pathname); },
        function (e) { b.forEach(function (x) { x.disabled = false; }); $('anGast').classList.remove('arbeitet'); sage(e && e.text || 'Das hat nicht geklappt. Versuch es bitte nochmal.', 'fehler'); });
    }
    $('anGast').onclick = function () { los('gast', $('anErster').value.trim()); };
    $('anProbe').onclick = function () { los('probe', $('anErster').value.trim()); };
    $('anDaten').onclick = function () { var auf = $('anDatenText').hidden; $('anDatenText').hidden = !auf; $('anDaten').setAttribute('aria-expanded', auf); if (auf && !apBew.ruhig()) $('anDatenText').scrollIntoView({ block: 'end', behavior: 'smooth' }); };
    $('anVor').onsubmit = function () { var s = $('anErster').value.trim(); if (s) los('gast', s); else $('anErster').focus(); return false; };

    function satzMerken() { var t = $('anErster').value.trim(); try { if (t) localStorage.setItem('ap_satz_offen', JSON.stringify({ text: t, zeit: Date.now() })); else localStorage.removeItem('ap_satz_offen'); } catch (e) {} }
    $('anErster').addEventListener('input', satzMerken);
    if (document.body.classList.contains('ohne-code') && !$('anErster').value) { $('anErster').value = satzNehmen(); satzMerken(); }

    // ── Für wen ist diese Seite? ── Wer eine Einladung öffnet oder sich hier abgemeldet hat, sieht seinen Weg zuerst. Sonst zählt, dass man sofort anfangen kann
    var ab = '', zuletzt = '', geladen = /[?&]einladung\b/.test(location.search); try { zuletzt = localStorage.getItem('ap_zuletzt') || ''; geladen = geladen || sessionStorage.getItem('ap_geladen') === '1'; ab = sessionStorage.getItem('ap_ab'); sessionStorage.removeItem('ap_ab'); } catch (e) {}
    if (/[?&]einladung\b/.test(location.search)) { try { sessionStorage.setItem('ap_geladen', '1'); } catch (e) {} history.replaceState(history.state, '', location.pathname + location.hash); }
    if (document.body.classList.contains('ohne-code')) {
      if (geladen || zuletzt) {
        var k = $('anAnmelden'); wege.insertBefore(k, $('anGast')); k.classList.add('an-hell'); $('anGast').classList.remove('an-hell');
        if (geladen) { k.dataset.neu = '1'; k.firstChild.textContent = 'Konto erstellen'; k.lastChild.textContent = 'du bist eingeladen'; $('anSpruch').textContent = 'Du bist eingeladen. Schreib einfach, was ansteht. AP macht daraus Termine, Einkauf und To‑dos.'; }
        else { innen.classList.add('kennt'); $('anSpruch').textContent = ab ? 'Du bist abgemeldet. Bis bald!' : 'Schön, dass du wieder da bist.'; k.lastChild.textContent = 'mit Google oder E‑Mail'; if (zuletzt === 'link') { k.lastChild.textContent = 'mit deinem AP‑Link'; k.onclick = function () { blick($('anLink')); }; } }
      }
      if (!innen.classList.contains('kennt')) document.addEventListener('DOMContentLoaded', function () { if (document.body.classList.contains('ohne-code')) { var s = document.createElement('script'); s.src = 'vorfuehrung.js'; document.body.appendChild(s); } });
      if (!angemeldet && hier === wege && wache) blick(konto);   // von Google zurückgewischt oder mitten im Anmelden neu geladen
    }
    // Zurück aus der Google-Anmeldung, ohne sich anzumelden: Die Seite kommt so wieder, wie sie verlassen wurde. Nichts darf dann noch „arbeiten“
    window.addEventListener('pageshow', function (e) { if (!e.persisted || !document.body.classList.contains('ohne-code')) return; haus.querySelectorAll('.arbeitet').forEach(function (x) { x.classList.remove('arbeitet'); }); haus.querySelectorAll('button:disabled').forEach(function (x) { x.disabled = false; }); if (hier === konto) sage('Du bist noch nicht angemeldet. Versuch es nochmal oder nimm einen anderen Weg.'); });
    window.addEventListener('online', function () { if (note.dataset.art === 'netz') sage(''); });

    // Aus TikTok, Instagram und Co. öffnet sich AP in deren eigenem Browser. Ausprobieren geht dort, aber Google lässt keine Anmeldung zu
    function ort() {
      var app = apGast.imApp(), ziel = apGast.ios ? 'Safari' : 'deinem Browser'; $('anGoogle').hidden = $('anGoogleSatz').hidden = !!app; if (!app) return;
      sage('Du siehst AP gerade in ' + app + '. Dort lässt Google keine Anmeldung zu. Öffne AP dafür in ' + ziel + '.', '', ['Adresse kopieren', function () { apGast.adresse(function (ok) { helfer.textContent = ok ? 'Kopiert. Jetzt in ' + ziel + ' einfügen' : location.host + location.pathname; }); }]);
    }

    // ── Mitgebrachte Einträge ── aus der Adresse (#mit=…) oder aus der Zwischenablage, siehe mitnehmen.js
    var fremd = !window.K, mit = /^#mit=/.test(location.hash) ? location.hash : '';
    function fertigGeladen(fn) { if (document.readyState === 'complete') fn(); else window.addEventListener('load', fn, { once: true }); }
    function mitgebracht(t, gleich) {
      sage('Ich packe deine Einträge aus …', 'laeuft');
      var paket = bringt = new Promise(fertigGeladen).then(apGast.heim).then(function (h) { return h.auspacken(t); });
      return paket.then(function (x) {
        sage(''); if (gleich) return los('gast', $('anErster').value.trim());
        var w = apHeim.was(x.umfang); $('anGast').firstChild.textContent = 'Mit meinen Einträgen loslegen'; $('anSpruch').textContent = w ? 'Du bringst ' + w + ' mit. Einmal tippen, dann geht es hier weiter.' : 'Schön, dass du da bist. Einmal tippen, dann geht es hier weiter.';
      }, function (e) { if (bringt === paket) bringt = null; sage(e && e.text || 'Das Auspacken hat nicht geklappt. Versuch es bitte nochmal.', 'fehler'); });
    }
    if (mit) history.replaceState(history.state, '', location.pathname);
    window.addEventListener('hashchange', function () { if (/^#mit=/.test(location.hash)) location.reload(); });
    if (fremd) {
      if (mit) mitgebracht(mit);
      $('anErster').addEventListener('paste', function (e) { var t = e.clipboardData && e.clipboardData.getData('text') || ''; if (/#mit=[01]/.test(t)) { e.preventDefault(); mitgebracht(t, true); } });
      if (apGast.ios && apGast.installiert()) {   // hier kommt man vom Home-Bildschirm an, und die Einträge liegen noch in Safari
        var em = document.createElement('button'), vonHand = 'Halte das Feld oben gedrückt und wähle „Einsetzen“.'; em.type = 'button'; em.id = 'anMit'; em.className = 'an-link'; em.textContent = 'Einträge aus Safari einsetzen'; wege.appendChild(em);
        em.onclick = function () { if (!navigator.clipboard || !navigator.clipboard.readText) return sage(vonHand); navigator.clipboard.readText().then(function (t) { mitgebracht(t, true); }, function () { sage(vonHand); }); };
      }
    } else {
      // Läuft AP hier schon, kann die Adresse von irgendwem stammen: immer erst zeigen, was dazukäme
      apGast.einfuegen = function (t) { return apGast.heim().then(function (h) { return h.auspacken(t); }).then(function (x) { apSicherung.zeigen(x.roh); }).catch(function (e) { toast(e && e.text || 'Das Mitnehmen hat nicht geklappt. Versuch es bitte nochmal.'); }); };
      document.addEventListener('paste', function (e) { var t = e.clipboardData && e.clipboardData.getData('text') || ''; if (/#mit=[01]/.test(t)) { e.preventDefault(); apGast.einfuegen(t); } });
      if (mit) fertigGeladen(function () { apGast.einfuegen(mit); });
    }

    if (!fremd) try { var sagt = sessionStorage.getItem('ap_sagt'); sessionStorage.removeItem('ap_sagt'); if (sagt) fertigGeladen(function () { toast(sagt); haptik(true); }); } catch (e) {}

    // ── Einstellungen: oben steht immer, wo die Daten liegen ──
    if (apGast.an()) document.documentElement.setAttribute('data-gast', '');
    var s = stand(), blatt = $('blattThema'), kopf = blatt && blatt.querySelector('.blattkopf'), erschienen = {};
    if (!s || !kopf) return;
    if (s === 'konto') { apKonto.einstellungen(kopf); apKonto.starten(); wecken(); return; }
    var box = el('div', 'gastbox'), reihe = el('div', 'modi sicherheit');
    function knopf(t, fn) { var b = el('button', null, t); b.type = 'button'; b.onclick = fn; reihe.appendChild(b); return b; }
    box.appendChild(el('b', null, s === 'probe' ? 'Du siehst Beispiele' : s === 'alt' ? 'Einträge von vorher' : 'Du nutzt AP ohne Konto'));
    box.appendChild(el('p', null, s === 'probe' ? 'Schau dich um und probier alles aus. Fängst du selbst an, verschwinden die Beispiele. Was du selbst eingetragen hast, bleibt.'
      : s === 'alt' ? 'Was du ohne Konto eingetragen hast, liegt noch auf diesem Gerät. Du kannst es übernehmen.'
      : (navigator.standalone || matchMedia('(display-mode: standalone)').matches ? 'Alles liegt nur auf diesem Gerät. Löschst du AP hier, ist es weg.' : 'Alles liegt nur auf diesem Gerät, in diesem Browser. Nutzt du AP hier lange nicht, kann es weg sein.') + ' Mit Konto passiert das nicht. Das gibt es gerade nur mit Einladung.'));
    var frage = { alt: 'Die Einträge von vorher löschen?\n\nWas du nicht übernommen hast, ist danach weg.', '1': 'Alles auf diesem Gerät löschen?\n\nTermine, Listen und Verlauf sind danach weg und lassen sich ohne Sicherung nicht zurückholen.' }[s];
    if (s === 'alt') knopf('Einträge übernehmen', function () { if (window.apGastUebernehmen) apGastUebernehmen(); else window.addEventListener('load', function () { apGastUebernehmen(); }, { once: true }); });
    else if (s === '1') knopf('Anmelden', function () { apAnmeldeBlick('', true); });
    if (s === 'probe') knopf('Selbst anfangen', selbst); else knopf(s === 'alt' ? 'Einträge löschen' : 'Alles löschen', function () {
      if (!confirm(frage)) return;
      apGast.weg().then(function () {
        if (s !== 'alt') Object.keys(localStorage).forEach(function (n) { if (/^ap_(c_|merken|verlauf|schule|ziele|oft|name|tagesplan)/.test(n)) localStorage.removeItem(n); });
      }).then(function () { location.replace(location.pathname); }, function () { toast('Das hat nicht geklappt. Versuch es nochmal.'); });
    });
    box.appendChild(reihe); kopf.parentNode.insertBefore(box, kopf.nextSibling);

    if (s === '1') wecken();

    // ── Erinnern, solange AP offen ist ── Auf die Sekunde, nicht erst bei der nächsten Runde. Was in der Zwischenzeit war, wird als verpasst gezeigt und nie als „jetzt“
    function wecken() {
      // Eigener Push-Dienst: Der Service Worker sagt, was gerade schon als Mitteilung erschienen ist. AP wartet darauf 15 Sekunden und springt nur ein, wenn nichts kam
      if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.ap === 'erinnert') erschienen[e.data.termin + '|' + +new Date(e.data.start)] = 1; });
      window.apNichtAngekommen = function (l) {   // was laut Dienst auf keinem Gerät zu sehen war, steht einmal im Chat
        var da = []; try { da = JSON.parse(localStorage.getItem('ap_push_gemeldet') || '[]'); } catch (e) {} if (!Array.isArray(da)) da = []; l = l.filter(function (x) { return da.indexOf(x.nr) < 0; }); if (!l.length) return;
        localStorage.setItem('ap_push_gemeldet', JSON.stringify(da.concat(l.map(function (x) { return x.nr; })).slice(-200))); var sicher = l.some(function (x) { return x.status !== 'uebergeben'; });
        anfrage({ aktion: 'termine', von: new Date(Date.now() - 3 * 86400000).toISOString(), bis: new Date(Date.now() + 40 * 86400000).toISOString() }).then(function (r) {
          verpasstes((r.termine || []).filter(function (t) { return l.some(function (x) { return x.termin === 't:' + t.id && +new Date(x.beginn) === +new Date(t.start); }); }), sicher ? 1 : 2);
        });
      };
      (function erst() { if (window.gestartet === 2) erinnern(); else setTimeout(erst, 80); })();   // erst wenn das frühere Gespräch steht, sonst rutscht die Meldung dahinter
      setInterval(erinnern, 20000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) (s === 'konto' ? Promise.race([Promise.resolve(apKonto.sync()).catch(function () {}), new Promise(function (ja) { setTimeout(ja, 2500); })]) : Promise.resolve()).then(erinnern); });   // erst abgleichen: Vielleicht wurde der Termin auf einem anderen Gerät verschoben
    }
    function uhr(x) { x = new Date(x); return ('0' + x.getHours()).slice(-2) + ':' + ('0' + x.getMinutes()).slice(-2); }
    function verpasstes(l, push) {
      if (!l.length) return; var e = l[0], n = l.length, st = new Date(e.start), heute = new Date(), kommt = st > heute, tage = Math.round((new Date(heute).setHours(0, 0, 0, 0) - new Date(st).setHours(0, 0, 0, 0)) / 864e5), wann = (!tage ? '' : tage === 1 ? 'gestern ' : 'am ' + st.getDate() + '.' + (st.getMonth() + 1) + '. ') + 'um ' + uhr(e.start);
      zeige(zeile('ap', Date.now()), n > 1 ? { typ: 'liste', titel: push === 2 ? 'Vielleicht hast du diese Erinnerungen verpasst:' : push ? 'Diese Erinnerungen kamen auf keinem Gerät an:' : 'Das war, während AP zu war:', eintraege: l } : { typ: 'geaendert', text: (kommt ? 'Das ist ' : 'Das war ') + wann + (push === 2 ? '. Vielleicht hast du die Erinnerung verpasst.' : push ? '. Die Erinnerung kam auf keinem Gerät an.' : '. AP war da nicht offen.'), termin: e });
      toast(n > 1 ? n + ' Erinnerungen verpasst' : (kommt ? 'Kommt noch, ' : 'Verpasst ') + wann + ': ' + e.titel, 8000, function () { if (n > 1) zeigeAnsicht('chat'); else oeffneTermin(e); });
    }
    function erinnern() {
      var push = !!window.apErinnert && apErinnert() === 'zu', jetzt = Date.now() - (push ? 15000 : 0), ab = Number(localStorage.getItem('ap_gast_erinnert')) || jetzt, bald = Infinity;
      if (jetzt - ab > 86400000) ab = jetzt - 86400000;
      anfrage({ aktion: 'termine', von: new Date(ab - 3600000).toISOString(), bis: new Date(jetzt + 29 * 86400000).toISOString() }).then(function (r) {
        var war = Number(localStorage.getItem('ap_gast_erinnert')) || 0; if (!r.termine || war >= jetzt) return;
        if (war > ab) ab = war; localStorage.setItem('ap_gast_erinnert', String(jetzt));   // beim Aufwachen laufen oft zwei Runden gleichzeitig: Was die erste gemeldet hat, sagt die zweite nicht noch einmal
        var verpasst = [];
        r.termine.forEach(function (t) {
          var st = new Date(t.start).getTime(), dran = 0;
          (t.vorher || []).forEach(function (m) { var z = st - m * 60000; if (z > ab && z <= jetzt) dran = Math.max(dran, z); else if (z > jetzt) bald = Math.min(bald, z); });
          if (!dran || erschienen[t.id + '|' + st]) return; if (jetzt - st > 120000) { if (push) return; if (t.vorher.length === 1 && !t.vorher[0]) verpasst.push(t); return; }   // vergangene Termine stehen im Kalender. Gemeldet wird nur, worum man AP ausdrücklich gebeten hat („Erinnere mich in 20 Minuten …“)
          zeige(zeile('ap', jetzt), { typ: 'geaendert', text: st > jetzt ? 'Gleich ist es so weit.' : 'Jetzt ist es so weit.', termin: t });
          haptik(true); toast((st - jetzt > 60000 ? 'Um ' + uhr(st) + ': ' : 'Jetzt: ') + t.titel, jetzt - dran > 120000 ? 6000 : 15000, function () { oeffneTermin(t); });
        });
        verpasstes(verpasst);
        clearTimeout(erinnern.uhr); if (bald - jetzt < 20000) erinnern.uhr = setTimeout(erinnern, bald - jetzt + 30);
      });
    }
  };
})();
