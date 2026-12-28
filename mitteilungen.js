// AP – Einstellungen „Mitteilungen“: worüber AP sich meldet, wie und wann. Dazu die Wege aus Mitteilung und Mail an die passende Stelle.
// Eine Wahl je Thema: Aus, Nur in AP, Auch als Mitteilung, Auch per E-Mail. Angeboten wird nur, was hier wirklich geht, und angezeigt wird erst, was der Server bestätigt hat.
// Morgen, Woche, Gewohnheiten und der Sperrbildschirm gelten für das ganze Konto (google/Mails.gs oder zukunft/push), alles andere nur auf diesem Gerät.
(function () {
  'use strict';
  var s = document.querySelector('.einst-seite[data-seite="mitteilungen"]'), B = window.ApBriefing; if (!s || !B || !window.apMit || !window.apPush) return;
  var UHR = { morgen: [4, 11], woche: [15, 21], gewohnheit: [12, 22] }, box = el('div'), offen = '', holt = null, wartet = false, S = lies();
  box.id = 'meldenBox'; s.append(box);

  // ── Was der Server weiß ── { konto, melden, geraete, frueher, fehler, am }. Beim Abmelden geht es mit weg
  function lies() { var c = cacheLesen('melden'); return c && c.konto === kennung() && c.melden ? c : null; }
  function kennung() { return !GAST ? kontoKennung() : window.apKonto && apKonto.id() || ''; }
  function dienst() { var d = apPush.melden(); return d && d.kann() ? d : null; }
  function nimm(r) { S = { konto: kennung(), melden: r.melden, geraete: r.geraete, frueher: r.frueher || null, fehler: r.fehler || null, am: Date.now() }; cacheSchreiben('melden', S); return S; }
  function holen() { var d = dienst(); if (!d || navigator.onLine === false) return Promise.resolve(null); holt = holt || d.lesen().then(nimm, function () { return null; }).then(function (r) { holt = null; if (r) { neu(); apMit.bald(); } return r; }); return holt; }
  function setzen(neu_, geklaert) { var d = dienst(); return !d ? Promise.resolve(false) : d.setzen(neu_, geklaert).then(function (r) { nimm(r); return true; }, function () { return false; }); }
  // In AP schon gesehen? Dann muss es heute nicht auch noch als Mitteilung oder Mail kommen
  function gesehen(art) { var d = dienst(), m = S && S.melden[art], t = B.tt(new Date()); if (!d || !m || m.weg === 'ap' || (S.sah || {})[art] === t) return; S.sah = S.sah || {}; S.sah[art] = t; cacheSchreiben('melden', S); d.gesehen(art).catch(function () { delete S.sah[art]; }); }
  window.apGesehen = gesehen;

  // ── Stand je Thema ──
  function morgenLokal(an) { try { if (an !== undefined) localStorage.setItem('ap_tagesplan', an ? 'an' : 'aus'); } catch (e) {} return window.apBegleiter ? apBegleiter.morgenAn() : true; }
  function lokal(art, an) { if (art === 'morgen') return morgenLokal(an); if (art === 'woche') { if (an !== undefined) apMit.setze('woche', an); return apMit.regeln().woche; } return true; }
  function weg(art) {
    if (art === 'dran') return !apMit.regeln().dran ? 'aus' : apFragen.an() ? 'push' : 'ap';
    var m = dienst() && S && S.melden[art]; return m && m.weg !== 'ap' ? m.weg : lokal(art) ? 'ap' : 'aus';
  }
  function geraete() { return S && S.geraete > 0 ? S.geraete : apPush.lage() === 'an' ? 1 : 0; }
  function pushGeht(art) { var l = apPush.lage(); return art === 'dran' ? apFragen.kann() && /^(an|geht)$/.test(l) : !!(dienst() && S) && (geraete() > 0 || l === 'geht'); }
  function um(art) { var m = S && S.melden[art]; return m ? m.um : { morgen: 7, woche: 18, gewohnheit: 19 }[art]; }
  var WORT = { aus: 'Aus', ap: 'In AP', push: 'Mitteilung', mail: 'E\u2011Mail' };

  function waehle(art, ziel) {   // direkt aus dem Tipp heraus: iOS fragt sonst nicht nach der Erlaubnis
    if (wartet) return; wartet = true; box.setAttribute('aria-busy', 'true'); haptik();
    var erst = ziel === 'push' && apPush.lage() === 'geht' && (art === 'dran' || !geraete()) ? apPush.einschalten() : Promise.resolve(true);
    erst.then(function (da) { return da ? art === 'dran' ? dranSetzen(ziel) : serverUndLokal(art, ziel) : null; }).then(function (gut) {
      if (gut === false) toast(navigator.onLine === false ? 'Ohne Internet kann ich das nicht ändern.' : 'Das hat gerade nicht geklappt. Es bleibt, wie es war.');
    }).catch(function () { toast('Das hat gerade nicht geklappt. Es bleibt, wie es war.'); }).then(function () { wartet = false; box.removeAttribute('aria-busy'); neu(); apMit.bald(); });
  }
  function serverUndLokal(art, ziel) {
    var m = S && S.melden[art], soll = ziel === 'aus' ? 'ap' : ziel, n = {}; n[art] = { weg: soll, um: um(art) };
    return (dienst() && m && m.weg !== soll ? setzen(n, true) : Promise.resolve(soll === 'ap')).then(function (gut) { if (gut) lokal(art, ziel !== 'aus'); return gut; });
  }
  function dranSetzen(ziel) {
    var war = apMit.regeln().dran; if (ziel !== 'aus') apMit.setze('dran', true); if (!apFragen.kann() || apPush.lage() !== 'an') { if (ziel === 'aus') apMit.setze('dran', false); return ziel !== 'push'; }
    if (ziel === 'aus') apMit.setze('dran', false); return apFragen.setze(ziel === 'push', apFragen.geheim()).then(function (gut) { if (!gut) apMit.setze('dran', war); return gut; });
  }

  // ── Bausteine ──
  function zeile(id, bild, name, wert, bau) {
    var auf = offen === id, k = el('button', 'einst-zeile m-kopf'), t = el('span', 'ez-text'), d = el('div', 'm-mehr'), innen = el('div'); k.type = 'button'; k.id = 'm-' + id; d.id = 'm-' + id + '-mehr'; k.setAttribute('aria-controls', d.id); t.append(el('b', null, name)); k.append(ico(bild), t, el('span', 'ez-wert', wert), ico('rechts')); bau(innen); d.append(innen);
    function stand() { k.setAttribute('aria-expanded', auf ? 'true' : 'false'); innen.inert = !auf; } stand();
    k.onclick = function () { haptik(); auf = !auf; if (auf && offen && offen !== id) { var a = document.getElementById('m-' + offen); if (a) a.click(); } offen = auf ? id : ''; stand(); }; box.append(k, d);
  }
  function wahl(wo, art, liste) {
    var g = el('div', 'm-wahl'), jetzt = weg(art); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-labelledby', 'm-' + art);
    liste.filter(Boolean).forEach(function (x) { var l = el('label', 'm-weg'), i = el('input'), t = el('span', null, x[1]); i.type = 'radio'; i.name = 'm-' + art; i.value = x[0]; i.checked = x[0] === jetzt; if (x[2]) t.append(el('small', null, x[2])); i.onchange = function () { waehle(art, x[0]); }; l.append(i, t); g.append(l); }); wo.append(g);
  }
  function auswahl(wo, id, name, l, wert, fn) { var z = el('label', 'm-feld'), f = el('select'); f.id = id; z.append(el('span', null, name), f); l.forEach(function (x) { var o = el('option', null, x[1]); o.value = x[0]; o.selected = String(x[0]) === String(wert); f.append(o); }); f.onchange = function () { haptik(); fn(isNaN(f.value) ? f.value : +f.value, f); }; wo.append(z); }
  function stunden(a, b) { var l = []; for (var h = a; h <= b; h++) l.push([h, h + ' Uhr']); return l; }
  function satz(wo, t) { wo.append(el('p', 'm-text', t)); }
  function schalter(wo, id, name, klein, war, fn) { var l = el('label', 'schul-schalter'), t = el('span', null, name), c = el('input'); t.append(el('small', null, klein)); c.type = 'checkbox'; c.id = id; c.checked = war; c.onchange = function () { haptik(); fn(c.checked, c); }; l.append(t, c); wo.append(l); }
  function regel(k) { return function (w) { if (k === 'tag') morgenLokal(morgenLokal());   /* früher hing das Briefing am selben Schalter: Es bleibt, wie es ist */ apMit.setze(k, w); apFragen.melden(); apMit.bald(); neu(); }; }
  function zeitwahl(wo, art) {
    var w = weg(art); if (w !== 'push' && w !== 'mail') return;
    auswahl(wo, 'm-um-' + art, 'Frühestens um', stunden(UHR[art][0], UHR[art][1]), um(art), function (h, f) { var n = {}; n[art] = { weg: w, um: h }; f.disabled = true; setzen(n).then(function (gut) { if (!gut) toast('Das hat gerade nicht geklappt. Es bleibt, wie es war.'); neu(); }); });
    if (w === 'push' && !geraete()) satz(wo, 'Gerade ist kein Gerät für Mitteilungen angemeldet. Bis du oben eines einschaltest, kommt nichts.'); else if (w === 'push' && apPush.lage() !== 'an') satz(wo, 'Kommt auf deine anderen Geräte. Auf diesem hier sind Mitteilungen aus.');
    if (w === 'mail') { var k = el('button', 'knopf leise', 'Probemail an mich schicken'); k.type = 'button'; k.onclick = function () { haptik(); k.disabled = true; dienst().probe(art).then(function (r) { toast(r && r.ok ? 'Die Probemail ist unterwegs.' : r && r.text || 'Das hat nicht geklappt.'); }, function () { toast('Das hat gerade nicht geklappt.'); }).then(function () { k.disabled = false; }); }; wo.append(k); }
    if (S && S.fehler && S.fehler[art]) satz(wo, 'Beim letzten Mal ging es nicht raus. AP versucht es beim nächsten Mal wieder.');
  }
  function reiheAus(l) { return B.reihe(l); }

  // ── Die Seite ──
  function malen() {
    var r = apMit.regeln(), d = dienst(), google = apPush.google(), alt = google && SERVER_V > 0 && SERVER_V < 8, fokus = box.contains(document.activeElement) ? document.activeElement.id || document.activeElement.name + '=' + document.activeElement.value : ''; box.textContent = '';
    if (alt) kasten('Zwei Mails kommen noch von selbst', 'Dein Google\u2011Teil ist die ältere Fassung. Er schickt morgens und sonntags eine Mail, und abschalten lässt sich das erst nach der Aktualisierung. Wie die geht, steht in der Anleitung unter „AP aktualisieren“.', [['Anleitung öffnen', function () { window.open('anleitung.html', '_blank', 'noopener'); }]]);
    if (S && d && S.frueher && S.frueher.length) kasten(frueherText(S.frueher), 'Früher war das von selbst an. Jetzt entscheidest du.', frueherWege());
    box.append(el('h3', 'gruppe', 'Worüber AP sich meldet')); if (d && S || apPush.lage() === 'an') box.append(el('p', 'm-lage', lageSatz(alt)));
    zeile('termin', 'glocke', 'Erinnerungen', apPush.lage() === 'an' ? 'Mitteilung' : 'In AP', function (w) { satz(w, 'Alles, woran AP dich erinnern soll, kommt genau zu der Zeit, die du gewählt hast. Auch in der Ruhezeit.'); satz(w, apPush.lage() === 'an' ? 'Ob es klingelt, entscheidet am Ende dein Gerät. Ist es aus oder ohne Netz, kommt die Mitteilung später.' : apPush.lage() === 'geht' ? 'Ist AP zu, kommt nichts. Schalte oben die Mitteilungen ein, dann schon.' : 'Ist AP zu, kommt nichts.'); });
    zeile('dran', 'wieder', 'Liegengebliebenes', WORT[weg('dran')], function (w) {
      wahl(w, 'dran', [['aus', 'Aus'], ['ap', 'Nur in AP', 'Eine Frage auf „Heute“, wenn etwas offen geblieben ist'], pushGeht('dran') && ['push', 'Auch als Mitteilung', 'Nie in der Ruhezeit, mit Abstand, und mehreres kommt zusammen']]); if (!r.dran) return;
      auswahl(w, 'mit-warten', 'Frühestens danach', [[30, '30 Minuten'], [60, '1 Stunde'], [120, '2 Stunden'], [240, '4 Stunden']], r.warten, regel('warten')); auswahl(w, 'mit-amTag', 'Höchstens am Tag', [[1, 'Eine Frage'], [2, 'Zwei Fragen'], [3, 'Drei Fragen'], [6, 'Sechs Fragen']], r.amTag, regel('amTag')); auswahl(w, 'mit-was', 'Wonach', [['alles', 'Alles Geplante'], ['termine', 'Nur Erinnerungen'], ['aufgaben', 'Nur To\u2011dos']], r.was, regel('was'));
    });
    zeile('morgen', 'sonne', 'Morgenbriefing', WORT[weg('morgen')], function (w) {
      wahl(w, 'morgen', [['aus', 'Aus'], ['ap', 'Nur in AP', 'Einmal am Morgen auf „Heute“'], pushGeht('morgen') && ['push', 'Auch als Mitteilung', 'Nur, wenn mehr ansteht als deine Routine'], d && d.mail && S && ['mail', 'Auch per E\u2011Mail', 'Nur, wenn mehr ansteht als deine Routine']]); zeitwahl(w, 'morgen'); if (weg('morgen') === 'push' || weg('morgen') === 'mail') satz(w, 'Hast du dein Briefing vorher schon in AP gesehen, kommt nichts mehr.');
    });
    zeile('woche', 'kal', 'Wochenübersicht', WORT[weg('woche')], function (w) {
      wahl(w, 'woche', [['aus', 'Aus'], ['ap', 'Nur in AP', 'Am Abend, bevor deine Woche beginnt, wenn etwas ansteht'], pushGeht('woche') && ['push', 'Auch als Mitteilung', 'Sonntags, wenn die Woche etwas bringt'], d && d.mail && S && ['mail', 'Auch per E\u2011Mail', 'Sonntags, wenn die Woche etwas bringt']]); zeitwahl(w, 'woche');
    });
    if (pushGeht('gewohnheit') || weg('gewohnheit') === 'push') zeile('gewohnheit', 'kreis', 'Gewohnheiten', WORT[weg('gewohnheit')], function (w) { wahl(w, 'gewohnheit', [['ap', 'Nur in AP', 'Sie stehen auf „Heute“'], ['push', 'Auch als Mitteilung', 'Einmal am Abend, wenn heute noch eine offen ist']]); zeitwahl(w, 'gewohnheit'); });
    zeile('hinweise', 'info', 'Persönliche Hinweise', r.voraus || r.tag ? 'In AP' : 'Aus', function (w) { schalter(w, 'mit-voraus', 'Vorbereitungen vorschlagen', 'Zum Beispiel vor einem Geburtstag oder einer Reise. Eingetragen wird nur, was du übernimmst.', r.voraus, regel('voraus')); schalter(w, 'mit-tag', 'Abends kurz auf morgen schauen', 'Nur, wenn es knapp wird, eine Frist drängt oder es früh losgeht.', r.tag, regel('tag')); satz(w, 'Vorschläge kommen nie als Mitteilung und nie per Mail. Sie warten hier, bis du AP öffnest.'); });
    box.append(el('h3', 'gruppe', 'Ruhe und Privates'));
    zeile('ruhe', 'mond', 'Ruhezeit', r.bis + ' bis ' + r.von + ' Uhr', function (w) { auswahl(w, 'mit-bis', 'Ruhe ab', stunden(16, 23), r.bis, regel('bis')); auswahl(w, 'mit-von', 'Ruhe bis', stunden(5, 12), r.von, regel('von')); satz(w, 'In dieser Zeit fragt AP nicht nach. Erinnerungen, die du selbst gestellt hast, kommen trotzdem, und auch Uhrzeiten, die du hier selbst gewählt hast.'); });
    if (apPush.lage() === 'an' || d && S && (d.mail || geraete() > 0)) { var geheim = d && S ? !!S.melden.geheim : apFragen.geheim(); zeile('sperre', 'schloss', 'Sperrbildschirm', geheim ? 'Ohne Namen' : 'Mit Namen', function (w) { schalter(w, 'mit-geheim', 'Namen verbergen', 'Auf dem Sperrbildschirm' + (d && d.mail ? ' und in der Mail-Vorschau' : '') + ' steht dann nur „Erinnerung“ oder „Dein Tag ist bereit“.', geheim, function (ja, c) { c.disabled = true; geheimSetzen(ja).then(function (gut) { if (!gut) toast('Das hat gerade nicht geklappt. Es bleibt, wie es war.'); neu(); }); }); }); }
    var fuss = []; if (d && S) fuss.push('Morgenbriefing, Wochenübersicht, Gewohnheiten und Sperrbildschirm gelten für dein ganzes Konto. Alles andere gilt nur auf diesem Gerät.'); else fuss.push('Alles hier gilt nur für dieses Gerät.');
    if (!GAST || apGast.stand() === 'konto') fuss.push('Mails zur Anmeldung und zur Sicherheit kommen immer. Mit dieser Seite haben sie nichts zu tun.'); if (GAST && apGast.stand() === 'konto') fuss.push('Zusammenfassungen per E\u2011Mail gibt es nur, wenn AP mit deinem Google\u2011Konto verbunden ist.');
    fuss.forEach(function (t) { box.append(el('p', 'hinweisleise', t)); });
    if (fokus) { var z = document.getElementById(fokus) || box.querySelector('input[name="' + fokus.split('=')[0] + '"]:checked'); if (z) z.focus({ preventScroll: true }); }
  }
  function geheimSetzen(ja) { return dienst() && S ? setzen({ geheim: ja }).then(function (gut) { return gut && apFragen.kann() && apPush.lage() === 'an' ? apFragen.setze(apFragen.an(), ja) : gut; }) : apFragen.setze(apFragen.an(), ja); }
  function lageSatz(alt) {
    var N = { morgen: 'dein Morgenbriefing', woche: 'deine Wochenübersicht', gewohnheit: 'offene Gewohnheiten', dran: 'Liegengebliebenes' }, p = apPush.lage() === 'an' ? ['deine Erinnerungen'] : [], m = []; ['morgen', 'woche', 'gewohnheit', 'dran'].forEach(function (a) { var w = weg(a); if (w === 'push' && (geraete() || a === 'dran')) p.push(N[a]); if (w === 'mail') m.push(N[a]); });
    return (p.length ? 'Als Mitteilung ' + (p.length > 1 || /Erinnerungen|Gewohnheiten/.test(p[0]) ? 'kommen ' : 'kommt ') + reiheAus(p) + '.' : 'Als Mitteilung kommt gerade nichts.') + (alt ? '' : apPush.google() ? m.length ? ' Per E\u2011Mail ' + (m.length > 1 ? 'kommen ' : 'kommt ') + reiheAus(m) + '.' : ' Per E\u2011Mail kommt nichts.' : '') + ' Alles andere siehst du, wenn du AP öffnest.';
  }
  function kasten(kopf, text, l) { var k = el('div', 'gastbox m-kasten'), w = el('div', 'knoepfe'); k.append(el('b', null, kopf), el('p', null, text)); l.forEach(function (x, i) { var b = el('button', 'pille' + (i ? '' : ' an'), x[0]); b.type = 'button'; b.onclick = function () { haptik(); x[1](); }; w.append(b); }); k.append(w); box.append(k); }

  // ── Einmalige Nachricht für alle, bei denen die Mails früher von selbst kamen ──
  function frueherText(l) { return l.length > 1 ? 'Morgenmail und Wochenmail kommen nicht mehr von selbst' : l[0] === 'woche' ? 'Die Wochenmail kommt nicht mehr von selbst' : 'Die Morgenmail kommt nicht mehr von selbst'; }
  function frueherWege() { return [['Passt so', function () { klaeren(false); }], [(S.frueher || []).length > 1 ? 'Beide behalten' : 'Weiter per Mail', function () { klaeren(true); }]]; }
  function klaeren(behalten) { var n = {}; if (behalten) S.frueher.forEach(function (a) { n[a] = { weg: 'mail', um: um(a) }; }); setzen(n, true).then(function (gut) { toast(!gut ? 'Das hat gerade nicht geklappt. Versuch es gleich nochmal.' : behalten ? 'Bleibt an. Ändern geht unter „Mitteilungen“.' : 'Gut. Dein Morgen steht hier auf „Heute“.'); neu(); apMit.bald(); }); }
  function hinweis() { return dienst() && S && S.frueher && S.frueher.length ? { key: 'm:frueher', text: frueherText(S.frueher) + '. Beides findest du ab jetzt hier in AP, oder du lässt es dir weiter schicken.', wege: frueherWege() } : null; }

  function neu() { if (!s.hidden || !box.firstChild) malen(); }
  window.apMelden = { neu: neu, hinweis: hinweis, gesehen: gesehen, holen: holen, weg: weg };
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-seite-auf="mitteilungen"]')) { malen(); holen(); } }, true); malen();
  setTimeout(function () { if (dienst() && !document.hidden && (!S || Date.now() - S.am > 72e6)) holen(); }, 5000);

  // ── Aus Mitteilung und Mail an die richtige Stelle ── #tag, #woche, #ziele, #einst=mitteilungen
  function hin(z) {
    if (document.body.classList.contains('ohne-code')) return; if (z === 'einst') { apEinst('mitteilungen'); malen(); holen(); return; }
    if (z === 'woche') { var j = new Date(), l = window.ApWochenplan && ApWochenplan.anlass(new Date(j.getFullYear(), j.getMonth(), j.getDate(), 18), apMit.regeln().beginn); gesehen('woche'); zeigeAnsicht('chat'); senden(l || j.getDay() === 0 ? 'Wie wird nächste Woche?' : 'Wie wird diese Woche?'); return; }
    zeigeAnsicht('heute'); if (z === 'ziele') { var mal = 0; (function hinrollen() { var g = document.getElementById('ziele'); if (g && g.offsetParent && g.getBoundingClientRect().height) return g.scrollIntoView({ block: 'center', behavior: apBew.ruhig() ? 'auto' : 'smooth' }); if (++mal < 20) setTimeout(hinrollen, 250); })(); return; }   // nach dem Kaltstart sind sie noch nicht da
    apMit.morgen();
  }
  function adresse(e) { var m = /^#(tag|woche|ziele|einst)(?:=mitteilungen)?$/.exec(e && e.newURL ? (/#.*$/.exec(e.newURL) || [''])[0] : location.hash); if (!m) return; if (location.hash) try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} hin(m[1]); }
  if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.ap === 'ziel' && /^(tag|woche|ziele)$/.test(e.data.ziel)) hin(e.data.ziel); });
  window.addEventListener('hashchange', adresse); adresse();
})();
