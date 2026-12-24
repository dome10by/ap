// AP – AP-Konto mit E-Mail: Der Kalender läuft weiter auf dem Gerät (gast.js), Änderungen gehen im Hintergrund zum Server und zu den anderen Geräten.
//  • Kalenderstand und Vormerkungen liegen im selben Datensatz und werden zusammen gespeichert. Es geht nichts dazwischen verloren.
//  • Der Schlüssel unten ist öffentlich gedacht. Was jemand sehen darf, entscheidet die Datenbank (zukunft/supabase.sql).
//  • Hat das Konto einen Google-Teil (Tabelle ap_google), läuft AP damit wie bisher. Den AP-Link muss niemand mehr einfügen.
(function () {
  'use strict';
  var URL_ = 'https://oqrxjdlevyqfhzcpzsoz.supabase.co', KEY = 'sb_publishable_xo3JYXohksuaNgk9UrpOLA__5kln238';
  var NEBENSACHE = { pos: 1, geaendert: 1, zeit: 1, cid: 1, wiederAb: 1 };
  var FELD = { titel: 'Titel', text: 'Text', start: 'Zeit', ende: 'Ende', vorher: 'Erinnerung', erledigt: 'Abgehakt', name: 'Name', beschr: 'Notiz', regel: 'Wiederholung', wieder: 'Wiederholung', tage: 'Tage' };
  function $(id) { return document.getElementById(id); }
  function lies(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function schreib(k, v) { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); }
  function wer() { return lies('ap_konto') || {}; }   // { id, mail } – bleibt auch, wenn die Anmeldung abgelaufen ist
  function satz() { return 'konto:' + wer().id; }
  var teile = null, netz = null, ab = null, laeuft = null, nochmal = false, uhr = null, zustand = { art: '', offen: 0, konflikte: [] }, gemeldet = {};

  function skript(q) { return new Promise(function (ja, nein) { var s = document.createElement('script'); s.src = q; s.onload = ja; s.onerror = function () { s.remove(); nein(new Error('laden')); }; document.head.appendChild(s); }); }
  function laden() {
    if (teile) return teile;
    teile = Promise.all(['konto-daten.js', 'abgleich.js', 'supabase-netz.js'].map(skript))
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
      Object.keys(localStorage).forEach(function (k) { if (/^ap_(c_|chef|verlauf|ziele|oft|name|tagesplan|gast_erinnert)/.test(k)) localStorage.removeItem(k); });
      location.replace(location.pathname);
    }, function () { toast('Das hat nicht geklappt. Versuch es nochmal.'); });
  }
  function einstellungen(kopf) {
    box = el('div', 'gastbox'); box.id = 'kontoBox'; info = el('p'); info.setAttribute('role', 'status'); streit = el('div'); geraete = el('div', 'geraete');
    var reihe = el('div', 'modi sicherheit'), b1 = el('button', null, 'Meine Geräte'), b2 = el('button', null, 'Abmelden'); neuAn = el('button', null, 'Neu anmelden');
    [neuAn, b1, b2].forEach(function (b) { b.type = 'button'; reihe.appendChild(b); });
    b1.onclick = geraeteMalen; b2.onclick = abmelden; neuAn.onclick = function () { apAnmeldeBlick('', true); $('anMailAdresse').value = wer().mail || ''; };
    box.appendChild(el('b', null, 'AP-Konto')); box.appendChild(el('p', 'kontomail', wer().mail || ''));
    [info, streit, reihe, geraete].forEach(function (x) { box.appendChild(x); });
    box.appendChild(el('p', 'klein', 'Termine, Listen und Gewohnheiten sind auf allen Geräten gleich. Chatverlauf und Aussehen liegen nur auf diesem Gerät.'));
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
  // Ein AP, das schon mit AP-Link läuft, an ein Konto hängen. Nur auf ausdrücklichen Wunsch (Einstellungen, Sicherheit),
  // sonst landete auf einem geteilten Gerät ein fremder Code im eigenen Konto.
  var fuerAP = false;
  function laeuftMitLink() { return !GAST && !!K; }
  function verbinden() { fuerAP = true; apAnmeldeBlick('', true); }
  function merkeGoogle(konto, mail) { schreib('ap_konto', { id: konto, mail: mail, google: true, gu: API, gk: hash(API + '|' + K) }); }
  // Erst fragen, ob der Code wirklich gilt. Ein falscher würde das Konto auf allen Geräten unbrauchbar machen.
  function codeInsKonto() {
    return api({ aktion: 'pruefen' }).then(function (p) {
      if (!p || !p.ok) { var f = new Error('Dein AP-Code gilt nicht mehr. Öffne zuerst AP mit deinem neuen Link.'); f.falsch = true; throw f; }
      return netz.googleTeilMerken(API, K);
    });
  }
  function anhaengen(r, mail) {
    return netz.googleTeil().then(function (t) {
      if (t && t.adresse !== API && !confirm('Dein Konto gehört schon zu einem anderen AP. Stattdessen mit dem AP auf diesem Gerät verbinden?')) { var f = new Error('Nichts geändert.'); f.falsch = true; throw f; }
      return t && t.adresse === API && t.code === K ? null : codeInsKonto();
    }).then(function () {
      merkeGoogle(r.konto, mail); fuerAP = false; apAnmeldeBlick(''); document.body.classList.remove('ohne-code');
      toast('Geschafft. Auf neuen Geräten meldest du dich jetzt einfach an.');
      window.dispatchEvent(new Event('ap-konto'));
    }, function (e) { return netz.abmelden().then(function () { throw e; }); });   // halb verbunden bleibt nichts zurück
  }
  // Nach jeder Anmeldung: Gehört zum Konto ein Google-Teil, läuft AP damit wie bisher. Sonst mit dem Konto selbst.
  function eingeloggt(r, mail, note) {
    note.textContent = 'Ich hole deine Daten …';
    if (fuerAP && laeuftMitLink()) return anhaengen(r, mail);
    return netz.googleTeil().then(function (t) {
      var vorher = wer().id;
      localStorage.setItem('ap_willkommen', '1'); localStorage.setItem('ap_neu', '999');
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
      if (t) {
        schreib('ap_konto', { id: r.konto, mail: mail, google: true, gu: t.adresse, gk: hash(t.adresse + '|' + t.code) });
        if (apGast.stand() === 'konto') apGast.setze('');
        codeNehmen(t);
        return;
      }
      return (apGast.stand() === 'konto' && vorher === r.konto ? Promise.resolve() : gastMitnehmen(r.konto)).then(function () {
        schreib('ap_konto', { id: r.konto, mail: mail }); apGast.setze('konto');
        if (vorher !== r.konto) ['ap_verlauf', 'ap_ziele'].forEach(function (k) { localStorage.removeItem(k); });
        return sync();
      });
    }).then(function () { location.replace(location.pathname); });
  }
  function codeNehmen(t) {
    localStorage.setItem('ap_u', t.adresse); localStorage.setItem('ap_k', t.code);
    document.cookie = 'ap_k=' + t.code + '; max-age=315360000; path=/; secure; samesite=strict';
  }
  function zufall(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return b64(a); }
  function b64(a) { return btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function zurueckAdresse() { return location.origin + location.pathname; }
  function googleLos(note) {
    if (!window.crypto || !crypto.subtle) { note.textContent = 'Dieser Browser kann die Anmeldung mit Google nicht. Nimm Safari oder Chrome.'; return; }
    var v = zufall(48);
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)).then(function (h) {
      sessionStorage.setItem('ap_pkce', v); localStorage.setItem('ap_pkce', v);   // iPhone-App kann beim Zurückkommen ein neues Fenster sein
      if (fuerAP) localStorage.setItem('ap_pkce_ap', '1'); else localStorage.removeItem('ap_pkce_ap');
      return laden().then(function () { location.assign(netz.googleAdresse(zurueckAdresse(), b64(new Uint8Array(h)))); });
    }).catch(function () { note.textContent = 'Keine Verbindung zum Server. Versuch es gleich nochmal.'; });
  }
  function googleZurueck(note, blick) {
    var q = new URLSearchParams(location.search), c = q.get('code'), f = q.get('error_description') || q.get('error');
    if (!c && !f) return false;
    var v = sessionStorage.getItem('ap_pkce') || localStorage.getItem('ap_pkce');
    fuerAP = localStorage.getItem('ap_pkce_ap') === '1';
    ['ap_pkce', 'ap_pkce_ap'].forEach(function (n) { sessionStorage.removeItem(n); localStorage.removeItem(n); }); history.replaceState(null, '', location.pathname);
    // Läuft AP hier schon, ist die Anmeldeseite gleich wieder zu. Dann steht die Meldung unten in AP.
    function melde(t) { note.textContent = t; if (!document.body.classList.contains('ohne-code')) toast(t); }
    document.body.classList.add('ohne-code'); blick(null);
    if (f || !v) { blick($('anWege')); var warum = f && /einladung/i.test(f) ? 'AP ist gerade nur auf Einladung. Frag Dominic, ob er deine Adresse freischaltet.' : f ? 'Google hat die Anmeldung abgebrochen.' : 'Die Anmeldung mit Google ist abgelaufen. Versuch es nochmal.'; note.textContent = warum; fuerAP = false; var sagen = function () { setTimeout(function () { melde(warum); }, 400); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sagen); else sagen(); return true; }   // erst wenn AP steht, sonst geht die Meldung auf langsamen Geräten verloren
    note.textContent = 'Einen Moment …';
    laden().then(function () { return netz.googleEnde(c, v, geraetName()); }).then(function (r) { return eingeloggt(r, r.mail || '', note); })
      .catch(function (e) { fuerAP = false; blick($('anWege')); melde(fehlerText(e)); });
    return true;
  }
  function fehlerText(e) { return e && e.oft ? 'Das ging zu schnell hintereinander. Warte eine Minute und versuch es nochmal.' : e && e.netz ? 'Keine Verbindung zum Server. Versuch es gleich nochmal.' : e && e.falsch ? e.message : 'Das hat nicht geklappt. Versuch es bitte nochmal.'; }
  function anmeldeseite(blick) {
    var knopf = $('anMailKnopf'), form = $('anMail'), note = $('anNote'), mail = $('anMailAdresse'), pw = $('anPasswort'), neu = $('anNeuesKonto'), schon = $('anSchonKonto'), hilfe = $('anHilfe'), hinweis = $('anPwHinweis'), zeigen = $('anPwZeigen'), cform = $('anCode'), cfeld = $('anCodeFeld');
    var anlegen = true, wartet = '', vergessen = el('button', 'an-vergessen', 'Passwort vergessen?'), neuesPw = null;
    vergessen.type = 'button'; pw.parentNode.appendChild(vergessen);
    function art(n) {
      anlegen = n; $('anMailTitel').textContent = n ? 'Konto erstellen' : 'Anmelden'; $('anMailOk').textContent = n ? 'Konto erstellen' : 'Anmelden'; $('anPwLabel').textContent = n ? 'Passwort festlegen' : 'Passwort';
      neu.setAttribute('aria-pressed', String(n)); schon.setAttribute('aria-pressed', String(!n));
      pw.autocomplete = n ? 'new-password' : 'current-password'; vergessen.hidden = n; hilfe.hidden = true; note.textContent = ''; sichtbar(false); laenge();
    }
    function sichtbar(an) { pw.type = an ? 'text' : 'password'; zeigen.textContent = an ? 'Verbergen' : 'Anzeigen'; zeigen.setAttribute('aria-label', an ? 'Passwort verbergen' : 'Passwort anzeigen'); }
    function laenge() { var n = pw.value.length; hinweis.textContent = !anlegen ? 'Das Passwort, das du für AP festgelegt hast.' : !n ? 'Mindestens 10 Zeichen, am besten nur für AP.' : n < 10 ? 'Noch ' + (10 - n) + ' Zeichen.' : 'Lang genug.'; }
    function sperren(f, an) { f.querySelectorAll('button, input').forEach(function (x) { x.disabled = an; }); }
    knopf.onclick = function () { art(!wer().mail); blick(form); laden().catch(function () {}); };   // war hier schon jemand angemeldet, geht es gleich zum Anmelden
    $('anGoogle').onclick = function () { note.textContent = 'Einen Moment …'; googleLos(note); };
    neu.onclick = function () { art(true); }; schon.onclick = function () { art(false); };
    $('anHilfeNeu').onclick = function () { art(true); pw.focus(); };
    zeigen.onclick = function () { sichtbar(pw.type === 'password'); }; pw.oninput = laenge;
    function passwortSeite() {
      if (!neuesPw) neuesPw = laden().then(function () { return skript('passwort.js'); }).then(function () { return apPasswort({ netz: netz, note: note, blick: blick, geraet: geraetName(), fehlerText: fehlerText, zurueck: function () { art(false); blick(form); }, fertig: function (r, m) { return eingeloggt(r, m, note); } }); });
      neuesPw.catch(function () { neuesPw = null; });
      return neuesPw;
    }
    vergessen.onclick = function () {
      var m = mail.value.trim();
      hilfe.hidden = true;
      if (!/^\S+@\S+\.\S+$/.test(m)) { note.textContent = 'Gib oben zuerst deine E-Mail ein. Dann schicke ich dir einen Code.'; mail.focus(); return; }
      sperren(form, true); note.textContent = 'Einen Moment …';
      passwortSeite().then(function (s) { return s.schicken(m).then(function () { pw.value = ''; sperren(form, false); s.zeigen(m); }); })
        .catch(function (e) { sperren(form, false); note.textContent = fehlerText(e); });
    };
    $('anCodeSchon').onclick = function () { art(false); blick(form); };
    $('anCodeZurueck').onclick = function () { blick(form); };
    $('anCodeNochmal').onclick = function () { note.textContent = 'Einen Moment …'; laden().then(function () { return netz.codeNochmal(wartet); }).then(function () { note.textContent = 'Neuer Code ist unterwegs.'; }, function (e) { note.textContent = fehlerText(e); }); };
    cform.onsubmit = function () {
      var c = cfeld.value.replace(/\D/g, '');
      if (c.length < 6) { note.textContent = 'Der Code hat 6 Ziffern.'; cfeld.focus(); return false; }
      sperren(cform, true); note.textContent = 'Einen Moment …';
      laden().then(function () { return netz.bestaetigen(wartet, c, geraetName()); }).then(function (r) { cfeld.value = ''; sperren(cform, false); return eingeloggt(r, wartet, note); })
        .catch(function (e) { sperren(cform, false); note.textContent = fehlerText(e); });
      return false;
    };
    form.onsubmit = function () {
      var m = mail.value.trim(), p = pw.value;
      if (!/^\S+@\S+\.\S+$/.test(m)) { note.textContent = 'Schau nochmal auf die E-Mail-Adresse.'; mail.focus(); return false; }
      if (anlegen && p.length < 10) { note.textContent = 'Das Passwort braucht mindestens 10 Zeichen.'; pw.focus(); return false; }
      if (!p) { note.textContent = 'Gib noch dein Passwort ein.'; pw.focus(); return false; }
      hilfe.hidden = true; sichtbar(false); sperren(form, true); note.textContent = 'Einen Moment …';
      laden().then(function () { return netz.anmelden(m, p, geraetName(), anlegen); }).then(function (r) {
        pw.value = ''; sperren(form, false);
        if (r.bestaetigen) { wartet = m; blick(cform); $('anCodeText').textContent = r.nochOffen ? 'Deine Adresse ' + m + ' ist noch nicht bestätigt. Gib den Code aus der Mail ein oder lass dir einen neuen schicken.' : 'Ich habe einen Code an ' + m + ' geschickt. Schau auch im Spam-Ordner nach.'; cfeld.focus(); return; }
        return eingeloggt(r, m, note);
      }).catch(function (e) { sperren(form, false); note.textContent = fehlerText(e); hilfe.hidden = anlegen || !e || !e.falsch; });
      return false;
    };
    if (googleZurueck(note, blick)) return;
    // AP wurde neu gestartet, während der Code in der Mail-App geholt wurde (er gilt eine Stunde)
    var w = lies('ap_pw_neu');
    if (w && Date.now() - w.zeit < 3000000) setTimeout(function () { if (document.body.classList.contains('ohne-code') && !$('anWege').hidden) passwortSeite().then(function (s) { if (!$('anWege').hidden) s.zeigen(w.mail); }).catch(function () {}); }, 0);
    else if (w) schreib('ap_pw_neu', null);
  }
  // Läuft AP mit Google-Teil und Konto: Hat sich der Geheimcode geändert, merkt sich das Konto den neuen.
  // Nur für dasselbe AP. Wer hier ein anderes öffnet, behält sein Konto, wie es ist.
  function googleAbgleich() {
    var w = wer();
    if (!w.google || !laeuftMitLink() || !lies('ap_konto_sitzung') || w.gu !== API || w.gk === hash(API + '|' + K)) return;
    laden().then(codeInsKonto).then(function () { merkeGoogle(w.id, w.mail); }).catch(function () {});
  }
  // „Freunde einladen“ gibt es nur für das Konto, das in der Datenbank dafür eingetragen ist. Hier geht es nur ums Zeigen:
  // Wer den Punkt erzwingt, bekommt vom Server trotzdem keine Liste und kann niemanden einladen.
  var gefragt = false, bereit = null;
  function freundeZeigen() {
    if (!bereit) bereit = laden().then(function () { return skript('freunde.js'); }).then(function () { if (lies('ap_chef') === wer().id) apFreunde(netz); });   // der Server kann inzwischen Nein gesagt haben
    bereit.catch(function () { bereit = null; });
    return bereit;
  }
  function freunde() {
    var id = wer().id; if (!id || !lies('ap_konto_sitzung') || !window.apEinstSeite) return;
    if (lies('ap_chef') === id) freundeZeigen().catch(function () {});
    if (gefragt) return; gefragt = true;
    laden().then(function () { return netz.istChef(); }).then(function (ja) { schreib('ap_chef', ja ? id : null); if (ja) return freundeZeigen(); if (bereit) { bereit = null; apEinstSeite('freunde'); } })
      .catch(function (e) { if (e && (e.netz || e.abgemeldet)) gefragt = false; });
  }
  $('themaKnopf').addEventListener('click', freunde);
  window.addEventListener('ap-einst', function () { if ($('blattThema').classList.contains('an')) freunde(); });   // Einstellungen waren offen, bevor sie fertig geladen waren
  // Umgekehrt: Der Code wurde auf einem anderen Gerät gewechselt. Das Konto kennt den neuen schon.
  function codeHolen() {
    var w = wer(); if (!w.google || w.gu !== API || !lies('ap_konto_sitzung')) return;
    laden().then(function () { return netz.googleTeil(); }).then(function (t) {
      if (!t || t.adresse !== API || t.code === K) return;
      codeNehmen(t); w.gk = hash(t.adresse + '|' + t.code); schreib('ap_konto', w); location.replace(location.pathname);
    }).catch(function () {});
  }
  setTimeout(googleAbgleich, 4000);

  window.apKonto = {
    id: function () { return wer().id || ''; }, satz: satz, anstossen: anstossen, sync: sync, einstellungen: einstellungen, anmeldeseite: anmeldeseite,
    verbinden: verbinden, abbruch: function () { fuerAP = false; }, googleAbgleich: googleAbgleich, codeHolen: codeHolen, mail: function () { return wer().google ? wer().mail || 'dein Konto' : ''; },
    starten: function () {   // nach dem Aufbau der App, wenn AP mit einem Konto läuft
      setTimeout(sync, 300);
      setInterval(function () { if (!document.hidden) sync(); }, 60000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) sync(); });
      window.addEventListener('online', sync);
    }
  };
})();
