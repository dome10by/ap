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
    Object.keys(vorher).forEach(function (id) { if (!(id in jetzt)) aus.push({ id: id, loeschen: true }); });
    return aus;
  }
  // Gast-Daten dazulegen. Gleiche Kennung = schon da, also auch beim zweiten Mal nichts doppelt.
  function dazulegen(z, gast) {
    var ids = {}; z.termine.forEach(function (t) { ids[t.id] = 1; });
    gast.termine.forEach(function (t) { if (!ids[t.id]) z.termine.push(kopie(t)); });
    function misch(k, id) { var a = liste(z.props, k); liste(gast.props, k).forEach(function (e) { if (!a.some(function (x) { return x[id] === e[id]; })) a.push(e); }); if (a.length) z.props[k] = JSON.stringify(a); }
    misch('AP_LISTEN_EIGENE', 'name');
    Object.keys(gast.props).forEach(function (k) { if (k.indexOf('AP_LISTE_') === 0) misch(k, 'id'); });
    if (gast.props.AP_ZIELE) { var a = JSON.parse(z.props.AP_ZIELE || '{"stand":0,"ziele":[]}'); JSON.parse(gast.props.AP_ZIELE).ziele.forEach(function (g) { if (!a.ziele.some(function (x) { return x.id === g.id; })) a.ziele.push(g); }); z.props.AP_ZIELE = JSON.stringify(a); }
  }
  var D = { zuEintraegen: zuEintraegen, inZustand: inZustand, unterschied: unterschied, dazulegen: dazulegen, fest: fest };
  if (typeof module !== 'undefined' && module.exports) module.exports = D; else wurzel.ApKontoDaten = D;
})(typeof window !== 'undefined' ? window : this);
