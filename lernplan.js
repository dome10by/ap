// AP – Lernplan: verteilt Lernzeit vor Prüfungen auf Tage, an denen wirklich Platz ist. Reine Logik ohne Anzeige.
// Rechnet mit Terminen, Schultagen, schon Geplantem und anderen Prüfungen. Themen kennt AP nicht, deshalb allgemeine Einheiten, die sich umbenennen lassen.
// plan({ pruefungen: [{ fach, am, zu }], jetzt, termine, aufgaben, schule: { 1: [Fächer] }, zeiten: { von, bis } }) → { liste: [{ text, tag, dauer, bis, zu }], eng, voll }
(function (wurzel) {
  'use strict';
  var MIN = 6e4, AB_SCHULE = 15 * 60 + 30, AB_FREI = 10 * 60, LERN = /lern|wiederhol|übungs|grundlagen|schwierige themen|vokabel/i;
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  function tag0(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function abstand(a, b) { return Math.round((tag0(b) - tag0(a)) / 864e5); }
  function tt(d) { return d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()); }
  function fachAus(titel) { var t = String(titel || '').replace(/^(?:die|der|das|eine?)\s+/i, '').replace(/[\s-]*(?:abschluss|zwischen|semester)?(?:klausur|klassenarbeit|schulaufgabe|schularbeit|prüfung|arbeit|test|examen)(?:en|s)?\b.*$/i, '').replace(/\s*\($/, '').replace(/s$/i, function (x) { return /(?:deutsch|englisch|mathe)s$/i.test(titel) ? '' : x; }).trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; }

  // Was in den Tagen davor sinnvoll ist: je mehr Zeit, desto mehr Einheiten, am Tag davor nur noch kurz
  function einheiten(tage) {
    if (tage <= 1) return [['wiederholen', 30]]; if (tage === 2) return [['Übungsaufgaben', 45], ['kurz wiederholen', 20]]; if (tage <= 4) return [['Grundlagen wiederholen', 30], ['Übungsaufgaben', 45], ['kurz wiederholen', 20]];
    var l = [['Grundlagen wiederholen', 30], ['Übungsaufgaben', 45], ['schwierige Themen', 30], ['kurz wiederholen', 20]]; if (tage >= 10) l.splice(3, 0, ['noch einmal Übungsaufgaben', 45]); return l;
  }
  // Wie viel Platz hat ein Tag? Freie Minuten am Stück nach Schule und Terminen, abzüglich dessen, was dort schon geplant ist
  function tagBild(d, k) {
    var schule = (k.schule || {})[d.getDay()], z = k.zeiten || {}, ab = Math.max(schule && schule.length ? AB_SCHULE : AB_FREI, z.von || 0), bis = Math.min(z.bis || 21 * 60, 21 * 60), a = new Date(+d), e = new Date(+d); a.setHours(0, ab); e.setHours(0, bis); if (k.jetzt > a) a = new Date(+k.jetzt + 15 * MIN);
    var l = (k.termine || []).filter(function (t) { return !t.ganz && !t.nurErinnern && new Date(t.ende || t.start) > a && new Date(t.start) < e; }).map(function (t) { return [+new Date(t.start) - Math.max(t.vor || 0, 15) * MIN, +new Date(t.ende || t.start) + Math.max(t.nach || 0, 15) * MIN]; }).concat((k.meide || []).filter(function (m) { return m.e > a && m.a < e; }).map(function (m) { return [+m.a, +m.e]; })).sort(function (x, y) { return x[0] - y[0]; }), pos = +a, frei = 0, laengste = 0;
    l.concat([[+e, +e]]).forEach(function (t) { var n = Math.max(0, Math.min(t[0], +e) - pos) / MIN; if (n >= 15) { frei += n; laengste = Math.max(laengste, n); } pos = Math.max(pos, t[1]); });
    var da = (k.aufgaben || []).filter(function (x) { return !x.erledigt && x.plan && String(x.plan).slice(0, 10) === tt(d); }), lern = 0; da.forEach(function (x) { var n = x.dauer || 30; frei -= n; if (LERN.test(x.text)) lern += n; });
    return { d: d, frei: frei, laengste: Math.min(laengste, frei), lern: lern, ab: a };
  }
  function kosten(t, dauer, ziel, grenze) { if (t.laengste < dauer || t.lern + dauer > grenze) return Infinity; return Math.abs(abstand(ziel, t.d)) + t.lern / 25 + (t.frei - dauer < 60 ? 2 : 0); }   // ein bisschen Freizeit soll übrig bleiben

  function plan(o) {
    var jetzt = o.jetzt, h = tag0(jetzt), start = jetzt.getHours() >= 18 ? plus(h, 1) : h, p = o.pruefungen.map(function (x) { return { fach: x.fach, am: tag0(new Date(x.am)), zu: x.zu }; }).filter(function (x) { return x.am > h; }).sort(function (a, b) { return a.am - b.am; }), liste = [], eng = [], tage = {}, grenze = p.length > 1 ? 90 : 60;
    if (!p.length) return { liste: [], eng: [], voll: false }; for (var d = start; d < p[p.length - 1].am; d = plus(d, 1)) tage[tt(d)] = tagBild(d, o);
    p.forEach(function (x) {
      var n = abstand(start, x.am), e = einheiten(n), letzter = plus(x.am, -1), vor = null; if (n < 1) { eng.push(x.fach); return; }
      e.forEach(function (u, i) {
        var text = x.fach + ': ' + u[0]; if ((o.aufgaben || []).some(function (a) { return a.text.toLowerCase() === text.toLowerCase() && (!a.erledigt || a.zu && a.zu === x.zu); })) return;
        var ziel = e.length === 1 ? letzter : plus(start, Math.round(i * (n - 1) / (e.length - 1))), best = null, preis = Infinity;
        Object.keys(tage).forEach(function (s) { var t = tage[s]; if (t.d > letzter || vor && t.d < vor) return; var k = kosten(t, u[1], ziel, grenze) + (vor && +t.d === +vor ? 2.5 : 0); if (k < preis) { preis = k; best = t; } });
        if (!best) { if (eng.indexOf(x.fach) < 0) eng.push(x.fach); return; }
        best.lern += u[1]; best.frei -= u[1]; best.laengste = Math.min(best.laengste, best.frei); vor = best.d; liste.push({ text: text, tag: tt(best.d), dauer: u[1], bis: tt(x.am), zu: x.zu });
      });
    });
    liste.sort(function (a, b) { return a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0; });
    return { liste: liste, eng: eng, voll: p.length > 2 && abstand(p[0].am, p[p.length - 1].am) < 7 };
  }
  // Eine Einheit blieb liegen: der nächste Tag vor der Prüfung, an dem sie hineinpasst
  function ausweich(o) {
    var a = o.aufgabe, dauer = a.dauer || 30, h = tag0(o.jetzt), ende = a.bis ? tag0(new Date(String(a.bis).slice(0, 10) + 'T00:00')) : plus(h, 7), k = Object.assign({}, o, { aufgaben: (o.aufgaben || []).filter(function (x) { return x.id !== a.id; }) });
    for (var d = h; d < ende; d = plus(d, 1)) { var t = tagBild(d, k); if (t.laengste >= dauer && t.lern + dauer <= 90) return { tag: tt(d), schule: !!((o.schule || {})[d.getDay()] || []).length }; } return null;
  }
  // Übersicht: kommende Prüfungen mit dem Stand der Einheiten
  function stand(o) {
    return (o.pruefungen || []).map(function (x) { var l = (o.aufgaben || []).filter(function (a) { return a.zu === x.zu && !/ einpacken$/.test(a.text) || a.bis && String(a.bis).slice(0, 10) === tt(new Date(x.am)) && a.text.indexOf(x.fach + ':') === 0; }); return { fach: x.fach, titel: x.titel, am: x.am, zu: x.zu, alle: l.length, fertig: l.filter(function (a) { return a.erledigt; }).length, tage: abstand(o.jetzt, new Date(x.am)) }; });
  }
  var A = { plan: plan, ausweich: ausweich, stand: stand, fachAus: fachAus, einheiten: einheiten, LERN: LERN };
  if (typeof module !== 'undefined' && module.exports) module.exports = A; else wurzel.ApLernplan = A;
})(typeof window !== 'undefined' ? window : this);
