// AP – Als Gast auf diesem Gerät (ohne Google-Konto) und „Erst ausprobieren“ mit Beispielen.
//  • Alles liegt in der IndexedDB dieses Browsers (Datenbank „ap-gast“) und verlässt das Gerät nicht.
//  • gast-motor.js (erzeugt aus google/*.gs) beantwortet die Anfragen, die sonst an Google gehen.
//  • Lesen, Ausführen und Speichern passieren in EINER Transaktion: Erst wenn gespeichert ist, kommt die Antwort.
//    So kann auch ein zweiter offener Tab nichts überschreiben.
// ap_gast: 'konto' = AP-Konto mit E-Mail (gleicher Motor, konto.js gleicht mit dem Server ab), '1' = Gast, 'probe' = Ausprobieren, 'alt' = Gast-Daten liegen noch hier, AP ist aber verbunden.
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
          if (aus.geaendert) s.put(z, name);
        };
        tx.oncomplete = function () { ja(aus.r); };
        tx.onerror = tx.onabort = function () { nein(tx.error || new Error('speichern')); };
      });
    });
  }
  function welcher() { return stand() === 'konto' ? apKonto.satz() : stand() === 'probe' ? 'probe' : 'gast'; }
  var NUR_KONTO = { teilen: 'Listen teilen geht erst, wenn AP mit einem Konto verbunden ist.', push: 'Mitteilungen bei geschlossener App gehen erst mit einem Konto.', siri: 'Siri geht erst mit einem Konto.' };
  var NOCH_NICHT = { teilen: 'Listen teilen geht mit dem AP-Konto noch nicht.', push: 'Mitteilungen bei geschlossener App gehen mit dem AP-Konto noch nicht.', siri: 'Siri geht mit dem AP-Konto noch nicht.' };
  function anfrage(d, name) {
    var art = /^(teilen|push|siri)_/.exec(d.aktion || '');
    if (art) return Promise.resolve({ typ: 'text', text: (stand() === 'konto' ? NOCH_NICHT : NUR_KONTO)[art[1]] });
    var konto = !name && stand() === 'konto';
    return mitStand(name || welcher(), function (z) { var x = apGastMotor(z, Object.assign({}, d, { k: CODE })); return { r: { r: x.r, neu: x.geaendert }, geaendert: x.geaendert }; }).then(function (x) {
      var r = x.r; if (konto && x.neu) apKonto.anstossen();
      (r.antworten || [r]).forEach(function (a) {   // Ehrlich bleiben: Als Gast gibt es keinen Server, der erinnert.
        if (a && a.typ === 'eingetragen' && /Bescheid|erinnere/.test(a.hinweis || '')) a.hinweis = konto ? 'Gespeichert. Erinnern kann ich dich mit dem AP-Konto im Moment nur, solange AP offen ist.' : 'Auf diesem Gerät gespeichert. Erinnern kann ich dich als Gast nur, solange AP offen ist.';
      });
      return r;
    }, function (e) {
      console.warn('AP-Gast: ' + (e && e.name || e));
      return { typ: 'text', fehler: true, text: 'Ich kann auf diesem Gerät gerade nicht speichern. ' + (e && e.name === 'QuotaExceededError' ? 'Der Speicher ist voll.' : 'Im privaten Modus oder bei gesperrtem Speicher geht das nicht.') };
    });
  }
  function loeschen(name) {
    return oeffnen().then(function (d) { return new Promise(function (ja, nein) { var tx = d.transaction('stand', 'readwrite'); tx.objectStore('stand').delete(name); tx.oncomplete = ja; tx.onerror = tx.onabort = nein; }); });
  }
  // Beispiele für „Erst ausprobieren“
  function beispiele() {
    var h = new Date(), t = function (n, st, mi) { return new Date(h.getFullYear(), h.getMonth(), h.getDate() + n, st, mi || 0).toISOString(); };
    var l = [{ aktion: 'termin_neu', titel: 'Zahnarzt', start: t(1, 9) }, { aktion: 'termin_neu', titel: 'Training', start: t(h.getHours() < 17 ? 0 : 1, 18), dauer: 90, wieder: 'woche' }, { aktion: 'termin_neu', titel: 'Essen mit Lisa', start: t(3, 19, 30), dauer: 120 },
      { aktion: 'liste_neu', name: 'einkauf', text: 'Milch, Brot, Äpfel' }, { aktion: 'liste_neu', name: 'todo', text: 'Pflanzen gießen' }, { aktion: 'liste_neu', name: 'todo', text: 'Fahrrad aufpumpen' }];
    return l.reduce(function (p, d) { return p.then(function () { return anfrage(d, 'probe'); }); }, loeschen('probe'));
  }
  // art: 'gast' oder 'probe'. Prüft zuerst, ob dieses Gerät überhaupt speichern kann.
  function starten(art) {
    return (art === 'probe' ? beispiele() : anfrage({ aktion: 'pruefen' }, 'gast')).then(function (r) {
      if (r && r.fehler) { var f = new Error('speicher'); f.text = r.text; throw f; }
      setze(art === 'probe' ? 'probe' : '1');
      try { localStorage.setItem('ap_willkommen', '1'); localStorage.setItem('ap_neu', '999'); } catch (e) {}   // direkt zur Heute-Ansicht, ohne Rundgang
      if (art === 'gast' && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});   // Browser soll nicht aufräumen
    });
  }
  // Nach dem Verbinden mit Google: Gast-Daten bleiben liegen und lassen sich übernehmen. Beispiele verschwinden.
  function verlassen() {
    if (stand() === 'probe') { setze(''); return loeschen('probe').catch(function () {}); }
    if (stand() === 'konto') setze('');   // Daten und Anmeldung bleiben, beim nächsten Anmelden geht es weiter
    if (stand() === '1') setze('alt');
    return Promise.resolve();
  }
  window.apGast = {
    stand: stand, CODE: CODE, anfrage: anfrage, starten: starten, verlassen: verlassen,
    an: function () { return stand() === '1' || stand() === 'probe' || stand() === 'konto'; },
    setze: setze, datensatz: function (name, fn) { return mitStand(name, fn, true); }, datensatzWeg: loeschen,
    serien: function () { return mitStand(stand() === 'konto' ? welcher() : 'gast', function (z) { return { r: z.termine.filter(function (t) { return t.regel; }) }; }); },
    weg: function () { return loeschen(welcher()).then(function () { setze(''); }); }
  };

  // Von index.html direkt beim Start aufgerufen, damit die Knöpfe ab dem ersten Bild reagieren
  apGast.oberflaeche = function () {
    var $ = function (id) { return document.getElementById(id); }, wege = $('anWege'), link = $('anLink'), person = $('anPerson'), note = $('anNote'), mail = $('anMail'), code = $('anCode');
    if (!wege || !$('anPwZeigen')) return;   // mitten im Update kann kurz noch die alte Seite im Speicher liegen. AP selbst muss dann trotzdem starten.
    var noteOrt = note.nextElementSibling;
    function blick(x) {
      $('einrichten').querySelectorAll('.an-teil').forEach(function (b) { b.hidden = b !== x; }); note.textContent = ''; $('einrichten').scrollTop = 0;
      // Meldungen stehen im Formular direkt unter den Feldern, sonst unten auf der Seite
      var vor = x === mail ? $('anHilfe') : x && x.querySelector('button[type=submit]') || noteOrt; vor.parentNode.insertBefore(note, vor);
    }
    // drin: AP läuft schon (Gast, Konto oder mit AP-Link verbunden) und es geht nur ums Anmelden. Dann gibt es einen Weg zurück und keinen Neuanfang.
    function modus(drin) {
      $('anGast').hidden = $('anProbe').hidden = drin; $('anAbbruch').hidden = !drin;
      var verbinden = drin && !apGast.an(); $('anAlterLink').hidden = verbinden; $('anVerbinden').hidden = !verbinden;
    }
    window.apAnmeldeBlick = function (was, drin) { modus(!!drin); if (drin) { if (typeof blattZu === 'function') blattZu(); document.body.classList.add('ohne-code'); } blick(was === 'link' ? link : was === 'mail' ? mail : was === 'code' ? code : wege); };
    apKonto.anmeldeseite(blick);
    $('anMailZurueck').onclick = function () { blick(wege); };
    $('anAbbruch').onclick = function () { apKonto.abbruch(); document.body.classList.remove('ohne-code'); };
    $('anAlterLink').onclick = function () { blick(link); };
    $('anZurueck').onclick = function () { $('einrHinweis').textContent = ''; blick(wege); };
    function los(art) {
      var b = [$('anGast'), $('anProbe'), $('anGoogle'), $('anMailKnopf')]; b.forEach(function (x) { x.disabled = true; });
      note.textContent = 'Einen Moment …';
      return starten(art).then(function () { location.replace(location.pathname); }, function (e) { b.forEach(function (x) { x.disabled = false; }); note.textContent = e && e.text || 'Das hat nicht geklappt. Versuch es bitte nochmal.'; });
    }
    $('anProbe').onclick = function () { los('probe'); };
    var ios = (/iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
    $('anIos').hidden = !ios;
    $('anGast').onclick = function () { blick(person); };
    $('anPersonZurueck').onclick = function () { blick(wege); };
    person.querySelectorAll('[data-design]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.design === document.documentElement.getAttribute('data-thema')));
      b.onclick = function () {
        try { localStorage.setItem('ap_thema', b.dataset.design); localStorage.removeItem('ap_akzent'); } catch (e) {}
        apFarben(); person.querySelectorAll('[data-design]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      };
    });
    $('anFertig').onclick = function () {
      var n = $('anName').value.replace(/\s+/g, ' ').trim().slice(0, 30);
      try { if (n) localStorage.setItem('ap_name', n); } catch (e) {}
      blick(wege); los('gast');
    };
    $('anName').onkeydown = function (e) { if (e.key === 'Enter') $('anFertig').click(); };

    // ── Einstellungen: oben steht immer, wo die Daten liegen ──
    if (apGast.an()) document.documentElement.setAttribute('data-gast', '');
    var s = stand(), blatt = $('blattThema'), kopf = blatt && blatt.querySelector('.blattkopf');
    if (!s || !kopf) return;
    if (s === 'konto') { apKonto.einstellungen(kopf); apKonto.starten(); erinnern(); setInterval(erinnern, 20000); return; }
    var box = el('div', 'gastbox'), reihe = el('div', 'modi sicherheit');
    function knopf(t, fn) { var b = el('button', null, t); b.type = 'button'; b.onclick = fn; reihe.appendChild(b); return b; }
    box.appendChild(el('b', null, s === 'probe' ? 'Du probierst AP gerade aus' : s === 'alt' ? 'Gast-Daten auf diesem Gerät' : 'Du nutzt AP als Gast'));
    box.appendChild(el('p', null, s === 'probe' ? 'Das sind Beispiele. Sie liegen nur auf diesem Gerät und verschwinden, wenn du richtig anfängst.'
      : s === 'alt' ? 'Deine Einträge aus der Gast-Zeit liegen noch hier. Du kannst sie in dein Google-Konto übernehmen.'
      : 'Alles liegt nur in diesem Browser auf diesem Gerät. Löschst du die Browser-Daten oder nutzt AP lange nicht, kann es weg sein. Mach dir ab und zu eine Sicherung (weiter unten).'));
    var frage = { probe: 'Beispiele löschen und leer als Gast anfangen?', alt: 'Gast-Daten von diesem Gerät löschen?\n\nWas du nicht übernommen hast, ist danach weg.', '1': 'Alle Gast-Daten löschen?\n\nTermine, Listen und Verlauf sind danach weg und lassen sich ohne Sicherung nicht zurückholen.' }[s];
    if (s === 'alt') knopf('Gast-Daten übernehmen', function () { if (window.apGastUebernehmen) apGastUebernehmen(); else window.addEventListener('load', function () { apGastUebernehmen(); }, { once: true }); });
    else knopf('Konto anlegen', function () { apAnmeldeBlick('', true); });
    knopf(s === 'probe' ? 'Leer als Gast anfangen' : 'Gast-Daten löschen', function () {
      if (!confirm(frage)) return;
      apGast.weg().then(function () {
        if (s !== 'alt') Object.keys(localStorage).forEach(function (n) { if (/^ap_(c_|verlauf|schule|ziele|oft|name|tagesplan)/.test(n)) localStorage.removeItem(n); });
        return s === 'probe' ? starten('gast') : null;
      }).then(function () { location.replace(location.pathname); }, function () { toast('Das hat nicht geklappt. Versuch es nochmal.'); });
    });
    box.appendChild(reihe); kopf.parentNode.insertBefore(box, kopf.nextSibling);

    // ── Erinnern, solange AP offen ist. Was in der Zwischenzeit war, steht beim nächsten Öffnen da. ──
    if (s !== '1') return;
    function erinnern() {
      var jetzt = Date.now(), ab = Number(localStorage.getItem('ap_gast_erinnert')) || jetzt;
      if (jetzt - ab > 86400000) ab = jetzt - 86400000;
      anfrage({ aktion: 'termine', von: new Date(ab - 3600000).toISOString(), bis: new Date(jetzt + 29 * 86400000).toISOString() }).then(function (r) {
        if (!r.termine) return;
        localStorage.setItem('ap_gast_erinnert', String(jetzt));
        r.termine.forEach(function (t) {
          var st = new Date(t.start).getTime();
          if (!(t.vorher || []).some(function (m) { var z = st - m * 60000; return z > ab && z <= jetzt; })) return;
          zeige(zeile('ap', jetzt), { typ: 'geaendert', text: st > jetzt ? 'Gleich ist es so weit.' : 'Jetzt ist es so weit.', termin: t }); haptik(true); toast((st > jetzt ? 'Gleich: ' : 'Jetzt: ') + t.titel);
        });
      });
    }
    erinnern(); setInterval(erinnern, 20000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) erinnern(); });
  };
})();
