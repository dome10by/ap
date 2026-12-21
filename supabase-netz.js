// AP – Verbindung zu Supabase: Anmeldung, Gerät, senden und holen. Einzige Stelle, die den Anbieter kennt.
// Passt als netz zu abgleich.js: Fehler mit .netz = keine Verbindung oder Server hakt, mit .abgemeldet = neu anmelden.
// ablage: { lies(): sitzung|null, schreib(sitzung|null) }. Das Passwort wird nie gespeichert.
(function (wurzel) {
  'use strict';
  function fehler(text, art) { var e = new Error(text); if (art) e[art] = true; return e; }
  function SupabaseNetz(o) { this.url = o.url; this.key = o.key; this.ablage = o.ablage; this.fetch = o.fetch || function (u, x) { return fetch(u, x); }; this.jetzt = o.jetzt || Date.now; this.erneuert = null; }
  SupabaseNetz.prototype = {
    ruf: function (pfad, o) {
      o = o || {};
      var kopf = { apikey: this.key, 'Content-Type': 'application/json' };
      if (o.token) kopf.Authorization = 'Bearer ' + o.token;
      return this.fetch(this.url + pfad, { method: o.methode || 'GET', headers: kopf, body: o.daten === undefined ? undefined : JSON.stringify(o.daten) }).then(function (a) {
        return a.text().then(function (t) { var d = null; try { d = t ? JSON.parse(t) : null; } catch (x) {} return { status: a.status, ok: a.status >= 200 && a.status < 300, d: d }; });
      }, function () { throw fehler('Keine Verbindung.', 'netz'); }).then(function (a) {
        if (a.status >= 500 || a.status === 429) throw fehler('Der Server hakt gerade.', 'netz');
        return a;
      });
    },
    sitzungAus: function (d, geraet) { return { zugang: d.access_token, neu: d.refresh_token, bis: this.jetzt() + (d.expires_in || 3600) * 1000, konto: d.user && d.user.id, geraet: geraet || null }; },
    anmelden: function (mail, passwort, geraetName, neuesKonto) {
      var ich = this;
      return ich.ruf(neuesKonto ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', { methode: 'POST', daten: { email: mail, password: passwort } }).then(function (a) {
        if (!a.ok) throw fehler(neuesKonto ? 'Das Konto konnte nicht angelegt werden. Prüfe die Adresse und nimm ein längeres Passwort.' : 'E-Mail oder Passwort stimmt nicht.', 'falsch');
        if (!a.d || !a.d.access_token) return { bestaetigen: true };   // erst den Link in der Mail antippen
        var s = ich.sitzungAus(a.d);
        return ich.ruf('/rest/v1/rpc/ap_geraet_neu', { methode: 'POST', token: s.zugang, daten: { name: String(geraetName || '').slice(0, 60) } }).then(function (g) {
          if (!g.ok || typeof g.d !== 'string') throw fehler('Das Gerät konnte nicht angemeldet werden.');
          s.geraet = g.d; ich.ablage.schreib(s); return { konto: s.konto, geraet: s.geraet };
        });
      });
    },
    // Gültigen Zugang besorgen. Mehrere Anfragen gleichzeitig erneuern nur einmal, sonst wird der Erneuerungsschlüssel ungültig.
    zugang: function (zwingen) {
      var ich = this, s = ich.ablage.lies();
      if (!s) return Promise.reject(fehler('Nicht angemeldet.', 'abgemeldet'));
      if (!zwingen && s.bis - ich.jetzt() > 60000) return Promise.resolve(s);
      if (!ich.erneuert) ich.erneuert = ich.ruf('/auth/v1/token?grant_type=refresh_token', { methode: 'POST', daten: { refresh_token: s.neu } }).then(function (a) {
        var da = ich.ablage.lies(); if (!a.ok && da && da.neu !== s.neu) return da;   // ein anderes Fenster war schneller
        if (!a.ok) throw fehler('Bitte melde dich neu an.', 'abgemeldet');
        var n = ich.sitzungAus(a.d, s.geraet); n.konto = n.konto || s.konto; ich.ablage.schreib(n); return n;
      }).then(function (n) { ich.erneuert = null; return n; }, function (e) { ich.erneuert = null; throw e; });
      return ich.erneuert;
    },
    mitZugang: function (pfad, o) {
      var ich = this;
      function los(s) { return ich.ruf(typeof pfad === 'function' ? pfad(s) : pfad, Object.assign({}, o, { token: s.zugang, daten: o && typeof o.daten === 'function' ? o.daten(s) : o && o.daten })); }
      return ich.zugang().then(los).then(function (a) { return a.status === 401 ? ich.zugang(true).then(los) : a; }).then(function (a) {
        if (a.status === 401 || (a.d && /Gerät abgemeldet|nicht angemeldet/.test(a.d.message || ''))) throw fehler('Bitte melde dich neu an.', 'abgemeldet');
        if (!a.ok) throw fehler('Der Server hat das abgelehnt.');
        return a.d;
      });
    },
    senden: function (auftraege) { return this.mitZugang('/rest/v1/rpc/ap_senden', { methode: 'POST', daten: function (s) { return { geraet: s.geraet, auftraege: auftraege }; } }); },
    holen: function (seit) {
      var n = 200, ich = this;
      // Leerer Auftrag zuerst: Ein abgemeldetes Gerät bekäme sonst nur leere Listen statt einer klaren Antwort.
      return (ich.sicher ? Promise.resolve() : ich.senden([])).then(function () { return ich.mitZugang('/rest/v1/ap_zeilen?select=id,felder,rev,geloescht&rev=gt.' + (+seit || 0) + '&order=rev.asc&limit=' + n); }).then(function (z) { ich.sicher = z.length === n; return { zeilen: z, bis: z.length ? z[z.length - 1].rev : seit, mehr: z.length === n }; });
    },
    geraete: function () { return this.mitZugang('/rest/v1/ap_geraete?select=id,name,zuletzt&order=zuletzt.desc'); },
    geraetAbmelden: function (id) { return this.mitZugang('/rest/v1/rpc/ap_geraet_weg', { methode: 'POST', daten: { geraet: id } }); },
    // Abmelden klappt auf diesem Gerät immer, auch ohne Netz
    abmelden: function () { var ich = this, s = ich.ablage.lies(); ich.ablage.schreib(null); return s ? ich.ruf('/rest/v1/rpc/ap_geraet_weg', { methode: 'POST', token: s.zugang, daten: { geraet: s.geraet } }).then(function () { return ich.ruf('/auth/v1/logout?scope=local', { methode: 'POST', token: s.zugang }); }).then(function () {}, function () {}) : Promise.resolve(); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = SupabaseNetz; else wurzel.ApSupabaseNetz = SupabaseNetz;
})(typeof window !== 'undefined' ? window : this);
