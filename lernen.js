// AP – Lernplan in der App: rechnet mit deinem Kalender und zeigt im Schulbereich, wie weit du vor jeder Prüfung bist. Gerechnet wird in lernplan.js.
(function () {
  'use strict';
  var A = window.ApLernplan, V = window.ApVorbereiten, G = window.apGespraech; if (!A || !V || !G || !window.apPlan || !window.apMit) return;
  function umfeld(d, ohneFrei) { var j = new Date(), u = window.apGedaechtnis ? apGedaechtnis.umfeld(d.termine, j, 44) : { termine: d.termine }; return { jetzt: j, termine: u.termine, meide: ohneFrei ? [] : u.meide, aufgaben: d.aufgaben, schule: window.apSchulPlan ? apSchulPlan() : null, zeiten: apMit.zeiten() }; }
  function rechne(pruefungen, bis) { return apPlan.holen(bis).then(function (d) {
    function r(ohne) { return A.plan(Object.assign(umfeld(d, ohne), { pruefungen: pruefungen })); } var p = r(), q; if (p.eng.length && (q = r(true)).liste.length > p.liste.length) { q.frei = true; return q; } return p;   // erst ohne deine freie Zeit. Reicht das nicht, sagt AP es dazu
  }); }
  function knapp(p) { return p.frei ? 'Ohne deine freie Zeit passt nicht alles hinein. Nimm heraus, was dir zu viel ist.' : p.eng.length ? 'Für ' + p.eng.join(' und ') + ' ist bis dahin nicht für alles Platz. Das hier passt noch.' : p.voll ? 'Das ist eine volle Woche. Mehr als 90 Minuten am Tag plane ich nicht ein.' : ''; }
  // Nach dem Eintragen einer Prüfung: statt fester Abstände ein Plan, der um deine Termine herum passt. Klappt das Rechnen nicht, bleibt der einfache Vorschlag
  function fuer(v, r) {
    var fach = A.fachAus(r.titel) || V.rein(r.titel); return rechne([{ fach: fach, am: new Date(r.start), zu: v.zu }], new Date(r.start)).then(function (p) { if (p.liste.length) { var am = new Date(r.start), pack = 'Alles für ' + fach + ' einpacken'; v.liste = p.liste.concat(apPlan.todos().some(function (x) { return x.text === pack && !x.erledigt; }) ? [] : [{ text: pack, tag: V.tagText(new Date(am.getFullYear(), am.getMonth(), am.getDate() - 1)), dauer: 5, zu: v.zu }]); v.kopf = 'Soll ich dir einen Lernplan machen?'; } v.notiz = p.liste.length ? knapp(p) : p.eng.length ? 'Bis dahin ist im Kalender kaum Platz. Schau, ob du etwas verschieben kannst.' : ''; return v; }, function () { return v; });
  }
  function mehrere(k) { return rechne(k.lern.faecher.map(function (f) { return { fach: f, am: k.lern.am }; }), k.lern.am).then(function (p) { if (!p.liste.length) return; k.v.liste = p.liste; var n = knapp(p); if (n) k.notiz = (k.notiz ? k.notiz + ' ' : '') + n; }, function () {}); }
  function ausweich(id, termine) { var alle = apPlan.todos(), a = alle.filter(function (x) { return x.id === id; })[0]; if (!a || !A.LERN.test(a.text) || !a.bis) return null; return A.ausweich(Object.assign(umfeld({ termine: termine, aufgaben: alle }), { aufgabe: a })); }

  // ── Schulbereich, „Prüfungen“ ──
  var lauf = 0;
  function uebersicht(box) {
    var n = ++lauf, h = tagAnfang(new Date()); if (!box.firstChild) box.append(el('p', 'b-hilfe', 'Einen Moment …'));
    Promise.all([api({ aktion: 'termine', von: h.toISOString(), bis: plusTage(h, 44).toISOString() }), LISTEN.todo ? 0 : ladeListe('todo')]).then(function (x) {
      if (n !== lauf) return; if (!x[0] || !Array.isArray(x[0].termine)) throw 0; box.textContent = ''; var alle = x[0].termine.filter(function (t) { return new Date(t.start) >= h && V.art(t.titel) === 'pruefung'; }).map(function (t) { return { fach: A.fachAus(t.titel) || t.titel, titel: t.titel, am: new Date(t.start), zu: t.id + '|' + V.tagText(new Date(t.start)) }; }).sort(function (a, b) { return a.am - b.am; });
      if (!alle.length) { box.append(el('p', 'b-hilfe', 'In den nächsten sechs Wochen steht keine Prüfung im Kalender. Schreib im Chat zum Beispiel „Nächsten Freitag Matheklausur“.')); return; }
      if (alle.some(function (a, i) { return alle[i + 2] && (alle[i + 2].am - a.am) / 864e5 < 7; })) box.append(el('p', 'b-hilfe', 'Hier liegen drei Prüfungen in einer Woche. Fang lieber früh an.'));
      A.stand({ pruefungen: alle, aufgaben: apPlan.todos(), jetzt: new Date() }).forEach(function (p) {
        var f = el('div', 'flaeche l-pruef'), k = el('div', 'l-kopf'), wann = p.tage === 0 ? 'heute' : p.tage === 1 ? 'morgen' : 'in ' + p.tage + ' Tagen'; k.append(el('b', null, p.titel), el('span', null, wann + ', ' + p.am.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '') + ' ' + p.am.getDate() + '.' + (p.am.getMonth() + 1) + '.')); f.append(k);
        if (p.alle) { var b = el('div', 'l-balken'), i = el('i'); i.style.width = Math.round(p.fertig / p.alle * 100) + '%'; b.append(i); b.setAttribute('role', 'progressbar'); b.setAttribute('aria-valuemin', 0); b.setAttribute('aria-valuemax', p.alle); b.setAttribute('aria-valuenow', p.fertig); b.setAttribute('aria-label', 'Lernfortschritt ' + p.titel); f.append(b, el('span', 'l-stand', p.fertig + ' von ' + p.alle + (p.alle === 1 ? ' Einheit' : ' Einheiten') + ' geschafft')); }
        else if (p.tage > 0) { var kn = el('div', 'knoepfe'); kn.append(G.knopf('Lernplan machen', function () { haptik(); kn.inert = true; var v = { zu: p.zu, liste: [] }; fuer(v, { titel: p.titel, start: p.am }).then(function () { kn.remove(); if (v.notiz) G.info(f, 'info', v.notiz, 'annahme'); if (!v.liste.length) return; delete v.kopf; var platz = el('div'); f.append(platz); apMit.karte(platz, v, { ja: function () { var z = apMit.anlegen(v); apMit.erledigtFuer(v.zu); uebersicht(box); apRueck(apMit.steht(z).replace(/\.$/, ''), function () { apMit.wegnehmen(v); setTimeout(function () { uebersicht(box); }, 300); }); }, nein: function () { uebersicht(box); }, neinText: 'Lieber nicht' }); }); })); f.append(kn); }
        box.append(f);
      });
    }).catch(function () { if (n === lauf) { box.textContent = ''; box.append(el('p', 'b-hilfe', 'Der Kalender konnte nicht laden. Versuch es nochmal.')); } });
  }
  window.apLernen = { fuer: fuer, mehrere: mehrere, ausweich: ausweich, uebersicht: uebersicht };
})();
