// AP – Die Bühne auf der ersten Seite: Ein Satz im Feld wird vor den Augen zum Termin, zum Einkauf, zum To-do. Lädt erst, wenn AP noch niemanden kennt (gast.js).
// Sie besteht aus den Teilen der Startseite und fragt denselben Satz-Versteher wie der Chat. So kann sie nichts zeigen, was AP nicht wirklich kann.
// Schreibt jemand selbst ins Feld, hört die Vorführung auf, und die Bühne zeigt, was AP in dem Satz erkennt. Gespeichert wird hier nichts.
(function () {
  'use strict';
  var B = window.apBew, G = window.apGlas, form = document.getElementById('anVor'), buehne = document.getElementById('avBuehne'), feld = document.getElementById('anErster'), sagt = document.getElementById('avSagt');
  if (!form || !buehne || buehne.firstChild || !B || !G || typeof apErkennt !== 'function') return;
  function neu(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function uhrzeit(d) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function tag0(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  // Drei Momente aus dem Alltag. Was danach zu sehen ist, rechnen dieselben Teile aus, die später im Chat antworten: planer.js, vorbereiten.js und das Verstehen der Eingabe
  function uhrAm(h, m) { var d = tag0(new Date()); d.setHours(h, m || 0); return d; }
  function szenen() {
    var P = window.ApPlaner, V = window.ApVorbereiten, l = [], j = uhrAm(10, 20), h = apErkennt('Morgen um 16 Uhr zum Friseur');
    if (P) {
      var plan = function (s, m) { return P.zeitText(uhrAm(s, m)); }, auf = [{ id: 'a', text: 'Wäsche waschen', plan: plan(7, 0), dauer: 30 }, { id: 'b', text: 'Paket zur Post bringen', plan: plan(8, 15), dauer: 60 }, { id: 'c', text: 'Bewerbung abschicken', plan: plan(9, 30), dauer: 90 }],
        fest = [{ id: 't', titel: 'Arzt', start: uhrAm(11, 30), ende: uhrAm(13) }, { id: 'u', titel: 'Training', start: uhrAm(18), ende: uhrAm(19, 30) }], r = P.plane({ jetzt: j, aufgaben: auf, termine: fest, art: 'normal', anlass: 'verschlafen' });
      var strich = function (wann) { return { tag: tag0(j), jetzt: j, termine: fest.map(function (t) { return { id: t.id, start: t.start, ende: t.ende, farbe: katFarbe({ titel: t.titel }) }; }).concat(auf.map(function (a) { var s = P.lies(wann(a)).d; return { id: a.id, start: s, ende: new Date(+s + a.dauer * 6e4), flex: true }; })) }; };
      if (r.plan.length === 3 && !r.nicht.length) l.push({ satz: 'Ich hab verschlafen', vor: { key: 'v0', wort: 'Beispiel: heute', uhr: j, titel: 'Drei Sachen verpasst', linie: strich(function (a) { return a.plan; }) }, nach: { key: 'v1', wort: 'Beispiel: neuer Plan', uhr: j, titel: 'Passt alles noch rein', linie: strich(function (a) { return r.plan.filter(function (x) { return x.id === a.id; })[0].start; }) } });
    }
    if (V) {
      var sa = tag0(new Date()); do sa.setDate(sa.getDate() + 1); while (sa.getDay() !== 6); sa.setHours(12); var v = V.fuer({ termin: { id: 'g', titel: 'Mama hat Geburtstag', start: sa, ganz: true }, jetzt: tag0(new Date()), aufgaben: [] });
      if (v && v.liste.length > 1 && /Geschenk/.test(v.liste[0].text)) l.push({ satz: 'Mama hat am Samstag Geburtstag', nach: { key: 'g1', wort: 'Beispiel: AP denkt weiter', zeichen: ['kuchen', 'geschenk'], titel: v.liste[0].text.replace(/ für \S+/, '') } });
    }
    if (h) l.push({ satz: 'Morgen um 16 Uhr zum Friseur', erkannt: h }); return l;
  }
  var SZENEN = [], SAETZE = [];
  var wort = neu('span', 'av-wort'), gross = neu('div', 'av-gross'), uhr = neu('span', 'av-uhr'), sachen = neu('span', 'av-sachen'), titel = neu('b', 'av-titel'), linie = G.tageslinie('av-linie'), zeile = form.querySelector('.av-feld');
  var tipp = neu('span', 'av-tipp'), worte = neu('span'), strich = neu('i', 'w-strich'); tipp.setAttribute('aria-hidden', 'true'); tipp.append(worte, strich); zeile.appendChild(tipp);
  gross.append(uhr, sachen); buehne.append(wort, gross, titel, linie.e);

  // ── Was zu sehen ist ── stand: '' = der Tag, wie er gerade ist, sonst was AP verstanden hat
  var war = null;
  function schluessel(r) { return !r ? 'jetzt' : r.art + '|' + (r.titel || r.sachen.join()) + '|' + (r.start ? +r.start + '|' + r.ganz : ''); }
  function male(o) {   // eine Szene: Punkte mit gleicher Kennung gleiten auf der Tageslinie an ihre neue Stelle
    if (o.key === war) return; war = o.key; var bild = !!o.zeichen, wechsel = bild !== gross.classList.contains('bild'); B.text(wort, o.wort); B.text(titel, o.titel); gross.classList.toggle('bild', bild); uhr.classList.remove('wort');
    if (bild) { sachen.textContent = ''; o.zeichen.forEach(function (x, i) { var f = neu('span', 'fassung'); f.appendChild(apSymbole.zeichen(x)); sachen.appendChild(f); if (!B.ruhig()) f.animate([{ opacity: 0, transform: 'translateY(26px) scale(.6)' }, { opacity: 1, transform: 'translateY(-5px) scale(1.05)', offset: .62 }, { opacity: 1, transform: 'none' }], { duration: 460, delay: 70 * i, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }); }); } else G.rolle(uhr, uhrzeit(o.uhr));
    if (wechsel) B.spiel(bild ? titel : uhr, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 320); linie.zeige(o.linie || { tag: tag0(new Date()), termine: [], aktiv: null, jetzt: new Date() });
  }
  function ergebnis(i) { var s = SZENEN[i % SZENEN.length]; if (s.nach) male(s.nach); else zeige(s.erkannt, true); }
  function zeige(r, bsp) {   // bsp: AP macht es nur vor, das ist kein echter Eintrag
    var neuer = schluessel(r), jetzt = new Date(), bild = !!r && r.art !== 'termin', wechsel = bild !== gross.classList.contains('bild'); if (neuer === war) return; war = neuer;
    B.text(wort, !r ? 'Jetzt' : (bsp ? 'Beispiel: ' : '') + (r.art === 'termin' ? bsp ? r.tag.replace(/^(?:Heute|Morgen|Übermorgen)/, function (x) { return x.toLowerCase(); }) : r.tag : r.art === 'einkauf' ? 'Einkauf' : 'To-do'));
    B.text(titel, !r ? 'Noch nichts vor' : r.art === 'einkauf' ? r.sachen.join(', ') : r.titel || r.sachen[0]);
    gross.classList.toggle('bild', bild);
    if (bild) {
      sachen.textContent = '';
      (r.art === 'einkauf' ? r.sachen.slice(0, 3) : ['']).forEach(function (x, i) {
        var f = neu('span', x ? 'fassung' : 'av-ring'); if (x) f.appendChild(apSymbole.bild(x)); sachen.appendChild(f);
        if (!B.ruhig()) f.animate([{ opacity: 0, transform: 'translateY(26px) scale(.6)' }, { opacity: 1, transform: 'translateY(-5px) scale(1.05)', offset: .62 }, { opacity: 1, transform: 'none' }], { duration: 460, delay: 70 * i, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
      });
    } else if (r && r.ganz) G.wort(uhr, 'Ganztägig'); else G.rolle(uhr, uhrzeit(r ? r.start : jetzt));
    uhr.classList.toggle('wort', !!(r && r.ganz));
    if (wechsel) B.spiel(bild ? titel : uhr, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 320);
    // Der Lichtpunkt steht bei jetzt. Hat AP einen Termin verstanden, gleitet er dorthin, und dessen Punkt öffnet sich zum Ring
    var t = r && r.art === 'termin' && !r.ganz ? r : null;
    linie.zeige({ tag: tag0(t ? t.start : jetzt), termine: t ? [{ id: 'x', start: t.start, ende: t.ende || new Date(+t.start + 36e5), farbe: katFarbe({ titel: t.titel }) }] : [], aktiv: t ? 'x' : null, jetzt: t ? t.start : jetzt });
  }

  // ── Vorführung ── lauf: Wer eingreift, macht jeden wartenden Schritt ungültig, ohne dass etwas aufgeräumt werden muss
  var lauf = 0, gelaufen = 0;
  function warte(ms) { return new Promise(function (ja) { var l = lauf; setTimeout(function () { if (l === lauf) ja(); }, ms); }); }
  function tippe(satz, n) { worte.textContent = satz.slice(0, n); return n >= satz.length ? warte(420) : warte(satz.charAt(n - 1) === ' ' ? 62 : 34).then(function () { return tippe(satz, n + 1); }); }
  function szene(i) {
    var s = SZENEN[i % SZENEN.length], satz = s.satz, knopf = zeile.querySelector('.rund');
    return warte(i ? 260 : 640).then(function () { if (s.vor) male(s.vor); return warte(s.vor ? 500 : 0); }).then(function () { zeile.classList.remove('gesagt'); return tippe(satz, 1); }).then(function () {
      B.spiel(knopf, [{ transform: 'none' }, { transform: 'scale(.84)', offset: .35 }, { transform: 'none' }], 300); zeile.classList.add('gesagt'); ergebnis(i); return warte(i % SAETZE.length ? 2700 : 3200);   // der Satz bleibt leise stehen: Man sieht, was gesagt wurde und was daraus wird
    }).then(function () { gelaufen = i + 1; if (i < SAETZE.length) return szene(i + 1); });   // eine Runde, dann wieder der Termin, und es ist Ruhe
  }
  function los() {
    if (!SZENEN.length) { SZENEN = szenen(); SAETZE = SZENEN.map(function (s) { return s.satz; }); if (!SZENEN.length) return; }
    if (feld.value || document.activeElement === feld || document.hidden || !form.offsetWidth || gelaufen > SAETZE.length) return;
    if (B.ruhig()) { lauf++; zeile.classList.add('spielt', 'gesagt'); worte.textContent = SAETZE[0]; ergebnis(0); return; }   // ohne Bewegung stehen Satz und Ergebnis einfach da
    lauf++; zeile.classList.add('spielt'); zeile.classList.remove('gesagt'); worte.textContent = ''; szene(gelaufen);
  }
  function halt() { if (gelaufen > SAETZE.length && document.hidden) return; lauf++; zeile.classList.remove('spielt', 'gesagt'); worte.textContent = ''; }

  // ── Selbst schreiben ── die Bühne antwortet beim Tippen, eine Ansage gibt es erst, wenn kurz Ruhe ist
  var ansage = 0;
  function mit() {
    var v = feld.value.trim(), r = v ? apErkennt(v) : null; zeige(r); clearTimeout(ansage);
    ansage = setTimeout(function () { sagt.textContent = !r ? '' : 'Verstanden: ' + (r.art === 'termin' ? r.tag + (r.ganz ? ', ganztägig' : ', ' + uhrzeit(r.start) + ' Uhr') + ', ' + r.titel : (r.art === 'einkauf' ? 'Einkauf, ' : 'To-do, ') + r.sachen.join(', ')) + '.'; }, 700);
  }
  feld.addEventListener('focus', function () { if (!feld.value) { halt(); gelaufen = 99; zeige(null); } });
  feld.addEventListener('input', mit);
  document.addEventListener('visibilitychange', function () { if (document.hidden) halt(); else los(); });

  zeige(null); buehne.classList.add('da');
  if (feld.value) mit();
  else los();
  window.apVorfuehrung = { los: los, halt: halt };
})();
