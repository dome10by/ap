// AP – AP-Konto mit E-Mail: Der Kalender läuft weiter auf dem Gerät (gast.js), Änderungen gehen im Hintergrund zum Server und zu den anderen Geräten.
//  • Kalenderstand und Vormerkungen liegen im selben Datensatz und werden zusammen gespeichert. Es geht nichts dazwischen verloren.
//  • Der Schlüssel unten ist öffentlich gedacht. Was jemand sehen darf, entscheidet die Datenbank (zukunft/supabase.sql).
//  • Hat das Konto einen Google-Teil (Tabelle ap_google), läuft AP damit wie bisher. Den AP-Link muss niemand mehr einfügen.
(function () {
  'use strict';
  var URL_ = 'https://oqrxjdlevyqfhzcpzsoz.supabase.co', KEY = 'sb_publishable_xo3JYXohksuaNgk9UrpOLA__5kln238';
  var NEBENSACHE = { pos: 1, geaendert: 1, zeit: 1, cid: 1, wiederAb: 1, plan: 1, zu: 1 };   // plan: wann AP etwas hingelegt hat, ist nur ein Vorschlag und keine Rückfrage wert
  var FELD = { titel: 'Titel', text: 'Text', start: 'Zeit', ende: 'Ende', vorher: 'Erinnerung', erledigt: 'Abgehakt', name: 'Name', beschr: 'Notiz', regel: 'Wiederholung', wieder: 'Wiederholung', tage: 'Tage', dauer: 'Dauer', bis: 'Frist', wichtig: 'Wichtig' };
  function $(id) { return document.getElementById(id); }
  function lies(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function schreib(k, v) { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); }
  function wer() { return lies('ap_konto') || {}; }   // { id, mail } – bleibt auch, wenn die Anmeldung abgelaufen ist
  function satz() { return 'konto:' + wer().id; }
  // Für dieses Konto läuft der Abgleich gerade. Meldet sich mittendrin jemand anderes an, gehört die Sitzung schon zum neuen Konto, die Einträge hier aber noch zum alten: Dann darf nichts mehr hin oder her
  var fuer = '';
  function stimmt() { var s = lies('ap_konto_sitzung'); return apGast.stand() === 'konto' && fuer === wer().id && !(s && s.konto && s.konto !== fuer); }
  function nur(fn) { return function (x) { if (stimmt()) return fn(x); var f = new Error('Anderes Konto.'); f.abgemeldet = true; return Promise.reject(f); }; }
  var teile = null, netz = null, ab = null, laeuft = null, nochmal = false, uhr = null, zustand = { art: '', offen: 0, konflikte: [] }, gemeldet = {};

  function skript(q) { return new Promise(function (ja, nein) { var s = document.createElement('script'); s.src = q; s.onload = ja; s.onerror = function () { s.remove(); nein(new Error('laden')); }; document.head.appendChild(s); }); }
  function laden() {
    if (teile) return teile;
    teile = Promise.all(['konto-daten.js', 'abgleich.js', 'supabase-netz.js'].map(skript))
      .then(function () {
        netz = new ApSupabaseNetz({ url: URL_, key: KEY, ablage: { lies: function () { return lies('ap_konto_sitzung'); }, schreib: function (s) { schreib('ap_konto_sitzung', s); } } });
        ab = new ApAbgleich(speicher, { senden: nur(function (l) { return netz.senden(l); }), holen: nur(function (seit) { return netz.holen(seit); }) });
      });
    teile.catch(function () { teile = null; });
    return teile;
  }

  // Speicher für abgleich.js: sammelt bei jedem Zugriff zuerst ein, was sich am Kalender geändert hat, alles in EINER Transaktion.
  var fremdes = false;
  function ort() { return laeuft && fuer ? 'konto:' + fuer : satz(); }
  var speicher = {
    lies: function () { return apGast.datensatz(ort(), function (z) { return { r: z.abgleich }; }); },
    aendern: function (fn) {
      return apGast.datensatz(ort(), function (z) {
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
    clearTimeout(uhr); fuer = wer().id; if (!stimmt()) { zustand.art = 'abgemeldet'; malen(); return Promise.resolve(); }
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
    if (f === 'wichtig') return v ? 'ja' : 'nein';
    if (v === null || v === undefined || v === '') return 'leer';
    if (f === 'dauer') return v + ' Minuten'; if (/^\d{4}-\d\d-\d\d$/.test(v)) return +v.slice(8) + '.' + +v.slice(5, 7) + '.';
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
    info.textContent = zustand.art === 'gut' ? (n ? n + (n === 1 ? ' Änderung ist' : ' Änderungen sind') + ' noch nicht im Konto gesichert.' : 'Alles gesichert.')
      : zustand.art === 'netz' ? 'Gerade keine Verbindung. Auf diesem Gerät ist alles gespeichert' + (n ? ', ' + n + (n === 1 ? ' Änderung geht' : ' Änderungen gehen') + ' später raus.' : '.')
      : zustand.art === 'abgemeldet' ? 'Dieses Gerät ist abgemeldet. Deine Einträge sind hier noch da, werden aber nicht mehr im Konto gesichert.'
      : zustand.art === 'fehler' ? 'Das Sichern im Konto hat gerade nicht geklappt. Auf diesem Gerät ist alles gespeichert, ich versuche es wieder.' : 'Ich sichere …';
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
    var n = zustand.offen, kid = wer().id;
    if (!confirm('Auf diesem Gerät abmelden?\n\n' + (n || zustand.art === 'abgemeldet' ? 'Achtung: Deine letzten Änderungen sind vielleicht noch nicht im Konto gesichert. Sie wären dann weg.' : 'Deine Termine und Listen bleiben im Konto und kommen beim nächsten Anmelden wieder.') + (gemerkt(lies('ap_merken'), hash('konto:' + wer().id)) ? '\n\nWas AP sich über dich gemerkt hat, liegt nur auf diesem Gerät und wird gelöscht. Eine Datensicherung hebt es auf.' : ''))) return;
    laden().then(function () { return netz.abmelden(); }).then(function () { return apGast.datensatzWeg(satz()); }).then(function () {
      apGast.setze(''); schreib('ap_konto', null); localStorage.setItem('ap_zuletzt', 'konto'); sessionStorage.setItem('ap_ab', '1');   // die erste Seite begrüßt dann mit „Anmelden“ zuerst
      var m = lies('ap_merken'), adr = hash('konto:' + kid); if (m) { Object.keys(m).forEach(function (k) { if (m[k] && m[k].adr === adr) delete m[k]; }); schreib('ap_merken', Object.keys(m).length ? m : null); }   // was ohne Konto gemerkt wurde, gehört nicht dazu und bleibt
      Object.keys(localStorage).forEach(function (k) { if (/^ap_(c_|chef|verlauf|ziele|oft|name|tagesplan|gast_erinnert)/.test(k)) localStorage.removeItem(k); });
      location.replace(location.pathname);
    }, function () { toast('Das hat nicht geklappt. Versuch es nochmal.'); });
  }
  function einstellungen(kopf) {
    box = el('div', 'gastbox'); box.id = 'kontoBox'; info = el('p'); info.setAttribute('role', 'status'); streit = el('div'); geraete = el('div', 'geraete');
    var reihe = el('div', 'modi sicherheit'), b1 = el('button', null, 'Meine Geräte'), b2 = el('button', null, 'Abmelden'); neuAn = el('button', null, 'Neu anmelden');
    [neuAn, b1, b2].forEach(function (b) { b.type = 'button'; reihe.appendChild(b); });
    b1.onclick = geraeteMalen; b2.onclick = abmelden; neuAn.onclick = function () { $('anMailAdresse').value = wer().mail || ''; apAnmeldeBlick('', true); };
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
  // Was im Konto schon steht, kommt nicht noch einmal dazu, sonst stünde die Milch von hier neben der Milch von dort. Antwortet das Konto nicht gleich, wird einfach alles dazugelegt
  function nurNeues() {
    var alle = {}, D = ApKontoDaten;
    return Promise.race([new Promise(function (ja) { setTimeout(ja, 8000); }), (function weiter(seit) { return netz.holen(seit).then(function (r) { r.zeilen.forEach(function (z) { if (!z.geloescht) alle[z.id] = z; }); return r.mehr ? weiter(r.bis) : null; }); })(0)
      .then(function () { var dort = { termine: [], props: {} }; D.inZustand(dort, alle); return function (g) { return D.fehlendes(dort, g, true); }; })]).catch(function () {});
  }
  function gemerkt(a, adr) { var f = Object.keys(a || {}).map(function (k) { return a[k]; }).filter(function (x) { return x && x.adr === adr; })[0]; return f ? (f.merken || []).length + Object.keys(f.gelernt || {}).length : 0; }
  function gastMitnehmen(id) {
    return apGast.datensatz('gast', function (z) { return { r: z }; }).then(function (g) {
      var wie = function (t) { try { var v = JSON.parse(t) || []; return (v.ziele || v).length || 0; } catch (e) { return 1; } };   // unlesbar heißt: lieber fragen als liegen lassen
      var p = g.props, zahl = function (n, eins, viele) { return n ? n + ' ' + (n === 1 ? eins : viele) : ''; }, summe = function (r) { return Object.keys(p).reduce(function (n, k) { return n + (r.test(k) ? wie(p[k]) : 0); }, 0); };
      var was = [zahl(g.termine.length, 'Termin', 'Termine'), zahl(summe(/^AP_LISTE_/), 'Listeneintrag', 'Listeneinträge'), zahl(summe(/^AP_LISTEN_EIGENE/), 'eigene Liste', 'eigene Listen'), zahl(summe(/^AP_ZIELE/), 'Gewohnheit', 'Gewohnheiten'), zahl(gemerkt(lies('ap_merken'), hash('gast:')), 'gemerkte Sache', 'gemerkte Sachen')].filter(Boolean);
      return was.length && frage('Einträge mitnehmen?', 'Auf diesem Gerät liegen schon ' + was.join(', ').replace(/, ([^,]*)$/, ' und $1') + '. Im Konto hast du sie dann auf allen Geräten.', 'In mein Konto mitnehmen', 'Nur hier lassen').then(function (ja) { return ja && g; });
    }).then(function (g) {
      if (!g) return; seite.blick(null); seite.sage('Ich nehme deine Einträge mit …', 'laeuft');
      return nurNeues().then(function (auswahl) { return apGast.umziehen('gast', 'konto:' + id, auswahl); }).then(function () {
        var s = lies('ap_schule') || {}, von = hash('gast:|' + apGast.CODE), nach = hash('konto:' + id + '|' + apGast.CODE);
        if (s[von] && !s[nach]) { s[nach] = s[von]; schreib('ap_schule', s); }
        var m = lies('ap_merken') || {}, a = m[von], b = m[nach] || {}; if (a) { m[nach] = { adr: hash('konto:' + id), gelernt: Object.assign({}, a.gelernt, b.gelernt), merken: (b.merken || []).concat((a.merken || []).filter(function (x) { return !(b.merken || []).some(function (y) { return y.id === x.id; }); })) }; delete m[von]; schreib('ap_merken', m); }   // steht etwas in beiden, gilt das Konto
      });
    });
  }
  // Eine Frage mitten im Anmelden, als eigener Schritt. Zurück geht es hier nicht, angemeldet ist man schon
  function frage(titel, text, ja, nein) {
    return new Promise(function (fertig) {
      var x = el('div', 'an-teil'), knopf = function (t, hell, wert) { var b = el('button', hell ? 'an-hell' : null, t); b.type = 'button'; b.onclick = function () { x.remove(); fertig(wert); }; x.appendChild(b); };
      x.apFest = true; x.appendChild(el('h2', null, titel)); x.appendChild(el('p', null, text)); knopf(ja, true, true); knopf(nein, false, false); $('anNote').parentNode.insertBefore(x, $('anNote')); seite.blick(x); x.querySelector('button').focus({ preventScroll: true });
    });
  }
  // Ein AP, das schon mit AP-Link läuft, an ein Konto hängen. Nur auf ausdrücklichen Wunsch (Einstellungen, Sicherheit),
  // sonst landete auf einem geteilten Gerät ein fremder Code im eigenen Konto.
  var fuerAP = false, dabei = false, seite = null;   // dabei: gerade zurück von Google. seite: { blick, sage, ohne, auf } der Anmeldeseite, siehe gast.js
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
      merkeGoogle(r.konto, mail); fuerAP = false; apGast.nachher('Geschafft. Auf neuen Geräten meldest du dich jetzt einfach an.'); location.replace(location.pathname);
    }, function (e) { return netz.abmelden().then(function () { throw e; }); });   // halb verbunden bleibt nichts zurück
  }
  // Nach jeder Anmeldung: Gehört zum Konto ein Google-Teil, läuft AP damit wie bisher. Sonst mit dem Konto selbst.
  function eingeloggt(r, mail, gruss) {
    try { localStorage.setItem('ap_weg', r.google ? 'google' : 'mail'); } catch (e) {}   // nur der Weg, nie die Adresse: Nach dem Abmelden steht er wieder vorne
    seite.blick(null); seite.sage('Du bist angemeldet. Ich hole deine Daten …', 'laeuft');
    if (fuerAP && laeuftMitLink()) return anhaengen(r, mail);
    return netz.googleTeil().then(function (t) {
      var vorher = wer().id;
      if (window.apKennt && !localStorage.getItem('ap_willkommen')) apKennt('neu', 1);   // zum ersten Mal auf diesem Gerät: Wörter unter den Symbolen wie beim Start ohne Konto
      localStorage.setItem('ap_willkommen', '1'); localStorage.setItem('ap_neu', window.apNeuStand || '999');
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
      // Mit Google-Teil: Was bisher ohne Konto hier lag, bleibt liegen und lässt sich in den Einstellungen übernehmen
      if (t) return apGast.verlassen().then(function () { schreib('ap_konto', { id: r.konto, mail: mail, google: true, gu: t.adresse, gk: hash(t.adresse + '|' + t.code) }); codeNehmen(t); });
      return (apGast.stand() === 'probe' ? apGast.probeEnde() : Promise.resolve()).then(function () { return apGast.stand() === 'konto' && vorher === r.konto ? null : gastMitnehmen(r.konto); }).then(function () {
        schreib('ap_konto', { id: r.konto, mail: mail }); apGast.setze('konto');
        if (vorher !== r.konto) ['ap_verlauf', 'ap_ziele'].forEach(function (k) { localStorage.removeItem(k); });
        return sync().then(function (x) { return apGast.anfang().then(function () { return x; }); });
      });
    }).then(function () { apGast.nachher(gruss || 'Du bist angemeldet.'); apGast.satzWeiter(); location.replace(location.pathname); });
  }
  function codeNehmen(t) {
    localStorage.setItem('ap_u', t.adresse); localStorage.setItem('ap_k', t.code);
    document.cookie = 'ap_k=' + t.code + '; max-age=315360000; path=/; secure; samesite=strict';
  }
  function zufall(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return b64(a); }
  function b64(a) { return btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function zurueckAdresse() { return location.origin + location.pathname; }
  function googleLos() {
    var k = $('anGoogle'), sage = seite.sage; function fertig(t) { k.disabled = false; k.classList.remove('arbeitet'); sage(t, 'fehler'); }
    if (!window.crypto || !crypto.subtle) { sage('Dieser Browser kann die Anmeldung mit Google nicht. Nimm Safari oder Chrome.', 'fehler'); return; }
    if (navigator.onLine === false) { sage(OFFLINE, 'netz'); return; }
    var v = zufall(48); k.disabled = true; k.classList.add('arbeitet'); sage('Einen Moment …', 'laeuft');
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)).then(function (h) {
      sessionStorage.setItem('ap_pkce', v); localStorage.setItem('ap_pkce', v);   // iPhone-App kann beim Zurückkommen ein neues Fenster sein
      if (fuerAP) localStorage.setItem('ap_pkce_ap', '1'); else localStorage.removeItem('ap_pkce_ap');
      return laden().then(function () { location.assign(netz.googleAdresse(zurueckAdresse(), b64(new Uint8Array(h)))); });
    }).catch(function () { fertig('Keine Verbindung. Versuch es gleich nochmal.'); });
  }
  function googleZurueck() {
    var q = new URLSearchParams(location.search), c = q.get('code'), f = q.get('error_description') || q.get('error');
    if (!c && !f) return false;
    var v = sessionStorage.getItem('ap_pkce') || localStorage.getItem('ap_pkce');
    fuerAP = localStorage.getItem('ap_pkce_ap') === '1';
    ['ap_pkce', 'ap_pkce_ap'].forEach(function (n) { sessionStorage.removeItem(n); localStorage.removeItem(n); }); history.replaceState(null, '', location.pathname);
    // Auch wenn AP hier schon läuft, bleibt diese Seite offen: Man kommt dort wieder an, wo man losging, sieht jede Frage und kann es nochmal versuchen
    function melde(t, eingeladen) { art(anlegen); seite.blick($('anKonto')); seite.sage(t, 'fehler', eingeladen === false ? seite.ohne() : null); }
    dabei = true; document.body.classList.add('ohne-code'); seite.auf(); seite.blick(null);
    if (f || !v) { var nicht = f && /einladung/i.test(f); melde(nicht ? OHNE_EINLADUNG : f ? 'Die Anmeldung mit Google wurde abgebrochen. Versuch es nochmal oder nimm einen anderen Weg.' : 'Die Anmeldung mit Google ist abgelaufen. Versuch es nochmal.', !nicht); return true; }
    seite.sage('Einen Moment …', 'laeuft');
    laden().then(function () { return netz.googleEnde(c, v, geraetName()); }).then(function (r) { r.google = true; return eingeloggt(r, r.mail || ''); }).catch(function (e) { melde(fehlerText(e)); });
    return true;
  }
  // Die Adresse nennt AP hier nicht, denn der Server verrät nie, ob es zu einer Adresse ein Konto gibt
  var OHNE_EINLADUNG = 'Zu dieser Adresse gibt es noch keine Einladung, und neue Konten gibt es gerade nur damit. Ohne Konto kannst du AP sofort nutzen und deine Einträge später mitnehmen.', OFFLINE = 'Du bist gerade offline. Zum Anmelden brauchst du kurz Internet.';
  function fehlerText(e) { return e && e.einladung ? OHNE_EINLADUNG : navigator.onLine === false && !(e && e.falsch) ? OFFLINE : e && e.oft ? 'Das ging zu schnell hintereinander. Warte eine Minute und versuch es nochmal.' : e && e.netz ? 'Keine Verbindung. Versuch es gleich nochmal.' : e && e.falsch ? e.message : 'Das hat nicht geklappt. Versuch es bitte nochmal.'; }
  // Zwei Fälle, ein Weg: anmelden oder (mit Einladung) ein Konto erstellen. Die Texte richten sich danach, woher jemand kommt
  var anlegen = false, vergessen = null; function lies0(n) { try { return localStorage.getItem(n) || ''; } catch (e) { return ''; } }
  function art(n) {
    var kasten = $('anKonto'), g = $('anGoogle'), m = $('anMailKnopf'), zuerst = !n && lies0('ap_weg') === 'mail'; if (zuerst !== (m.nextElementSibling === g)) kasten.insertBefore(zuerst ? m : g, zuerst ? g : m); g.classList.toggle('an-hell', !zuerst); m.classList.toggle('an-hell', zuerst);   // wer zuletzt mit E-Mail kam, sieht E-Mail zuerst
    var t = function (id, x) { $(id).textContent = x; }, gast = GAST && apGast.stand() !== 'konto', nochmal = GAST && !gast, pw = $('anPasswort'); anlegen = n;
    t('anKontoTitel', fuerAP ? 'Ohne AP‑Link anmelden' : nochmal ? 'Neu anmelden' : n ? 'Konto erstellen' : 'Anmelden');
    t('anKontoText', fuerAP ? 'Melde dich einmal an, dann gehört dieses AP zu deinem Konto. Auf neuen Geräten reicht danach die Anmeldung.' : nochmal ? 'Deine Einträge sind noch hier. Nach dem Anmelden sichert AP sie wieder im Konto.' : n ? 'Neue Konten gibt es gerade nur mit Einladung. Nimm die Adresse, an die sie ging.' : gast ? 'Deine Einträge von diesem Gerät kannst du gleich mitnehmen.' : 'Mit Konto hast du Termine und Listen auf allen deinen Geräten.');
    $('anGoogle').querySelector('span').textContent = n ? 'Mit Google weiter' : 'Mit Google anmelden'; t('anMailKnopf', n ? 'Mit E‑Mail weiter' : 'Mit E‑Mail anmelden');
    ['anWechsel', 'anMailArt'].forEach(function (id) { t(id, n ? 'Schon dabei? Anmelden' : 'Eingeladen? Konto erstellen'); }); $('anAlterLink').hidden = fuerAP;
    t('anMailTitel', n ? 'Konto erstellen' : 'Anmelden'); t('anMailOk', n ? 'Konto erstellen' : 'Anmelden'); t('anPwLabel', n ? 'Passwort festlegen' : 'Passwort'); $('anMailText').hidden = !n;
    pw.autocomplete = n ? 'new-password' : 'current-password'; vergessen.hidden = n; seite.sage(''); sichtbar(false); laenge();
  }
  function sichtbar(an) { var z = $('anPwZeigen'); $('anPasswort').type = an ? 'text' : 'password'; z.textContent = an ? 'Verbergen' : 'Anzeigen'; z.setAttribute('aria-label', an ? 'Passwort verbergen' : 'Passwort anzeigen'); }
  function laenge() { var n = $('anPasswort').value.length, h = $('anPwHinweis'); h.hidden = !anlegen; h.textContent = !anlegen ? '' : !n ? 'Mindestens 10 Zeichen, am besten nur für AP.' : n < 10 ? 'Noch ' + (10 - n) + ' Zeichen.' : 'Lang genug.'; }
  // Beim Arbeiten bleibt das Feld im Fokus, sonst klappt am Handy die Tastatur zu und gleich wieder auf
  function sperren(f, an) { f.querySelectorAll('button').forEach(function (x) { x.disabled = an; }); f.querySelectorAll('input').forEach(function (x) { x.readOnly = an; }); var k = f.querySelector('[type=submit]'); if (k) k.classList.toggle('arbeitet', an); if (an) seite.sage('Einen Moment …', 'laeuft'); }

  function anmeldeseite(s0) {
    seite = s0;
    var blick = seite.blick, sage = seite.sage, form = $('anMail'), mail = $('anMailAdresse'), pw = $('anPasswort'), cform = $('anCode'), cfeld = $('anCodeFeld'), wartet = '', neuesPw = null, uhr = 0, ziffern = '';
    vergessen = el('button', 'an-vergessen', 'Passwort vergessen?'); vergessen.type = 'button'; pw.parentNode.appendChild(vergessen); art(false);
    function schief(e) { sage(fehlerText(e), 'fehler', e && e.einladung ? seite.ohne() : null); }
    function wechsel() { art(!anlegen); }
    $('anMailKnopf').onclick = function () { blick(form); (mail.value ? pw : mail).focus(); laden().catch(function () {}); };   // gleich im Tipp, dann öffnet auch das iPhone die Tastatur und bietet gespeicherte Passwörter an
    $('anGoogle').onclick = googleLos; $('anMailArt').onclick = wechsel;
    $('anWechsel').onclick = function () { if (anlegen) { wechsel(); return; } wechsel(); $('anMailKnopf').onclick(); form.apZurueck = function () { form.apZurueck = null; art(false); blick($('anKonto')); }; };   // „Konto erstellen“ geht gleich zu Adresse und Passwort, zurück geht es zur Anmeldung
    $('anPwZeigen').onclick = function () { sichtbar(pw.type === 'password'); }; pw.oninput = laenge; mail.onkeydown = function (e) { if (e.key === 'Enter' && !pw.value) { e.preventDefault(); pw.focus(); } };
    function passwortSeite() {
      if (!neuesPw) neuesPw = laden().then(function () { return skript('passwort.js'); }).then(function () { return apPasswort({ netz: netz, sage: sage, sperren: sperren, blick: blick, geraet: geraetName(), fehlerText: fehlerText, ap: function () { return fuerAP; }, zurueck: function () { art(false); blick(form); }, fertig: function (r, m) { return eingeloggt(r, m, 'Dein neues Passwort gilt ab jetzt.').catch(function (e) { art(false); blick(form); throw e; }); } }); });
      neuesPw.catch(function () { neuesPw = null; });
      return neuesPw;
    }
    vergessen.onclick = function () {
      var m = mail.value.trim();
      if (!/^\S+@\S+\.\S+$/.test(m)) { sage('Gib oben zuerst deine E‑Mail ein. Dann schicke ich dir einen Code.'); mail.focus(); return; }
      sperren(form, true);
      passwortSeite().then(function (s) { return s.schicken(m).then(function () { pw.value = ''; sperren(form, false); s.zeigen(m); }); })
        .catch(function (e) { sperren(form, false); schief(e); });
    };
    // Der Code liegt in der Mail-App. Startet das iPhone AP danach neu, geht es auf dieser Seite weiter. Gemerkt wird nur die Adresse, nie das Passwort
    function aufCode(m, offen) {
      wartet = m; ziffern = ''; cfeld.value = ''; schreib('ap_code_wartet', { mail: m, zeit: Date.now(), ap: fuerAP }); blick(cform);
      $('anCodeText').textContent = offen ? 'Deine Adresse ' + m + ' ist noch nicht bestätigt. Gib den Code aus der Mail ein oder lass dir einen neuen schicken.' : 'Ich habe einen Code an ' + m + ' geschickt. Schau auch im Spam‑Ordner nach.';
      $('anCodeHilfe').hidden = !offen; clearTimeout(uhr); uhr = setTimeout(function () { $('anCodeHilfe').hidden = false; }, 20000); cfeld.focus();   // Hilfe erst, wenn wirklich nichts kommt
    }
    cform.apZurueck = function () { schreib('ap_code_wartet', null); cform.apZurueck.weg(); }; cform.apZurueck.weg = function () { clearTimeout(uhr); blick(form); };
    $('anCodeSchon').onclick = function () { schreib('ap_code_wartet', null); art(false); blick(form); };
    $('anCodeNochmal').onclick = function () { var k = this; k.disabled = true; sage('Einen Moment …', 'laeuft'); laden().then(function () { return netz.codeNochmal(wartet); }).then(function () { $('anCodeHilfe').hidden = false; sage('Neuer Code ist unterwegs. Der alte gilt nicht mehr.'); }, schief).then(function () { k.disabled = false; }); };
    cfeld.oninput = function () { var c = cfeld.value.replace(/\D/g, ''), war = ziffern, neu = c.split('').filter(function (z, i) { return z !== war[i]; }).length; ziffern = c; if (c.length >= 6 && neu > 3) cform.onsubmit(); };   // eingefügt oder vom iPhone vorgeschlagen (auch über einen falschen Code hinweg): gleich weiter
    cform.onsubmit = function () {
      var c = cfeld.value.replace(/\D/g, '');
      if (c.length < 6) { sage('Der Code hat 6 Ziffern.'); cfeld.focus(); return false; }
      sperren(cform, true);
      laden().then(function () { return netz.bestaetigen(wartet, c, geraetName()); }).then(function (r) { schreib('ap_code_wartet', null); cfeld.value = ''; sperren(cform, false); return eingeloggt(r, wartet, 'Dein Konto ist fertig.').catch(function (e) { blick(form); throw e; }); })
        .catch(function (e) { sperren(cform, false); ziffern = cfeld.value.replace(/\D/g, ''); schief(e); });
      return false;
    };
    form.onsubmit = function () {
      var m = mail.value.trim(), p = pw.value;
      if (!/^\S+@\S+\.\S+$/.test(m)) { sage('Schau nochmal auf die E‑Mail‑Adresse.', 'fehler'); mail.focus(); return false; }
      if (anlegen && p.length < 10) { sage('Das Passwort braucht mindestens 10 Zeichen.', 'fehler'); pw.focus(); return false; }
      if (!p) { sage('Gib noch dein Passwort ein.', 'fehler'); pw.focus(); return false; }
      sichtbar(false); sperren(form, true);
      laden().then(function () { return netz.anmelden(m, p, geraetName(), anlegen); }).then(function (r) {
        pw.value = ''; sperren(form, false);
        if (r.bestaetigen) { aufCode(m, r.nochOffen); return; }
        return eingeloggt(r, m, anlegen && 'Dein Konto ist fertig.').catch(function (e) { blick(form); throw e; });
      }).catch(function (e) {
        sperren(form, false); if (!e || !e.falsch || anlegen || e.einladung) { schief(e); return; }
        sage(e.message + ' Bisher mit Google angemeldet? Dann geh zurück.', 'fehler', ['Neues Passwort festlegen', vergessen.onclick]);
      });
      return false;
    };
    if (googleZurueck()) return true;
    // AP wurde neu gestartet, während ein Code in der Mail-App geholt wurde (er gilt eine Stunde)
    function offen(name) { var w = lies(name); if (w && Date.now() - w.zeit < 3000000) return w; if (w) schreib(name, null); return null; }
    var neuPw = offen('ap_pw_neu'), code = offen('ap_code_wartet'), w = neuPw || code;
    if (w && K) { if (Date.now() - w.zeit > 900000) return false; fuerAP = !!w.ap; seite.auf(); }   // AP läuft hier schon: Nur wer eben erst losging, will noch dorthin
    if (neuPw || code) setTimeout(function () {
      if (!document.body.classList.contains('ohne-code') || $('anWege').hidden) return;
      if (neuPw) passwortSeite().then(function (s) { if (!$('anWege').hidden) s.zeigen(neuPw.mail); }).catch(function () {}); else { art(true); mail.value = code.mail; aufCode(code.mail); }
    }, 0);
    return !!(neuPw || code);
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

  // ── Mitteilungen über den eigenen Dienst ── zukunft/push. Das ist der öffentliche Schlüssel, den darf jeder sehen. Ohne ihn (leer) gibt es den Dienst nicht, und AP erinnert nur, wenn es offen ist
  var PUSH = window.AP_PUSH_SCHLUESSEL === undefined ? 'BNlhdBLkNawi3m9Bf-BRey25z4LXixMfncqifA2539mXW6Q-pT40_tIx5OiDRg4lTzGMzXZX5HWjLeZB2ybue3Q' : window.AP_PUSH_SCHLUESSEL;
  function meldenAntwort(r) { if (!r || !r.melden) throw new Error(r && r.weg ? 'weg' : 'alt'); return { ok: true, melden: Object.assign({}, r.melden, { geheim: !!r.privat }), geraete: r.geraete }; }
  function push(name, daten) { return laden().then(function () { return netz.rpc(name, daten); }); }

  window.apKonto = {
    push: PUSH ? {
      kennung: satz, schluessel: function () { return Promise.resolve(PUSH); },
      an: function (abo) { return push('ap_push_an', { neue_adresse: abo.endpoint, neuer_schluessel: abo.keys.p256dh, neues_geheim: abo.keys.auth, neue_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin' }); },
      aus: function () { return push('ap_push_aus'); }, test: function () { return push('ap_push_test'); }, regeln: function (neu) { return push('ap_push_regeln', { neu: neu }); },
      melden: { kann: function () { return true; }, mail: false, lesen: function () { return push('ap_push_stand').then(meldenAntwort); }, setzen: function (neu) { return push('ap_push_regeln', { neu: { melden: neu, privat: neu.geheim } }).then(meldenAntwort); }, gesehen: function (art) { return push('ap_push_schon', { was: art }); } },
      stand: function () { return push('ap_push_stand').then(function (r) { return { ok: true, geraet: r.an, uebergeben: r.uebergeben && +new Date(r.uebergeben), angezeigt: r.angezeigt && +new Date(r.angezeigt), fehler: r.fehler && +new Date(r.fehler), steht: !r.laeuft, fragen: !!r.fragen, nicht: r.nicht_gesehen || [] }; }); }
    } : null,
    id: function () { return wer().id || ''; }, satz: satz, anstossen: anstossen, sync: sync, einstellungen: einstellungen, anmeldeseite: anmeldeseite, art: art,
    verbinden: verbinden, abbruch: function () { fuerAP = dabei = false; }, dabei: function () { return dabei; }, googleAbgleich: googleAbgleich, codeHolen: codeHolen, mail: function () { return wer().google ? wer().mail || 'dein Konto' : ''; },
    starten: function () {   // nach dem Aufbau der App, wenn AP mit einem Konto läuft
      setTimeout(sync, 300);
      setInterval(function () { if (!document.hidden) sync(); }, 60000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) sync(); });
      window.addEventListener('online', sync);
    }
  };
})();
