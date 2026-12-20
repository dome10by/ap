// AP – Datensicherung: alles in eine lesbare Datei speichern und Fehlendes daraus zurückholen.
//  • Die Datei ist JSON mit Version. Sie trennt, was im Google-Konto liegt und was nur auf diesem Gerät ist.
//  • Geheimcode, Adresse und Siri-Code kommen nie hinein.
//  • Zurückholen ergänzt nur, was fehlt. Es überschreibt und löscht nichts und läuft erst nach einer Vorschau.
(function (wurzel) {
  'use strict';
  var FORMAT = 'ap-sicherung', VERSION = 1, MAX_BYTES = 8e6;
  var EINSTELLUNGEN = ['ap_thema', 'ap_modus', 'ap_akzent', 'ap_groesse', 'ap_kalmodus', 'ap_land', 'ap_tagesplan'];   // nur diese, nie alles

  // ── Logik ohne Oberfläche (auch für Tests in Node) ──
  function text(x, n) { return typeof x === 'string' ? x.slice(0, n) : ''; }
  function feld(x) { return Array.isArray(x) ? x : []; }
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function zeit(x) { var d = new Date(x); return typeof x === 'string' && !isNaN(d) ? d.toISOString() : ''; }
  function tagOk(x) { return /^\d{4}-\d\d-\d\d$/.test(x || ''); }

  function zaehlen(d) {
    var g = obj(d.imGoogleKonto), l = obj(d.nurAufDiesemGeraet), s = obj(l.schule);
    return { termine: feld(g.termine).length, serien: feld(g.serien).length, eintraege: feld(g.listen).reduce(function (n, x) { return n + feld(obj(x).eintraege).length; }, 0),
      listen: feld(g.listen).length, gewohnheiten: feld(g.gewohnheiten).length, aufgaben: feld(s.aufgaben).length,
      stunden: Object.keys(obj(s.plan)).reduce(function (n, k) { return n + feld(s.plan[k]).length; }, 0) };
  }
  function bauen(teile, jetzt) {
    var d = { format: FORMAT, version: VERSION, erstellt: jetzt.toISOString(),
      hinweis: 'PRIVAT: Diese Datei enthält deine Termine, Listen und weitere persönliche Daten. Gib sie nicht weiter. Dein Geheimcode ist nicht enthalten.',
      imGoogleKonto: teile.google, nurAufDiesemGeraet: teile.geraet };
    d.umfang = zaehlen(d);
    return d;
  }
  // Geheimes entfernen, auch wenn es jemand in einen Termin oder in den Chat geschrieben hat
  function ohneGeheimes(json, geheim) {
    feld(geheim).forEach(function (g) { if (g && g.length >= 12) json = json.split(g).join('[entfernt]'); });
    return json.replace(/([?&#]k=)[A-Za-z0-9]{16,}/g, '$1[entfernt]').replace(/\bsiri[a-f0-9]{32,}\b/g, '[entfernt]');
  }
  // Datei prüfen: { daten } oder { fehler }
  function pruefen(roh) {
    if (typeof roh !== 'string' || !roh.trim()) return { fehler: 'Die Datei ist leer.' };
    if (roh.length > MAX_BYTES) return { fehler: 'Die Datei ist zu groß für eine AP-Sicherung.' };
    var d; try { d = JSON.parse(roh.replace(/^\uFEFF/, '')); } catch (e) { return { fehler: 'Die Datei ist beschädigt oder unvollständig. Es wurde nichts geändert.' }; }
    if (!d || d.format !== FORMAT) return { fehler: 'Das ist keine AP-Sicherung.' };
    if (typeof d.version !== 'number' || d.version < 1 || d.version % 1) return { fehler: 'Die Version der Sicherung ist unlesbar. Es wurde nichts geändert.' };
    if (d.version > VERSION) return { fehler: 'Diese Sicherung stammt aus einer neueren AP-Version. Aktualisiere AP und versuch es dann nochmal.' };
    if (JSON.stringify(zaehlen(d)) !== JSON.stringify(d.umfang)) return { fehler: 'In der Datei fehlt etwas oder sie wurde verändert. Es wurde nichts geändert.' };
    return { daten: d };
  }
  // Was fehlt? Vergleicht die Sicherung mit dem Stand von jetzt. Ändert nichts.
  function plan(d, stand, jetzt) {
    var g = obj(d.imGoogleKonto), l = obj(d.nurAufDiesemGeraet), p = { eintraege: [], listen: [], termine: [], reihen: [], gewohnheiten: [], aufgaben: [], tage: {}, doppelt: 0, vergangen: 0, serien: 0 };
    feld(g.listen).forEach(function (x) {
      x = obj(x);
      var fest = x.name === 'einkauf' || x.name === 'todo', titel = text(x.titel, 40).trim();
      if (!fest && !titel) return;
      var da = feld(stand.listen).filter(function (y) { return fest ? y.name === x.name : y.eigen && norm(y.titel) === norm(titel); })[0];
      if (!da) p.listen.push(titel);
      var gesehen = {}; feld(da && da.eintraege).forEach(function (e) { gesehen[norm(e.text)] = 1; });
      feld(x.eintraege).forEach(function (e) {
        var t = text(obj(e).text, 120).trim(); if (!t) return;
        if (gesehen[norm(t)]) { p.doppelt++; return; }
        gesehen[norm(t)] = 1;
        p.eintraege.push({ liste: fest ? x.name : '', titel: titel, text: t, erledigt: e.erledigt === true, wieder: /^[a-z]{2,12}$/.test(e.wieder || '') ? e.wieder : '' });
      });
    });
    var termine = {}; feld(stand.termine).forEach(function (t) { termine[norm(t.titel) + '|' + zeit(t.start)] = 1; });
    var reihe = {};   // Serien mit vollständiger Regel (gibt es nur aus dem Gastmodus)
    feld(g.serien).forEach(function (t) {
      t = obj(t); var s = zeit(t.start), ti = text(t.titel, 200).trim(), r = obj(t.regel);
      if (!s || !ti || !/^(tag|woche|monat|jahr)$/.test(r.art) || r.bis && new Date(r.bis) < jetzt) return;
      reihe[norm(ti)] = 1;
      var u = new Date(s);
      if (feld(stand.termine).some(function (x) { var y = new Date(x.start); return x.serie && norm(x.titel) === norm(ti) && y.getHours() === u.getHours() && y.getMinutes() === u.getMinutes(); })) { p.doppelt++; return; }
      p.reihen.push({ titel: ti, start: s, dauer: Math.max(5, Number(t.dauer) || 30), ganz: t.ganz === true, regel: r, vorher: feld(t.vorher).filter(function (m) { return typeof m === 'number' && m >= 0 && m <= 40320; }).slice(0, 5) });
    });
    feld(g.termine).forEach(function (t) {
      t = obj(t); var s = zeit(t.start), e = zeit(t.ende), ti = text(t.titel, 200).trim();
      if (!s || !e || !ti || e < s) return;
      if (termine[norm(ti) + '|' + s]) { p.doppelt++; return; }
      if (new Date(e) <= jetzt) { p.vergangen++; return; }
      if (t.serie) { if (!reihe[norm(ti)]) p.serien++; return; }
      termine[norm(ti) + '|' + s] = 1;
      p.termine.push({ titel: ti, start: s, dauer: Math.max(5, Math.round((new Date(e) - new Date(s)) / 60000)), ganz: t.ganz === true,
        vorher: feld(t.vorher).filter(function (m) { return typeof m === 'number' && m >= 0 && m <= 40320; }).slice(0, 5) });
    });
    var ziele = {}; feld(stand.gewohnheiten).forEach(function (z) { ziele[norm(z.name)] = 1; });
    feld(g.gewohnheiten).forEach(function (z) {
      z = obj(z); var n = text(z.name, 40).trim(); if (!n || z.weg) return;
      if (ziele[norm(n)]) { p.doppelt++; return; }
      ziele[norm(n)] = 1;
      p.gewohnheiten.push({ name: n, icon: text(z.icon, 8), tage: feld(z.tage).filter(function (t) { return t >= 0 && t <= 6 && t % 1 === 0; }), erledigt: feld(z.erledigt).filter(tagOk).slice(-400), am: Number(z.am) || 0 });
    });
    var schule = obj(l.schule), jetztS = obj(stand.schule), auf = {};
    feld(jetztS.aufgaben).forEach(function (a) { auf[norm(a.fach) + '|' + norm(a.text) + '|' + a.bis] = 1; });
    feld(schule.aufgaben).forEach(function (a) {
      a = obj(a); var k = norm(a.fach) + '|' + norm(a.text) + '|' + a.bis;
      if (!text(a.fach, 60) && !text(a.text, 300)) return;
      if (auf[k]) { p.doppelt++; return; }
      auf[k] = 1; p.aufgaben.push(a);
    });
    Object.keys(obj(schule.plan)).forEach(function (t) {   // Stundenplan: nur Tage, die jetzt leer sind
      if (/^[0-6]$/.test(t) && feld(schule.plan[t]).length && !feld(obj(jetztS.plan)[t]).length) p.tage[t] = schule.plan[t];
    });
    p.summe = p.eintraege.length + p.listen.length + p.termine.length + p.reihen.length + p.gewohnheiten.length + p.aufgaben.length + Object.keys(p.tage).length;
    return p;
  }
  var LOGIK = { bauen: bauen, pruefen: pruefen, plan: plan, zaehlen: zaehlen, ohneGeheimes: ohneGeheimes, VERSION: VERSION };
  if (typeof module !== 'undefined' && module.exports) { module.exports = LOGIK; return; }
  wurzel.apSicherungLogik = LOGIK;

  // ── Oberfläche ──
  var blatt = document.getElementById('blattThema');
  if (!blatt || typeof api !== 'function') return;
  function lies(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function zahl(n, eins, viele) { return n + ' ' + (n === 1 ? eins : viele); }
  function gut(r) { if (!r || r.fehler) { var f = new Error('server'); f.server = true; throw f; } return r; }
  function frage(d) { return api(d).then(gut); }
  function serienJson(t) { return { titel: t.titel, start: t.ganz ? new Date(t.start + 'T12:00:00').toISOString() : t.start, dauer: t.ganz ? 1440 : Math.round((new Date(t.ende) - new Date(t.start)) / 60000), ganz: !!t.ganz, vorher: t.vorher || [], regel: t.regel }; }

  // Aktueller Stand: alles frisch vom Google-Teil, dazu was nur auf dem Gerät liegt. Geht eins nicht, gilt nichts davon.
  function standHolen(melde, api) {   // api: eigene Anfrage-Funktion, um die Gast-Daten zu lesen
    api = api || window.api;
    function frage(d) { return api(d).then(gut); }
    var gast = api !== window.api || GAST;
    var heute = tagAnfang(new Date()), von = plusTage(heute, -180), stuecke = [], i;
    for (i = 0; i < 13; i++) stuecke.push([plusTage(von, i * 42), plusTage(von, (i + 1) * 42)]);
    var termine = {}, fertig = 0, gesamt = stuecke.length + 2;
    function schritt() { fertig++; melde('Ich hole deine Daten … ' + Math.round(fertig / gesamt * 100) + ' %'); }
    function arbeiter() {
      var s = stuecke.shift(); if (!s) return Promise.resolve();
      return frage({ aktion: 'termine', von: s[0].toISOString(), bis: s[1].toISOString() }).then(function (r) {
        if (!Array.isArray(r.termine)) throw new Error('termine');
        r.termine.forEach(function (t) { termine[t.id + '|' + t.start] = { titel: t.titel, start: t.start, ende: t.ende, ganz: !!t.ganz, serie: !!t.serie, vorher: t.vorher || [] }; });
        schritt(); return arbeiter();
      });
    }
    var listen = frage({ aktion: 'listen' }).then(function (r) {
      var namen = Array.isArray(r.listen) ? r.listen : [{ name: 'einkauf', titel: 'Einkauf' }, { name: 'todo', titel: 'To-dos' }];
      return Promise.all(namen.map(function (x) {
        return frage({ aktion: 'liste', name: x.name }).then(function (l) {
          if (!Array.isArray(l.eintraege)) throw new Error('liste');
          return { name: x.name, titel: x.titel, eigen: !!x.eigen, eintraege: l.eintraege.map(function (e) { return { text: e.text, erledigt: !!e.erledigt, wieder: e.wieder || '' }; }) };
        });
      }));
    }).then(function (l) { schritt(); return l; });
    var ziele = api({ aktion: 'ziele' }).then(function (r) { schritt(); if (r.fehler) throw new Error('ziele'); return Array.isArray(r.ziele) ? r.ziele : []; });
    return Promise.all([listen, ziele, gast ? apGast.serien() : [], arbeiter(), arbeiter(), arbeiter()]).then(function (r) {
      return { listen: r[0], gewohnheiten: r[1], serien: r[2].map(serienJson), termine: Object.keys(termine).map(function (k) { return termine[k]; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; }),
        schule: (lies('ap_schule') || {})[kontoKennung()] || {} };
    });
  }

  var titel = el('label', null, 'Datensicherung'), reihe = el('div', 'modi sicherheit');
  var bSichern = el('button', null, 'Sicherung erstellen'), bLaden = el('button', null, 'Sicherung laden');
  var box = el('div', 'siricode'), info = el('div', 'hinweisleise', 'Speichert Termine (6 Monate zurück, 1 Jahr voraus), Listen, Gewohnheiten, Schule und Aussehen in einer Datei. Dein Geheimcode ist nicht drin.');
  var datei = document.createElement('input'); datei.type = 'file'; datei.accept = '.json,application/json'; datei.hidden = true; datei.id = 'sicherungDatei';
  [bSichern, bLaden].forEach(function (b) { b.type = 'button'; reihe.appendChild(b); });
  box.hidden = true; box.setAttribute('role', 'status');
  [titel, reihe, box, info, datei].forEach(function (x) { blatt.appendChild(x); });
  function zeige(t) { box.textContent = ''; box.hidden = false; box.appendChild(el('p', null, t)); }
  function knopf(t, cls, fn) { var b = el('button', cls, t); b.type = 'button'; b.onclick = fn; box.appendChild(b); return b; }
  var laeuft = false;
  function sperren(an) { laeuft = an; bSichern.disabled = bLaden.disabled = an; }
  function fehlerText(e) { return e && e.netz ? 'Keine Verbindung. Ohne sie kann ich nicht alles lesen, deshalb habe ich nichts gemacht.' : 'Das hat nicht vollständig geklappt, deshalb habe ich abgebrochen. Versuch es bitte nochmal.'; }

  function ausStand(s, einst) {
    return bauen({ google: { termine: s.termine, serien: s.serien, listen: s.listen, gewohnheiten: s.gewohnheiten }, geraet: { schule: { plan: s.schule.plan || {}, aufgaben: s.schule.aufgaben || [] }, aussehen: einst } }, new Date());
  }
  // Gast-Daten ins verbundene Konto holen: gleicher Weg wie beim Laden einer Datei, mit Vorschau
  window.apGastUebernehmen = function () {
    if (!K || laeuft || GAST) return;
    sperren(true); zeige('Ich lese deine Gast-Daten …'); box.scrollIntoView({ block: 'center' });
    standHolen(zeige, function (d) { return apGast.anfrage(d, 'gast'); }).then(function (g) {
      g.schule = (lies('ap_schule') || {})[hash('gast:|' + apGast.CODE)] || {};
      return standHolen(zeige).then(function (s) { var d = ausStand(g, {}); vorschau(d, plan(d, s, new Date()), true); });
    }).catch(function (e) { zeige(fehlerText(e)); }).then(function () { sperren(false); });
  };
  function hash(t) { for (var h = 5381, i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }   // wie kontoKennung()

  bSichern.onclick = function () {
    if (!K || laeuft) return;
    sperren(true); zeige('Ich hole deine Daten …');
    standHolen(zeige).then(function (s) {
      var einst = {}; EINSTELLUNGEN.forEach(function (k) { var v = localStorage.getItem(k); if (v) einst[k] = v; });
      var d = ausStand(s, einst);
      var json = ohneGeheimes(JSON.stringify(d, null, 2), [K, API]), u = d.umfang, t = new Date();
      zeige('Deine Sicherung ist bereit: ' + [zahl(u.termine, 'Termin', 'Termine'), zahl(u.eintraege, 'Listeneintrag', 'Listeneinträge'), zahl(u.gewohnheiten, 'Gewohnheit', 'Gewohnheiten'), zahl(u.aufgaben, 'Hausaufgabe', 'Hausaufgaben')].join(', ') + '. Die Datei ist privat, gib sie nicht weiter.');
      var name = 'AP-Sicherung-PRIVAT-' + t.getFullYear() + '-' + zz(t.getMonth() + 1) + '-' + zz(t.getDate()) + '.json';
      knopf('Datei speichern', 'knopf', function () {
        var f = null; try { f = new File([json], name, { type: 'application/json' }); } catch (e) {}
        if (f && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(function () {}); return; }   // iPhone: „In Dateien sichern“
        var a = document.createElement('a'), url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      });
    }).catch(function (e) { zeige(fehlerText(e)); }).then(function () { sperren(false); });
  };

  bLaden.onclick = function () { if (K && !laeuft) { datei.value = ''; datei.click(); } };
  datei.onchange = function () {
    var f = datei.files && datei.files[0]; if (!f || laeuft) return;
    if (f.size > MAX_BYTES) return zeige('Die Datei ist zu groß für eine AP-Sicherung.');
    sperren(true);
    f.text().then(function (roh) {
      var p = pruefen(roh); if (p.fehler) { zeige(p.fehler); return; }
      zeige('Ich vergleiche die Sicherung mit deinem jetzigen Stand …');
      return standHolen(zeige).then(function (s) { vorschau(p.daten, plan(p.daten, s, new Date())); });
    }).catch(function (e) { zeige(fehlerText(e)); }).then(function () { sperren(false); });
  };

  function vorschau(d, p, gast) {
    var am = new Date(d.erstellt), aussehen = obj(obj(d.nurAufDiesemGeraet).aussehen);
    var teile = [[p.termine.length, 'Termin', 'Termine'], [p.reihen.length, 'Termin-Serie', 'Termin-Serien'], [p.listen.length, 'eigene Liste', 'eigene Listen'], [p.eintraege.length, 'Listeneintrag', 'Listeneinträge'], [p.gewohnheiten.length, 'Gewohnheit', 'Gewohnheiten'],
      [p.aufgaben.length, 'Hausaufgabe', 'Hausaufgaben'], [Object.keys(p.tage).length, 'Tag im Stundenplan', 'Tage im Stundenplan']].filter(function (x) { return x[0]; }).map(function (x) { return zahl(x[0], x[1], x[2]); });
    zeige((gast ? 'Deine Gast-Daten' : 'Sicherung vom ') + (gast ? '' : (isNaN(am) ? 'unbekannten Datum' : am.getDate() + '.' + (am.getMonth() + 1) + '.' + am.getFullYear())) + '. ' + (p.summe ? 'Das fehlt gerade: ' + teile.join(', ') + '.' : 'Es fehlt nichts, alles ist schon da.'));
    if (p.vergangen || p.serien) box.appendChild(el('p', null, 'Nicht zurückgeholt werden ' + [p.vergangen && zahl(p.vergangen, 'vergangener Termin', 'vergangene Termine'), p.serien && zahl(p.serien, 'Termin aus einer Serie', 'Termine aus Serien')].filter(Boolean).join(' und ') + '. Sie stehen weiter in der Datei.'));
    var wahl = null;
    if (EINSTELLUNGEN.some(function (k) { return typeof aussehen[k] === 'string' && aussehen[k] !== localStorage.getItem(k); })) {
      var z = el('label', 'sicherungwahl'); wahl = document.createElement('input'); wahl.type = 'checkbox'; z.appendChild(wahl); z.appendChild(document.createTextNode(' Auch Design und Ansicht übernehmen')); box.appendChild(z);
    }
    if (p.summe || wahl) knopf('Fehlendes ergänzen', 'knopf', function () { if (!laeuft) holen(p, wahl && wahl.checked ? aussehen : null); });
    knopf('Abbrechen', 'knopf leise', function () { box.hidden = true; box.textContent = ''; });
  }

  // Nummer je Eintrag. Bricht es ab und startet man neu, vergleicht plan() wieder mit dem Stand: nichts steht doppelt da.
  function nr(s) { var a = 5381, b = 52711; for (var i = 0; i < s.length; i++) { a = (a * 33 ^ s.charCodeAt(i)) >>> 0; b = (b * 31 + s.charCodeAt(i)) >>> 0; } return 'sich_' + a.toString(36) + '_' + b.toString(36); }
  function holen(p, aussehen) {
    sperren(true);
    var lauf = Date.now().toString(36);   // neue Nummern je Lauf: nach Löschen und erneutem Laden kommt wirklich alles wieder
    var fertig = 0, fehlt = 0, namen = {}, gesamt = p.listen.length + p.eintraege.length + p.termine.length + p.reihen.length + (p.gewohnheiten.length ? 1 : 0);
    function tun(fn) {
      return fn().then(function () { fertig++; }, function (e) { if (e && e.netz) throw e; fehlt++; }).then(function () { zeige('Ich ergänze … ' + (fertig + fehlt) + ' von ' + gesamt); });
    }
    function reihum(l, fn) { return l.reduce(function (k, x) { return k.then(function () { return tun(function () { return fn(x); }); }); }, Promise.resolve()); }
    reihum(p.listen, function (t) { return frage({ aktion: 'liste_anlegen', titel: t, auftrag: nr('liste|' + t) + lauf }).then(function (r) { if (!r.neu) throw new Error('liste'); }); })
      .then(function () { return frage({ aktion: 'listen' }); })
      .then(function (r) { feld(r.listen).forEach(function (x) { namen[norm(x.titel)] = x.name; }); })
      .then(function () {
        return reihum(p.eintraege, function (e) {
          var liste = e.liste || namen[norm(e.titel)], cid = nr(liste + '|' + e.text);
          if (!liste) return Promise.reject(new Error('liste'));
          return frage({ aktion: 'liste_neu', name: liste, text: e.text, genau: true, cid: cid, auftrag: cid + lauf }).then(function (r) {
            var da = feld(r.eintraege).filter(function (x) { return norm(x.text) === norm(e.text); }).pop();
            if (!da) throw new Error('eintrag');
            var k = Promise.resolve();
            if (e.wieder) k = k.then(function () { return frage({ aktion: 'liste_wieder', name: liste, id: da.id, wieder: e.wieder }); });
            if (e.erledigt) k = k.then(function () { return frage({ aktion: 'liste_ab', name: liste, id: da.id, erledigt: true }); });
            return k;
          });
        });
      })
      .then(function () {
        return reihum(p.termine.concat(p.reihen), function (t) {
          return frage({ aktion: 'termin_neu', regel: t.regel, titel: t.titel, start: t.start, dauer: t.dauer, ganz: t.ganz, vorher: t.vorher, auftrag: nr('termin|' + t.titel + '|' + t.start) + lauf }).then(function (r) { if (r.typ !== 'eingetragen') throw new Error('termin'); });
        });
      })
      .then(function () {
        if (!p.gewohnheiten.length) return;
        return tun(function () {
          var jetzt = Date.now();
          return frage({ aktion: 'ziele_speichern', ziele: p.gewohnheiten.map(function (z) { return { id: 'g_' + nr(z.name).slice(5).replace(/_/g, '').slice(0, 12), name: z.name, icon: z.icon, tage: z.tage, erledigt: z.erledigt, am: z.am, geaendert: jetzt }; }) })
            .then(function (r) { if (r.typ !== 'ziele') throw new Error('ziele'); });
        });
      })
      .then(function () {
        if (p.aufgaben.length || Object.keys(p.tage).length) {
          var alle = lies('ap_schule') || {}, k = kontoKennung(), s = alle[k] = alle[k] || {};
          s.plan = s.plan || {}; Object.keys(p.tage).forEach(function (t) { s.plan[t] = p.tage[t]; });
          s.aufgaben = feld(s.aufgaben).concat(p.aufgaben); s.gesehen = true;
          localStorage.setItem('ap_schule', JSON.stringify(alle));
        }
        if (aussehen) EINSTELLUNGEN.forEach(function (n) { if (typeof aussehen[n] === 'string' && aussehen[n].length < 60) localStorage.setItem(n, aussehen[n]); });
        zeige(fehlt ? 'Fast alles ist wieder da. ' + zahl(fehlt, 'Eintrag ging', 'Einträge gingen') + ' nicht. Lade die Sicherung nochmal, dann versuche ich nur die fehlenden.' : 'Fertig, alles Fehlende ist wieder da. ✨');
        knopf('AP neu laden', 'knopf', function () { location.reload(); });
      })
      .catch(function (e) { zeige(e && e.netz ? 'Die Verbindung ist weg. ' + fertig + ' von ' + gesamt + ' sind schon da. Lade die Sicherung später nochmal, es entsteht nichts doppelt.' : 'Das Ergänzen wurde unterbrochen. Lade die Sicherung nochmal, es entsteht nichts doppelt.'); })
      .then(function () { sperren(false); });
  }

  function sichtbar() { [titel, reihe, info].forEach(function (x) { x.style.display = K ? '' : 'none'; }); if (!laeuft) { box.hidden = true; box.textContent = ''; } }
  sichtbar();
  var auf = document.getElementById('themaKnopf'); if (auf) auf.addEventListener('click', sichtbar);
})(typeof window !== 'undefined' ? window : this);
