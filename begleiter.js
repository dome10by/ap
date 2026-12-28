// AP – Tagesbegleiter: morgens, was heute zählt. Abends, was geschafft ist und was morgen wichtig wird. Oben reine Rechnung (tests/begleiter.test.js), unten die Anzeige.
// Was AP sagt und wann es schweigt, steht in briefing.js, dieselbe Datei wie für Mail und Mitteilung. Hier kommt dazu, was nur die App weiß: Wege, Arbeitszeit, freigehaltene Zeit, Gewohnheiten, Schule, Wetter.
(function (wurzel) {
  'use strict';
  var knoten = typeof module !== 'undefined' && module.exports, P = knoten ? require('./planer.js') : wurzel.ApPlaner, W = knoten ? require('./wochenplan.js') : wurzel.ApWochenplan, R = knoten ? require('./briefing.js') : wurzel.ApBriefing, MIN = 6e4;
  var tt = P.tagText, plus = R.plus, uhr = R.uhr, zit = R.zit, reihe = R.reihe, gross = R.gross;

  // o: { jetzt, termine (mit Weg), aufgaben, gelernt, regeln, schule, meide, … }. Lücken im Tag ohne das, was du dir freihältst
  function mehr(o) {
    return Object.assign({ bild: function (d) { var b = W.tagBild(d, o); return { stufe: b.stufe, frei: b.frei, luecken: ohne(b.luecken || [], o.meide || []) }; }, dauer: function (a) { return a.dauer || P.schaetze(a.text, o.gelernt).min; } }, o, { schule: null });   // vom Stundenplan kennt AP die Tage, nicht die Uhrzeiten
  }
  function ohne(l, m) { m.forEach(function (x) { var n = []; l.forEach(function (f) { if (+x.e <= f.a || +x.a >= f.e) { n.push(f); return; } if (+x.a > f.a) n.push({ a: f.a, e: +x.a }); if (+x.e < f.e) n.push({ a: +x.e, e: f.e }); }); l = n; }); return l; }
  function fakten(o, tag) { return R.fakten(mehr(o), tag); }
  // Wann muss man morgens wirklich los? Weg und Fertigmachen zählen mit
  function erster(f) { var x = f.zeit[0]; if (!x) return null; var ab = new Date(x.start - (x.vor || 0) * MIN); return { titel: x.titel, start: x.start, ab: ab, frueh: ab.getHours() * 60 + ab.getMinutes() < 450 }; }
  function antwort(o, art, gruss) {
    var x = mehr(o); if (art !== 'abend') return R.tag(x, art, gruss);
    var f = R.fakten(x, plus(o.jetzt, 1)), z = R.zeilen(f, x).zeilen, r = { art: art, tag: f.tag, zeilen: z, knopf: '' }, h = tt(o.jetzt), fertig = (o.aufgaben || []).filter(function (a) { return a.erledigt && a.erledigtAm && tt(new Date(a.erledigtAm)) === h; }), offen = (o.aufgaben || []).filter(function (a) { return !a.erledigt && a.plan && String(a.plan).slice(0, 10) <= h; }), e = erster(f), s = [];
    if (fertig.length) s.push('Heute hast du ' + (fertig.length < 4 ? reihe(fertig.map(function (a) { return zit(a.text); })) : R.anzahl(fertig.length, '', 'Sachen')) + ' geschafft.'); if (offen.length) { s.push(offen.length === 1 ? zit(offen[0].text) + ' ist offen geblieben.' : gross(R.anzahl(offen.length, '', 'Sachen')) + ' sind offen geblieben.'); r.knopf = 'rest'; }
    s.push(!f.kennt.termine ? 'Deinen Kalender für morgen kann ich gerade nicht laden.' : e ? fruehText(e) : R.terminSatz(f, 'Morgen') || 'Morgen steht kein Termin im Kalender.'); r.text = s.join(' ') + (gruss ? ' ' + gruss : ''); r.zeilen = z.filter(function (y) { return !/(?:auf dem Plan|von vorher noch offen)\.$/.test(y[1]); }); return r;
  }
  function fruehText(e) { return 'Morgen geht es um ' + uhr(e.start) + ' mit ' + zit(e.titel) + ' los' + (e.start - e.ab > 5 * MIN ? ', fertig machen ab ' + uhr(e.ab) : '') + '.' + (e.frueh ? ' Denk an den Wecker.' : ''); }

  // Lohnt es sich, abends von selbst etwas zu sagen? → { key, text, knopf } oder null. Morgens entscheidet ApBriefing.zeigen
  function anlass(o) {
    var j = o.jetzt, x, f, z, e; if (j.getHours() < 20) return null; x = mehr(o); f = R.fakten(x, plus(j, 1)); e = erster(f); z = R.zeilen(f, x).zeilen[0]; if (!f.kennt.termine) return null;
    if (f.knapp || f.frist.length) return { key: 'ab:' + f.tag, text: (e && e.frueh ? fruehText(e) + ' ' : 'Für morgen: ') + z[1], knopf: 'morgen' }; return e && e.frueh ? { key: 'ab:' + f.tag, text: fruehText(e), knopf: '' } : null;
  }
  // Mehrere Sachen mit Uhrzeit sind schon vorbei: ab drei lieber einmal neu sortieren als jede einzeln abfragen (mitdenken.js)
  function verrutscht(aufgaben, j) { if (j.getHours() < 10 || j.getHours() >= 19) return []; var h = tt(j); return (aufgaben || []).filter(function (a) { var p = !a.erledigt && a.plan && String(a.plan).length > 10 && P.lies(a.plan); return p && String(a.plan).slice(0, 10) === h && a.frag !== a.plan && +p.d + ((a.dauer || 30) + 30) * MIN < +j; }); }

  // „Guten Morgen“, „Was ist heute wichtig?“, „Feierabend“, „Wird es morgen stressig?“ → { art, gruss } oder null
  function satz(s) {
    var t = String(s || '').toLowerCase().replace(/[^a-zäöüß0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:hey|hallo|hi|ap|okay|ok|so|und|sag mal|kannst du mir sagen) (?=\S)/, '').replace(/ (?:ap|bitte|alles|denn|eigentlich|so)$/, ''), m; if (!t || t.length > 70) return null;
    if (/^(?:guten morgen|gutn morgen|moin(?: moin)?|morgen ap|guten morgen zusammen)$/.test(t)) return { art: 'heute', gruss: 'Guten Morgen!' };
    if (/^(?:gute nacht|gut nacht|ich gehe? (?:jetzt |dann )?(?:schlafen|ins bett|pennen))$/.test(t)) return { art: 'abend', gruss: 'Schlaf gut!' };
    if (/^(?:feierabend|tagesabschluss|tagesrückblick|rückblick|(?:mach |machen wir )?(?:den )?tagesabschluss|wie war (?:mein|der) tag(?: heute)?|(?:was|wie viel) (?:habe?|hab) ich heute (?:alles |schon )*(?:geschafft|erledigt|gemacht)|den tag abschließen)$/.test(t)) return { art: 'abend' };
    if (/^(?:tagesüberblick|tagesblick|briefing|(?:gib|zeig|mach) mir (?:einen |den |mal )*(?:kurzen )?(?:tages)?(?:überblick|briefing)(?: (?:über|für) (?:heute|den tag|meinen tag))?|mein tag auf einen blick|wie wird (?:mein tag|der tag)(?: heute)?)$/.test(t)) return { art: 'heute' };
    m = /^(?:was ist|was wäre|was wird) (heute|morgen) (?:(?:besonders|am|mir|noch) )*(?:wichtig(?:sten)?|dran|entscheidend)$/.exec(t) || /^was ist (?:das wichtigste|am wichtigsten) (heute|morgen)$/.exec(t) || /^(?:worauf|auf was|woran|an was) (?:muss|soll|sollte) ich (heute|morgen) (?:(?:noch|unbedingt|besonders) )*(?:achten|denken|aufpassen)$/.exec(t) || /^(?:muss|sollte|soll) ich (heute|morgen) (?:noch )?(?:an )?(?:etwas|irgendwas|was)(?: (?:bestimmtes|besonderes|wichtiges))? (?:denken|beachten|vorbereiten)$/.exec(t)
      || /^(?:wird|ist)(?: es| der tag)? (heute|morgen) (?:(?:sehr|so|arg|ziemlich|wieder) )*(?:stressig|voll|eng|knapp|anstrengend|viel|ruhig|entspannt)$/.exec(t) || /^wie (?:wird|voll wird|stressig wird|voll ist|stressig ist)(?: es)? (?:der )?(heute|morgen)$/.exec(t) || /^was (?:muss|soll|sollte|kann) ich (?:noch )?für (morgen) (?:noch )?(?:vorbereiten|machen|tun|bereitlegen)$/.exec(t);
    return m ? { art: m[1] } : null;
  }
  var B = { fakten: fakten, antwort: antwort, anlass: anlass, verrutscht: verrutscht, satz: satz, ohne: ohne, mehr: mehr };
  if (knoten) { module.exports = B; return; } wurzel.ApBegleiter = B;

  // ── Anzeige ──
  var G = wurzel.apGespraech; if (!G || !wurzel.apPlan || !wurzel.apMit || !W || !R) return;
  // Alles, was AP zu heute und morgen weiß. Was fehlt, bleibt weg. Ist der Stand alt und neuer geht es gerade nicht, steht das dabei
  function lage(d) {
    var j = new Date(), G_ = wurzel.apGedaechtnis, u = G_ ? apGedaechtnis.umfeld(d.termine, j, 2) : { termine: d.termine, meide: [] }, mit = wurzel.apTagesDaten ? apTagesDaten(j) : {};
    u.termine.forEach(function (t) { var v = G_ && !t.gemerkt && t.vor ? apGedaechtnis.vorlauf(t) : null; if (v) { t.bereit = v.bereit; t.los = v.los; } });
    return Object.assign({ jetzt: j, termine: u.termine, meide: u.meide, aufgaben: d.aufgaben, gelernt: apPlan.gelernt(), regeln: apMit.zeiten(), schule: wurzel.apSchulPlan ? apSchulPlan() : null, stand: alt(j) }, mit);
  }
  function alt(j) { return !GAST && HEUTE && HEUTE.um && j - HEUTE.um > 18e5 ? new Date(HEUTE.um) : null; }
  wurzel.apTagSatz = function (s) {
    var w = satz(s); return w ? { vorschau: ['uhr', w.art === 'heute' ? 'Ich schaue auf deinen Tag' : 'Ich schaue auf morgen'], holen: function () {
      return apPlan.holen().then(function (d) { var o = lage(d), r = antwort(o, w.art, w.gruss), t = P.lies(r.tag).d; if (w.art === 'heute' && wurzel.apGesehen) apGesehen('morgen'); return { typ: 'blick', v: { art: r.art, tag: r.tag, text: r.text, zeilen: r.zeilen, knopf: r.knopf, stoss: r.stoss, linie: o.termine.filter(function (x) { return !x.ganz && !x.nurErinnern && !x.gemerkt && gleicherTag(x.start, t); }).slice(0, 12).map(function (x) { return [x.id, x.titel, +x.start, +x.ende]; }) } }; });
    } } : null;
  };
  function karte(b, r, alt) {
    var v = r.v, d = P.lies(v.tag).d; G.satz(b, v.text); if (alt === true) return; if (v.linie.length) { var li = apGlas.tageslinie('a-linie'); li.zeige({ tag: d, jetzt: gleicherTag(d, new Date()) ? new Date() : null, termine: v.linie.map(function (x) { return { id: x[0], start: new Date(x[2]), ende: new Date(x[3]), farbe: katFarbe({ titel: x[1] }) }; }) }); b.append(li.e); }
    v.zeilen.forEach(function (z, i) { G.info(b, z[0], z[1], 'blick' + i); }); var k = el('div', 'knoepfe'); if (v.stoss) k.append(G.knopf('Konflikt ansehen', function () { haptik(); apZumTag(d); }, 'an')); if (v.knopf === 'plan') k.append(G.knopf('Tag planen', function () { haptik(); senden('Plane meinen Tag'); }, v.stoss ? '' : 'an')); if (v.knopf === 'rest') k.append(G.knopf('Rest auf morgen', function () { haptik(); senden('Verschieb den Rest auf morgen'); }, 'an')); if (k.firstChild) b.append(k);
  }

  // ── Auf „Heute“ ── ein Platz für alles, was AP von sich aus sagt (mitdenken.js). Gerechnet wird nur neu, wenn sich etwas geändert hat, und nie extra dafür geladen
  var stand = '', fund = null, offen = '', da = Date.now();
  document.addEventListener('visibilitychange', function () { if (document.hidden) offen = ''; else da = Date.now(); });   // zurück in AP: Was du schon gesehen hast, ist dann gesehen
  function morgenAn() { var w = null; try { w = localStorage.getItem('ap_tagesplan'); } catch (e) {} return w === 'an' || w !== 'aus' && apMit.regeln().tag; }
  function hinweis(j, m) {
    var h = j.getHours(), frueh = h >= 4 && h < 20; if (frueh ? !morgenAn() : h < 4 || !apMit.regeln().tag) return null; var d = apPlan.stand(), a; if (!d) return null;
    a = alt(j); if (a && navigator.onLine && Date.now() - da < 8000) return null;   // gleich kommt der frische Stand, bis dahin lieber nichts sagen
    var s = tt(j) + (frueh ? h < 12 ? 'm' : 't' + h : 'a') + (a ? 'alt' : '') + HEUTE.termine.map(function (t) { return t.id + t.start + t.ende + t.titel; }).join() + apPlan.todos().map(function (x) { return x.id + (x.plan || '') + (x.bis || '') + (x.erledigt ? 1 : 0); }).join() + (wurzel.apTagesDaten ? JSON.stringify(apTagesDaten(j)) : '');
    if (s !== stand) { stand = s; fund = frueh ? R.tag(mehr(lage(d)), 'heute') : anlass(lage(d)); } if (!fund) return null; if (!frueh) return (m[fund.key] || {}).aus ? null : fund;
    var key = 'mo:' + fund.tag, w = m[key] || {}, z = R.zeigen(fund, offen === key && w.seit ? Object.assign({}, w, { seit: +j }) : w, j); if (!z || z.art === 'voll' && fund.gewicht < 2 && !z.zeilen.length) return null;   // nur Termine, sonst nichts: Die stehen auf „Heute“ schon da
    return { key: key, r: fund, art: z.art, zeilen: z.zeilen, morgen: true };
  }
  function gezeigt(x) { offen = x.key; }
  wurzel.apBegleiter = { karte: karte, hinweis: hinweis, verrutscht: verrutscht, gezeigt: gezeigt, morgenAn: morgenAn };
})(typeof window !== 'undefined' ? window : this);
