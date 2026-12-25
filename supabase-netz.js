// AP – Verbindung zu Supabase: Anmeldung, Gerät, senden und holen. Einzige Stelle, die den Anbieter kennt.
// Passt als netz zu abgleich.js: Fehler mit .netz = keine Verbindung oder Server hakt, mit .abgemeldet = neu anmelden.
// ablage: { lies(): sitzung|null, schreib(sitzung|null) }. Das Passwort wird nie gespeichert.
(function (wurzel) {
  'use strict';
  function heil(x) { return JSON.parse(JSON.stringify(x, function (k, v) { return typeof v === 'string' ? v.replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]|\u0000/g, function (p) { return p.length === 2 ? p : ''; }) : v; })); }
  function fehler(text, art) { var e = new Error(text); if (art) e[art] = true; return e; }
  function SupabaseNetz(o) { this.url = o.url; this.key = o.key; this.ablage = o.ablage; this.fetch = o.fetch || function (u, x) { return fetch(u, x); }; this.jetzt = o.jetzt || Date.now; this.geduld = o.geduld || 30000; this.erneuert = null; }
  SupabaseNetz.prototype = {
    ruf: function (pfad, o) {
      o = o || {};
      var kopf = { apikey: this.key, 'Content-Type': 'application/json' }, halt = typeof AbortController === 'function' ? new AbortController() : null, geduld = this.geduld, uhr = 0;
      // Bei schlechtem Empfang kommt oft weder eine Antwort noch ein Fehler. Nach einer halben Minute gilt das als keine Verbindung, wie beim Google-Teil. Sonst dreht sich der Knopf minutenlang, und der Abgleich hängt fest
      function frist(ms) { clearTimeout(uhr); if (halt && ms) uhr = setTimeout(function () { halt.abort(); }, ms); }
      if (o.token) kopf.Authorization = 'Bearer ' + o.token;
      if (o.prefer) kopf.Prefer = o.prefer;
      frist(geduld);
      return this.fetch(this.url + pfad, { method: o.methode || 'GET', headers: kopf, body: o.daten === undefined ? undefined : JSON.stringify(o.daten), signal: halt ? halt.signal : undefined }).then(function (a) {
        frist(geduld * 2); return a.text().then(function (t) { var d = null; try { d = t ? JSON.parse(t) : null; } catch (x) {} return { status: a.status, ok: a.status >= 200 && a.status < 300, d: d }; });
      }).then(function (a) { frist(); return a; }, function () { frist(); throw fehler('Keine Verbindung.', 'netz'); }).then(function (a) {
        if (a.status >= 500 || a.status === 429) { var f = fehler('Das klappt gerade nicht. Versuch es in einer Minute nochmal.', 'netz'); f.oft = a.status === 429; throw f; }
        return a;
      });
    },
    sitzungAus: function (d, geraet) { return { zugang: d.access_token, neu: d.refresh_token, bis: this.jetzt() + (d.expires_in || 3600) * 1000, konto: d.user && d.user.id, geraet: geraet || null }; },
    anmelden: function (mail, passwort, geraetName, neuesKonto) {
      var ich = this;
      return ich.ruf(neuesKonto ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', { methode: 'POST', daten: { email: mail, password: passwort } }).then(function (a) {
        if (!a.ok && neuesKonto && a.status === 403) { var e = fehler('Zu dieser Adresse gibt es noch keine Einladung.', 'falsch'); e.einladung = true; throw e; }
        if (!a.ok && !neuesKonto && a.d && a.d.error_code === 'email_not_confirmed') return { bestaetigen: true, nochOffen: true };
        if (!a.ok) throw fehler(neuesKonto ? 'Das Konto konnte nicht erstellt werden. Prüfe die Adresse und nimm ein längeres Passwort.' : 'E‑Mail oder Passwort stimmt nicht.', 'falsch');
        if (!a.d || !a.d.access_token) return { bestaetigen: true };   // erst den Code aus der Mail eintippen
        return ich.mitGeraet(a.d, geraetName);
      });
    },
    // Aus einer frischen Anmeldung ein Gerät machen. Erst danach ist die Sitzung gespeichert.
    mitGeraet: function (d, geraetName) {
      var ich = this, s = ich.sitzungAus(d);
      return ich.ruf('/rest/v1/rpc/ap_geraet_neu', { methode: 'POST', token: s.zugang, daten: { name: String(geraetName || '').slice(0, 60) } }).then(function (g) {
        if (!g.ok || typeof g.d !== 'string') throw fehler('Das Gerät konnte nicht angemeldet werden.');
        s.geraet = g.d; ich.ablage.schreib(s); return { konto: s.konto, geraet: s.geraet, mail: d.user && d.user.email };
      });
    },
    // Code aus der Bestätigungsmail
    codePruefen: function (art, mail, code) {
      return this.ruf('/auth/v1/verify', { methode: 'POST', daten: { type: art, email: mail, token: String(code).replace(/\D/g, '') } }).then(function (a) {
        if (!a.ok || !a.d || !a.d.access_token) throw fehler('Der Code stimmt nicht oder ist abgelaufen.', 'falsch');
        return a.d;
      });
    },
    bestaetigen: function (mail, code, geraetName) { var ich = this; return ich.codePruefen('signup', mail, code).then(function (d) { return ich.mitGeraet(d, geraetName); }); },
    codeNochmal: function (mail) { return this.ruf('/auth/v1/resend', { methode: 'POST', daten: { type: 'signup', email: mail } }).then(function (a) { if (!a.ok) throw fehler('Gerade kann ich keine neue Mail schicken. Warte kurz.', 'falsch'); }); },
    // Passwort vergessen: Code anfordern, Code prüfen, neues Passwort speichern. Der Server antwortet auch bei unbekannter Adresse mit „ok“.
    passwortMail: function (mail) { return this.ruf('/auth/v1/recover', { methode: 'POST', daten: { email: mail } }).then(function (a) { if (!a.ok) throw fehler('Gerade kann ich keine Mail schicken. Warte kurz.', 'falsch'); }); },
    passwortCode: function (mail, code) { return this.codePruefen('recovery', mail, code); },
    // d: Antwort von passwortCode. Darf nach einem Abbruch wiederholt werden: Steht das Passwort schon, sagt der Server same_password, und es geht einfach weiter.
    passwortNeu: function (d, passwort, geraetName) {
      var ich = this;
      return ich.ruf('/auth/v1/user', { methode: 'PUT', token: d.access_token, daten: { password: passwort } }).then(function (a) {
        var warum = a.d && a.d.error_code;
        if (a.status === 401 || a.status === 403) { var f = fehler('Der Code ist abgelaufen. Lass dir einen neuen schicken.', 'falsch'); f.vorbei = true; throw f; }
        if (!a.ok && warum !== 'same_password') throw fehler(warum === 'weak_password' ? 'Dieses Passwort ist zu leicht zu erraten. Nimm ein anderes.' : 'Das Passwort konnte nicht gespeichert werden. Versuch ein anderes.', 'falsch');
        return ich.mitGeraet(d, geraetName);
      }).then(function (r) {   // Wer das alte Passwort kannte, soll nicht weiter mitlesen: alle anderen Geräte abmelden
        return ich.geraete().then(function (l) { return Promise.all(l.filter(function (g) { return g.id !== r.geraet; }).map(function (g) { return ich.geraetAbmelden(g.id); })); }).then(function () { return r; }, function () { return r; });
      });
    },
    // Google-Login (PKCE): Adresse für den Sprung zu Google; der Prüfwert bleibt auf dem Gerät
    googleAdresse: function (zurueck, pruef) {
      return this.url + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(zurueck) + '&code_challenge=' + pruef + '&code_challenge_method=s256';
    },
    googleEnde: function (code, verifier, geraetName) {
      var ich = this;
      return ich.ruf('/auth/v1/token?grant_type=pkce', { methode: 'POST', daten: { auth_code: code, code_verifier: verifier } }).then(function (a) {
        if (!a.ok || !a.d || !a.d.access_token) throw fehler('Die Anmeldung mit Google hat nicht geklappt.', 'falsch');
        return ich.mitGeraet(a.d, geraetName);
      });
    },
    // Welcher Google-Teil gehört zu diesem Konto? null = keiner
    googleTeil: function () { return this.mitZugang('/rest/v1/ap_google?select=adresse,code').then(function (l) { return l && l[0] || null; }); },
    googleTeilMerken: function (adresse, code) {
      var ich = this;
      return ich.zugang().then(function (s) {
        return ich.mitZugang('/rest/v1/ap_google?on_conflict=konto', { methode: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', daten: { konto: s.konto, adresse: adresse, code: code, geaendert: new Date(ich.jetzt()).toISOString() } });
      });
    },
    // Gültigen Zugang besorgen. Mehrere Anfragen gleichzeitig erneuern nur einmal, sonst wird der Erneuerungsschlüssel ungültig.
    zugang: function (zwingen) {
      var ich = this, s = ich.ablage.lies();
      if (!s) return Promise.reject(fehler('Nicht angemeldet.', 'abgemeldet'));
      if (!zwingen && s.bis - ich.jetzt() > 60000) return Promise.resolve(s);
      if (!ich.erneuert) ich.erneuert = ich.ruf('/auth/v1/token?grant_type=refresh_token', { methode: 'POST', daten: { refresh_token: s.neu } }).then(function (a) {
        var da = ich.ablage.lies(); if (!da || da.konto !== s.konto) throw fehler('Bitte melde dich neu an.', 'abgemeldet');   // inzwischen abgemeldet oder mit einem anderen Konto angemeldet: Die alte Sitzung darf nicht zurückkommen
        if (!a.ok && da.neu !== s.neu) return da;   // ein anderes Fenster war schneller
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
        if (!a.ok) throw fehler('Das hat nicht geklappt.');
        return a.d;
      });
    },
    // Postgres lehnt halbe Emojis (beim Kürzen zerschnitten) und Nullzeichen ab, und damit das ganze Paket. Sie müssen vorher weg
    senden: function (auftraege) { return this.mitZugang('/rest/v1/rpc/ap_senden', { methode: 'POST', daten: function (s) { return { geraet: s.geraet, auftraege: heil(auftraege) }; } }); },
    holen: function (seit) {
      var n = 200, ich = this;
      // Leerer Auftrag zuerst: Ein abgemeldetes Gerät bekäme sonst nur leere Listen statt einer klaren Antwort.
      return (ich.sicher ? Promise.resolve() : ich.senden([])).then(function () { return ich.mitZugang('/rest/v1/ap_zeilen?select=id,felder,rev,geloescht&rev=gt.' + (+seit || 0) + '&order=rev.asc&limit=' + n); }).then(function (z) { ich.sicher = z.length === n; return { zeilen: z, bis: z.length ? z[z.length - 1].rev : seit, mehr: z.length === n }; });
    },
    // Freunde einladen: Ob dieses Konto das darf, entscheidet bei jedem Aufruf die Datenbank (zukunft/supabase-freunde.sql)
    rpc: function (name, daten) { return this.mitZugang('/rest/v1/rpc/' + name, { methode: 'POST', daten: daten || {} }); },
    istChef: function () { return this.rpc('ap_ist_chef').then(function (d) { return d === true; }); },
    einladungen: function () { return this.rpc('ap_einladungen'); },
    einladen: function (mail) { return this.rpc('ap_einladen', { adresse: mail }); },
    einladungWeg: function (mail) { return this.rpc('ap_einladung_weg', { adresse: mail }); },
    geraete: function () { return this.mitZugang('/rest/v1/ap_geraete?select=id,name,zuletzt&order=zuletzt.desc'); },
    geraetAbmelden: function (id) { return this.mitZugang('/rest/v1/rpc/ap_geraet_weg', { methode: 'POST', daten: { geraet: id } }); },
    // Abmelden klappt auf diesem Gerät immer, auch ohne Netz
    abmelden: function () { var ich = this, s = ich.ablage.lies(); ich.ablage.schreib(null); return s ? ich.ruf('/rest/v1/rpc/ap_geraet_weg', { methode: 'POST', token: s.zugang, daten: { geraet: s.geraet } }).then(function () { return ich.ruf('/auth/v1/logout?scope=local', { methode: 'POST', token: s.zugang }); }).then(function () {}, function () {}) : Promise.resolve(); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = SupabaseNetz; else wurzel.ApSupabaseNetz = SupabaseNetz;
})(typeof window !== 'undefined' ? window : this);
