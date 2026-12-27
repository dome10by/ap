// AP – Datensicherung: alles in eine lesbare Datei speichern und Fehlendes daraus zurückholen.
//  • Die Datei ist JSON mit Version. Version 1 trennt, was im Google-Konto liegt und was nur auf diesem Gerät ist.
//  • Geheimcode, Adresse und Siri-Code kommen nie hinein.
//  • Zurückholen ergänzt nur, was fehlt. Es überschreibt und löscht nichts und läuft erst nach einer Vorschau.
//  • Version 2: Liegt AP auf dem Gerät selbst (ohne Konto oder AP-Konto), steht der ganze Datensatz drin (nurAufDiesemGeraet.eintraege).
//    Dann fehlt auch nichts Vergangenes, weit Entferntes oder einzeln Verschobenes.
(function (wurzel) {
  'use strict';
  var FORMAT = 'ap-sicherung', VERSION = 2, MAX_BYTES = 8e6;
  var EINSTELLUNGEN = ['ap_thema', 'ap_modus', 'ap_akzent', 'ap_groesse', 'ap_kalmodus', 'ap_land', 'ap_tagesplan'];   // nur diese, nie alles

  // ── Logik ohne Oberfläche (auch für Tests in Node) ──
  function text(x, n) { return typeof x === 'string' ? x.slice(0, n) : ''; }
  function feld(x) { return Array.isArray(x) ? x : []; }
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function zeit(x) { var d = new Date(x); return typeof x === 'string' && !isNaN(d) ? d.toISOString() : ''; }
  function tagOk(x) { return /^\d{4}-\d\d-\d\d$/.test(x || ''); }

  // Dauer, Frist und geplante Zeit (planen.js). Wozu ein To-do gehört, fehlt hier: Der Termin bekommt beim Zurückholen eine neue Kennung
  function mitPlan(n, e) { if (typeof e.dauer === 'number') n.dauer = e.dauer; if (e.wichtig === true) n.wichtig = true; ['bis', 'plan', 'frag'].forEach(function (k) { if (/^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/.test(e[k] || '')) n[k] = e[k]; }); return n; }
  // Datensatz vom Gerät in der Form, in der auch der Google-Teil seine Termine und Listen nennt
  function ausDatensatz(z) {
    z = obj(z); var p = obj(z.props), g = { termine: [], serien: [], listen: [], gewohnheiten: [] };
    function lies(k) { try { return JSON.parse(p[k]); } catch (e) { return null; } }
    function tag(t) { var m = String(t).split('-'); return new Date(+m[0], m[1] - 1, +m[2]).toISOString(); }
    function am(t, ganz) { return !t ? '' : ganz ? tag(t) : t; }
    // Einzelne Tage einer Serie, die gelöscht, verschoben oder umbenannt wurden
    function einzelne(t) { return Object.keys(obj(t.ausnahmen)).sort().map(function (k) { var a = obj(t.ausnahmen[k]); return { am: am(k, t.ganz), weg: a.weg === true, start: am(a.start, t.ganz), titel: a.titel || '' }; }); }
    feld(z.termine).forEach(function (t) {
      t = obj(t); try {
        if (t.regel) g.serien.push({ titel: t.titel, start: t.ganz ? new Date(t.start + 'T12:00:00').toISOString() : t.start, dauer: t.ganz ? 1440 : Math.round((new Date(t.ende) - new Date(t.start)) / 60000), ganz: !!t.ganz, vorher: t.vorher || [], regel: t.regel, einzelne: einzelne(t) });
        else g.termine.push({ titel: t.titel, start: t.ganz ? tag(t.start) : t.start, ende: t.ganz ? tag(t.ende) : t.ende, ganz: !!t.ganz, serie: false, vorher: t.vorher || [] });
      } catch (e) {}   // unlesbares Datum
    });
    g.termine.sort(function (a, b) { return a.start < b.start ? -1 : 1; });
    [{ name: 'einkauf', titel: 'Einkauf' }, { name: 'todo', titel: 'To-dos' }].concat(feld(lies('AP_LISTEN_EIGENE'))).forEach(function (l, i) {
      g.listen.push({ name: obj(l).name, titel: obj(l).titel, eigen: i > 1, eintraege: feld(lies('AP_LISTE_' + obj(l).name)).map(function (e) { e = obj(e); return mitPlan({ text: e.text, erledigt: !!e.erledigt, wieder: e.wieder || '' }, e); }) });
    });
    g.gewohnheiten = feld(obj(lies('AP_ZIELE')).ziele).filter(function (x) { return !obj(x).weg; });
    return g;
  }
  function eintraegeAus(d) { return d.imGoogleKonto ? obj(d.imGoogleKonto) : ausDatensatz(obj(d.nurAufDiesemGeraet).eintraege); }

  function zaehlen(d) {
    var g = eintraegeAus(d), l = obj(d.nurAufDiesemGeraet), s = obj(l.schule);
    return { termine: feld(g.termine).length, serien: feld(g.serien).length, eintraege: feld(g.listen).reduce(function (n, x) { return n + feld(obj(x).eintraege).length; }, 0),
      listen: feld(g.listen).length, gewohnheiten: feld(g.gewohnheiten).length, aufgaben: feld(s.aufgaben).length,
      stunden: Object.keys(obj(s.plan)).reduce(function (n, k) { return n + feld(s.plan[k]).length; }, 0) };
  }
  function bauen(teile, jetzt) {
    var d = { format: FORMAT, version: teile.google ? 1 : 2, erstellt: jetzt.toISOString(),
      hinweis: 'PRIVAT: Diese Datei enthält deine Termine, Listen und weitere persönliche Daten. Gib sie nicht weiter. Dein Zugang ist nicht enthalten.',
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
    if (d.version === 2 && !Object.keys(obj(obj(d.nurAufDiesemGeraet).eintraege)).length) return { fehler: 'In der Datei fehlt etwas oder sie wurde verändert. Es wurde nichts geändert.' };
    if (JSON.stringify(zaehlen(d)) !== JSON.stringify(d.umfang)) return { fehler: 'In der Datei fehlt etwas oder sie wurde verändert. Es wurde nichts geändert.' };
    return { daten: d };
  }
  // Was fehlt? Vergleicht die Sicherung mit dem Stand von jetzt. Ändert nichts.
  // stand.fehlt: Was auf diesem Gerät fehlt, steht schon fest (ApKontoDaten.fehlendes). Dann zählt plan() nur noch und vergleicht die Schule
  function plan(d, stand, jetzt) {
    var g = stand.fehlt ? {} : eintraegeAus(d), l = obj(d.nurAufDiesemGeraet), p = { eintraege: [], listen: [], termine: [], reihen: [], gewohnheiten: [], aufgaben: [], tage: {}, doppelt: 0, vergangen: 0, serien: 0 };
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
        p.eintraege.push({ liste: fest ? x.name : '', titel: titel, text: t, erledigt: e.erledigt === true, wieder: /^[a-z]{2,12}$/.test(e.wieder || '') ? e.wieder : '', felder: mitPlan({}, Object.assign({}, obj(e), new Date(obj(e).plan) < jetzt ? { plan: '' } : null)) });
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
      p.reihen.push({ titel: ti, start: s, dauer: Math.max(5, Number(t.dauer) || 30), ganz: t.ganz === true, regel: r, vorher: feld(t.vorher).filter(function (m) { return typeof m === 'number' && m >= 0 && m <= 40320; }).slice(0, 5),
        einzelne: feld(t.einzelne).map(function (a) { a = obj(a); return { am: zeit(a.am), weg: a.weg === true, start: zeit(a.start), titel: text(a.titel, 200).trim() }; }).filter(function (a) { return a.am && new Date(a.am) > jetzt && (a.weg || a.start || a.titel); }).slice(0, 60) });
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
    if (stand.fehlt) {
      var f = ausDatensatz(stand.fehlt); p.datensatz = stand.fehlt; p.termine = f.termine; p.reihen = f.serien; p.gewohnheiten = f.gewohnheiten;
      try { p.listen = JSON.parse(stand.fehlt.props.AP_LISTEN_EIGENE || '[]').map(function (x) { return x.titel; }); Object.keys(stand.fehlt.props).forEach(function (k) { if (k.indexOf('AP_LISTE_') === 0) p.eintraege = p.eintraege.concat(JSON.parse(stand.fehlt.props[k])); }); } catch (e) {}
    }
    // Was AP sich gemerkt hat (gedaechtnis.js). Steht nicht in „umfang“, sonst ließen sich ältere Sicherungen nicht mehr laden
    var gd = obj(l.gedaechtnis), jg = obj(stand.gedaechtnis), ids = {}, gl = {}; feld(jg.merken).forEach(function (x) { ids[obj(x).id] = 1; }); Object.keys(obj(gd.gelernt)).forEach(function (k) { var x = obj(gd.gelernt[k]); if (!obj(jg.gelernt)[k] && x.min > 0 && x.min <= 1440 && text(x.text, 60)) gl[k.slice(0, 60)] = x; });
    p.gedaechtnis = { merken: feld(gd.merken).filter(function (x) { return text(obj(x).id, 300) && !ids[x.id]; }).slice(0, 200), gelernt: gl }; p.gemerkt = p.gedaechtnis.merken.length + Object.keys(gl).length;
    p.summe = p.gemerkt + p.eintraege.length + p.listen.length + p.termine.length + p.reihen.length + p.gewohnheiten.length + p.aufgaben.length + Object.keys(p.tage).length;
    return p;
  }
  var LOGIK = { bauen: bauen, pruefen: pruefen, plan: plan, zaehlen: zaehlen, ohneGeheimes: ohneGeheimes, ausDatensatz: ausDatensatz, VERSION: VERSION };
  if (typeof module !== 'undefined' && module.exports) { module.exports = LOGIK; return; }
  wurzel.apSicherungLogik = LOGIK;

  // ── Oberfläche ──
  var blatt = document.getElementById('blattThema');
  if (!blatt || typeof api !== 'function') return;
  function lies(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function zahl(n, eins, viele) { return n + ' ' + (n === 1 ? eins : viele); }
  function gut(r) { if (!r || r.fehler) { var f = new Error('server'); f.server = true; throw f; } return r; }
  function frage(d) { return api(d).then(gut); }
  // Die Schule liegt auf jedem Gerät für sich. Auf der ersten Seite läuft AP noch nicht, dann gilt der Platz „ohne Konto“
  function schulPlatz() { return K ? kontoKennung() : hash('gast:|' + apGast.CODE); }
  function gedaechtnis(platz) { var a = lies('ap_merken') || {}, f = obj(platz ? a[platz] : K && window.gemerktLesen ? { merken: gemerktLesen('merken'), gelernt: gemerktLesen('gelernt') } : a[hash('gast:|' + apGast.CODE)]); return { merken: feld(f.merken), gelernt: obj(f.gelernt) }; }
  function schule(platz) { return (lies('ap_schule') || {})[platz || schulPlatz()] || {}; }

  // Aktueller Stand: alles frisch vom Google-Teil, dazu was nur auf dem Gerät liegt. Geht eins nicht, gilt nichts davon.
  function standHolen(melde) {
    var heute = tagAnfang(new Date()), von = plusTage(heute, -180), stuecke = [], i;
    for (i = 0; i < 13; i++) stuecke.push([plusTage(von, i * 42), plusTage(von, (i + 1) * 42)]);
    var termine = {}, fertig = 0, gesamt = stuecke.length + 2;
    function schritt() { fertig++; melde('Ich hole deine Daten …', fertig, gesamt); }
    melde('Ich hole deine Daten …', 0, gesamt);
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
          return { name: x.name, titel: x.titel, eigen: !!x.eigen, eintraege: l.eintraege.map(function (e) { return mitPlan({ text: e.text, erledigt: !!e.erledigt, wieder: e.wieder || '' }, e); }) };
        });
      }));
    }).then(function (l) { schritt(); return l; });
    var ziele = api({ aktion: 'ziele' }).then(function (r) { schritt(); if (r.fehler) throw new Error('ziele'); return Array.isArray(r.ziele) ? r.ziele : []; });
    return Promise.all([listen, ziele, GAST ? apGast.serien() : [], arbeiter(), arbeiter(), arbeiter()]).then(function (r) {
      return { listen: r[0], gewohnheiten: r[1], serien: r[2].map(function (t) { return ausDatensatz({ termine: [t] }).serien[0]; }), termine: Object.keys(termine).map(function (k) { return termine[k]; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; }),
        schule: schule(), gedaechtnis: gedaechtnis() };
    });
  }
  // Liegt AP auf diesem Gerät, reicht ein Griff: der ganze Datensatz, ohne Zeitfenster. sauber() lässt weg, was nur AP selbst braucht
  function vomGeraet(name, platz) {
    return apGast.daten().then(function (D) { return apGast.datensatz(name, function (z) { return { r: D.sauber(z) }; }); }).then(function (x) { return { eintraege: x, schule: schule(platz), gedaechtnis: gedaechtnis(platz) }; });
  }

  var titel = el('h3', 'gruppe', 'Datensicherung'), reihe = el('div', 'aktionen');
  function aktion(symbol, text) { var b = el('button'); b.type = 'button'; b.appendChild(ico(symbol)); b.appendChild(el('span', null, text)); reihe.appendChild(b); return b; }
  var bSichern = aktion('ablage', 'Sicherung erstellen'), bLaden = aktion('sicherung', 'Sicherung laden');
  if (GAST && apGast.ios && apGast.installiert()) aktion('teilen', 'Einträge aus Safari einsetzen').onclick = function () {   // Safari und der Home-Bildschirm haben getrennte Speicher
    var vonHand = function () { zeige('Halte im Chat das Schreibfeld gedrückt und wähle „Einsetzen“.'); }; haptik();
    if (!navigator.clipboard || !navigator.clipboard.readText) vonHand(); else navigator.clipboard.readText().then(apGast.einfuegen, vonHand);
  };
  var box = el('div', 'siricode'), ansage = el('div', 'unsichtbar'), info = el('div', 'hinweisleise', GAST ? 'Speichert alles in einer Datei: Termine, Listen, Gewohnheiten, Schule und Aussehen.' : 'Speichert Termine (6 Monate zurück, 1 Jahr voraus), Listen, Gewohnheiten, Schule und Aussehen in einer Datei. Dein Zugang ist nicht drin.');
  var datei = document.createElement('input'); datei.type = 'file'; datei.accept = '.json,application/json'; datei.hidden = true; datei.id = 'sicherungDatei';
  box.hidden = true; ansage.setAttribute('role', 'status');
  [titel, reihe, box, ansage, info, datei].forEach(function (x) { blatt.appendChild(x); });
  function sage(t) { if (ansage.textContent !== t) ansage.textContent = t; }   // Vorlesen: jede Phase einmal, nicht jedes Prozent
  function zeige(t) { fertigStand = false; anzeigeWeg(); box.textContent = ''; box.hidden = false; box.appendChild(el('p', null, t)); sage(t); }
  function knopf(t, cls, fn) { var b = el('button', cls, t); b.type = 'button'; b.onclick = fn; box.appendChild(b); return b; }

  // ── Fortschrittsbalken ── Zahl und Balken kommen aus derselben Rechnung: erledigte Schritte durch alle Schritte.
  // Ohne bekannte Gesamtzahl läuft der Balken unbestimmt und zeigt keine Prozent.
  var anzeige = null, fertigStand = false;
  function anzeigeWeg() { if (anzeige) clearTimeout(anzeige.uhr); anzeige = null; }
  function fortschritt(text, fertig, gesamt) {
    if (!anzeige) {
      var a = anzeige = { wurzel: el('div', 'fortschritt'), kopf: el('div', 'fs-kopf'), text: el('span'), prozent: el('b'), spur: el('div', 'fs-spur'), balken: el('i'), hinweis: el('p', 'fs-hinweis') };
      a.kopf.appendChild(a.text); a.kopf.appendChild(a.prozent); a.spur.appendChild(a.balken); a.kopf.setAttribute('aria-hidden', 'true');
      a.spur.setAttribute('role', 'progressbar'); a.spur.setAttribute('aria-valuemin', '0'); a.spur.setAttribute('aria-valuemax', '100');
      [a.kopf, a.spur, a.hinweis].forEach(function (x) { a.wurzel.appendChild(x); });
      box.textContent = ''; box.hidden = false; box.appendChild(a.wurzel); insBild();
    }
    var p = gesamt ? Math.floor(fertig / gesamt * 100) : null;
    apBew.text(anzeige.text, text); sage(text); anzeige.spur.setAttribute('aria-label', text);
    anzeige.wurzel.classList.toggle('unbestimmt', p === null);
    anzeige.prozent.textContent = p === null ? '' : p + ' %';
    if (p === null) anzeige.spur.removeAttribute('aria-valuenow'); else anzeige.spur.setAttribute('aria-valuenow', String(p));
    anzeige.balken.style.transform = p === null ? '' : 'scaleX(' + p / 100 + ')';
    anzeige.hinweis.textContent = '';
    clearTimeout(anzeige.uhr);
    if (p !== 100) anzeige.uhr = setTimeout(function () { if (anzeige && laeuft) { var t = 'Das Netz ist gerade langsam. Ich warte noch auf die Antwort.'; anzeige.hinweis.textContent = t; sage(t); } }, 5000);
  }
  function fertigMelden(text) { clearTimeout(anzeige.uhr); anzeige.wurzel.classList.add('fertig'); anzeige.hinweis.textContent = ''; anzeige.text.textContent = text; anzeige.kopf.insertBefore(apBew.haken(), anzeige.text); }
  function gescheitert(t, nochmal) {   // Der Balken bleibt stehen, wo er war. Ein neuer Versuch beginnt wieder bei 0.
    if (!anzeige) zeige(t);
    else { clearTimeout(anzeige.uhr); anzeige.wurzel.classList.add('fehler'); anzeige.text.textContent = 'Abgebrochen'; anzeige.hinweis.textContent = ''; apBew.schuettel(anzeige.spur); box.appendChild(el('p', null, t)); sage(t); }
    if (nochmal) knopf('Nochmal versuchen', 'knopf leise', nochmal);
    insBild();
    anzeige = null;
  }
  function insBild() { if (box.offsetParent) box.scrollIntoView({ block: 'nearest', behavior: apBew.ruhig() ? 'auto' : 'smooth' }); }   // nur wenn es sonst unter dem Rand läge
  var laeuft = false;
  function sperren(an) { laeuft = an; bSichern.disabled = bLaden.disabled = an; }
  function fehlerText(e) { return e && e.netz ? 'Keine Verbindung. Ohne sie kann ich nicht alles lesen, deshalb habe ich nichts gemacht.' : 'Das hat nicht vollständig geklappt, deshalb habe ich abgebrochen. Versuch es bitte nochmal.'; }

  function ausStand(s, einst) {
    var g = { eintraege: s.eintraege, schule: { plan: s.schule.plan || {}, aufgaben: s.schule.aufgaben || [] }, gedaechtnis: s.gedaechtnis, aussehen: einst };
    return bauen({ google: s.eintraege ? undefined : { termine: s.termine, serien: s.serien, listen: s.listen, gewohnheiten: s.gewohnheiten }, geraet: g }, new Date());
  }
  function aussehenJetzt() { var e = {}; EINSTELLUNGEN.forEach(function (k) { var v = localStorage.getItem(k); if (v) e[k] = v; }); return e; }
  function aussehenNehmen(a) { EINSTELLUNGEN.forEach(function (n) { if (typeof a[n] === 'string' && a[n].length < 60) localStorage.setItem(n, a[n]); }); }
  // Gast-Daten ins verbundene Konto holen: gleicher Weg wie beim Laden einer Datei, mit Vorschau
  window.apGastUebernehmen = function () {
    if (!K || laeuft || GAST) return;
    if (window.apEinst) apEinst('sicherung');   // der Knopf steht auf der Hauptseite, der Fortschritt hier
    sperren(true); fertigStand = false; anzeigeWeg(); fortschritt('Ich lese deine Einträge …'); box.scrollIntoView({ block: 'center' });
    vomGeraet('gast', hash('gast:|' + apGast.CODE)).then(function (g) {
      return standHolen(function (t, f, n) { fortschritt('Ich vergleiche mit deinem AP …', f, n); }).then(function (s) { var d = ausStand(g, {}); vorschau(d, plan(d, s, new Date()), true); });
    }).catch(function (e) { gescheitert(fehlerText(e), window.apGastUebernehmen); }).then(function () { sperren(false); });
  };
  function hash(t) { for (var h = 5381, i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }   // wie kontoKennung()

  function sichern() {
    if (!K || laeuft) return;
    sperren(true); fertigStand = false; anzeigeWeg();
    var gesamt = 1;
    (GAST ? vomGeraet(apGast.satz()) : standHolen(function (t, f, g) { gesamt = g + 1; fortschritt(t, f, gesamt); })).then(function (s) {   // + 1: die Datei selbst
      fortschritt('Ich schreibe die Datei …', gesamt - 1, gesamt);
      return new Promise(function (weiter) { setTimeout(function () { weiter(s); }, 0); });   // erst zeichnen lassen, dann rechnen
    }).then(function (s) {
      var d = ausStand(s, aussehenJetzt());
      var json = ohneGeheimes(JSON.stringify(d, null, 2), [K, API]), u = d.umfang, t = new Date();
      fortschritt('Die Datei ist fertig', gesamt, gesamt); fertigMelden('Die Datei ist fertig'); anzeige = null; fertigStand = true;
      var bereit = 'Deine Sicherung ist bereit: ' + ([[u.termine, 'Termin', 'Termine'], [u.eintraege, 'Listeneintrag', 'Listeneinträge'], [u.gewohnheiten, 'Gewohnheit', 'Gewohnheiten'], [u.aufgaben, 'Hausaufgabe', 'Hausaufgaben']].filter(function (x) { return x[0]; }).map(function (x) { return zahl(x[0], x[1], x[2]); }).join(', ') || 'noch ohne Einträge') + '. Speichere sie jetzt. Die Datei ist privat, gib sie nicht weiter.';
      box.appendChild(el('p', null, bereit)); sage(bereit);
      var name = 'AP-Sicherung-PRIVAT-' + t.getFullYear() + '-' + zz(t.getMonth() + 1) + '-' + zz(t.getDate()) + '.json';
      var k = knopf('Datei speichern', 'knopf', function () {
        var f = null; try { f = new File([json], name, { type: 'application/json' }); } catch (e) {}
        if (f && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) {   // iPhone: „In Dateien sichern“
          k.disabled = true; melden('Wähle im Teilen-Menü „In Dateien sichern“.');
          navigator.share({ files: [f] }).then(function () { melden('Übergeben. Schau kurz nach, ob die Datei an deinem Wunschort liegt.'); },   // mehr verrät das iPhone nicht
            function (e) { melden(e && e.name === 'AbortError' ? 'Noch nicht gespeichert. Tipp nochmal auf „Datei speichern“.' : 'Teilen hat nicht geklappt, deshalb ist noch nichts gespeichert. Versuch es bitte nochmal.'); }).then(function () { k.disabled = false; });
          return;
        }
        var a = document.createElement('a'), url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
        melden('Download gestartet. Die Datei landet bei deinen Downloads.');
      });
      var meldung = el('p', 'fs-hinweis'); box.appendChild(meldung);
      function melden(x) { apBew.text(meldung, x); sage(x); }
      insBild();
    }).catch(function (e) { gescheitert(fehlerText(e), sichern); }).then(function () { sperren(false); });
  }
  bSichern.onclick = sichern;
  // Für „Einträge mitnehmen“ (mitnehmen.js): dieselbe Sicherung mit derselben Prüfung, nur ohne Datei
  window.apSicherung = {
    packen: function () { return vomGeraet(apGast.heimat()).then(function (s) { return ausStand(s, aussehenJetzt()); }); },
    // Auf der ersten Seite, noch bevor AP hier startet: alles einsetzen, was von einem anderen Gerät mitkam. Verspricht, was dazukam
    einsetzen: function (d) {
      var l = obj(d.nurAufDiesemGeraet);
      return apGast.daten().then(function (D) { return apGast.dazu(D.sauber(l.eintraege), 'gast'); }).then(function (u) { nebenbei(plan(d, { fehlt: { termine: [], props: {} }, schule: schule(), gedaechtnis: gedaechtnis() }, new Date()), obj(l.aussehen)); return u; });
    },
    zeigen: function (roh) { if (laeuft) return; if (window.apEinst) apEinst('sicherung'); sperren(true); fertigStand = false; anzeigeWeg(); aufnehmen(roh, 'mit').then(function () { sperren(false); }); }
  };

  bLaden.onclick = function () { if (K && !laeuft) { datei.value = ''; datei.click(); } };
  datei.onchange = function () { einlesen(datei.files && datei.files[0]); };
  function einlesen(f) {
    if (!f || laeuft) return;
    if (f.size > MAX_BYTES) return zeige('Die Datei ist zu groß für eine AP-Sicherung.');
    sperren(true); fertigStand = false; anzeigeWeg(); fortschritt('Ich lese die Datei …');
    f.text().then(function (roh) { return aufnehmen(roh); }).catch(function (e) { gescheitert(fehlerText(e), function () { einlesen(f); }); }).then(function () { sperren(false); });
  }
  function aufnehmen(roh, art) {
    var p = pruefen(roh), satz = 'Ich vergleiche mit deinem jetzigen Stand …', l = obj(obj(p.daten).nurAufDiesemGeraet); if (p.fehler) { gescheitert(p.fehler); return Promise.resolve(); } fortschritt(satz);
    // Kommt der ganze Datensatz mit und liegt AP auch hier auf dem Gerät, wird er direkt verglichen. Sonst über den Google-Teil
    var k = (l.eintraege ? apGast.daten().then(function (D) { l.eintraege = D.sauber(l.eintraege); return GAST && apGast.datensatz(apGast.heimat(), function (z) { return { r: { fehlt: D.fehlendes(z, l.eintraege), schule: schule(), gedaechtnis: gedaechtnis() } }; }); }) : Promise.resolve())
      .then(function (s) { return s || standHolen(function (t, x, g) { fortschritt(satz, x, g); }); }).then(function (s) { vorschau(p.daten, plan(p.daten, s, new Date()), art); });
    return art ? k.catch(function (e) { gescheitert(fehlerText(e)); }) : k;
  }

  function vorschau(d, p, gast) {
    var am = new Date(d.erstellt), aussehen = obj(obj(d.nurAufDiesemGeraet).aussehen);
    var teile = [[p.termine.length, 'Termin', 'Termine'], [p.reihen.length, 'wiederholter Termin', 'wiederholte Termine'], [p.listen.length, 'eigene Liste', 'eigene Listen'], [p.eintraege.length, 'Listeneintrag', 'Listeneinträge'], [p.gewohnheiten.length, 'Gewohnheit', 'Gewohnheiten'],
      [p.aufgaben.length, 'Hausaufgabe', 'Hausaufgaben'], [Object.keys(p.tage).length, 'Tag im Stundenplan', 'Tage im Stundenplan'], [p.gemerkt, 'gemerkte Sache', 'gemerkte Sachen']].filter(function (x) { return x[0]; }).map(function (x) { return zahl(x[0], x[1], x[2]); });
    zeige((gast ? gast === 'mit' ? 'Deine Einträge sind mitgekommen' : 'Deine Einträge von vorher' : 'Sicherung vom ') + (gast ? '' : (isNaN(am) ? 'unbekannten Datum' : am.getDate() + '.' + (am.getMonth() + 1) + '.' + am.getFullYear())) + '. ' + (p.summe ? (gast === 'mit' ? 'Das fehlt hier noch: ' : 'Das fehlt gerade: ') + teile.join(', ') + '.' : 'Es fehlt nichts, alles ist schon da.'));
    if (p.vergangen || p.serien) box.appendChild(el('p', null, (gast ? 'Nicht mitgenommen werden ' : 'Nicht zurückgeholt werden ') + [p.vergangen && zahl(p.vergangen, 'vergangener Termin', 'vergangene Termine'), p.serien && zahl(p.serien, 'Termin aus einer Serie', 'Termine aus Serien')].filter(Boolean).join(' und ') + (gast === 'mit' ? '. Sie bleiben, wo sie waren.' : gast ? '. Sie bleiben auf diesem Gerät liegen.' : '. Sie stehen weiter in der Datei.')));
    var wahl = null;
    if (EINSTELLUNGEN.some(function (k) { return typeof aussehen[k] === 'string' && aussehen[k] !== localStorage.getItem(k); })) {
      var z = el('label', 'sicherungwahl'); wahl = document.createElement('input'); wahl.type = 'checkbox'; z.appendChild(wahl); z.appendChild(document.createTextNode(' Auch Design und Ansicht übernehmen')); box.appendChild(z);
    }
    if (p.summe || wahl) knopf('Fehlendes ergänzen', 'knopf', function () { if (!laeuft) holen(p, wahl && wahl.checked ? aussehen : null); });
    knopf('Abbrechen', 'knopf leise', function () { box.hidden = true; box.textContent = ''; });
  }

  // Nummer je Eintrag. Bricht es ab und startet man neu, vergleicht plan() wieder mit dem Stand: nichts steht doppelt da.
  function nr(s) { var a = 5381, b = 52711; for (var i = 0; i < s.length; i++) { a = (a * 33 ^ s.charCodeAt(i)) >>> 0; b = (b * 31 + s.charCodeAt(i)) >>> 0; } return 'sich_' + a.toString(36) + '_' + b.toString(36); }
  // Schule und Aussehen liegen nur auf dem Gerät
  function nebenbei(p, aussehen) {
    if (p.aufgaben.length || Object.keys(p.tage).length) {
      var alle = lies('ap_schule') || {}, k = schulPlatz(), s = alle[k] = alle[k] || {};
      s.plan = s.plan || {}; Object.keys(p.tage).forEach(function (t) { s.plan[t] = p.tage[t]; });
      s.aufgaben = feld(s.aufgaben).concat(p.aufgaben); s.gesehen = true;
      localStorage.setItem('ap_schule', JSON.stringify(alle));
    }
    if (p.gemerkt) {
      var m = lies('ap_merken') || {}, w = K ? kontoKennung() : hash('gast:|' + apGast.CODE), f = m[w] = obj(m[w]); f.adr = hash(K ? API : 'gast:');
      f.merken = feld(f.merken).concat(p.gedaechtnis.merken); f.gelernt = Object.assign({}, p.gedaechtnis.gelernt, f.gelernt); localStorage.setItem('ap_merken', JSON.stringify(m)); if (window.apGedaechtnis) apGedaechtnis.seite();
    }
    if (aussehen) aussehenNehmen(aussehen);
  }
  function geschafft(t) { box.appendChild(el('p', null, t)); sage(t); knopf('AP neu laden', 'knopf', function () { location.reload(); }); }
  // Liegt AP auf diesem Gerät, ist es ein einziger Schreibvorgang: Danach ist alles da oder nichts. Wer sich gerade Beispiele ansieht, fängt damit selbst an
  function einsetzen(p, aussehen) {
    sperren(true); anzeigeWeg(); fortschritt('Ich ergänze Fehlendes …', 0, 1); var probe = apGast.stand() === 'probe';
    return (probe ? apGast.probeEnde() : Promise.resolve()).then(function () { return apGast.dazu(p.datensatz); }).then(function () {
      nebenbei(p, aussehen); fortschritt('Fertig', 1, 1); fertigMelden('Fertig'); anzeige = null; geschafft('Fertig, alles Fehlende ist wieder da.');
      if (probe) location.replace(location.pathname); else { aktualisieren(); auffrischen(true); }
    }).catch(function () { gescheitert('Das konnte ich auf diesem Gerät nicht speichern. Es wurde nichts ergänzt.'); }).then(function () { sperren(false); });
  }
  function holen(p, aussehen) {
    if (p.datensatz) return einsetzen(p, aussehen);
    sperren(true); anzeigeWeg();
    var lauf = Date.now().toString(36);   // neue Nummern je Lauf: nach Löschen und erneutem Laden kommt wirklich alles wieder
    var fertig = 0, fehlt = 0, namen = {}, gesamt = p.listen.length + p.eintraege.length + p.termine.length + p.reihen.length + (p.gewohnheiten.length ? 1 : 0) + 1;   // + 1: Schule und Aussehen auf dem Gerät
    function tun(fn) {
      return fn().then(function () { fertig++; }, function (e) { if (e && e.netz) throw e; fehlt++; }).then(function () { fortschritt('Ich ergänze Fehlendes …', fertig + fehlt, gesamt); });
    }
    fortschritt('Ich ergänze Fehlendes …', 0, gesamt);
    function reihum(l, fn) { return l.reduce(function (k, x) { return k.then(function () { return tun(function () { return fn(x); }); }); }, Promise.resolve()); }
    return reihum(p.listen, function (t) { return frage({ aktion: 'liste_anlegen', titel: t, auftrag: nr('liste|' + t) + lauf }).then(function (r) { if (!r.neu) throw new Error('liste'); }); })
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
            if (e.felder && Object.keys(e.felder).length) k = k.then(function () { return frage({ aktion: 'liste_plan', name: liste, id: da.id, felder: e.felder }).catch(function (x) { if (x && x.netz) throw x; }); });   // kennt ein alter Google-Teil das nicht, ist der Eintrag trotzdem da
            if (e.erledigt) k = k.then(function () { return frage({ aktion: 'liste_ab', name: liste, id: da.id, erledigt: true }); });
            return k;
          });
        });
      })
      .then(function () {
        return reihum(p.termine.concat(p.reihen), function (t) {
          return frage({ aktion: 'termin_neu', regel: t.regel, titel: t.titel, start: t.start, dauer: t.dauer, ganz: t.ganz, vorher: t.vorher, auftrag: nr('termin|' + t.titel + '|' + t.start) + lauf }).then(function (r) {
            if (r.typ !== 'eingetragen') throw new Error('termin');
            return feld(t.einzelne).reduce(function (k, a) { return k.then(function () { return frage(a.weg ? { aktion: 'loeschen', id: r.id, start: a.am } : { aktion: 'aendern', id: r.id, start: a.am, neuStart: a.start || undefined, titel: a.titel || undefined }); }); }, Promise.resolve());   // einzelne Tage der Serie: gelöscht oder verschoben wie auf dem alten Gerät
          });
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
        nebenbei(p, aussehen);
        fortschritt('Fertig', gesamt, gesamt); if (!fehlt) fertigMelden('Fertig'); anzeige = null;
        geschafft(fehlt ? 'Fast alles ist wieder da. ' + zahl(fehlt, 'Eintrag ging', 'Einträge gingen') + ' nicht. Lade die Sicherung nochmal, dann versuche ich nur die fehlenden.' : 'Fertig, alles Fehlende ist wieder da.');
      })
      .catch(function (e) { gescheitert(e && e.netz ? 'Die Verbindung ist weg. ' + fertig + ' von ' + (gesamt - 1) + ' sind schon da. Lade die Sicherung später nochmal, es entsteht nichts doppelt.' : 'Das Ergänzen wurde unterbrochen. Lade die Sicherung nochmal, es entsteht nichts doppelt.'); })
      .then(function () { sperren(false); });
  }

  function sichtbar() { [titel, reihe, info].forEach(function (x) { x.style.display = K ? '' : 'none'; }); if (!K || (!laeuft && !fertigStand)) { box.hidden = true; box.textContent = ''; } }   // läuft noch oder Datei wartet: stehen lassen
  sichtbar();
  var auf = document.getElementById('themaKnopf'); if (auf) auf.addEventListener('click', sichtbar);
})(typeof window !== 'undefined' ? window : this);
