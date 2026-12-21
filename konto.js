// AP – AP-Konto mit E-Mail: Der Kalender läuft weiter auf dem Gerät (gast.js), Änderungen gehen im Hintergrund zum Server und zu den anderen Geräten.
//  • Kalenderstand und Vormerkungen liegen im selben Datensatz und werden zusammen gespeichert. Es geht nichts dazwischen verloren.
//  • Der Schlüssel unten ist öffentlich gedacht. Was jemand sehen darf, entscheidet die Datenbank (zukunft/supabase.sql).
//  • Noch nicht freigegeben: Der Knopf erscheint nur mit #konto in der Adresse (merkt sich das Gerät).
(function () {
  'use strict';
  var URL_ = 'https://oqrxjdlevyqfhzcpzsoz.supabase.co', KEY = 'sb_publishable_xo3JYXohksuaNgk9UrpOLA__5kln238', FREI = false;
  var NEBENSACHE = { pos: 1, geaendert: 1, zeit: 1, cid: 1, wiederAb: 1 };
  var FELD = { titel: 'Titel', text: 'Text', start: 'Zeit', ende: 'Ende', vorher: 'Erinnerung', erledigt: 'Abgehakt', name: 'Name', beschr: 'Notiz', regel: 'Wiederholung', wieder: 'Wiederholung', tage: 'Tage' };
  function $(id) { return document.getElementById(id); }
  function lies(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function schreib(k, v) { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); }
  function sichtbar() {
    if (/(^#|&)konto$/.test(location.hash)) { try { localStorage.setItem('ap_konto_probe', '1'); } catch (e) {} history.replaceState(null, '', location.pathname); }
    try { return FREI || localStorage.getItem('ap_konto_probe') === '1'; } catch (e) { return FREI; }
  }
  function wer() { return lies('ap_konto') || {}; }   // { id, mail } – bleibt auch, wenn die Anmeldung abgelaufen ist
  function satz() { return 'konto:' + wer().id; }
  var teile = null, netz = null, ab = null, laeuft = null, nochmal = false, uhr = null, zustand = { art: '', offen: 0, konflikte: [] }, gemeldet = {};

  function laden() {
    if (teile) return teile;
    teile = Promise.all(['konto-daten.js', 'abgleich.js', 'supabase-netz.js'].map(function (q) { return new Promise(function (ja, nein) { var s = document.createElement('script'); s.src = q; s.onload = ja; s.onerror = function () { s.remove(); nein(new Error('laden')); }; document.head.appendChild(s); }); }))
      .then(function () {
        netz = new ApSupabaseNetz({ url: URL_, key: KEY, ablage: { lies: function () { return lies('ap_konto_sitzung'); }, schreib: function (s) { schreib('ap_konto_sitzung', s); } } });
        ab = new ApAbgleich(speicher, netz);
      });
    teile.catch(function () { teile = null; });
    return teile;
  }

  // Speicher für abgleich.js: sammelt bei jedem Zugriff zuerst ein, was sich am Kalender geändert hat, alles in EINER Transaktion.
  var fremdes = false;
  var speicher = {
    lies: function () { return apGast.datensatz(satz(), function (z) { return { r: z.abgleich }; }); },
    aendern: function (fn) {
      return apGast.datensatz(satz(), function (z) {
        var s = z.abgleich || ApAbgleich.leer(), weg = {}, D = ApKontoDaten;
        s.offen.forEach(function (a) { if (a.loeschen) weg[a.id] = 1; });
        var alt = ApAbgleich.ansicht(s), jetzt = D.zuEintraegen(z, alt, function (id) { return !weg[id] && !(s.zeilen[id] && s.zeilen[id].geloescht); });
        D.unterschied(alt, jetzt).forEach(function (a) { a.nr = ApAbgleich.nummer(); a.basis = s.zeilen[a.id] ? s.zeilen[a.id].rev : 0; s.offen.push(a); });
        var vor = ApAbgleich.ansicht(s); fn(s); var nach = ApAbgleich.ansicht(s), felder = {};
        Object.keys(nach).forEach(function (id) { felder[id] = nach[id].felder; });
        if (D.unterschied(vor, felder).length) { D.inZustand(z, nach); fremdes = true; }
        z.abgleich = s;
        return { geaendert: true };
      });
    }
  };

  function sync() {
    if (apGast.stand() !== 'konto') return Promise.resolve();
    if (laeuft) { nochmal = true; return laeuft; }
    clearTimeout(uhr);
    laeuft = laden().then(function () { return speicher.aendern(function () {}); }).then(function () { return ab.abgleichen(); })
      .then(function () { zustand.art = 'gut'; zustand.wann = Date.now(); }, function (e) { zustand.art = e && e.abgemeldet ? 'abgemeldet' : e && e.netz ? 'netz' : 'fehler'; if (zustand.art === 'fehler') console.warn('AP-Konto: ' + (e && e.message)); })
      .then(function () { return ab ? aufraeumen() : null; }).catch(function () { zustand.art = 'fehler'; })
      .then(function () {
        laeuft = null; malen();
        if (fremdes) { fremdes = false; if (typeof auffrischen === 'function') { auffrischen(true); if (typeof aktiv !== 'undefined' && aktiv !== 'kal' && aktiv !== 'chat' && typeof aktualisieren === 'function') aktualisieren(); } }
        if (nochmal) { nochmal = false; return sync(); }
      });
    return laeuft;
  }
  function anstossen() { clearTimeout(uhr); uhr = setTimeout(sync, 600); }

  // Streit um Nebensachen (Reihenfolge, Zeitstempel) nicht zeigen. Der Rest wartet auf eine Entscheidung.
  function aufraeumen() {
    return ab.stand().then(function (s) {
      zustand.offen = s.offen;
      zustand.konflikte = s.konflikte.filter(function (k) {
        var egal = k.art === 'feld' && Object.keys(k.felder).every(function (f) { return NEBENSACHE[f]; });
        if (egal) ab.konfliktErledigt(k.nr);
        return !egal;
      });
      var neu = zustand.konflikte.filter(function (k) { return !gemeldet[k.nr]; }); neu.forEach(function (k) { gemeldet[k.nr] = 1; });
      if (neu.length) toast('Auf zwei Geräten geändert. Wähle in den Einstellungen, was gilt.');
    });
  }
  function wert(f, v) {
    if (v === null || v === undefined || v === '') return 'leer';
    if (v === true) return 'ja'; if (v === false) return 'nein';
    if (/^\d{4}-\d\d-\d\dT/.test(v)) { var d = new Date(v); return d.getDate() + '.' + (d.getMonth() + 1) + '. ' + hhmm(d); }
    return typeof v === 'object' ? 'geändert' : String(v);
  }
  function konfliktKarte(k) {
    var b = el('div', 'streit'), g = k.ganz || {}, name = '„' + (g.titel || g.text || g.name || 'Eintrag') + '“', r = el('div', 'modi sicherheit'), felder = {};
    if (k.art === 'feld') Object.keys(k.felder).forEach(function (f) { felder[f] = k.felder[f].hier; });
    var zeilen = k.art === 'feld' ? Object.keys(k.felder).filter(function (f) { return !NEBENSACHE[f] && !(f === 'ende' && k.felder.start); }).map(function (f) { return (FELD[f] || (f.indexOf('a|') === 0 ? 'Einzelner Termin' : f.indexOf('d|') === 0 ? 'Häkchen' : f)) + ': hier ' + wert(f, k.felder[f].hier) + ', auf dem anderen Gerät ' + wert(f, k.felder[f].dort); }).join('. ') + '.'
      : k.art === 'geaendert' ? 'Du hast das hier gelöscht, auf einem anderen Gerät wurde es geändert. Es ist noch da.' : 'Du hast das hier geändert, auf einem anderen Gerät wurde es gelöscht.';
    b.appendChild(el('b', null, name)); b.appendChild(el('p', null, zeilen));
    function knopf(t, tun) { var x = el('button', null, t); x.type = 'button'; x.onclick = function () { x.disabled = true; Promise.resolve(tun && tun()).then(function () { return ab.konfliktErledigt(k.nr); }).then(sync, function () { x.disabled = false; toast('Das hat nicht geklappt.'); }); }; r.appendChild(x); }
    if (k.art === 'feld') { knopf('Von diesem Gerät nehmen', function () { return ab.aendern(k.id, felder); }); knopf('So lassen'); }
    else if (k.art === 'geaendert') { knopf('Trotzdem löschen', function () { return ab.loeschen(k.id); }); knopf('Behalten'); }
    else { knopf('Wiederherstellen', function () { return ab.aendern(k.id.replace(/@geraet$/, '') + Math.random().toString(36).slice(2, 6) + (/@geraet$/.test(k.id) ? '@geraet' : ''), g); }); knopf('Gelöscht lassen'); }
    b.appendChild(r); return b;
  }

  // ── Einstellungen ──
  var box = null, info = null, streit = null, neuAn = null, geraete = null;
  function malen() {
    if (!box) return;
    var n = zustand.offen;
    info.textContent = zustand.art === 'gut' ? (n ? n + (n === 1 ? ' Änderung wartet' : ' Änderungen warten') + ' noch auf den Server.' : 'Alles gespeichert und auf deinen Geräten gleich.')
      : zustand.art === 'netz' ? 'Gerade keine Verbindung. Auf diesem Gerät ist alles gespeichert' + (n ? ', ' + n + (n === 1 ? ' Änderung geht' : ' Änderungen gehen') + ' später raus.' : '.')
      : zustand.art === 'abgemeldet' ? 'Dieses Gerät ist abgemeldet. Deine Einträge sind hier noch da, werden aber nicht mehr abgeglichen.'
      : zustand.art === 'fehler' ? 'Der Abgleich hat gerade nicht geklappt. Auf diesem Gerät ist alles gespeichert, ich versuche es wieder.' : 'Ich gleiche ab …';
    neuAn.hidden = zustand.art !== 'abgemeldet';
    streit.textContent = ''; zustand.konflikte.forEach(function (k) { streit.appendChild(konfliktKarte(k)); });
  }
  function geraeteMalen() {
    geraete.textContent = 'Einen Moment …';
    return laden().then(function () { return netz.geraete(); }).then(function (l) {
      geraete.textContent = '';
      var ich = (lies('ap_konto_sitzung') || {}).geraet;
      l.sort(function (a, b) { return (b.id === ich) - (a.id === ich); }).forEach(function (g) {
        var z = el('div', 'geraet'), t = el('div'), d = new Date(g.zuletzt);
        t.appendChild(el('b', null, g.name || 'Unbekanntes Gerät')); t.appendChild(el('span', null, g.id === ich ? 'Dieses Gerät' : 'Zuletzt aktiv: ' + tagName(d) + ', ' + hhmm(d) + ' Uhr')); z.appendChild(t);
        if (g.id !== ich) {
          var b = el('button', null, 'Abmelden'); b.type = 'button'; b.setAttribute('aria-label', (g.name || 'Gerät') + ' abmelden');
          b.onclick = function () {
            if (!confirm('„' + (g.name || 'Gerät') + '“ abmelden?\n\nDas Gerät bekommt ab sofort nichts Neues mehr. Was schon darauf gespeichert ist, bleibt dort liegen.')) return;
            b.disabled = true; netz.geraetAbmelden(g.id).then(geraeteMalen, function () { b.disabled = false; toast('Das hat nicht geklappt. Bist du online?'); });
          };
          z.appendChild(b);
        }
        geraete.appendChild(z);
      });
    }).catch(function (e) { geraete.textContent = e && e.abgemeldet ? 'Melde dich neu an, um deine Geräte zu sehen.' : 'Deine Geräte kann ich nur mit Verbindung zeigen.'; });
  }
  function abmelden() {
    var n = zustand.offen;
    if (!confirm('Auf diesem Gerät abmelden?\n\n' + (n || zustand.art === 'abgemeldet' ? 'Achtung: Es gibt Änderungen, die vielleicht noch nicht beim Server sind. Sie wären dann weg.' : 'Deine Termine und Listen bleiben im Konto und kommen beim nächsten Anmelden wieder.'))) return;
    laden().then(function () { return netz.abmelden(); }).then(function () { return apGast.datensatzWeg(satz()); }).then(function () {
      apGast.setze(''); schreib('ap_konto', null);
      Object.keys(localStorage).forEach(function (k) { if (/^ap_(c_|verlauf|ziele|oft|name|tagesplan|gast_erinnert)/.test(k)) localStorage.removeItem(k); });
      location.replace(location.pathname);
    }, function () { toast('Das hat nicht geklappt. Versuch es nochmal.'); });
  }
  function einstellungen(kopf) {
    box = el('div', 'gastbox'); box.id = 'kontoBox'; info = el('p'); info.setAttribute('role', 'status'); streit = el('div'); geraete = el('div', 'geraete');
    var reihe = el('div', 'modi sicherheit'), b1 = el('button', null, 'Meine Geräte'), b2 = el('button', null, 'Abmelden'); neuAn = el('button', null, 'Neu anmelden');
    [neuAn, b1, b2].forEach(function (b) { b.type = 'button'; reihe.appendChild(b); });
    b1.onclick = geraeteMalen; b2.onclick = abmelden; neuAn.onclick = function () { if (typeof blattZu === 'function') blattZu(); document.body.classList.add('ohne-code'); apAnmeldeBlick('mail'); $('anMailAdresse').value = wer().mail || ''; };
    box.appendChild(el('b', null, 'AP-Konto')); box.appendChild(el('p', 'kontomail', wer().mail || ''));
    [info, streit, reihe, geraete].forEach(function (x) { box.appendChild(x); });
    box.appendChild(el('p', 'klein', 'Termine, Listen und Gewohnheiten sind auf allen Geräten gleich. Schule, Chatverlauf und Aussehen liegen nur auf diesem Gerät.'));
    kopf.parentNode.insertBefore(box, kopf.nextSibling); malen();
  }

  // ── Anmelden ──
  function geraetName() {
    var u = navigator.userAgent, g = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows-PC' : 'Gerät';
    return g + ' · ' + (/Edg\//.test(u) ? 'Edge' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : 'Safari');
  }
  function hash(t) { for (var h = 5381, i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }   // wie kontoKennung()
  function gastMitnehmen(id) {
    return apGast.datensatz('gast', function (z) { return { r: z }; }).then(function (g) {
      var p = g.props, da = g.termine.length || Object.keys(p).some(function (k) { return /^AP_(LISTE|ZIELE)/.test(k) && p[k] !== '[]'; });
      if (!da || !confirm('Auf diesem Gerät liegen Einträge aus der Gast-Zeit. In dein AP-Konto übernehmen?\n\nMit „Abbrechen“ bleiben sie nur hier als Gast.')) return;
      return apGast.datensatz('konto:' + id, function (z) { ApKontoDaten.dazulegen(z, g); return { geaendert: true }; }).then(function () {
        var s = lies('ap_schule') || {}, von = hash('gast:|' + apGast.CODE), nach = hash('konto:' + id + '|' + apGast.CODE);
        if (s[von] && !s[nach]) { s[nach] = s[von]; schreib('ap_schule', s); }
        return apGast.datensatzWeg('gast');
      });
    });
  }
  function anmeldeseite(blick) {
    var knopf = $('anMailKnopf'), form = $('anMail'), note = $('anNote'), mail = $('anMailAdresse'), pw = $('anPasswort'), neu = $('anNeuesKonto');
    knopf.hidden = !sichtbar();
    var anlegen = false;
    function art(n) {
      anlegen = n; $('anMailTitel').textContent = n ? 'Neues AP-Konto' : 'Mit E-Mail anmelden'; $('anMailOk').textContent = n ? 'Konto anlegen' : 'Anmelden';
      neu.textContent = n ? 'Ich habe schon ein Konto' : 'Neues Konto anlegen'; pw.autocomplete = n ? 'new-password' : 'current-password'; $('anPwHinweis').hidden = !n; note.textContent = '';
    }
    knopf.onclick = function () { art(false); blick(form); laden().catch(function () {}); };
    neu.onclick = function () { art(!anlegen); };
    form.onsubmit = function () {
      var m = mail.value.trim(), p = pw.value;
      if (!/^\S+@\S+\.\S+$/.test(m)) { note.textContent = 'Schau nochmal auf die E-Mail-Adresse.'; mail.focus(); return false; }
      if (anlegen && p.length < 10) { note.textContent = 'Das Passwort braucht mindestens 10 Zeichen.'; pw.focus(); return false; }
      if (!p) { note.textContent = 'Gib noch dein Passwort ein.'; pw.focus(); return false; }
      var alle = form.querySelectorAll('button, input'); alle.forEach(function (x) { x.disabled = true; }); note.textContent = 'Einen Moment …';
      laden().then(function () { return netz.anmelden(m, p, geraetName(), anlegen); }).then(function (r) {
        pw.value = '';
        if (r.bestaetigen) { alle.forEach(function (x) { x.disabled = false; }); art(false); note.textContent = 'Fast fertig: Tippe auf den Link in der Mail, die gerade an dich rausgeht. Danach meldest du dich hier an.'; return; }
        return (apGast.stand() === 'konto' && wer().id === r.konto ? Promise.resolve() : gastMitnehmen(r.konto)).then(function () {
          var vorher = wer().id; schreib('ap_konto', { id: r.konto, mail: m }); apGast.setze('konto');
          if (vorher !== r.konto) ['ap_verlauf', 'ap_ziele'].forEach(function (k) { localStorage.removeItem(k); });
          localStorage.setItem('ap_willkommen', '1'); localStorage.setItem('ap_neu', '999');
          if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
          note.textContent = 'Ich hole deine Daten …';
          return sync();
        }).then(function () { location.replace(location.pathname); });
      }).catch(function (e) {
        alle.forEach(function (x) { x.disabled = false; });
        note.textContent = e && e.netz ? 'Keine Verbindung zum Server. Versuch es gleich nochmal.' : e && e.falsch ? e.message : 'Das hat nicht geklappt. Versuch es bitte nochmal.';
      });
      return false;
    };
  }

  window.apKonto = {
    id: function () { return wer().id || ''; }, satz: satz, anstossen: anstossen, sync: sync, einstellungen: einstellungen, anmeldeseite: anmeldeseite,
    starten: function () {   // nach dem Aufbau der App, wenn AP mit einem Konto läuft
      setTimeout(sync, 300);
      setInterval(function () { if (!document.hidden) sync(); }, 60000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) sync(); });
      window.addEventListener('online', sync);
    }
  };
})();
