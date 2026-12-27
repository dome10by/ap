// AP – Gespräch: so sieht der Chat aus. Läuft vor dem Haupt-Skript, das seine Antworten hierher reicht.
// Deine Worte stehen leise rechts. AP antwortet direkt auf dem Himmel, der Lichtpunkt steht bei der neuesten Antwort.
// Ein einzelner Termin bekommt die große Uhrzeit der Startseite, Listen ihre echten Zeilen, Rückfragen ihre Auswahl.
(function () {
  'use strict';
  var BREIT = window.matchMedia ? matchMedia('(min-width: 1100px)') : { matches: false };

  // ── Sprache ── AP braucht keine Smileys. Entfernt werden nur seine eigenen: hinter einem Satzende oder ganz vorn, nie etwas zwischen „…“
  var BILD = '(?:[\\u2190-\\u21ff\\u2300-\\u27bf\\u2b00-\\u2bff\\u{1f000}-\\u{1faff}][\\ufe0f\\u200d]*)+', HINTEN = new RegExp('([.!?…:)])\\s*' + BILD + '(?=\\s|$)', 'gu'), VORN = new RegExp('^\\s*' + BILD + '\\s*', 'u'), NUR = new RegExp('^\\s*' + BILD + '\\s*$', 'u');
  function rein(t) { return String(t == null ? '' : t).split(/(„[^“]*“)/).map(function (s, i, l) { return i % 2 ? s : i && i === l.length - 1 && NUR.test(s) ? '' : (i ? s : s.replace(VORN, '')).replace(HINTEN, '$1'); }).join('').trim(); }
  function tagAb(d) { return Math.round((tagAnfang(d) - tagAnfang(new Date())) / 864e5); }
  function tagWort(d) { var n = tagAb(d); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n === -1 ? 'Gestern' : n === 2 ? 'Übermorgen' : TAGE_LANG[d.getDay()]; }
  function tagLang(d) { var n = tagAb(d), jahr = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''; return n === 0 ? 'Heute' : n === 1 || n === 2 ? tagWort(d) + ', ' + TAGE_LANG[d.getDay()] : n === -1 ? 'Gestern' : TAGE_LANG[d.getDay()] + ', ' + d.getDate() + '. ' + MONATE[d.getMonth()] + jahr; }
  function tagKurz(d) { var n = tagAb(d); return n >= 0 && n < 3 ? tagWort(d).toLowerCase() : TAGE_LANG[d.getDay()] + (n > 6 || n < 0 ? ', ' + d.getDate() + '. ' + MONATE[d.getMonth()] : ''); }
  function spanne(ms) { var min = Math.max(1, Math.round(ms / 6e4)), std = Math.floor(min / 60), rest = min % 60; return min < 60 ? min + ' Min.' : std + ' Std.' + (rest ? ' ' + rest + ' Min.' : ''); }
  function wannTag(t) {   // „Heute, in 20 Min.“ stimmt nur jetzt, deshalb wird es beim Zeichnen gerechnet und jede Minute erneuert
    var s = new Date(t.start), e = new Date(t.ende || t.start), ms = s - Date.now(), tag = tagLang(s);
    if (t.ganz) { var z = new Date(e.getFullYear(), e.getMonth(), e.getDate() - 1); return z > s ? tag + ' bis ' + (z - s < 6 * 864e5 ? TAGE_LANG[z.getDay()] : z.getDate() + '. ' + MONATE[z.getMonth()]) + ', ganztägig' : tag + ', ganztägig'; }
    return ms > 0 && ms < 12 * 36e5 && tagAb(s) === 0 ? tag + ', in ' + spanne(ms) : ms <= 0 && e > Date.now() ? tag + ', läuft gerade' : tag;
  }
  function festtag(t) { return !t.ganz && !!t.serie && /geburtstag|jahrestag|hochzeitstag/i.test(t.titel); }   // da zählt der Tag. 9 Uhr ist nur der Moment, in dem AP daran erinnert
  function gross(t) { return t.ganz || festtag(t) ? new Date(t.start).getDate() + '. ' + MONATE[new Date(t.start).getMonth()].slice(0, 3) : hhmm(new Date(t.start)); }

  // ── Bausteine ──
  function licht(art) { var i = el('i', 'lichtpunkt' + (art ? ' ' + art : '')); i.setAttribute('aria-hidden', 'true'); return i; }
  function satz(b, text, art) {   // der Satz von AP mit seinem Lichtpunkt. Steht er schon da, wechselt nur der Text
    var p = b.querySelector(':scope > .satz'), t = rein(text);
    if (!p) { p = el('p', 'satz'); p.append(licht(), el('span')); b.insertBefore(p, b.firstChild); }
    p.firstChild.className = 'lichtpunkt' + (art ? ' ' + art : ''); if (p.children[1].textContent !== t) { if (performance.now() < (b.apBis || 0)) p.children[1].textContent = t; else apBew.text(p.children[1], t); } p.classList.toggle('lang', t.length > 86); return p;
  }
  // Zurücknehmen steht immer an derselben Stelle: neben dem Satz, der sagt, was gerade passiert ist
  function rueck(b, text, tun, genau) {
    var p = b.querySelector(':scope > .satz'), k = p && p.querySelector('.rueck'); if (!p) return; if (!text) { if (k) k.remove(); return; }
    if (!k) { k = knopf(text, null, 'leise rueck'); p.append(k); if (!apBew.ruhig()) apBew.spiel(k, [{ opacity: 0, transform: 'translateX(10px)' }, { opacity: 1, transform: 'none' }], 260); } else k.textContent = text; k.onclick = tun; if (genau) k.setAttribute('aria-label', genau);
  }
  function leeren(b) { b.textContent = ''; b.apHeld = null; }
  function nachher(b, r, alt, text) { satz(b, text); b.apSpaeter = function () { b.apSpaeter = null; zeige(b, r, alt); }; }   // die Datei für diese Karte ist noch unterwegs: erst der Satz, dann die Karte
  function info(b, name, text, kl) {
    var a = b.querySelector(':scope > .info.' + kl); if (!text) { if (a) a.remove(); return; }
    if (!a) { a = el('div', 'info ' + kl); a.append(ico(name), el('span')); var k = b.querySelector(':scope > .knoepfe'); b.insertBefore(a, k); } else a.firstChild.firstChild.setAttribute('href', '#i-' + name);
    apBew.text(a.lastChild, text);
  }
  function spaeter(e, ab, y) {   // erscheint erst nach ab ms (gerechnet vom Absenden), damit nie Text auf Text liegt
    if (e && !apBew.ruhig()) e.animate([{ opacity: 0, transform: 'translateY(' + (y || 8) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 170, delay: Math.max(0, ab), fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  function knopf(text, tun, kl) { var k = el('button', 'pille' + (kl ? ' ' + kl : ''), text); k.type = 'button'; k.onclick = tun; return k; }
  function merken(r) { if (VERLAUF.some(function (v) { return v.r === r; })) try { localStorage.setItem('ap_verlauf', JSON.stringify(VERLAUF)); } catch (e) {} }   // geändert oder zurückgenommen: der Verlauf erzählt es richtig
  function mitte(e) { var r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function welle(b) { var l = b.querySelector('.lichtpunkt'), w = (b.apBis || 0) - performance.now(); if (w > 0) { setTimeout(function () { welle(b); }, w); return; }   // erst wenn der Punkt angekommen ist
    if (l && l.offsetParent && window.apBuehne) { var m = mitte(l); apBuehne.welle(m.x, m.y, 1); } }

  // ── Ein Termin ── die große Uhrzeit, darunter sein Platz im Tag
  function regel(r) {   // „🔁 jeden Montag · ab Mo 21.12. · 18:00–18:30 Uhr“
    var l = rein(r.wann).split(' · '); return { was: l[0] ? l[0].charAt(0).toUpperCase() + l[0].slice(1) : 'Regelmäßig', ab: (l.slice(1).filter(function (x) { return /^ab /.test(x); })[0] || '').replace(/^ab (Heute|Morgen|Übermorgen)/, function (x) { return x.toLowerCase(); }) };
  }
  function erinnerung(t) { var m = String(t || '').match(/^Ich sag dir (.+?) (?:vorher )?Bescheid(?: – und nochmal pünktlich)?\.$/); return !m ? t : /vorher/.test(t) ? m[1] + ' vorher' + (/nochmal pünktlich/.test(t) ? ' und pünktlich' : '') : 'Pünktlich zum Termin'; }
  function held(b, t, r) {
    var k = el('button', 'karte held tippbar'), tag = el('span', 'h-tag'), uhr = el('span', 'h-uhr'), lies = el('span', 'unsichtbar'), titel = el('span', 'h-titel'), kn = el('div', 'knoepfe');
    // Auf der Linie ziehen verschiebt den Termin wirklich, „Zurück“ steht danach daneben. Bei Serien und solange er noch nicht bestätigt ist, geht das nicht
    var blick = !t.ganz && !festtag(t) && window.apTagesblick ? apTagesblick({ sofort: true, darf: function () { return !!h.schiebe && !h.t.serie && !!h.t.id && !/^tmp-/.test(h.t.id) && !k.classList.contains('vorlaeufig') && !k.classList.contains('weg') && !kn.inert; },
      ziehen: function (d, fertig) { var war = new Date(h.t.start), min = d ? Math.round((d - war) / 6e4) : 0; if (fertig) { if (min) h.schiebe(min); else h.setze(h.t); return; } apGlas.rolle(uhr, hhmm(d)); uhr.removeAttribute('aria-label'); blick.zeige(d, new Date(+d + (new Date(h.t.ende || +war + 18e5) - war)), h.t.id, h.t.titel, apNurErinnern(h.t)); } }) : null, h = { e: k, kn: kn, t: t, blick: blick };
    k.type = 'button'; k.append(tag, uhr, lies, titel); k.onclick = function () { if (!k.classList.contains('weg') && h.t.id && !/^tmp-/.test(h.t.id)) oeffneTermin(h.t); };
    b.append(k); if (blick) b.append(blick.e); b.append(kn);
    h.setze = function (n) {
      h.t = n; var x = regel(r || {}); var tagt = !!n.ganz || festtag(n); k.classList.toggle('ganz', tagt); if (blick && tagt) blick.e.remove();
      apBew.text(tag, n.serie && r ? x.was + (x.ab ? ', ' + x.ab : '') : wannTag(n)); tag.apTermin = n.serie ? null : n;
      if (!window.apGlas) uhr.textContent = gross(n); else if (tagt) apGlas.wort(uhr, gross(n)); else apGlas.rolle(uhr, gross(n)); uhr.setAttribute('aria-hidden', 'true'); uhr.removeAttribute('aria-label'); lies.textContent = gross(n) + (tagt ? '' : ' Uhr') + ', ';
      apBew.text(titel, n.titel); titel.classList.toggle('lang', String(n.titel).length > 26);
      if (blick) blick.zeige(new Date(n.start), new Date(n.ende || +new Date(n.start) + 18e5), n.id, n.titel, apNurErinnern(n));
      h.stoss = !!blick && !blick.e.hidden && blick.e.classList.contains('stoss');
    };
    h.setze(t); b.apHeld = h; return h;
  }
  var ERINNERN = /erinner|denk\s+dran|vergiss|\bin\s+\S+\s+(?:min|std|stunde|h\b)/i;   // darum geht es: Bescheid sagen, nicht Zeit belegen
  function frageZu(b) { if (b.apFrage) return b.apFrage; var w = b.closest('.wechsel'), f = w && w.querySelector('.ich .msg'); return f ? f.textContent : ''; }
  function eingetragen(b, r) {
    var t = { id: r.id, start: r.start, ende: r.ende, titel: r.titel, vonAP: true, serie: !!r.serie, ganz: !!r.ganz, vorher: ERINNERN.test(frageZu(b)) && (r.puenktlich || erinnerung(r.hinweis) === 'Pünktlich zum Termin') ? [0] : [] }, h = b.apHeld, frisch = !h;
    if (frisch) { leeren(b); h = held(b, t, r); } else h.setze(t);   // die vorläufige Karte bleibt stehen, sie bekommt nur, was noch fehlt
    var frage = frageZu(b);
    satz(b, /geburtstag/i.test(t.titel) ? 'Steht im Kalender.' : t.serie ? 'Steht, ab jetzt regelmäßig.' : /erinner|denk\s+dran|vergiss/i.test(frage) ? r.nurOffen ? 'Ich erinnere dich, wenn AP dann offen ist.' : 'Ich erinnere dich.' : 'Steht im Kalender.');
    h.e.classList.remove('vorlaeufig', 'weg'); info(b, 'info', '', 'speichert'); info(b, 'uhr', window.apGedaechtnis && !r.serie ? apGedaechtnis.wegText(r) : '', 'losgehen'); var wecker = erinnerung(r.hinweis), erinnert = /^Ich erinnere/.test(b.querySelector('.satz').children[1].textContent); info(b, 'glocke', erinnert && r.nurOffen ? 'Ist AP zu, kommt noch keine Mitteilung. Stell dir für Wichtiges zusätzlich einen Wecker.' : erinnert && wecker === 'Pünktlich zum Termin' ? '' : wecker, 'wecker'); info(b, 'info', h.stoss || h.blick && !h.blick.e.hidden ? '' : r.warnung, 'warnung'); info(b, 'info', r.notiz || r.annahme, 'annahme');
    beweglich(b, h, r, b.apAuftrag || { aktion: 'nachricht', text: frage });
    h.kn.textContent = ''; if (!t.serie) { if (!t.ganz) h.kn.append(knopf('+1 Std', function () { h.schiebe(60); })); h.kn.append(knopf('+1 Tag', function () { h.schiebe(1440); })); }
    h.kn.append(knopf('Doch nicht', function () { h.absage(); }, 'leise'));
    if (window.apMit) apMit.anbieten(b, r);   // „Soll ich dir bei der Vorbereitung helfen?“ (mitdenken.js)
    var warte = (b.apBis || 0) - performance.now(); if (warte > 0) [].forEach.call(b.querySelectorAll(':scope > .info'), function (i) { spaeter(i, warte - 60); }); [].forEach.call(h.kn.children, function (k, i) { spaeter(k, warte + i * 45); });
  }
  // Was einem Termin im Gespräch passieren kann, ob per Knopf oder per Satz. Jeder Schritt lässt sich einzeln zurücknehmen
  function beweglich(b, h, r, auftrag) {
    var schritte = []; h.spuren = h.spuren || []; if (h.spuren.indexOf(r) < 0) h.spuren.push(r);
    function wohin(alt, neu, ganz) { var uhr = !ganz && hhmm(neu); return alt.toDateString() === neu.toDateString() ? ' auf ' + uhr : ganz || hhmm(alt) === uhr ? ' auf ' + tagKurz(neu) : ''; }   // Tag und Uhrzeit zugleich stehen groß darunter
    function zurueckTaste() { var l = schritte.length, z = l && new Date(+new Date(h.t.start) - schritte[l - 1] * 6e4); rueck(b, !l ? '' : z.toDateString() === new Date(h.t.start).toDateString() ? 'Doch ' + hhmm(z) : 'Doch am ' + z.getDate() + '.', function () { haptik(); h.schiebe(-schritte[schritte.length - 1], true); }); }
    function notiere(neu) { h.spuren.forEach(function (x) { if (x.typ === 'geaendert') x.termin = Object.assign({}, neu); else { x.start = neu.start; x.ende = neu.ende; x.wann = ''; } merken(x); }); }
    function weitersagen() {   // bescheid.js: nur wenn ein bestehender Termin gewandert ist. Wer einen neuen gleich zurechtrückt, hat noch niemandem etwas gesagt
      if (!window.apBescheid) return; var min = schritte.reduce(function (a, x) { return a + x; }, 0), k = b.querySelector(':scope > .weitersagen'); if (k) k.remove(); if (min && h.spuren.some(function (x) { return x.typ === 'geaendert'; })) apBescheid.angebot(b, 'verschoben', h.t, new Date(+new Date(h.t.start) - min * 6e4));
    }
    h.schiebe = function (min, zurueck) {
      var alt = new Date(h.t.start), mal = 0; if (zurueck) schritte.pop(); else schritte.push(min);
      h.selbst = true; schnellVerschieben(h.t, min, function (neu) {
        var d = new Date(neu.start), gescheitert = mal++ && +d === +alt, warte = (b.apBis || 0) - performance.now(); if (gescheitert) { if (zurueck) schritte.push(-min); else schritte.pop(); }
        notiere(neu); function male() {
          h.setze(neu); info(b, 'info', '', 'warnung'); info(b, 'info', '', 'annahme');
          var wo = wohin(gescheitert ? new Date(+alt + min * 6e4) : alt, d, neu.ganz); satz(b, gescheitert ? 'Steht weiter' + (wo || ' wie vorher') + '.' : zurueck ? 'Wieder' + (wo || ' wie vorher') + '.' : 'Verschoben' + wo + '.'); zurueckTaste(); weitersagen();
        }
        if (warte > 0) setTimeout(male, warte); else male();   // erst ankommen, dann rollt die Uhr weiter. Der Auftrag ist längst unterwegs
      }); h.selbst = false;
    };
    h.uebernimm = function (neu, war) {   // der Server hat schon verschoben, hier wird es sichtbar
      var min = Math.round((new Date(neu.start) - war) / 6e4); schritte.push(min); function male() { h.setze(Object.assign({}, neu)); satz(b, 'Verschoben' + wohin(war, new Date(neu.start), neu.ganz) + '.'); zurueckTaste(); weitersagen(); }
      if (apBew.ruhig()) male(); else setTimeout(male, 260);
    };
    h.absage = function (ganzeSerie) {
      var t = h.t, serie = !!t.serie && (ganzeSerie || r.typ === 'eingetragen'), st = serie ? null : t.start; h.kn.inert = true; h.e.classList.add('weg'); rueck(b); satz(b, 'Nehme ich wieder raus …', 'denkt'); haptik();
      h.selbst = true; terminLokalWeg(t.id, st); h.selbst = false;   // sofort weg, der Server bestätigt danach
      function bleibt(m) { toast(rein(m)); h.kn.inert = false; h.e.classList.remove('weg'); satz(b, 'Steht noch im Kalender.'); aktualisieren(); }
      einreihen({ aktion: 'loeschen', id: t.id, start: st, serie: serie }, {
        ok: function (a) {   // „Den lösche ich lieber nicht“ heißt: er steht noch da
          if (a.fehler || !/\braus\b|nicht mehr/.test(a.text || '')) return bleibt(a.text || 'Löschen hat nicht geklappt. Versuch es nochmal.');
          satz(b, a.text); h.spuren.forEach(function (x) { x.weg = true; merken(x); }); raus(b); b.append(wieder(b, r, t, auftrag)); aktualisieren();
        },
        fehler: function () { bleibt('Löschen hat nicht geklappt. Versuch es nochmal.'); }
      });
    };
  }
  // Vertippt? Aus einem Satz entstanden: derselbe Auftrag ergibt denselben Termin mit derselben Erinnerung. Sonst zählt, was von ihm bekannt ist
  function wieder(b, r, t, auftrag) {
    var kn = el('div', 'knoepfe'), war = t.start, k = knopf('Wieder eintragen', function () {
      k.disabled = true; haptik(); satz(b, 'Trag ich wieder ein …', 'denkt'); function schade(x) { k.disabled = false; satz(b, x || 'Das hat gerade nicht geklappt.', 'aus'); }
      einreihen(auftrag && auftrag.text !== '' ? Object.assign({}, auftrag) : { aktion: 'termin_neu', titel: t.titel, start: t.start, ganz: !!t.ganz, dauer: Math.max(5, Math.round((new Date(t.ende || +new Date(t.start) + 18e5) - new Date(t.start)) / 6e4)), vorher: t.vorher || [] }, { wartet: function () { satz(b, 'Kommt wieder rein, sobald du online bist.', 'aus'); }, fehler: function () { schade(); }, ok: function (n) {
        if (n.typ !== 'eingetragen') return schade(n.text); var min = n.serie ? 0 : Math.round((new Date(war) - new Date(n.start)) / 6e4);
        Object.keys(r).forEach(function (x) { delete r[x]; }); Object.assign(r, n); leeren(b); eingetragen(b, r); merken(r); haptik(true); welle(b); aktualisieren();
        if (min && Math.abs(min) < 40320) b.apHeld.schiebe(min);   // vorher schon verschoben: wieder auf die verschobene Zeit
      } });
    }); kn.append(k); return kn;
  }
  function raus(b) { [].forEach.call(b.querySelectorAll('.tagesblick, .info, .knoepfe'), function (e) { e.remove(); }); }
  function klein(b, t, weg) {   // aus dem Verlauf: eine ruhige Zeile. Antippen öffnet den Termin
    var s = new Date(t.start), k = el('button', 'karte klein tippbar' + (weg ? ' weg' : new Date(t.ende || t.start) < Date.now() ? ' vorbei' : '')), was = el('span', 'k-was'); k.type = 'button'; k.disabled = !!weg;
    var tag = el('span', null, t.regel || wannTag(t)); if (!t.regel) tag.apTermin = t; was.append(el('b', null, t.titel), tag); k.append(el('span', 'k-uhr', t.ganz ? s.getDate() + '.' + (s.getMonth() + 1) + '.' : hhmm(s)), was);
    k.onclick = function () { oeffneTermin(t); }; k.apT = t; b.append(k); return k;
  }
  // Woanders verschoben, umbenannt oder gelöscht (Kalender, Tageslinie): Die Antwort im Gespräch zieht nach, sonst stünde dort die alte Zeit. neu(t) liefert den geänderten Termin, ohne neu ist er weg
  function nach(id, start, neu) {
    var selbst = false, da = false, ruhig = [].filter.call(blatt.querySelectorAll('.klein'), function (k) { return !k.classList.contains('weg') && meint(k.apT); });
    function meint(t) { return !!t && t.id === id && (!start || +new Date(t.start) === +new Date(start)); }
    [].forEach.call(blatt.querySelectorAll('.msg'), function (b) {
      var h = b.apHeld; if (!h || !h.schiebe || h.e.classList.contains('weg') || !meint(h.t)) return; if (h.selbst) { selbst = true; return; }
      info(b, 'info', '', 'warnung'); info(b, 'info', '', 'annahme'); rueck(b); if (neu) { h.setze(neu(h.t)); return; } raus(b); h.e.classList.add('weg'); h.e.disabled = true; satz(b, 'Ist gelöscht.');
    });
    if (selbst) return;   // kam aus dem Gespräch: das erzählt es schon selbst
    VERLAUF.forEach(function (v) {
      var r = v.r, t = r && !r.weg && (r.typ === 'eingetragen' ? r : r.typ === 'geaendert' ? r.termin : null), n; if (!meint(t)) return; da = true; if (!neu) { r.weg = true; return; }
      n = neu(t); t.start = n.start; t.ende = n.ende; t.titel = n.titel; if (r === t) r.wann = '';
    });
    ruhig.forEach(function (k) {
      var t = k.apT, d, was = k.querySelector('.k-was'); if (!neu) { k.classList.add('weg'); k.disabled = true; return; }
      if (meint(t)) Object.assign(t, neu(t)); d = new Date(t.start); k.querySelector('.k-uhr').textContent = t.ganz ? d.getDate() + '.' + (d.getMonth() + 1) + '.' : hhmm(d); was.firstChild.textContent = t.titel; if (!t.regel) was.lastChild.textContent = wannTag(t);
    });
    if (da) try { localStorage.setItem('ap_verlauf', JSON.stringify(VERLAUF)); } catch (e) {}
  }

  // ── Mehrere Termine ── nach Tagen, jeder mit seinem Farbpunkt wie auf der Linie darüber
  function agenda(b, r, alt) {
    var l = r.eintraege || [], box = el('div', 'karte agenda'), tage = {}, jetzt = Date.now(), dran = l.filter(function (t) { return !t.ganz && new Date(t.ende || t.start) > jetzt; })[0], MAX = alt ? 3 : 6, zahl = 0, rest = [];
    satz(b, rein(r.titel || 'Das steht an:').replace(/:$/, ''));
    if (l.length === 1 && !alt) { var h = held(b, l[0]); h.kn.remove(); beweglich(b, h, { typ: 'geaendert', termin: l[0] }); info(b, 'info', r.stand, 'annahme'); return; }
    l.forEach(function (t) { var s = new Date(t.start), k = tagSchluessel(s); (tage[k] = tage[k] || { d: s, l: [] }).l.push(t); });
    var keys = Object.keys(tage), einTag = keys.length === 1, linie = !alt && window.apGlas && apGlas.tagesbild(tagAnfang(tage[keys[0]].d), tage[keys[0]].l, 'a-linie'); if (einTag && linie) box.append(linie);
    keys.forEach(function (k) {
      var g = tage[k], kopf = !einTag || tagAb(g.d) !== 0 && !alt ? el('div', 'a-tag', tagLang(g.d)) : null, da = 0;
      g.l.forEach(function (t) {
        var z = el('button', 'termin' + (t === dran && !alt ? ' dran' : '')), s = new Date(t.start), ms = s - jetzt, kf = katFarbe(t); z.type = 'button'; if (kf) z.style.setProperty('--kat', kf);
        z.append(el('span', 'wann', t.ganz ? 'Ganzer Tag' : hhmm(s)), el('span', 'was', t.titel)); if (t === dran && !alt && ms > 0 && ms < 12 * 36e5) z.append(el('span', 'bis', 'in ' + spanne(ms))); else if (t === dran && ms <= 0) z.append(el('span', 'bis', 'läuft'));
        z.onclick = function () { oeffneTermin(t); }; if (++zahl > MAX) { z.hidden = true; rest.push(z); } else da++;
        if (kopf) { box.append(kopf); if (!da) { kopf.hidden = true; rest.push(kopf); } kopf = null; } box.append(z);
      });
    });
    mehr(box, rest, zahl - Math.min(zahl, MAX), r.mehr); b.append(box);
  }
  function mehr(box, rest, n, fern) {
    if (n) { var k = el('button', 'a-mehr', n === 1 ? 'Noch einer' : n + ' weitere'); k.type = 'button'; k.onclick = function () { k.remove(); rest.forEach(function (e, i) { e.hidden = false; apBew.spiel(e, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], 180 + Math.min(i, 8) * 40); }); var x = rest.filter(function (e) { return e.tabIndex >= 0; })[0]; if (x) x.focus({ preventScroll: true }); }; box.append(k); }
    if (fern) { var w = el('button', 'a-mehr', fern + (fern === 1 ? ' weiterer' : ' weitere') + ' im Kalender'); w.type = 'button'; w.onclick = function () { zeigeAnsicht('kal'); }; box.append(w); }
  }

  // ── Listen ── dieselben Zeilen wie auf der Liste, sie lassen sich hier schon abhaken
  function liste(b, r, alt) {
    var l = r.eintraege || [], war = LISTEN[r.name], voll = alt === 'voll', neu = !alt && war ? l.filter(function (x) { return !x.erledigt && !war.some(function (y) { return y.id === x.id; }); }) : [], offen = l.filter(function (x) { return !x.erledigt; }), mit = mitBildern(r.name, l), hinzu = neu.length > 0 && neu.length <= 12 && neu.length <= offen.length;
    satz(b, rein(r.titel).replace(/:$/, '')); var zeigen = hinzu ? neu : offen; if (hinzu) r.neu = neu.map(function (x) { return x.text; });   // damit „Erinnere mich daran“ weiß, woran
    if (alt && !voll) { if (offen.length) { var k = el('button', 'karte klein tippbar liste'); k.type = 'button'; k.append(stapel(offen.slice(0, 3), mit, r.name), el('span', 'k-was', r.listenTitel || 'Liste')); k.onclick = function () { zeigeAnsicht(r.name); }; b.append(k); } return; }
    if (!zeigen.length) return;
    var box = el('div', 'karte liste-glas' + (mit ? ' bildliste' : '')), zeilen = []; box.setAttribute('role', 'list');
    zeigen.slice(0, 6).forEach(function (x) { var z = baueZeile(r.name, x, mit); zeilen.push(z); box.append(z); });
    var uebrig = offen.length - Math.min(6, zeigen.length), fuss = el('button', 'l-fuss'); fuss.type = 'button'; fuss.onclick = function () { zeigeAnsicht(r.name); };
    if (uebrig > 0) fuss.append(stapel(offen.filter(function (x) { return zeigen.slice(0, 6).indexOf(x) < 0; }).slice(0, 3), mit, r.name), el('span', null, (hinzu ? 'Dazu ' : 'Noch ') + uebrig + (uebrig === 1 ? ' weitere Sache' : ' weitere'))); else fuss.append(el('span', null, r.listenTitel || 'Liste'));
    fuss.append(el('b', null, 'Öffnen')); var fz = el('div'); fz.setAttribute('role', 'listitem'); fz.append(fuss); box.append(fz); b.append(box);
    if (hinzu) { var kn = el('div', 'knoepfe'), frage = frageZu(b).replace(/[.!\s]+$/, ''); if (r.name === 'todo') kn.append(knopf('Erinnere mich daran', function () { senden('Erinnere mich daran'); }));   // die Uhrzeit ist ein Angebot, keine Pflichtfrage
      function runter() { neu.forEach(function (x, i) { listeAktion({ aktion: 'liste_weg', name: r.name, id: zeilen[i] ? zeilen[i].apNr : x.id, still: true }); }); box.remove(); kn.remove(); satz(b, neu.length === 1 ? 'Ist wieder runter von der Liste.' : 'Sind wieder runter von der Liste.'); r.weg = true; r.titel = 'Wieder von der Liste genommen.'; r.eintraege = []; merken(r); }   // still: Zurück geht es gleich hier, da braucht es nicht noch eine Meldung
      if (r.name === 'einkauf' && neu.length < 3 && /\s(?:(?:ab|mit)?hol(?:en|e)?|besorgen?|mitbringen|bestellen?|einlösen)$/i.test(frage) && !/liste|zettel/i.test(frage)) kn.append(knopf('Lieber als To\u2011do', function () { runter(); senden(frage.charAt(0).toUpperCase() + frage.slice(1) + ' auf die To-do-Liste'); }));   // „Tabletten holen“ kann beides sein
      kn.append(knopf('Doch nicht', function () { haptik(); runter(); var zu = el('div', 'knoepfe'); zu.append(knopf('Doch wieder drauf', function () { haptik(); neu.forEach(function (x) { listeAktion({ aktion: 'liste_neu', name: r.name, text: x.text }); }); zu.remove(); satz(b, neu.length === 1 ? 'Steht wieder drauf.' : 'Stehen wieder drauf.'); r.titel = 'Steht auf der Liste.'; merken(r); })); b.append(zu); }, 'leise')); b.append(kn); }
  }
  function stapel(l, mit, name) { var s = el('span', 'k-stapel'); if (!mit) { s.append(ico(name === 'todo' ? 'todo' : 'listen')); return s; } l.forEach(function (x) { var f = el('span', 'fassung klein'); f.append(apSymbole.bild(x.text)); s.append(f); }); return s; }

  // ── Der Tag am Morgen ──
  var PLAN = { kal: 'kal', todo: 'todo', schule: 'regal' };
  function tagesplan(b, r, alt) {
    var l = r.zeilen || []; satz(b, rein(r.text).replace(/:$/, '')); if (alt) { b.append(el('p', 'neben', l.map(function (x) { return x.b; }).join(', '))); return; }
    var box = el('div', 'karte tagesplan');
    l.forEach(function (x) {
      var z = el(x.z ? 'button' : 'div', 'planzeile'), t = el('span', 'k-was'), f = el('span', 'fassung klein'); if (x.z) { z.type = 'button'; z.onclick = function () { if (x.z === 'schule') { if (window.apSchule) apSchule('ha'); } else zeigeAnsicht(x.z); }; }
      f.append(PLAN[x.z] ? ico(PLAN[x.z]) : /°/.test(x.b) ? apSymbole.wetter(x.i) : ico('ziel')); f.setAttribute('aria-hidden', 'true'); t.append(el('strong', null, x.b), el('small', null, rein(x.t))); z.append(f, t); box.append(z);
    }); b.append(box);
  }

  // ── Text, Rückfragen, Beispiele ──
  function kurzform(l) {   // „Sag Zahnarzt heute um 15:00 ab“ und „Sag Zahnarzt am 5.1. um 9:00 ab“ unterscheiden sich nur in der Mitte
    var w = l.map(function (t) { return t.split(' '); }), v = 0, h = 0, min = Math.min.apply(null, w.map(function (x) { return x.length; })); if (l.length < 2) return l.slice();
    function alle(f) { return w.every(function (x) { return f(x) === f(w[0]); }); }
    while (v < min - 1 && alle(function (x) { return x[v]; })) v++; while (h < min - v - 1 && alle(function (x) { return x[x.length - 1 - h]; })) h++;
    return w.map(function (x) { var m = x.slice(v, x.length - h); if (/^\d+$/.test(m[m.length - 1]) && x[x.length - h] === 'Uhr') m.push('Uhr'); var s = m.join(' '); return s.charAt(0).toUpperCase() + s.slice(1); });
  }
  function fuelle(t) { feld.value = t; feld.dispatchEvent(new Event('input', { bubbles: true })); feld.focus(); try { feld.setSelectionRange(t.length, t.length); } catch (e) {} }
  function frage(b, r) {
    var l = (r.vorschlaege || []).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).slice(0, 4), t = rein(r.text), kurz; if (l.length || r.ergaenzen) t = t.replace(/\s*(Schreib\s+)?zum Beispiel:?\s*„[^“]*“\s*$/i, '');   // das Beispiel ist für Siri, hier stehen Knöpfe
    satz(b, t); if (!l.length && !r.ergaenzen) return beispiele(b, t);
    var box = el('div', 'karte auswahl knoepfe vorschlaege'), was = /^Gern! Wann denn/.test(t) && (l[l.length - 1].match(/^\S+ \S+ Uhr (.+)$/) || [])[1];
    if (was) {   // vielleicht ist es gar kein Termin: Was AP nicht als einen erkennt, darf auch auf eine Liste
      l = l.filter(function (v) { return !/ auf die To-do-Liste$/.test(v); }); kurz = kurzform(l); if (!katFarbe({ titel: was })) [' auf die To-do-Liste', / /.test(was) && /[a-zäöüß]en$/.test(was) || was.split(' ').length > 3 ? '' : ' auf die Einkaufsliste'].filter(Boolean).forEach(function (x) { l.push(was + x); kurz.push('A' + x.slice(2)); });
    } else kurz = r.einzeln ? l : kurzform(l);
    l.forEach(function (v, i) { var k = el('button', 'wahl pille'); k.type = 'button'; k.append(el('span', null, kurz[i]), ico('rechts')); if (kurz[i] !== v) k.setAttribute('aria-label', v); k.onclick = function () { if (r.einzeln && box.children.length > 1) k.remove(); else box.remove(); senden(v); }; box.append(k); });
    if (r.ergaenzen) { var e = el('button', 'wahl pille'); e.type = 'button'; e.append(el('span', null, r.ergaenzen.trim() + ' …'), ico('stift')); e.onclick = function () { fuelle(r.ergaenzen); }; box.append(e); }
    b.append(box);
  }
  function beispiele(b, t) {   // Beispiele im Text lassen sich antippen. Sie stehen dann im Feld, abgeschickt wird nichts von selbst
    var i = t.search(/(zum Beispiel|z\. ?B\.)/i), l = i < 0 ? [] : t.slice(i).match(/„[^“]{4,60}“/g) || []; if (!l.length) return;
    satz(b, t.slice(0, i).replace(/\s*(Frag|Schreib|Trag ihn|Sag)?\s*$/i, '').replace(/[,:]$/, '') || t); var box = el('div', 'karte auswahl knoepfe');
    l.slice(0, 3).forEach(function (x) { var k = el('button', 'wahl pille'); k.type = 'button'; k.append(el('span', null, x), ico('stift')); k.onclick = function () { fuelle(x.slice(1, -1)); }; box.append(k); }); b.append(box);
  }

  // alt: true = aus dem Verlauf, ruhige Zeile. 'voll' = eben erst gewesen oder noch gültig, dann steht es da wie vorher, nur ohne „Doch nicht“
  function zeige(b, r, alt) {
    if (alt === 'voll') return nochmal(b, r);
    if (r.typ === 'eingetragen') { if (!alt) return eingetragen(b, r); leeren(b); var g = regel(r); return klein(b, { id: r.id, start: r.start, ende: r.ende, titel: r.titel, vonAP: true, serie: !!r.serie, ganz: !!r.ganz, vorher: [], regel: r.serie ? g.was + (g.ab ? ', ' + g.ab : '') : '' }, r.weg); }
    leeren(b);
    if (r.typ === 'geaendert') { if (alt) return klein(b, r.termin, r.weg); geaendert(b, r); }
    else if (r.typ === 'liste') agenda(b, r, alt);
    else if (r.typ === 'liste2') { liste(b, r, alt); if (!alt && Array.isArray(r.eintraege) && !r.weg && !SCHLANGE.some(function (d) { return d.name === r.name; })) listeVomServer(r.name, r.eintraege); }
    else if (r.typ === 'tagesplan') tagesplan(b, r, alt);
    else if (r.typ === 'plan' || r.typ === 'jetzt') { if (window.apPlan) apPlan[r.typ === 'plan' ? 'karte' : 'jetzt'](b, r, alt); else nachher(b, r, alt, r.text); }   // planen.js
    else if (r.typ === 'gemerkt') { if (window.apGedaechtnis) apGedaechtnis.karte(b, r, alt); else nachher(b, r, alt, r.text || 'Gemerkt.'); }   // gedaechtnis.js
    else if (r.typ === 'vorschlag') { if (window.apMit) apMit.antwort(b, r, alt); else nachher(b, r, alt, r.text); }   // mitdenken.js
    else if (r.typ === 'blick') { if (window.apBegleiter) apBegleiter.karte(b, r, alt); else nachher(b, r, alt, r.v && r.v.text || 'Einen Moment …'); }   // begleiter.js
    else if (r.typ === 'bescheid') { if (window.apBescheid) apBescheid.karte(b, r, alt); else nachher(b, r, alt, r.text); }   // bescheid.js
    else if (r.typ === 'woche') { if (window.apWoche) apWoche.karte(b, r, alt); else nachher(b, r, alt, r.v && r.v.text || 'Einen Moment …'); }   // woche.js
    else if (/^(kopf|sortiert|vergessen)$/.test(r.typ)) { if (window.apKopf) apKopf.karte(b, r, alt); else nachher(b, r, alt, r.text || 'Einen Moment …'); }   // kopf.js
    else if (r.typ === 'hilfe') { satz(b, r.text); if (!alt) b.append(starts(true)); }
    else if (r.abgesagt) { satz(b, /doppelt da/.test(r.text || '') ? 'Stand doppelt da. Einer ist gelöscht, einer ist noch drin.' : r.abgesagt.titel.length < 24 ? r.abgesagt.titel + ' ist gelöscht.' : 'Ist gelöscht.'); if (!r.zurueck) { klein(b, r.abgesagt, true); if (!alt) { b.append(wieder(b, r, r.abgesagt)); if (window.apBescheid) apBescheid.angebot(b, 'abgesagt', r.abgesagt); } } }
    else if (alt) satz(b, r.text); else { frage(b, r); if (r.frist && window.apMit) apMit.fristDazu(b, r); }
  }
  function geaendert(b, r) {   // Die Uhr rollt vom alten auf den neuen Stand. Das zeigt, was sich geändert hat
    var neu = r.termin, war = r.war && +new Date(r.war) !== +new Date(neu.start) ? new Date(r.war) : null, d = war ? new Date(neu.start) - war : 0, h = held(b, war ? Object.assign({}, neu, { start: r.war, ende: new Date(new Date(neu.ende || neu.start) - d).toISOString() }) : neu);
    h.kn.remove(); beweglich(b, h, r); if (!war) return satz(b, r.text); satz(b, 'Verschiebe ich …', 'denkt'); h.uebernimm(neu, war);
  }
  function nochmal(b, r) {
    if (r.weg) return zeige(b, r, true); leeren(b);
    if (r.typ === 'geaendert') { satz(b, r.war ? 'Verschoben.' : r.text || 'Geändert.'); held(b, r.termin).kn.remove(); return; }
    if (r.typ === 'eingetragen') { var t = { id: r.id, start: r.start, ende: r.ende, titel: r.titel, vonAP: true, serie: !!r.serie, ganz: !!r.ganz, vorher: [] }; satz(b, r.serie ? 'Steht, ab jetzt regelmäßig.' : 'Steht im Kalender.'); held(b, t, r).kn.remove(); info(b, 'uhr', window.apGedaechtnis && !r.serie ? apGedaechtnis.wegText(r) : '', 'losgehen'); info(b, 'glocke', erinnerung(r.hinweis), 'wecker'); return; }
    if (r.typ === 'liste2') {   // die Liste kann sich seitdem geändert haben, deshalb zählt ihr Stand von jetzt
      var l = LISTEN[r.name], d = l && Array.isArray(r.eintraege) ? r.eintraege.map(function (x) { return l.filter(function (y) { return y.id === x.id; })[0]; }).filter(Boolean) : r.eintraege; return liste(b, { typ: r.typ, name: r.name, titel: r.titel, listenTitel: r.listenTitel, eintraege: d }, 'voll');
    }
    if (r.typ === 'plan' || r.typ === 'jetzt') { if (window.apPlan) apPlan[r.typ === 'plan' ? 'karte' : 'jetzt'](b, r, 'voll'); else { satz(b, r.text); b.apSpaeter = function () { b.apSpaeter = null; nochmal(b, r); }; } return; }
    zeige(b, r);
  }
  function vorlaeufig(b, t) { if (ERINNERN.test(frageZu(b))) t = Object.assign({}, t, { vorher: [0] }); leeren(b); held(b, t).e.classList.add('vorlaeufig'); satz(b, 'Trag ich ein …', 'denkt'); }
  function denkt(b) {   // kein Schauspiel: Der Punkt wartet nur so lange, wie AP wirklich wartet
    leeren(b); var t = el('span', 'tippt'), s = el('span'); t.append(licht('denkt'), s); s.appendChild(el('span', 'unsichtbar', 'AP antwortet')); b.append(t);
    setTimeout(function () { if (b.contains(t) && !offline) apBew.text(s, 'Einen Moment noch …'); }, 3500);
  }
  function lage(b, art, text) {   // wartet auf Netz oder auf Google
    var fragt = /\?\s*$|^(was|wann|wie|wo|wer|zeig|hab|bin)/i.test(text || ''), t = art === 'netz' ? 'Kein Netz. Ich ' + (fragt ? 'antworte' : 'trage das ein') + ', sobald du wieder online bist.' : 'Google hakt gerade kurz. Ich versuche es gleich nochmal.';
    if (b.apHeld) { satz(b, art === 'netz' ? 'Wartet auf Netz.' : 'Gleich nochmal …', 'aus'); info(b, 'info', t, 'speichert'); } else { leeren(b); satz(b, t, 'aus'); }
  }
  function schief(b, text, nochmal) { leeren(b); satz(b, text, 'aus'); var kn = el('div', 'knoepfe'); kn.append(knopf('Nochmal senden', function () { if (feld.value === nochmal) { feld.value = ''; feld.dispatchEvent(new Event('input', { bubbles: true })); } senden(nochmal); })); b.append(kn); }

  // ── Wechsel ── Frage und Antwort gehören zusammen. Der letzte füllt den Schirm, jede neue Frage beginnt oben auf leerer Bühne
  var seite = document.getElementById('chatScroll'), blatt = document.getElementById('chat'), haftet = true;
  function wechsel(wer, zeit, mit) {   // mit: weitere Antwort auf denselben Satz
    var w = blatt.lastElementChild, tag = tagSchluessel(zeit), war = wechsel.war, z = zeit.getTime(); if (w && !w.classList.contains('wechsel')) w = null;
    if (wer === 'ap' && w && !w.classList.contains('empfang') && (mit || !w.querySelector('.zeile.ap'))) { if (mit) w.classList.add('mehrere'); return w; }
    w = el('div', 'wechsel'); if (!war || war.tag !== tag || z - war.z > 9e5) { var tr = el('div', 'tagtrenner'); tr.append(el('span', null, tagName(zeit) + ', ' + hhmm(zeit))); w.append(tr); }
    wechsel.war = { tag: tag, z: z }; w.apZeit = z; blatt.appendChild(w); return w;
  }
  function rollt() { return BREIT.matches ? blatt : seite; }   // am PC rollt das Gespräch für sich, links bleibt der Tag stehen
  function sicht() {   // beides steht am Gespräch, nicht an der ganzen Seite, sonst rechnet der Browser dort jedes Element neu
    if (!blatt.offsetParent) return; var hoch = BREIT.matches ? seite.clientHeight : 0; if (hoch) blatt.style.setProperty('--hoch', hoch + 'px'); var h = rollt().clientHeight; if (h) blatt.style.setProperty('--sicht', h + 'px');
  }
  function ort(e, r) { var y = 0; for (; e && e !== r && r.contains(e); e = e.offsetParent) y += e.offsetTop; return e === r ? y : y - r.offsetTop; }   // ohne getBoundingClientRect, damit laufende Bewegungen nicht mitzählen
  // Rollstand, bei dem der letzte Wechsel oben beginnt. Ist es dafür zu eng (Tastatur offen, kleines Handy), geht die Antwort vor:
  // Dein Satz rutscht so weit hinaus, bis Uhrzeit und Titel ganz zu sehen sind, höchstens bis die Antwort oben beginnt
  function platz() {
    var r = rollt(), w = blatt.lastElementChild; if (!w || !w.offsetParent || !r.clientHeight) return null;
    var c = getComputedStyle(r), y = ort(w, r), a = w.querySelector('.zeile.ap'), h = a && !w.classList.contains('mehrere') && a.querySelector('.held'), frei = r.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom), eng;
    if (a) {
      var ganz = w.lastElementChild.offsetTop + w.lastElementChild.offsetHeight - w.firstElementChild.offsetTop, ab = ort(a, r) - y, weg = 0;
      if (!w.classList.contains('mehrere') && ganz > frei && ganz - frei <= ab + 14) weg = ganz - frei;   // dann sind auch die Knöpfe unter der Antwort im Bild
      else if (h || document.documentElement.hasAttribute('data-tastatur')) { eng = h ? ort(h, r) - y + h.offsetHeight : ganz; weg = Math.max(0, Math.min(ab, eng - frei)); }
      y += weg > 14 ? Math.max(weg, ab) : weg;   // lieber ganz hinaus als halb unter dem Kopf, soweit darunter Platz ist
    }
    return Math.max(0, Math.min(r.scrollHeight - r.clientHeight, y - parseFloat(c.paddingTop)));
  }
  // Der Inhalt sitzt sofort richtig, sichtbar rückt er von seiner alten Stelle nach. So bleibt es flüssig, und der Finger kann jederzeit übernehmen
  var ZUG = { dauer: .4, daempf: .92 }, gang = new apBew.Wert([], 0, .4), hub = new apBew.Wert([], 0, .4);
  function hebeY(y) { return { translate: Math.abs(y) < .05 ? '' : '0 ' + y.toFixed(2) + 'px' }; }
  function ruecken(vor, war) {   // gibt zurück, um wie viel der letzte Wechsel jetzt noch versetzt ist
    var r = rollt(), j = war || gang.jetzt(), weit = r.clientHeight * 1.5, d = r.scrollTop - vor + j.x; if (!war) gang.setze(0); if (apBew.ruhig() || Math.abs(d) < 1) return 0; d = Math.max(-weit, Math.min(weit, d));
    gang.teile = [].slice.call(blatt.children, Math.abs(d) > r.clientHeight ? -3 : -2).filter(function (e) { return !e.hidden; }).map(function (e) { return [e, apBew.schiebY]; }); gang.zu(0, { von: d, tempo: j.v, art: ZUG, gerade: true }); return d;
  }
  var hand = false;   // hat seit dem letzten eigenen Rollen jemand selbst gescrollt? Wird die Antwort beim Laden kurz kürzer, rückt der Browser den Rollstand auch von allein
  function buehne(sanft) { sicht(); var z = platz(), r = rollt(), vor = r.scrollTop; if (z === null) return; haftet = true; hand = false; if (!sanft) gang.setze(0); if (Math.abs(z - vor) < 1) return; r.scrollTop = z; if (sanft) ruecken(vor); }
  // Der Finger hat Vorrang: aus dem Rest der Bewegung wird echter Rollstand. Ist unten schon Schluss, bekommt der Rollbereich dort Platz dazu (.luft::before), bis du loslässt.
  // Sonst rutscht der Knopf unter dem Finger weg, und der Tipp geht verloren. Gemessen statt gerechnet: Bei schneller Bewegung zeichnet der Browser die Feder nur als Näherung
  var luft = null;
  function anhalten(e) {
    if (!gang.a || !gang.teile.length) return; var r = rollt(), l = gang.teile[gang.teile.length - 1][0], y = l.getBoundingClientRect().top, n, ab; gang.setze(0);
    for (n = 0; n < 3; n++) { ab = l.getBoundingClientRect().top - y; if (Math.abs(ab) < 1) return; if (n < 2) r.scrollTop += ab; }
    if (e.type !== 'pointerdown' || ab < 0) return; luft = { r: r, voll: Math.ceil(r.scrollTop + ab + r.clientHeight) + 1, ab: ab }; r.classList.add('luft'); r.style.setProperty('--luft', luft.voll + 'px'); r.scrollTop += ab;
  }
  ['pointerup', 'pointercancel'].forEach(function (a) { window.addEventListener(a, function () { if (!luft) return; var x = luft, t = performance.now(); luft = null; requestAnimationFrame(function zu() {
    if (luft) return; var n = apBew.ruhig() ? 1 : Math.min(1, (performance.now() - t) / 220); if (n === 1) { x.r.classList.remove('luft'); x.r.style.removeProperty('--luft'); return; } x.r.style.setProperty('--luft', x.voll - x.ab * (1 - Math.pow(1 - n, 3)) + 'px'); requestAnimationFrame(zu);
  }); }, { passive: true }); });
  // Kommt oben im Gespräch noch etwas dazu, während du unten schon weiter bist, bleibt dein Bild stehen
  function still(b, tun) {
    var r = rollt(), l = blatt.lastElementChild, w = b.closest('.wechsel'); if (!w || w === l || !l.offsetParent) return tun();
    var steht = haftet && (gang.a || Math.abs(platz() - r.scrollTop) < 2); if (!steht && b.getBoundingClientRect().bottom > r.getBoundingClientRect().top) return tun();   // hältst du mitten im Gleiten fest, siehst du die alte Antwort noch. Dann bleibt sie stehen
    var vor = ort(l, r), s = r.scrollTop; tun(); r.scrollTop = s + ort(l, r) - vor;
  }
  [seite, blatt].forEach(function (r) {
    ['pointerdown', 'wheel', 'touchstart'].forEach(function (a) { r.addEventListener(a, anhalten, { passive: true }); });
    ['pointerdown', 'wheel', 'touchmove', 'keydown'].forEach(function (a) { r.addEventListener(a, function (e) { if (a !== 'pointerdown' || e.pointerType === 'mouse') hand = true; }, { passive: true }); });
    r.addEventListener('scroll', function () { if (r !== rollt() || !blatt.offsetParent || window.gestartet !== 2 || haftet && !hand) return; var z = platz(); haftet = z !== null && r.scrollTop > z - 40; if (haftet) $('neuUnten').hidden = true; }, { passive: true });
  });
  var tastatur = false;
  if (window.ResizeObserver) new ResizeObserver(function () {   // schrumpft das Feld beim Absenden, gleitet es einfach weiter. Geht die Tastatur auf oder zu, rückt das Gespräch weich nach
    var t = document.documentElement.hasAttribute('data-tastatur'), neu = t !== tastatur; tastatur = t; sicht(); if (haftet && window.gestartet === 2) buehne(neu || !!gang.a);
  }).observe(seite);
  function unterwegs() { return !haftet; }

  // ── Begrüßung ── die leere Bühne. Jeder Vorschlag ist etwas, das AP wirklich kann
  function vorschlaege(alle) {   // [Zeichen, Text, Rest, was ins Feld kommt (null: gleich absenden), Satz]
    var h = new Date().getHours(), offen = (LISTEN.todo || []).some(function (x) { return !x.erledigt; }), kopf = ['stift', 'Alles auf einmal loswerden', '', null, 'Kopf leeren'], da = [['uhr', 'Morgen um 16 Uhr ', '…'], ['einkauf', '', '… auf die Einkaufsliste', ' auf die Einkaufsliste']], wecker = ['glocke', 'In 20 Minuten ', '…'];
    if (alle) return [kopf].concat(da, [wecker, ['kal', 'Plane meinen Tag', '', null], ['suche', 'Hab ich was vergessen?', '', null]]);
    return [kopf].concat(da, [!offen ? ['kal', 'Was steht heute noch an?', '', null] : h >= 19 || h < 4 ? ['suche', 'Hab ich was vergessen?', '', null] : h < 11 ? ['kal', 'Plane meinen Tag', '', null] : ['uhr', 'Was schaffe ich jetzt noch?', '', null]]);
  }
  function starts(alle) {   // steht auf der leeren Bühne und als Antwort auf „Was kannst du?“
    var box = el('div', 'karte auswahl');
    vorschlaege(alle).forEach(function (x) {
      var k = el('button', 'wahl'), f = el('span', 'fassung klein'), t = el('span'); k.type = 'button'; f.append(ico(x[0])); f.setAttribute('aria-hidden', 'true'); if (x[1]) t.append(document.createTextNode(x[1])); if (x[2]) { var i = x[2].indexOf('…'), r = x[2].slice(i + 1); t.append(el('i', null, '…')); if (r) t.append(document.createTextNode(r)); }
      k.append(f, t, ico(x[3] === null ? 'rechts' : 'stift')); box.append(k);
      k.onclick = function () { haptik(); if (x[3] === null) { senden(x[4] || x[1]); return; } fuelle(x[3] || x[1]); if (x[3]) try { feld.setSelectionRange(0, 0); } catch (e) {} };
    });
    return box;
  }
  function empfang() {
    var w = blatt.querySelector('.empfang') || el('div', 'wechsel empfang'), h = new Date().getHours(), name = apName().trim(), p = el('p', 'satz'), box = starts(), alt = blatt.querySelector('.wechsel:not(.empfang)');
    var wort = !alt ? 'Schön, dass du da bist' : h >= 5 && h < 11 ? 'Guten Morgen' : h >= 18 && h < 23 ? 'Guten Abend' : 'Hallo'; w.textContent = '';
    p.append(licht(), el('span', null, wort + (name ? ', ' + name : '') + '.')); w.append(p, el('h2', 'g-frage', 'Woran soll ich denken?'));
    w.append(box); if (alt) { var z = el('button', 'zuvor'); z.type = 'button'; z.append(ico('uhr'), el('span', null, 'Früheres Gespräch')); z.onclick = function () { var r = rollt(), v = w.previousElementSibling; if (v) r.scrollTo({ top: Math.max(0, r.scrollTop + v.getBoundingClientRect().top - r.getBoundingClientRect().top - parseFloat(getComputedStyle(r).paddingTop)), behavior: apBew.ruhig() ? 'auto' : 'smooth' }); }; w.append(z); }
    w.apZeit = Date.now(); if (blatt.lastElementChild !== w) blatt.appendChild(w); wechsel.war = null; return w;
  }
  function auf() { var w = blatt.lastElementChild; if (w && window.gestartet === 2 && !feld.value && Date.now() - (w.apZeit || 0) > 18e5 && !blatt.querySelector('.tippt, .vorlaeufig')) { empfang(); return true; } return false; }   // nach einer halben Stunde ist die letzte Antwort von gestern

  // ── Absenden ── Dein Satz hebt sich aus dem Feld, das Licht eilt voraus, und die erkannte Uhrzeit wächst zur großen
  var hebt = null;
  function heben() {
    var v = $('vorschau'), an = v && v.classList.contains('an'), u = an && v.querySelector('.vu'), t = an && v.querySelector('.vt b'), k = document.querySelector('#f .rund:not(.leise)');
    function r(e) { var q = e && e.getBoundingClientRect(); return q && q.width ? q : null; }
    var q = r(feld), c = getComputedStyle(feld); hebt = { z: performance.now(), feld: q && { left: q.left + parseFloat(c.paddingLeft), top: q.top + parseFloat(c.paddingTop) }, licht: r(an && v.querySelector('.lichtpunkt')) || r(k), uhr: r(u), titel: r(t) };
  }
  function fliege(e, von, n, o) {   // von einer Stelle auf dem Schirm an den eigenen Platz n
    if (!von || !n || !n.width) return; var g = o.gross || 1, dx = von.left - n.left, dy = von.top - n.top;
    new apBew.Wert([[e, function (q) {   // Der Weg steht in translate. In transform würde ihn das Pulsieren des Lichts (scale) mitvergrößern, und seine Bahn eiert
      var da = Math.abs(q) < .001, s = { translate: da ? '' : (dx * q).toFixed(2) + 'px ' + (dy * q).toFixed(2) + 'px' }; if (g !== 1) { s.transformOrigin = da ? '' : '0 0'; s.transform = da ? '' : 'scale(' + (1 + (g - 1) * q).toFixed(4) + ')'; } return s;
    }]], 1, .002).zu(0, { art: o.art, gerade: true });
  }
  function steig(e, warte, y) { apBew.spiel(e, [{ opacity: 0, transform: 'translateY(' + (y || 14) + 'px)' }, { opacity: 1, transform: 'none' }], 300 + warte, 'cubic-bezier(.2,.8,.2,1)'); }
  function auftritt(ich, b) {   // Frage und Antwort kommen als ein Stück aus dem Feld: Dein Satz führt, die Antwort hängt an ihm. So kreuzt sich nichts
    var h = hebt, r = rollt(), w = b.closest('.wechsel'), l = b.querySelector('.lichtpunkt'), e = b.apHeld && b.apHeld.e, u = e && e.querySelector('.h-uhr'), t = e && e.querySelector('.h-titel'), war = gang.jetzt(), vor, z, y = 0; hebt = null; if (h && performance.now() - h.z > 250) h = null;
    gang.setze(0); hub.setze(0); vor = r.scrollTop; sicht(); z = platz(); haftet = true; hand = false; if (z === null) return; r.scrollTop = z; if (apBew.ruhig()) return;
    var c = getComputedStyle(ich), rand = [parseFloat(c.paddingLeft), parseFloat(c.paddingTop)], orte = [ich, l, u, t].map(function (x) { return x && x.getBoundingClientRect(); });   // erst alles messen, dann alles bewegen: ein Layout statt fünf
    y = ruecken(vor, war); if (h && h.feld) { var hoch = h.feld.top - rand[1] - orte[0].top - y; if (hoch > 1) { hub.teile = [[w, hebeY]]; hub.zu(0, { von: hoch, art: ZUG, gerade: true }); y += hoch; } }
    orte = orte.map(function (o) { return o && { left: o.left, top: o.top + y, width: o.width, height: o.height }; });   // da steht jetzt alles, denn der ganze Wechsel ist um y versetzt
    if (h && h.feld) fliege(ich, { left: h.feld.left - rand[0], top: orte[0].top }, orte[0], { art: ZUG }); else steig(ich, 0);
    if (l && h && h.licht) fliege(l, { left: h.licht.left + h.licht.width / 2 - 5, top: h.licht.top + h.licht.height / 2 - 5 }, orte[1], { art: ZUG });
    if (!e) return; b.apBis = performance.now() + 340;   // was du vor dem Absenden schon gelesen hast, wächst an seinen Platz, der Rest kommt danach
    if (h && h.uhr) { fliege(u, h.uhr, orte[2], { gross: h.uhr.height / orte[2].height * 1.1, art: ZUG }); ich.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 140, fill: 'backwards' }); } else steig(u, 40, 26);
    if (h && h.titel) fliege(t, h.titel, orte[3], { gross: h.titel.height / orte[3].height, art: { dauer: .3, daempf: .95 } }); else steig(t, 70);
    spaeter(b.querySelector('.satz > span'), 170); spaeter(e.querySelector('.h-tag'), 260); spaeter(b.querySelector('.tagesblick'), 280);
  }
  // „Doch lieber um 17 Uhr“, „Sag ihn ab“: Steht der Termin noch groß da, ändert er sich genau dort. Sonst kommt er noch einmal auf die Bühne
  function dazu(w, text) {
    var alle = w.querySelectorAll('.zeile.ich'), z = el('div', 'zeile ich'), m = el('div', 'msg', text), unten = w.querySelector('.zeile.ap'), vor = unten.offsetTop; hebt = null; z.append(m); if (alle.length > 1) alle[alle.length - 1].remove(); w.insertBefore(z, unten); buehne(true);
    if (apBew.ruhig()) return m; var weg = vor - unten.offsetTop; if (Math.abs(weg) > 1) new apBew.Wert([[unten, hebeY]], 0, .4).zu(0, { von: weg, art: ZUG, gerade: true });
    apBew.spiel(m, [{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'none' }], 260, 'cubic-bezier(.2,.8,.2,1)'); return m;   // er schiebt den Termin auf, statt quer hindurchzufliegen
  }
  function steht(id) { var w = blatt.lastElementChild, b = w && w.querySelector('.ap .msg'), h = b && b.apHeld; return h && h.schiebe && h.t.id === id && !h.kn.inert && !h.e.classList.contains('weg') && !unterwegs() ? b : null; }   // groß auf der Bühne und noch zu ändern
  function aendern(v, text) {
    var b = steht(v.termin.id), hier = !!b, h = b && b.apHeld, r = v.nur ? { typ: 'text', text: v.nur, frage: true } : { typ: 'geaendert', text: '', war: v.um ? v.termin.start : undefined, termin: Object.assign({}, hier ? h.t : v.termin) }, ich;
    if (hier) dazu(b.closest('.wechsel'), text); else { ich = sag(text, 'ich'); b = zeile('ap'); leeren(b); h = held(b, Object.assign({}, v.termin)); h.kn.remove(); beweglich(b, h, r); satz(b, v.um ? 'Verschiebe ich …' : 'Nehme ich raus …', 'denkt'); if (hebt) hebt.uhr = hebt.titel = null; auftritt(ich, b); }
    if (!v.nur && h.spuren.indexOf(r) < 0) h.spuren.push(r); merke({ wer: 'ich', text: text, zeit: Date.now() }); merke({ wer: 'ap', r: r, zeit: Date.now() }); if (v.nur) { rueck(b); satz(b, v.nur); } else if (v.um) h.schiebe(v.um); else h.absage(v.serie);
  }
  function entfalten(b) {   // eine Antwort, auf die AP wirklich gewartet hat: Der Satz steht sofort, das Ergebnis klappt unter dem Licht auf
    if (apBew.ruhig() || !b.offsetParent) return; [].slice.call(b.children).slice(0, 6).forEach(function (e, i) { if (!e.classList.contains('satz')) steig(e, i * 40, 18); else steig(e.children[1], 0, 5); });
    [].slice.call(b.querySelectorAll('.liste-glas > *, .agenda > .termin, .auswahl > *, .planzeile'), 0, 8).forEach(function (e, i) { steig(e, 60 + i * 36, 12); });
  }
  setInterval(function () { if (!document.hidden && blatt.offsetParent) [].forEach.call(blatt.querySelectorAll('.h-tag, .k-was > span'), function (e) { if (e.apTermin) { var t = wannTag(e.apTermin); if (e.textContent !== t) e.textContent = t; } }); }, 30000);

  window.apGespraech = { rein: rein, zeige: zeige, satz: satz, vorlaeufig: vorlaeufig, denkt: denkt, lage: lage, schief: schief, wechsel: wechsel, welle: welle, buehne: buehne, bleib: function () { haftet = true; }, unterwegs: unterwegs, rollt: rollt, still: still, empfang: empfang, auf: auf, heben: heben, auftritt: auftritt, entfalten: entfalten, aendern: aendern, nach: nach, steht: steht, knopf: knopf, info: info, rueck: rueck, frageZu: frageZu, licht: licht, fuelle: fuelle, kurzform: kurzform, tagWort: tagWort, tagLang: tagLang, spanne: spanne, breit: function () { return BREIT.matches; } };
})();
