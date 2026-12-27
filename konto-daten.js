// AP – Übersetzung zwischen dem Kalenderstand auf dem Gerät (gast.js) und den Einträgen des AP-Kontos. Kein Netz, keine Oberfläche.
// Einträge: t:<Termin>  p:<Liste>:<Punkt>  l:<eigene Liste>  g:<Gewohnheit>. Jedes Feld wird einzeln abgeglichen, null = Feld gibt es nicht.
// Einzelne geänderte Serientermine (a|…) und Häkchen je Tag (d|…) sind eigene Felder, damit zwei Geräte sich nicht in die Quere kommen.
(function (wurzel) {
  'use strict';
  // Text zum Vergleichen, unabhängig von der Reihenfolge der Felder (die Datenbank sortiert sie um)
  function fest(x) {
    if (x === undefined) x = null;
    if (Array.isArray(x)) return '[' + x.map(fest).join(',') + ']';
    if (x && typeof x === 'object') return '{' + Object.keys(x).sort().filter(function (k) { return x[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + fest(x[k]); }).join(',') + '}';
    return JSON.stringify(x);
  }
  function kopie(x) { return JSON.parse(JSON.stringify(x)); }
  function neueId() { var b = new Uint8Array(8); crypto.getRandomValues(b); return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  // Wirft bei kaputtem Inhalt, statt „leer“ zu melden. Sonst würde ein Lesefehler überall alles löschen.
  function liste(props, k) { if (!props[k]) return []; var l = JSON.parse(props[k]); if (!Array.isArray(l)) throw new Error('kaputt: ' + k); return l; }
  function ohne(o, weg) { var n = {}; Object.keys(o).forEach(function (k) { if (weg.indexOf(k) < 0 && o[k] !== undefined) n[k] = o[k]; }); return n; }

  // Reihenfolge: bekannte Plätze bleiben, Neues kommt dazwischen. So ändert ein neuer Punkt nicht alle anderen.
  function plaetze(l, alt) {
    var letzter = -Infinity;
    return l.map(function (e, i) {
      var p = alt(e);
      if (typeof p !== 'number' || p <= letzter) {
        var naechster = null;
        for (var j = i + 1; j < l.length && naechster === null; j++) { var q = alt(l[j]); if (typeof q === 'number' && q > letzter) naechster = q; }
        p = naechster === null ? Math.max(letzter + 1, Date.now()) : letzter === -Infinity ? naechster - 1 : (letzter + naechster) / 2;
      }
      letzter = p; return p;
    });
  }
  // alt: bisherige Einträge { id: { felder } } (für die Plätze). frei(id): Kennung darf benutzt werden (nicht schon gelöscht).
  function zuEintraegen(z, alt, frei) {
    var aus = {}; frei = frei || function () { return true; };
    function platz(vor) { return function (e) { var a = alt && alt[vor(e)]; return a ? a.felder.pos : undefined; }; }
    z.termine.forEach(function (t) {
      if (!frei('t:' + t.id)) t.id = neueId() + '@geraet';   // zurückgeholt, was woanders schon gelöscht ist: neuer Eintrag
      var f = ohne(t, ['id', 'ausnahmen']);
      Object.keys(t.ausnahmen || {}).forEach(function (k) { f['a|' + k] = t.ausnahmen[k]; });
      aus['t:' + t.id] = f;
    });
    var eigene = liste(z.props, 'AP_LISTEN_EIGENE').filter(function (l) { return !l.gerettet && frei('l:' + l.name); }), pe = plaetze(eigene, platz(function (l) { return 'l:' + l.name; }));
    eigene.forEach(function (l, i) { aus['l:' + l.name] = Object.assign(ohne(l, ['name']), { pos: pe[i] }); });
    Object.keys(z.props).forEach(function (k) {
      if (k.indexOf('AP_LISTE_') !== 0) return;
      var name = k.slice(9), l = liste(z.props, k), vor = 'p:' + name + ':', um = false;
      l.forEach(function (e) { if (!e.id || !frei(vor + e.id)) { e.id = neueId().slice(0, 8); um = true; } });
      if (um) z.props[k] = JSON.stringify(l);
      var pl = plaetze(l, platz(function (e) { return vor + e.id; }));
      l.forEach(function (e, i) { aus[vor + e.id] = Object.assign(ohne(e, ['id']), { pos: pl[i] }); });
    });
    var g = z.props.AP_ZIELE ? JSON.parse(z.props.AP_ZIELE) : { ziele: [] };
    if (!Array.isArray(g.ziele)) throw new Error('kaputt: AP_ZIELE');
    g.ziele.forEach(function (x) {
      if (!frei('g:' + x.id)) return;
      var f = ohne(x, ['id', 'erledigt']); (x.erledigt || []).forEach(function (d) { f['d|' + d] = true; }); aus['g:' + x.id] = f;
    });
    return aus;
  }
  // Einträge zurück in den Stand auf dem Gerät. Alles andere darin (Merkzettel, Kennung) bleibt.
  function inZustand(z, alle) {
    var termine = [], listen = {}, eigene = [], ziele = [];
    Object.keys(alle).forEach(function (id) {
      var f = {}, roh = alle[id].felder, x = id.slice(2); Object.keys(roh).forEach(function (k) { if (roh[k] !== null) f[k] = kopie(roh[k]); });
      if (id.indexOf('t:') === 0) {
        var t = { id: x }; Object.keys(f).forEach(function (k) { if (k.indexOf('a|') === 0) (t.ausnahmen = t.ausnahmen || {})[k.slice(2)] = f[k]; else t[k] = f[k]; });
        if (t.start && t.ende) termine.push(t);
      } else if (id.indexOf('p:') === 0) { var i = x.indexOf(':'), n = x.slice(0, i); (listen[n] = listen[n] || []).push(Object.assign({ id: x.slice(i + 1) }, f)); }
      else if (id.indexOf('l:') === 0) eigene.push(Object.assign({ name: x }, f));
      else if (id.indexOf('g:') === 0) {
        var g = { id: x }, d = []; Object.keys(f).forEach(function (k) { if (k.indexOf('d|') === 0) d.push(k.slice(2)); else g[k] = f[k]; });
        if (!g.weg) g.erledigt = d.sort(); ziele.push(g);
      }
    });
    function reihe(l, k) { return l.sort(function (a, b) { return (a.pos || 0) - (b.pos || 0) || (a[k] < b[k] ? -1 : 1); }).map(function (e) { return ohne(e, ['pos']); }); }
    eigene = reihe(eigene, 'name');
    // Liste hier gelöscht, dort kam noch etwas dazu: nicht verschwinden lassen
    Object.keys(listen).forEach(function (n) { if (n !== 'einkauf' && n !== 'todo' && !eigene.some(function (l) { return l.name === n; })) eigene.push({ name: n, titel: 'Gerettet', gerettet: true }); });
    z.termine = termine;
    Object.keys(z.props).forEach(function (k) { if (k.indexOf('AP_LISTE_') === 0) delete z.props[k]; });
    Object.keys(listen).forEach(function (n) { z.props['AP_LISTE_' + n] = JSON.stringify(reihe(listen[n], 'id')); });
    if (eigene.length) z.props.AP_LISTEN_EIGENE = JSON.stringify(eigene); else delete z.props.AP_LISTEN_EIGENE;
    if (ziele.length) z.props.AP_ZIELE = JSON.stringify({ stand: Date.now(), ziele: ziele }); else delete z.props.AP_ZIELE;
  }
  // Was hat sich auf dem Gerät geändert? → [{ id, felder } | { id, loeschen: true }]
  function unterschied(vorher, jetzt) {
    var aus = [];
    Object.keys(jetzt).forEach(function (id) {
      var a = vorher[id] ? vorher[id].felder : null, f = {}, n = 0;
      Object.keys(jetzt[id]).forEach(function (k) { if (!a || fest(a[k]) !== fest(jetzt[id][k])) { f[k] = jetzt[id][k]; n++; } });
      if (a) Object.keys(a).forEach(function (k) { if (a[k] !== null && !(k in jetzt[id])) { f[k] = null; n++; } });
      if (n) aus.push({ id: id, felder: f });
    });
    Object.keys(vorher).forEach(function (id) { if (!(id in jetzt) && /^[tplg]:/.test(id)) aus.push({ id: id, loeschen: true }); });   // was eine neuere Version angelegt hat und diese hier nicht kennt, bleibt unangetastet
    return aus;
  }
  // ── Zwei Stände zusammenlegen (ohne Konto → Konto, Beispiele → eigenes AP, altes Gerät → neues) ──
  // Schon da ist: dieselbe Kennung, derselbe Termin (Titel, Anfang, Wiederholung), derselbe Punkt auf derselben Liste, dieselbe Gewohnheit.
  // Ein offener Punkt fehlt auch dann, wenn er hier nur abgehakt steht: Man braucht die Milch ja wieder.
  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function ziele(props) { var g = props.AP_ZIELE ? JSON.parse(props.AP_ZIELE) : { stand: 0, ziele: [] }; if (!g || !Array.isArray(g.ziele)) throw new Error('kaputt: AP_ZIELE'); return g; }
  function gleicherTermin(t) { return norm(t.titel) + '|' + t.start + '|' + fest(t.regel || null); }
  // Was aus g in z noch fehlt, schon mit den Listennamen von z. Ändert nichts
  // offenLassen: z ist der Stand im Konto. Dann bleibt auch drin, was dieselbe Kennung hat (Unterschiede klärt der Abgleich) oder hier eine Notiz trägt und dort keine
  function fehlendes(z, g, offenLassen) {
    var n = { termine: [], props: {} }, da = {}, name = {}, eigene = liste(z.props, 'AP_LISTEN_EIGENE');
    z.termine.forEach(function (t) { da[t.id] = 1; da[gleicherTermin(t)] = t.beschr ? 2 : 1; });
    n.termine = g.termine.filter(function (t) { var x = da[gleicherTermin(t)]; return da[t.id] ? !!offenLassen : !x || !!offenLassen && x === 1 && !!t.beschr; });
    var listen = liste(g.props, 'AP_LISTEN_EIGENE').filter(function (l) { var x = eigene.filter(function (e) { return e.name === l.name || norm(e.titel) === norm(l.titel); })[0]; if (x) name[l.name] = x.name; return !x || !!offenLassen && x.name === l.name; });
    if (listen.length) n.props.AP_LISTEN_EIGENE = JSON.stringify(listen);
    Object.keys(g.props).forEach(function (k) {
      if (k.indexOf('AP_LISTE_') !== 0) return;
      var ziel = 'AP_LISTE_' + (name[k.slice(9)] || k.slice(9)), ids = {}, offen = {}, zu = {};
      liste(z.props, ziel).forEach(function (e) { ids[e.id] = 1; (e.erledigt ? zu : offen)[norm(e.text)] = 1; });
      var l = liste(g.props, k).filter(function (e) { var t = norm(e.text); return ids[e.id] ? !!offenLassen : !offen[t] && !(e.erledigt && zu[t]); });
      if (l.length) n.props[ziel] = JSON.stringify(liste(n.props, ziel).concat(l));
    });
    var hier = ziele(z.props).ziele, neu = ziele(g.props).ziele.filter(function (x) { return !hier.some(function (y) { return y.id === x.id ? !offenLassen : !y.weg && !x.weg && norm(y.name) === norm(x.name); }); });
    if (neu.length) n.props.AP_ZIELE = JSON.stringify({ stand: Date.now(), ziele: neu });
    return n;
  }
  function dazulegen(z, g) {
    var n = fehlendes(z, g);
    n.termine.forEach(function (t) { z.termine.push(kopie(t)); });
    g.termine.forEach(function (t) { if (t.beschr) z.termine.forEach(function (x) { if (!x.beschr && (x.id === t.id || gleicherTermin(x) === gleicherTermin(t))) x.beschr = t.beschr; }); });   // eine Notiz geht nicht verloren, nur weil es den Termin hier schon gab
    Object.keys(n.props).forEach(function (k) {
      if (k === 'AP_ZIELE') { var a = ziele(z.props); a.ziele = a.ziele.concat(ziele(n.props).ziele); z.props[k] = JSON.stringify(a); }
      else z.props[k] = JSON.stringify(liste(z.props, k).concat(liste(n.props, k)));
    });
    return n;
  }
  // Nur die Einträge eines Datensatzes, ohne Zugang, Merkzettel und Abgleich
  function eintraege(z) { var p = {}; Object.keys(z.props).forEach(function (k) { if (/^AP_(LISTE_|LISTEN_EIGENE$|ZIELE$)/.test(k)) p[k] = z.props[k]; }); return { termine: kopie(z.termine), props: p }; }
  // Wie viel ist das? termine: einzelne, serien: mit Wiederholung
  function umfang(x) {
    var p = x.props, u = { termine: 0, serien: 0, eintraege: 0, listen: liste(p, 'AP_LISTEN_EIGENE').length, gewohnheiten: ziele(p).ziele.filter(function (z) { return !z.weg; }).length };
    x.termine.forEach(function (t) { u[t.regel ? 'serien' : 'termine']++; });
    Object.keys(p).forEach(function (k) { if (k.indexOf('AP_LISTE_') === 0) u.eintraege += liste(p, k).length; });
    return u;
  }

  // ── Fremdes ── Eine Adresse mit Einträgen kann von irgendwem stammen. Übernommen wird nur, was AP kennt, in erlaubter Länge und Form
  function sauber(x) {
    var aus = { termine: [], props: {} }, ids = {}, p, namen = { einkauf: 1, todo: 1 };
    function obj(o) { return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
    function reihe(l) { return Array.isArray(l) ? l : []; }
    function lies(t) { try { return JSON.parse(t); } catch (e) { return null; } }
    function text(t, n) { return typeof t === 'string' ? t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n) : ''; }
    function kennung(id, form, neu) { id = typeof id === 'string' && form.test(id) && !ids[id] ? id : neu(); ids[id] = 1; return id; }
    function zeit(t, ganz) {
      if (typeof t !== 'string') return ''; if (ganz && !/^\d{4}-\d\d-\d\d$/.test(t)) return '';
      var d = new Date(t), j = d.getFullYear(); return isNaN(d) || j < 1900 || j > 2300 ? '' : ganz ? t : d.toISOString();
    }
    function zahl(n, von, bis) { return typeof n === 'number' && n % 1 === 0 && n >= von && n <= bis; }
    function vorher(l) { return reihe(l).filter(function (m) { return zahl(m, 0, 40320); }).slice(0, 5); }
    function regel(r) {
      r = obj(r); if (!/^(tag|woche|monat|jahr)$/.test(r.art)) return null;
      var n = { art: r.art, alle: zahl(r.alle, 1, 99) ? r.alle : 1 }, t = reihe(r.tage).filter(function (d, i, a) { return zahl(d, 0, 6) && a.indexOf(d) === i; });
      if (t.length) n.tage = t; if (zahl(r.monatstag, 1, 31)) n.monatstag = r.monatstag; if (zeit(r.bis)) n.bis = zeit(r.bis); return n;
    }
    x = obj(x); p = obj(x.props);
    reihe(x.termine).slice(0, 20000).forEach(function (t) {
      t = obj(t); var ganz = t.ganz === true, s = zeit(t.start, ganz), e = zeit(t.ende, ganz), titel = text(t.titel, 200).trim(); if (!s || !e || !titel || e < s) return;
      var n = { id: kennung(t.id, /^[\w.@-]{6,70}$/, function () { return neueId() + '@geraet'; }), titel: titel, start: s, ende: e, beschr: text(t.beschr, 4000), vorher: vorher(t.vorher) }, r = regel(t.regel), a = obj(t.ausnahmen), w = {};
      if (ganz) n.ganz = true;
      if (r) {
        n.regel = r;
        Object.keys(a).slice(0, 2000).forEach(function (k) {   // einzelne Tage einer Serie: gelöscht, verschoben oder umbenannt
          if (!zeit(k, ganz)) return; var y = obj(a[k]), m = {}; if (y.weg === true) m.weg = true;
          if (zeit(y.start, ganz)) m.start = zeit(y.start, ganz); if (zeit(y.ende, ganz)) m.ende = zeit(y.ende, ganz); if (text(y.titel, 200).trim()) m.titel = text(y.titel, 200).trim(); if (Array.isArray(y.vorher)) m.vorher = vorher(y.vorher);
          if (Object.keys(m).length) w[zeit(k, ganz)] = m;
        });
        if (Object.keys(w).length) n.ausnahmen = w;
      }
      aus.termine.push(n);
    });
    var eigene = reihe(lies(p.AP_LISTEN_EIGENE)).filter(function (l) { l = obj(l); return typeof l.name === 'string' && /^l_[a-z0-9]{1,16}$/i.test(l.name) && !namen[l.name] && text(l.titel, 40).trim() && (namen[l.name] = 1); }).slice(0, 30).map(function (l) { return { name: l.name, titel: text(l.titel, 40).trim() }; });
    if (eigene.length) aus.props.AP_LISTEN_EIGENE = JSON.stringify(eigene);
    ['einkauf', 'todo'].concat(eigene.map(function (l) { return l.name; })).forEach(function (n) {
      ids = {}; var l = reihe(lies(p['AP_LISTE_' + n])).slice(0, 5000).map(function (e) {
        e = obj(e); var t = text(e.text, 300).trim(); if (!t) return null;
        var m = { id: kennung(e.id, /^[\w-]{4,40}$/, function () { return neueId().slice(0, 8); }), text: t, erledigt: e.erledigt === true, zeit: Number(e.zeit) || Date.now() };
        if (/^(tag|woche|monat)$/.test(e.wieder)) { m.wieder = e.wieder; if (Number(e.wiederAb) > 0) m.wiederAb = Number(e.wiederAb); } if (m.erledigt && Number(e.erledigtAm) > 0) m.erledigtAm = Number(e.erledigtAm);
        if (zahl(e.dauer, 5, 600)) m.dauer = e.dauer; if (e.wichtig === true) m.wichtig = true; ['bis', 'plan', 'frag'].forEach(function (k) { if (/^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/.test(e[k]) && !isNaN(new Date(e[k]))) m[k] = e[k]; }); if (text(e.zu, 120)) m.zu = text(e.zu, 120);   // Planung (planen.js)
        return m;
      }).filter(Boolean); if (l.length) aus.props['AP_LISTE_' + n] = JSON.stringify(l);
    });
    ids = {}; var g = reihe(obj(lies(p.AP_ZIELE)).ziele).slice(0, 60).map(function (z) {
      z = obj(z); var n = text(z.name, 40).trim(); if (z.weg || !n) return null;
      return { id: kennung(z.id, /^g_[a-z0-9]{4,16}$/i, function () { return 'g_' + neueId().slice(0, 12); }), name: n, icon: text(z.icon, 8), tage: reihe(z.tage).filter(function (d, i, a) { return zahl(d, 0, 6) && a.indexOf(d) === i; }), erledigt: reihe(z.erledigt).filter(function (d) { return /^\d{4}-\d\d-\d\d$/.test(d); }).slice(-400), am: Number(z.am) || 0, geaendert: Math.min(Number(z.geaendert) || 0, Date.now()) };
    }).filter(Boolean); if (g.length) aus.props.AP_ZIELE = JSON.stringify({ stand: Date.now(), ziele: g });
    return aus;
  }
  var D = { zuEintraegen: zuEintraegen, inZustand: inZustand, unterschied: unterschied, fehlendes: fehlendes, dazulegen: dazulegen, eintraege: eintraege, umfang: umfang, sauber: sauber, fest: fest };
  if (typeof module !== 'undefined' && module.exports) module.exports = D; else wurzel.ApKontoDaten = D;
})(typeof window !== 'undefined' ? window : this);
