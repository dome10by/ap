// AP – Abgleich zwischen Gerät und Server. Kennt weder Anbieter noch Oberfläche.
// speicher: { lies(): Promise<stand|undefined>, aendern(fn): Promise } – aendern führt fn(stand) in EINER Transaktion aus und
//           wird erst fertig, wenn es dauerhaft gespeichert ist (IndexedDB). Schlägt es fehl, gilt die Änderung als nicht gespeichert.
// netz:     { senden(auftraege), holen(seit) } – Fehler mit .netz = keine Verbindung, mit .abgemeldet = Gerät wurde abgemeldet
(function (wurzel) {
  'use strict';
  function kopie(x) { return JSON.parse(JSON.stringify(x)); }
  function leer() { return { seit: 0, zeilen: {}, offen: [], konflikte: [] }; }
  var zaehler = 0;
  function nummer() { return Date.now().toString(36) + '-' + (++zaehler).toString(36) + '-' + Math.random().toString(36).slice(2, 10); }

  function Abgleich(speicher, netz) { this.sp = speicher; this.netz = netz; this.laeuft = null; }
  Abgleich.prototype = {
    vormerken: function (id, rest) {
      return this.sp.aendern(function (s) {
        var z = s.zeilen[id];
        s.offen.push(Object.assign({ nr: nummer(), id: id, basis: z ? z.rev : 0 }, rest));
      }, leer);
    },
    aendern: function (id, felder) { return this.vormerken(id, { felder: kopie(felder) }); },
    loeschen: function (id) { return this.vormerken(id, { loeschen: true }); },
    // Was die App zeigt: Serverstand plus eigene offene Änderungen. offen = noch nicht beim Server.
    zeigen: function () { return this.sp.lies().then(Abgleich.ansicht); },
    stand: function () { return this.sp.lies().then(function (s) { s = s || leer(); return { offen: s.offen.length, konflikte: kopie(s.konflikte) }; }); },
    konfliktErledigt: function (nr) { return this.sp.aendern(function (s) { s.konflikte = s.konflikte.filter(function (k) { return k.nr !== nr; }); }, leer); },
    // Erst senden, dann holen. Bricht es irgendwo ab, bleibt alles Offene liegen und geht beim nächsten Mal mit derselben Nummer raus.
    abgleichen: function () {
      var ich = this;
      if (ich.laeuft) return ich.laeuft;
      function raus() {
        return ich.sp.lies().then(function (s) {
          var paket = s ? s.offen.slice(0, 50) : [];
          if (!paket.length) return;
          return Promise.resolve(ich.netz.senden(kopie(paket))).then(function (antworten) {
            var nach = {}; antworten.forEach(function (a) { nach[a.nr] = a; });
            if (paket.some(function (a) { return !nach[a.nr]; })) throw new Error('unvollständige Antwort');
            return ich.sp.aendern(function (s2) {
              s2.offen = s2.offen.filter(function (a) {
                var r = nach[a.nr]; if (!r) return true;
                if (r.konflikt && !s2.konflikte.some(function (k) { return k.nr === a.nr; })) {
                  var schon = r.konflikt === 'geloescht' && s2.konflikte.filter(function (k) { return k.id === a.id && k.art === 'geloescht'; })[0], z = s2.zeilen[a.id];
                  if (schon) { Object.assign(schon.ganz, kopie(a.felder)); Object.assign(schon.meine, kopie(a.felder)); }   // mehrere Änderungen am selben gelöschten Eintrag: eine Frage
                  else s2.konflikte.push({ nr: a.nr, id: a.id, art: r.konflikt, meine: a.loeschen ? { loeschen: true } : kopie(a.felder), felder: r.felder, ganz: Object.assign({}, z && kopie(z.felder), r.konflikt === 'geaendert' ? kopie(r.felder) : kopie(a.felder || {})) });
                }
                angenommen(s2, a, r); return false;
              });
            }, leer);
          }).then(raus);
        });
      }
      function rein() {
        return ich.sp.lies().then(function (s) { return ich.netz.holen(s ? s.seit : 0); }).then(function (r) {
          return ich.sp.aendern(function (s) {
            r.zeilen.forEach(function (z) { if (!s.zeilen[z.id] || s.zeilen[z.id].rev < z.rev) s.zeilen[z.id] = z; });   // nie einen neueren Stand überschreiben (zweites Fenster)
            if (r.bis > s.seit) s.seit = r.bis;
          }, leer).then(function () { if (r.mehr) return rein(); });
        });
      }
      ich.laeuft = raus().then(rein).then(function () { ich.laeuft = null; return ich.stand(); }, function (e) { ich.laeuft = null; throw e; });
      return ich.laeuft;
    }
  };
  Abgleich.leer = leer;
  Abgleich.nummer = nummer;
  Abgleich.ansicht = function (s) {
    s = s || leer(); var aus = {};
    Object.keys(s.zeilen).forEach(function (id) { if (!s.zeilen[id].geloescht) aus[id] = { felder: kopie(s.zeilen[id].felder), offen: false }; });
    s.offen.forEach(function (a) {
      if (a.loeschen) { delete aus[a.id]; return; }
      if (s.zeilen[a.id] && s.zeilen[a.id].geloescht) return;
      aus[a.id] = aus[a.id] || { felder: {} }; Object.assign(aus[a.id].felder, kopie(a.felder)); aus[a.id].offen = true;
    });
    return aus;
  };
  // Der Server hat geantwortet: sofort in den eigenen Stand übernehmen. Sonst wäre die Änderung weg, falls das Holen danach abbricht.
  function angenommen(s, a, r) {
    var z = s.zeilen[a.id] = s.zeilen[a.id] || { id: a.id, felder: {}, rev: 0 }, dort = r.felder || {};
    if (r.konflikt === 'geloescht' || (a.loeschen && r.ok)) { z.geloescht = true; z.felder = {}; }
    else if (r.konflikt === 'geaendert') z.felder = kopie(dort);
    else Object.keys(a.felder || {}).forEach(function (f) { z.felder[f] = kopie(dort[f] ? (dort[f].dort === undefined ? null : dort[f].dort) : a.felder[f]); });
  }
  // basis = Stand, den der Nutzer beim Ändern gesehen hat. Dass eigene Änderungen nacheinander kein Konflikt sind, entscheidet der Server.

  if (typeof module !== 'undefined' && module.exports) module.exports = Abgleich; else wurzel.ApAbgleich = Abgleich;
})(typeof window !== 'undefined' ? window : this);
