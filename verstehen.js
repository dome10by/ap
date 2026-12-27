// AP – Verstehen: weiß, worüber ihr gerade sprecht. „Doch lieber um 17 Uhr“, „Erinnere mich in 20 Minuten daran“, „Und am Freitag?“
// Übersetzt im Gerät, bevor ein Satz zum Server geht. Im Gespräch stehen weiter deine eigenen Worte. Was hier niemand kennt, geht unverändert durch.
//
// apVerstehen(satz) → null: genau so senden, sonst eins davon:
//   { text }            dasselbe, deutlicher gesagt            { termin, um | weg }  der Termin von eben: verschieben (Minuten) oder absagen
//   { neu, daten, notiz } neuer Termin mit festem Auftrag       { holen, danach }     sieht selbst nach und liefert eine fertige Antwort
//   { termin, nur, holen } fragt nur nach: am Termin selbst, wenn er noch dasteht, sonst mit Auswahl
//   vorschau: [Zeichen, HTML, Hinweis] steht schon beim Tippen über dem Feld
(function () {
  'use strict';
  var THEMA = 18e5, GERADE = 6e5;   // so lange bleibt ein Gespräch beim Thema, so lange gilt etwas als eben erst eingetragen
  var TAG = /\s(heute|morgen|übermorgen|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|wochenende|nächste\s+woche|in\s+\S+\s+(tag|tagen|woche|wochen))\s|\d{1,2}\.\d{1,2}\.|\d{1,2}\.?\s+(jan|feb|mär|apr|mai|jun|jul|aug|sep|okt|nov|dez)/i;
  var UHR = /\d{1,2}:\d{2}|(^|\s)\d{1,2}\.\d{2}(\s|$)|\d{1,2}\s*(uhr|h\s)|\s(um|gegen|ab)\s+\S|halb\s+\S|kurz\s+(?:vor|nach)\s+\d|viertel|abends|abend|morgens|nachmittags|mittags|früh/i;
  var WANN = '(?:heute|morgen|übermorgen|(?:am |nächsten |diesen |kommenden |am kommenden )?(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)|(?:am |dieses |nächstes )?wochenende|(?:diese|nächste|kommende) woche|am \\d{1,2}\\.\\s*(?:\\d{1,2}\\.?|[a-zä]+)?)(?: (?:früh|vormittag|mittag|nachmittag|abend))?';
  var ZAHL = '(\\d+(?:[.,]5)?|einer? halben?|eine|einen|ein|ne|zwei|drei|vier|fünf|sechs|zehn|fünfzehn|zwanzig|dreißig|vierzig|fünfundvierzig|anderthalb|eineinhalb|halbe)', EINHEIT = '(minuten|minute|min|viertelstunde|dreiviertelstunde|stunden|stunde|std|h|tage|tag|wochen|woche)', WEIT = '(nach hinten|später|nach vorne?|vor|früher|eher|zurück)';
  var MONAT = 'januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember';
  var MUSTER = {};   // einmal gebaut, immer wieder benutzt
  function re(t) { return MUSTER[t] || (MUSTER[t] = new RegExp(t.replace(/ /g, '\\s+'), 'i')); }   // ein Leerzeichen im Muster steht für jeden Abstand
  function klar(s) { return String(s || '').replace(/\s+/g, ' ').trim().replace(/[?!\s]+$/, '').replace(/([^\d])\.+$/, '$1').trim(); }
  function lies(s, ab) { try { return parseEintrag(s, ab || new Date()); } catch (x) { return null; } }
  function mehrAls(s, worte) { return s.toLowerCase().replace(/[^a-zäöüß0-9\s-]/g, ' ').split(/\s+/).filter(function (x) { return x && worte.indexOf(' ' + x + ' ') < 0; }); }   // welche Wörter kennt die Liste nicht?
  function sicher(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function zwei(n) { return (n < 10 ? '0' : '') + n; }
  function uhr(d) { return zwei(d.getHours()) + ':' + zwei(d.getMinutes()); }
  function tag(d) { var t = new Date(), n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5); return ['heute', 'morgen', 'übermorgen'][n] || 'am ' + ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][d.getDay()] + (n > 6 || n < 0 ? ', ' + d.getDate() + '.' + (d.getMonth() + 1) + '.' : ''); }
  function vorschau(titel, d, hinweis) { return ['licht', '<i>' + tag(d).replace(/^./, function (c) { return c.toUpperCase(); }) + ' · <em class="vu">' + uhr(d) + '</em></i> · <b>' + sicher(titel) + '</b>', hinweis]; }

  // ── Worüber sprecht ihr? ── steht alles schon im Verlauf, gemerkt wird nichts zusätzlich
  function bekannt() {   // Termine, die das Gerät gerade kennt
    var l = [], da = {}; function rein(t) { var k = t.id + '|' + new Date(t.start).getTime(); if (!da[k] && !t.vorlaeufig) { da[k] = 1; l.push(t); } }
    if (HEUTE && Array.isArray(HEUTE.termine)) HEUTE.termine.forEach(rein); Object.keys(MONATS_CACHE || {}).forEach(function (k) { (MONATS_CACHE[k] || []).forEach(rein); });
    return l.sort(function (a, b) { return new Date(a.start) - new Date(b.start); });
  }
  function aktuell(t) {   // im Kalender inzwischen geändert? Dann zählt, was dort steht
    var l = bekannt().filter(function (x) { return x.id === t.id; }); return Object.assign({}, t, l.length === 1 ? l[0] : l.filter(function (x) { return +new Date(x.start) === +new Date(t.start); })[0] || {});
  }
  function letzte(wer) { for (var i = VERLAUF.length - 1; i >= 0; i--) if (VERLAUF[i].wer === wer) return VERLAUF[i]; return null; }
  function bezug(nurTermin) {   // das Letzte, worum es ging. nurTermin: Listen dazwischen zählen nicht
    var schritt = 0;
    for (var i = VERLAUF.length - 1; i >= 0; i--) {
      var v = VERLAUF[i], r = v.r, alt = Date.now() - v.zeit; if (alt > THEMA) break; if (v.wer !== 'ap' || !r) continue; if (!r.frage) schritt++;
      if (r.bezug && r.bezug.id) return { t: aktuell(r.bezug), eben: schritt === 1, serie: !!r.bezug.serie, gesagt: '' };   // geändert, aber als Satz beantwortet (bezug.js)
      if (r.typ === 'sortiert' && r.v && r.v.stand) {   // Kopf leeren (kopf.js)
        var dr = r.v.stand === 'gilt' && r.drin || [], au = r.v.stand === 'gilt' ? r.v.liste.filter(function (x) { return x.art === 'todo' && !x.aus; }).map(function (x) { return x.text; }) : [];
        if (dr.length && (nurTermin || !au.length)) return dr.length === 1 ? { t: aktuell(dr[0]), eben: schritt === 1, serie: !!dr[0].serie, gesagt: '' } : { mehrere: dr.map(aktuell) }; if (au.length && !nurTermin) return { sachen: au, name: 'todo', frisch: alt < GERADE }; if (!au.length && !dr.length) return null; continue;
      }
      if (r.sache && !nurTermin) return { sachen: r.sache.neu, name: r.sache.name, frisch: alt < GERADE };
      if (r.typ === 'text' && /abgesagt|wieder raus|komplett raus|wieder von der Liste/.test(r.text || '')) return null;
      if (r.typ === 'eingetragen' && !r.weg && r.id) return { t: aktuell({ id: r.id, titel: r.titel, start: r.start, ende: r.ende || new Date(+new Date(r.start) + 18e5).toISOString(), ganz: !!r.ganz, serie: !!r.serie, vonAP: true }), frisch: alt < GERADE, eben: schritt === 1, serie: !!r.serie, gesagt: i ? VERLAUF[i - 1].text || '' : '' };
      if (r.typ === 'geaendert' && !r.weg && r.termin) return { t: aktuell(r.termin), eben: schritt === 1, gesagt: '' };
      if (r.typ === 'liste' && r.eintraege && r.eintraege.length) return r.eintraege.length === 1 ? { t: aktuell(r.eintraege[0]), eben: schritt === 1, gesagt: '' } : { mehrere: r.eintraege };
      if (r.typ === 'liste2' && r.neu && r.neu.length && !r.weg && !nurTermin) return { sachen: r.neu, name: r.name, frisch: alt < GERADE };
    }
    return null;
  }
  function fragtNach() {   // hat AP gerade etwas gefragt? „Wann denn?“, „Was soll ich eintragen?“
    var a = letzte('ap'), i = letzte('ich'), t = a && a.r && a.r.typ === 'text' && a.r.text || '', m = t.match(/^(Gern! Wann denn|Wann genau|Und was soll ich eintragen)/); if (!m || !i || Date.now() - a.zeit > GERADE) return null;
    return { was: /^Und/.test(m[1]) ? 'was' : 'wann', satz: klar(i.gemeint || i.text) };
  }

  // Welcher Termin ist gemeint? Ein Wort aus seinem Namen genügt: „mach den Friseur …“, „Friseurtermin“. rest: was dann noch im Satz steht
  function gemeint(s) {
    var best = 0, l = [], rest = '', k = s.toLowerCase();
    bekannt().forEach(function (t) {
      var n = 0, r = ' ' + s + ' '; if (new Date(t.start) <= new Date()) return;
      (String(t.titel).toLowerCase().match(/[a-zäöüß0-9-]{3,}/g) || []).forEach(function (x) {
        if (k.indexOf(x) < 0 || /^(?:mit|bei|beim|für|und|der|die|das|den|dem|eine?n?|zum|zur|von|vom|hat|ist|nach|auf|termin|uhr|heute|morgen)$/.test(x)) return;
        var q = re('(\\s)(?:(?:zu[mr]?|beim?|der|die|das|den|dem|vom|mein\\S*|unser\\S*) )*' + x + '(?:e?s|n|-?(?:termins?|arbeit|klausur|klassenarbeit|schulaufgabe|prüfung|test|stunde|training))?(?=[\\s,])'); if (q.test(r)) { n++; r = r.replace(q, '$1'); }
      });
      if (n > best) { best = n; l = []; rest = klar(r.replace(/\s,/g, ' ')); } if (n && n === best) l.push(t);
    });
    return best ? { l: l, rest: rest } : null;
  }

  // ── Zeitangaben ── Der Parser entscheidet: Bleibt als Titel nur das angehängte Qq übrig, stand sonst nichts da
  function nurZeit(w, ab) { var e = lies(w + ' Qq', ab); return e && !e.fehler && e.titel === 'Qq' && !e.vorher ? e : null; }   // nicht „X“: „halb 8 X“ liest der Parser als „8 x“, also als Menge
  function zeitArt(w) { var n = ' ' + (typeof apNormalisieren === 'function' ? apNormalisieren(w) : w) + ' '; return { tag: TAG.test(n), uhr: UHR.test(n.replace(/\d{1,2}\.\d{1,2}\.(\d{2,4})?/g, ' ')) }; }
  function neuerStart(t, w) {   // wie beim Verschieben im Google-Teil: nur Uhrzeit = gleicher Tag, nur Tag = gleiche Uhrzeit
    var alt = new Date(t.start), a = zeitArt(w), e; if (/^\d{1,2}$/.test(w)) { w = 'um ' + w; a.uhr = true; } if (!a.tag && !a.uhr) return null;
    if (a.tag && a.uhr) { e = nurZeit(w); return e && e.start; }
    if (a.uhr) { e = nurZeit('heute ' + w, new Date(alt.getFullYear(), alt.getMonth(), alt.getDate(), 0, 0, 1)); return e && new Date(alt.getFullYear(), alt.getMonth(), alt.getDate(), e.start.getHours(), e.start.getMinutes()); }
    e = nurZeit(w + ' um ' + alt.getHours() + ':' + zwei(alt.getMinutes())); return e && new Date(e.start.getFullYear(), e.start.getMonth(), e.start.getDate(), alt.getHours(), alt.getMinutes());
  }
  function spanne(w, ohneRichtung) {   // „eine Stunde später“, „um 30 Minuten nach vorne“ → Minuten
    var m = w.match(re('^(?:noch )?(?:um )?' + ZAHL + '\\s*' + EINHEIT + '(?: ' + WEIT + ')?$')); if (!m || !m[3] && !ohneRichtung) return 0;
    var n = /halbe/i.test(m[1]) ? .5 : m[1] === 'ne' ? 1 : apZahl(m[1]), e = m[2].toLowerCase(); return Math.round(n * (/^min/.test(e) ? 1 : /^viertel/.test(e) ? 15 : /^drei/.test(e) ? 45 : /^(std|stunde|h)/.test(e) ? 60 : /^tag/.test(e) ? 1440 : 10080)) * (/vor|früher|eher/i.test(m[3] || '') ? -1 : 1);
  }

  // ── Korrektur ── „Nein, doch lieber um 17 Uhr“, „Mach 18 Uhr draus“, „Nicht 16, sondern 17 Uhr“
  var ACH = /^(?:(?:nein|nee|ne|nö|doch|ach|äh|ähm|hm|oh|ups|sorry|moment|warte|halt|stopp|quatsch|falsch|mist|entschuldigung|korrektur|(?:ich\s+habe?\s+mich|habe?\s+(?:ich\s+)?mich|da\s+habe?\s+ich\s+mich)\s+(?:vertan|geirrt|vertippt|verschrieben|verlesen|verguckt)|das\s+(?:war|ist)\s+falsch|mein\s+fehler)(?:[\s,.!…-]+|$))+/i;
  var LIEBER = re('^(?:(?:doch|lieber|besser|erst|schon|eher|bitte|stattdessen|ich meinte|ich meine|ich wollte sagen|sagen wir|mach(?: (?:es|ihn|das|daraus|draus|da))?|machen wir|nimm|es ist|er ist|das ist) )+');
  var DRAUS = re(' (?:draus|daraus|bitte|stattdessen|lieber|doch|meinte ich|meine ich|machen|nehmen|verschieben|verlegen|legen|ist besser|passt besser|wäre besser|geht auch)$');
  function kern(s) { var r = s.replace(ACH, ''), v; do { v = r; r = r.replace(LIEBER, '').replace(DRAUS, '').replace(/^nicht\s.+?,?\s+sondern\s+/i, ''); } while (r !== v); return r; }
  function eindeutig(b) {   // doppelt eingetragen (gleicher Name, gleiche Zeit) ist einer, sonst fragt AP im Kreis
    var l = b.mehrere && b.mehrere.filter(function (t, i) { return !b.mehrere.slice(0, i).some(function (x) { return x.titel === t.titel && +new Date(x.start) === +new Date(t.start); }); });
    return !l ? b : l.length > 1 ? { mehrere: l } : { t: l[0], serie: !!l[0].serie };
  }
  function verschieben(b, w, ohneRichtung) {   // der Termin von eben soll woandershin. w: „17 Uhr“, „eine Stunde später“, „Freitag um 9“
    b = eindeutig(b); if (b.mehrere && b.mehrere.every(function (t) { return t.serie && t.id === b.mehrere[0].id; })) return einmal(b.mehrere, w, ohneRichtung); if (b.mehrere) return welchen(b.mehrere, function (n) { return 'Verschieb ' + n + (/^\s*(?:um\s+)?\S+\s*(?:min|stund|std|tag|woche)/i.test(w) ? ' um ' : ' auf ') + w.replace(/^(um|auf|nach)\s+/i, ''); });
    var t = b.t, um = spanne(w, ohneRichtung), n = um ? null : neuerStart(t, w); if (!um && !n) return null;
    if (b.serie && !b.genannt) return antwort('Das ist eine Serie. Schreib erst „Doch nicht“ und dann den ganzen Satz neu.'); if (b.serie) return einmal([t], w, ohneRichtung);
    if (t.ganz && (!um || um % 1440)) { if (!n || zeitArt(w).uhr) return antwort('Ganztägige Termine verschiebe ich nur um ganze Tage.'); n.setHours(0, 0); }
    var alt = new Date(t.start), neu = n || (um % 1440 ? new Date(+alt + um * 6e4) : new Date(alt.getFullYear(), alt.getMonth(), alt.getDate() + um / 1440, alt.getHours(), alt.getMinutes()));
    if (+neu === +alt) return antwort('Steht schon ' + tag(alt) + (t.ganz ? '' : ' um ' + uhr(alt)) + '.'); if (neu <= new Date()) return antwort('Das wäre schon vorbei. Sag mir eine Zeit, die noch kommt.');
    return { termin: t, um: Math.round((neu - alt) / 6e4), neu: neu, vorschau: vorschau(t.titel, neu, 'statt ' + (neu.toDateString() === alt.toDateString() ? uhr(alt) : tag(alt) + (neu.getHours() * 60 + neu.getMinutes() === alt.getHours() * 60 + alt.getMinutes() ? '' : ' um ' + uhr(alt)))) };
  }
  // Ein einzelner Tag aus einer Serie: Alle anderen bleiben unberührt, und AP sagt es dazu
  function einmal(l, w, ohneRichtung) {   // w: wohin. Ohne w fällt der Tag aus
    var a = w && zeitArt(w), z = a && a.tag && nurZeit(a.uhr ? w : w + ' um 12 Uhr'), t = z && l.filter(function (x) { return new Date(x.start).toDateString() === z.start.toDateString(); })[0] || l[0], alt = new Date(t.start), um = w ? spanne(w, ohneRichtung) : 0, n = !w ? null : um ? new Date(+alt + um * 6e4) : neuerStart(t, w), wort = tag(alt), frei = { aktion: 'loeschen', id: t.id, start: t.start };
    if (w && !n) return null; if (n && +n === +alt) return antwort('Steht schon ' + wort + ' um ' + uhr(alt) + '.'); if (n && n <= new Date()) return antwort('Das wäre schon vorbei. Sag mir eine Zeit, die noch kommt.');
    return { vorschau: w ? vorschau(t.titel, n, 'nur dieses eine Mal') : ['muell', '<b>' + sicher(t.titel) + '</b> nur ' + wort], danach: BEZUG.frisch, holen: function () { return api(w ? { aktion: 'aendern', id: t.id, start: t.start, neuStart: n.toISOString() } : frei).then(function (r) {
      if (w ? !r || r.typ !== 'geaendert' : !r || !/\braus\b|abgesagt/.test(r.text || '')) return r; if (w) return { typ: 'text', text: '„' + t.titel + '“ ist nur dieses Mal ' + tag(n) + ' um ' + uhr(n) + ' Uhr. Alle anderen bleiben, wie sie sind.', bezug: Object.assign({}, r.termin, { serie: false }) };
      return { typ: 'text', text: '„' + t.titel + '“ fällt ' + wort + ' aus. Alle anderen bleiben stehen.' };
    }); } };
  }
  function absagen(b, w) { b = eindeutig(b); return b.mehrere ? welchen(b.mehrere, function (n) { return 'Sag ' + n + ' ab'; }) : { termin: b.t, weg: true, serie: b.serie, vorschau: ['muell', '<b>' + sicher(b.t.titel) + '</b> ' + (w || 'löschen')] }; }
  function welchen(l, satz) { return fragen('Welchen meinst du?', l.slice(0, 4).map(function (t) { var d = new Date(t.start); return satz(t.titel + ' ' + (typeof apWannKurz === 'function' ? apWannKurz(d, new Date()).replace(/ \d{2}:\d{2}$/, '') : '') + (t.ganz ? '' : ' um ' + uhr(d))); })); }

  // ── Antworten, die AP selbst weiß ──
  function antwort(text, mehr) { return { holen: function () { return Promise.resolve(Object.assign({ typ: 'text', text: typeof text === 'function' ? text() : text }, mehr)); } }; }
  function fragen(text, vorschlaege, ergaenzen) { var a = antwort(text, { vorschlaege: vorschlaege || [], ergaenzen: ergaenzen, frage: true }); a.vorschau = ['info', 'Ich frage gleich nach']; return a; }
  function termine(von, bis) { return api({ aktion: 'termine', von: von.toISOString(), bis: bis.toISOString() }).then(function (r) { if (!r || !Array.isArray(r.termine)) throw new Error('keine Termine'); return r.termine; }); }
  function spaeter(tage) { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + tage); }
  function naechster() {
    function aus(l, stand) {   // eine Uhrzeit heute sagt mehr als „Urlaub“ den ganzen Tag
      var jetzt = Date.now(), laeuft = l.filter(function (t) { return !t.ganz && new Date(t.start) <= jetzt && new Date(t.ende || t.start) > jetzt; })[0], k = l.filter(function (t) { return new Date(t.start) > jetzt; }), n = k[0]; if (!n) return null;
      if (n.ganz) n = k.filter(function (t) { return !t.ganz && new Date(t.start).toDateString() === new Date(n.start).toDateString(); })[0] || n;
      return { typ: 'liste', titel: laeuft ? 'Gerade läuft ' + laeuft.titel + '. Danach:' : 'Dein nächster Termin', eintraege: [n], stand: stand };
    }
    return { vorschau: ['kal', 'Ich schaue in deinen Kalender'], holen: function () {
      return termine(new Date(), spaeter(45)).then(function (l) { return aus(l) || termine(spaeter(45), spaeter(90)).then(function (l) { return aus(l); }); })
        .then(function (r) { return r || { typ: 'text', text: 'In den nächsten drei Monaten steht nichts im Kalender.' }; }, function (e) { var r = aus(bekannt(), 'Ohne Netz: der Stand, den ich zuletzt gesehen habe'); if (r) return r; throw e; });
    } };
  }
  function gewesen(wort) {   // „Was war gestern?“
    var bis = /woche/.test(wort) ? spaeter(-((new Date().getDay() + 6) % 7)) : spaeter(/^vor/.test(wort) ? -1 : 0), von = new Date(bis.getFullYear(), bis.getMonth(), bis.getDate() - (/woche/.test(wort) ? 7 : 1)); wort = { gestern: 'Gestern', vorgestern: 'Vorgestern' }[wort] || 'Letzte Woche';
    return { vorschau: ['kal', 'Ich schaue in deinen Kalender'], holen: function () { return termine(von, bis).then(function (l) { return l.length ? { typ: 'liste', titel: wort + ' war', eintraege: l.slice(0, 12), mehr: Math.max(0, l.length - 12) } : { typ: 'text', text: wort + ' stand nichts im Kalender.' }; }); } };
  }
  function monat(name, jahr) {
    var h = new Date(), m = MONAT.split('|').indexOf(name.toLowerCase()), j = Number(jahr) || h.getFullYear() + (m < h.getMonth() ? 1 : 0), wort = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase() + (jahr ? ' ' + jahr : '');
    return { vorschau: ['kal', 'Ich schaue in deinen Kalender'], holen: function () {
      return termine(new Date(j, m, 1), new Date(j, m + 1, 1)).then(function (l) { l = l.filter(function (t) { return new Date(t.ende || t.start) > h; }); return l.length ? { typ: 'liste', titel: 'Das steht im ' + wort + ' an', eintraege: l.slice(0, 12), mehr: Math.max(0, l.length - 12) } : { typ: 'text', text: 'Im ' + wort + ' ist noch nichts eingetragen.' }; });
    } };
  }

  var FUELL = ' was wann wo welche welcher welches welchen wie ist sind kommt steht stehen hab habe haben ich wir uns du denn noch noch mal nochmal mir mich bitte mal so alles jetzt eigentlich gerade und zeig zeige öffne lies vor sag gib der die das den dem mein meine meinen meiner meinem unser unsere unserer auf an in im drauf es ';
  function weiter(w) { return w.replace(/^(die|der|das|den|dem|meine[nrm]?|unsere[nr]?)\s+/i, ''); }

  var EIGEN = /^(ja|ok|okay|danke|hallo|hi|hey|super|gut|passt|hilfe|wir|und|kauf|kaufe|besorg|besorge|pack|packe|setz|setze|schreib|schreibe|notier|tu|füg|verschieb|verschiebe|verleg|verlege|schieb|leg|lege|lösch|lösche|streich|streiche|entfern|sag|nimm|mach|zeig|such|suche|finde?|hake?|erinner[en]?|weck|stell|öffne|benenne?|neue|erstelle|was|wann|wie|wer|wo|warum|wieso|welche[rsn]?|bin|ist|sind|gibt|kann|kannst|jeden?|jedes|täglich|ich\s+(?:brauche?|habe?\s+kein\S*))(\s|$)|(^|\s)(\S*liste|\S*zettel|to-?dos?|gekauft|erledigt|alle|absagen|löschen|streichen|verschieben|verlegen|rückgängig|vorher|später|früher|eher|hinten|vorne)$|^termine\s|\sumbenennen\s/i;   // ein Satz mit eigenem Auftrag
  var REGELN = [
    // „Ich heiße Alex“, „Nenn mich Alex“
    function (s, frage) {
      var m = !frage && s.match(/^(?:(?:hallo|hi|hey|moin|servus)(?:\s+ap)?[\s,!.]+)?(?:ich\s+(?:heiße|heisse)|mein\s+name\s+ist|nenne?\s+mich|du\s+kannst\s+mich)\s+(?:einfach\s+|bitte\s+)?(?!nicht\s|kein|auch\s)([a-zäöüßéèáàçñ][\wäöüßéèáàçñ'’-]*(?:\s+[A-ZÄÖÜ][\wäöüßéèáàçñ.'’-]*)?)(?:\s+nennen)?$/i), n; if (!m) return;
      n = m[1].charAt(0).toUpperCase() + m[1].slice(1); return Object.assign(antwort('Hallo ' + n + '! So begrüße ich dich ab jetzt.'), { vorschau: ['ich', 'Ich nenne dich ' + sicher(n)], danach: function () { (window.nameNehmen || function (n) { try { localStorage.setItem('ap_name', n); } catch (e) {} })(n, true); } });
    },
    // „Morgen um 15 Uhr“ auf die Frage „Wann denn?“
    function (s, frage) { var o = !frage && fragtNach(); if (!o) return; var k = kern(s), e; if (o.was === 'wann' && nurZeit(k)) { e = lies(o.satz); return { text: k + ' ' + (e && e.titel || o.satz) }; } },
    // „Weck mich um 6:30“: gemeint ist der nächste Morgen, nicht heute Abend. AP schickt eine Mitteilung und sagt ehrlich, dass das kein lauter Wecker ist
    function (s) {
      var m = s.match(re('^(?:bitte |kannst du |könntest du )*(?:weck(?:e|en)? (?:mich|uns)|(?:stell(?:e|en)?|mach(?:e)?|ich brauche) (?:mir |uns |den |einen |nen )*wecker|(?:den )?wecker(?: stellen)?)(?: (.*))?$')); if (!m) return;
      var w = (' ' + (m[1] || '') + ' ').replace(/\s(bitte|stellen|wecken|aufwecken|für|auf|doch|mal)(?=\s)/gi, ' ').replace(/\s+/g, ' ').trim(), a = zeitArt(w), e; if (/^\d{1,2}([:.]\d{2})?$/.test(w)) { w = 'um ' + w; a = { uhr: true }; }
      if (!w) return fragen('Wann soll ich dich wecken?', ['Weck mich morgen um 7 Uhr'], 'Weck mich um ');
      var frueh = a.uhr && !/(abend|mittag|nacht)/i.test(w); e = frueh && !a.tag ? nurZeit('heute ' + w, new Date(new Date().setHours(0, 0, 1, 0))) : nurZeit(w); if (!e) return;
      var st = e.start.getHours(), eher = new Date(+e.start - 432e5); if (frueh && st > 12 && w.indexOf(String(st)) < 0 && (!a.tag || eher > new Date())) e.start = eher;   // der Parser denkt bei „6 Uhr“ an abends
      if (!a.tag && a.uhr && e.start <= new Date()) e.start.setDate(e.start.getDate() + 1);
      return { neu: { titel: 'Aufstehen', start: e.start, ende: new Date(+e.start + 18e5) }, daten: { aktion: 'termin_neu', titel: 'Aufstehen', start: e.start.toISOString(), dauer: 30, vorher: [0] }, notiz: 'Einen lauten Wecker kann ich nicht stellen. Nimm dafür den im Handy.', vorschau: vorschau('Aufstehen', e.start, 'als Termin, nicht als lauter Wecker') };
    },
    // „Erinnere mich in 20 Minuten daran“, „Sag mir morgen um 9 nochmal Bescheid“
    function (s) {
      var m = s.match(/^(?:bitte\s+)?(?:erinner[en]?|erinnre)\s+(?:mich|uns)(?:\s+(.*))?$/i), n = m ? null : s.match(/^(?:bitte\s+)?(?:sag|gib)\s+(?:mir|uns)\s+(.*?)\s*bescheid$/i) || s.match(re('^(?:nochmal |noch mal )?(.+?) (?:nochmal |noch mal |daran |wieder )*erinnern$')); if (!m && !n || /vorher/i.test(s)) return;
      var w = ' ' + ((m || n)[1] || '') + ' ', zeiger = /\s(daran|dran|nochmal|noch\s+mal|an\s+(das|den|ihn|sie|es)(\s+termin)?)(?=\s)/i, meint = zeiger.test(w) || !!n, z = w.replace(zeiger, ' ').replace(/\s(bitte|doch|auch|wieder|nochmal|dann)(?=\s)/gi, ' ').replace(/\s+/g, ' ').trim(), e = z ? nurZeit(z) : null; if (z && !e) return;
      var b = bezug(), was = b && (b.t ? woran(b) : b.sachen ? 'Denk an ' + (b.sachen.length > 3 ? 'den Einkauf' : aufzaehlen(b.sachen)) : null), wort = z ? z.replace(/^(\S)/, function (c) { return c.toLowerCase(); }) + ' ' : '';
      if (!meint || !was) return z || meint ? fragen(z ? 'Woran soll ich dich ' + wort + 'erinnern?' : 'Woran und wann soll ich dich erinnern?', was && z ? ['Erinnere mich ' + wort + 'daran'] : [], 'Erinnere mich ' + (wort || 'in 20 Minuten ') + 'an ') : null;
      if (!e) return fragen('Wann soll ich dich daran erinnern?', ['Erinnere mich in 20 Minuten daran', 'Erinnere mich in 1 Stunde daran', 'Erinnere mich morgen um 9 Uhr daran']);
      var ende = new Date(+e.start + 18e5); return { neu: { titel: was, start: e.start, ende: ende }, daten: { aktion: 'termin_neu', titel: was, start: e.start.toISOString(), dauer: 30, vorher: [0] }, vorschau: vorschau(was, e.start) };
    },
    // „Wann ist mein nächster Termin?“, „Was kommt als Nächstes?“
    function (s) { if (/(^|\s)n(ä|ae)chste[rsn]?(\s|$)/i.test(s) && !mehrAls(s, FUELL + 'als nächster nächstes nächsten nächste naechster naechstes termin termine dran los heißt ansteht anstehende ').length) return naechster(); },
    // Uhr und Datum
    function (s) {
      if (!mehrAls(s, FUELL + 'spät viel wieviel uhr uhrzeit aktuelle genau ').length && /(^|\s)(spät|uhr|uhrzeit)(\s|$)/i.test(s) && !/\d/.test(s)) return antwort(function () { return 'Es ist ' + uhr(new Date()) + ' Uhr.'; });
      if (!mehrAls(s, FUELL + 'heute tag datum wochentag wievielte wievielten für ein einen ').length && /(^|\s)(tag|datum|wochentag|wievielten?)(\s|$)/i.test(s) && /^(was|welche|der\s+wie|den\s+wie|wie|datum)/i.test(s)) return antwort(function () { var d = new Date(); return 'Heute ist ' + d.toLocaleDateString('de-DE', { weekday: 'long' }) + ', der ' + d.getDate() + '. ' + d.toLocaleDateString('de-DE', { month: 'long' }) + '.'; });
    },
    // „Was steht auf der Einkaufsliste?“, „Was brauchen wir noch?“, „Zeig mir die Packliste“
    function (s) {
      var f = /^(was|welche|zeig|öffne|lies|gib|wie|meine|unsere)/i.test(s); if (/(^|\s)(einkaufsliste|einkaufszettel)(\s|$)/i.test(s) && f && !mehrAls(s, FUELL + 'einkaufsliste einkaufszettel ').length) return { text: 'Einkaufsliste' };
      if (/^was\s/i.test(s) && /(^|\s)(brauchen?|fehlt|fehlen|besorgen|holen|kaufen|einkaufen)(\s|$)/i.test(s) && !mehrAls(s, FUELL + 'brauche brauchen fehlt fehlen besorgen holen kaufen einkaufen muss müssen soll sollen ').length) return { text: 'Einkaufsliste' };
      if (/(^|\s)(to-?do-?liste|to-?dos?|aufgaben|aufgabenliste)(\s|$)/i.test(s) && f && !mehrAls(s, FUELL + 'to-do-liste todo-liste todoliste to-doliste to-do to-dos todo todos aufgaben aufgabenliste offen offene offenen ').length) return { text: 'To-do-Liste' };
      var m = s.match(re('^(?:was steht (?:alles |noch )*auf|zeig(?:e)?(?: mir)?(?: mal)?|öffne|lies(?: mir)?|geh (?:zu|in|auf)) (?:die |der |meine[r]? |unsere[r]? )?(?:liste )?(\\S+?)-?\\s*liste(?: (?:drauf|vor|an))?$')) || s.match(/^(\S{3,}?)-?liste$/i); if (!m || /^(einkaufs|to-?do|aufgaben)-?$/i.test(m[1])) return;
      var l = window.apListenInfo ? apListenInfo() : null, name = m[1].charAt(0).toUpperCase() + m[1].slice(1); if (!Array.isArray(l)) return; function kurz(t) { return String(t || '').toLowerCase().replace(/-?\s*liste$/, ''); }
      return l.some(function (x) { return kurz(x.titel) === kurz(m[1]); }) ? { text: 'Zeig mir die ' + name + '-Liste' } : fragen('Eine Liste „' + name + '“ gibt es noch nicht.', ['Neue Liste ' + name]);
    },
    // „Und morgen?“, „Was mache ich heute?“, „Wie sieht mein Tag aus?“, „Was steht im Januar an?“
    function (s, frage) {
      var a = letzte('ap'), kal = a && a.r && Date.now() - a.zeit < THEMA && (/^(liste|tagesplan)$/.test(a.r.typ) || /nichts eingetragen|Heute steht|Morgen steht/.test(a.r.text || '')), m;
      if ((m = s.match(re('^(?:und|aber|was ist mit) (?:was ist (?:mit )?)?(' + WANN + ')$'))) && (frage || kal)) return was(m[1]);
      if ((m = s.match(re('^(?:und )?was (?:mache?|machen|tue?|unternehmen?|geht|passiert|läuft|muss|müssen|soll|habe?n?)(?: (?:ich|wir))?(?: (?:denn|so|noch))* (' + WANN + ')(?: (?:so|noch|ab|denn|alles))*(?: (?:machen|tun|erledigen|zu tun|zu erledigen))?$'))) && !/^was (?:muss|soll).*heute/i.test(s)) return was(m[1]);
      if ((m = s.match(re('^(?:und )?habe?n? (?:ich|wir) (?:denn )?(' + WANN + ') (?:schon |noch |irgend)*(?:was|etwas|termine?|einen termin)(?: (?:vor|geplant|eingetragen))?$')))) return was(m[1]);
      if ((m = s.match(re('^(?:zeig|zeige)(?: mir)?(?: mal)?(?: (?:den|das|die))? (' + WANN + ')$')))) return was(m[1]);
      if ((m = s.match(re('^wie sieht(?: (?:es|denn|mein tag|der tag|mein kalender|bei mir))*(?: (' + WANN + '|meine woche|die woche))? aus$')))) return was(!m[1] ? 'heute' : /^(meine|die)\s+woche$/i.test(m[1]) ? 'diese Woche' : m[1]);
      if ((m = s.match(re('^(?:und|was|welche|termine|zeig|zeige|habe?|gibt)(?:\\s.*)?\\sim (' + MONAT + ')(?: (\\d{4}))?(?: (?:an|los|vor|so|noch|alles))*$'))) && !/\d\.|geburtstag|feiertag|wetter/i.test(s)) return monat(m[1], m[2]);
      if (/^(?:und\s+)?(?:steht|stehen|ist|gibt|habe?n?|liegt|kommt|welche|was\s+für)\s/i.test(s) && (m = wannWort(s)) && !mehrAls(s.replace(m, ' '), FUELL + 'was etwas irgendwas termin termine los liegt an vor geplant eingetragen für es am schon noch ').length) return was(m);
      if ((m = s.match(re('^wann (?:muss|müssen|soll|sollen|gehe?n?|fahre?n?|bin|sind) (?:ich|wir) (?:(?:nochmal|wieder|denn|noch mal|eigentlich) )*(?:zu[mr]?|beim?|ins|in (?:die|den|das)|nach|den|die|das|einen?) (.+)$')))) return { text: 'Wann ist ' + m[1] + '?' };
      if ((m = s.match(re('^(?:und )?was (?:war|hatte|habe?|haben|gab es|stand|ging)(?: (?:ich|wir))?(?: (?:denn|so|alles))* (gestern|vorgestern|letzte woche)(?: (?:so|los|an|vor|gemacht|alles))*$')))) return gewesen(m[1].toLowerCase());
      function was(t) { return { text: 'Was steht ' + (/^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|wochenende)/i.test(t) ? 'am ' : '') + t.replace(/^(diesen|dieses|kommenden|am\s+kommenden)\s+/i, 'am ') + ' an?' }; }
    },
    // „Friseur dauert doch eine Stunde“
    function (s) {
      var m = s.match(re('^(.+?) (?:dauert|geht) (?:(?:doch|jetzt|nur|aber|wohl|etwa|ungefähr) )*(\\S+ (?:min\\S*|std\\S*|stunden?))(?: lang)?$')), g = m && gemeint(m[1]), t = g && g.l.length === 1 && g.l[0], n = t && t.titel; if (!t || t.ganz || t.serie) return;
      return (g = spanne(m[2], true)) && window.apBezug && g >= 5 && g <= 1440 ? apBezug.laenge(t, g, BEZUG) : undefined;
    },
    // „Um wie viel Uhr muss ich zum Friseur?“, „Wann muss ich morgen los?“, „Geht Freitag 15 Uhr?“, „Welcher Wochentag ist der 24.12.?“, „Wie viele Tage bis Weihnachten?“
    function (s, frage) {
      var m, d, w, g = re('^(?:wann|(?:um )?wie\\s?viel uhr|wie spät|an welchem tag)\\s').test(s) && !/geburtstag/i.test(s) && gemeint(s); if (g) return { text: 'Wann ist ' + g.l[0].titel + '?' };
      if ((m = s.match(re('^(?:ab )?(?:wann|um wie\\s?viel uhr|wie früh) (?:muss|müssen|soll|sollen|geht|fängt|beginnt|habe?n?) (?:ich|wir|es|mein tag|der tag)(?: (' + WANN + '))?(?: (?:los|aufstehen|raus|weg|losfahren|losgehen|an|aus dem haus|den ersten termin|was|termine?))+$')))) {
        d = m[1] ? nurZeit(m[1] + ' um 12:00') : { start: new Date() }; if (d) return { vorschau: ['kal', 'Ich schaue in deinen Kalender'], holen: function () {
          var a = new Date(d.start.getFullYear(), d.start.getMonth(), d.start.getDate()), n = gross(tag(a)); return termine(a < new Date() ? new Date() : a, new Date(+a + 864e5)).then(function (l) { l = l.filter(function (t) { return !t.ganz && new Date(t.start) > new Date(); }); return { typ: 'text', text: l.length ? n + ' geht es um ' + uhr(new Date(l[0].start)) + ' Uhr los mit „' + l[0].titel + '“. Wie lange du dorthin brauchst, weiß ich leider nicht.' : n + ' steht nichts mit Uhrzeit im Kalender.' }; }); } };
      }
      if ((m = s.match(/^(geht|ginge|passt|klappt|ist|(?:habe?|bin|kann)\s+ich|(?:haben|sind|können)\s+wir)\s+(.+)$/i)) && !/woche|monat/i.test(s) && (/^[gpk]/i.test(m[1]) || /(?:^|\s)(?:frei|zeit|was|verplant|belegt|ausgebucht|termine?)(?:\s|$)/i.test(m[2])) && (w = klar((' ' + m[2] + ' ').replace(/\s(?:das|es|bei|mir|uns|da|denn|noch|schon|was|etwas|gut|zeit|frei|verplant|belegt|ausgebucht|vor|einen|termine?|eigentlich)(?=\s)/gi, ''))) && (d = nurZeit(w)))
        return zeitArt(w).uhr ? { text: 'Bin ich ' + w.replace(/(um\s+\d{1,2})$/i, '$1 Uhr') + ' frei?' } : /(?:^|\s)(?:was|verplant|belegt|ausgebucht|termine?)(?:\s|$)/i.test(m[2]) ? { text: 'Was steht ' + (re('^' + WT).test(w) ? 'am ' : '') + w + ' an?' } : freieZeit(d.start);
      if ((w = apKalenderfrage(s, new Date(), function (n) { var x = gemeint(n); return x && new Date(x.l[0].start); }))) return antwort(w);
    },
    // „Öffne den Kalender“
    function (s) {
      var m = s.match(re('^(?:bitte )?(?:(?:öffne|zeig|zeige|geh|gehe|mach|spring)(?: mir)?(?: bitte)? )?(?:(?:zu|in|auf) )?(?:(?:den|die|der|das|dem|meinen|meine|mein|zum|zur|ins|unseren) )?(kalender|einstellungen)(?: (?:auf|an|bitte))*$')); if (!m) return;
      var kal = /^k/i.test(m[1]); return Object.assign(antwort(kal ? 'Dein Kalender ist offen.' : 'Die Einstellungen sind offen.'), { vorschau: [kal ? 'kal' : 'zahnrad', kal ? 'Kalender öffnen' : 'Einstellungen öffnen'], danach: function () { if (kal) zeigeAnsicht('kal'); else { var z = document.getElementById('zahnrad'); if (z) z.click(); } } });
    },
    // „Doch nicht“, „Nein“
    function (s) {
      var nein = re('^(?:(?:nein|nee|ne|nö)[\\s,]+(?=\\S))?(?:nein|nee|ne|nö|nichts|gar nichts|nix|falsch|stimmt nicht|das (?:stimmt nicht|(?:ist|war) (?:falsch|nicht richtig|(?:ein )?(?:versehen|fehler)))|ich habe? mich (?:vertippt|vertan|verschrieben|versprochen))$').test(s), b, o; if (!nein && !re('^(?:(?:ach|nein|ne|nee|okay|ok|och)[\\s,]+)*(?:doch (?:lieber )?nicht|vergiss (?:es|das)(?: wieder)?|abbrechen|lass (?:es|das|mal)(?: (?:sein|gut sein|lieber))*|egal|nicht eintragen|cancel|stopp?|halt|schluss|aufhören)$').test(s)) return;
      o = fragtNach(); b = bezug(); if (o || letzte('ap') && letzte('ap').r && letzte('ap').r.frage) return antwort('Okay, dann nicht.');
      if (b && b.frisch) return nein && b.t ? Object.assign(fragen('Was soll ich an „' + b.t.titel + '“ ändern?', ['Nimm ihn wieder raus'], 'Doch lieber um '), { termin: b.t, nur: 'Was soll ich ändern?' }) : b.t ? absagen(b, 'wieder rausnehmen') : { text: 'Mach das rückgängig' };
      return antwort(nein && !/\s/.test(s) ? 'Okay.' : 'Okay. Gerade gibt es nichts, das ich zurücknehmen könnte.');
    },
    // „Verschieb ihn um eine Stunde“, „Sag das ab“
    function (s) {
      var m = s.match(re('^(?:kannst du )?(?:verschieb|verschiebe|verleg|verlege|schieb|schiebe|leg|lege|setz|setze|mach) (?:den termin|den letzten(?: termin)?|das ganze|ihn|es|das|den|sie|die) (?:(?:bitte|doch|lieber|mal|noch) )*(.+)$')), b;
      if (m) { b = bezug(true); if (!b) return; var w = kern(m[1]).replace(/^(auf|nach)\s+(?!hinten|vorne?\b)/i, ''); return verschieben(b, w, true); }
      if (re('^(?:(?:sag|sage) (?:den termin|das ganze|ihn|es|das|den|sie) (?:(?:doch|bitte|wieder|lieber) )*ab|(?:lösch|lösche|streich|streiche|nimm|entfern|entferne|cancel) (?:den termin|das ganze|ihn|es|das|den|sie)(?: (?:doch|bitte|wieder|lieber|raus|weg|runter))*|(?:ihn|es|das|den termin) (?:(?:bitte|wieder) )*(?:absagen|löschen|streichen|entfernen))$').test(s)) { b = bezug(); return b && b.sachen ? { text: 'Mach das rückgängig' } : b ? absagen(b) : null; }
    },
    // „Doch lieber um 17 Uhr“, „Eine Stunde später“, gleich nach dem Eintragen auch nur „Um 17 Uhr“
    function (s, frage) { if (frage || fragtNach() || /^(?:neuer?n?\s+|einen?\s+)*(?:termin|erinnerung|aufgabe)(?:\s|$)/i.test(s)) return; var k = kern(s), b = bezug(true); if (!b || b.mehrere && k === s || k === s && !(b.eben || spanne(k))) return; return verschieben(b, k.replace(/^(auf|nach)\s+(?!hinten|vorne?\b)/i, '')); },
    // Listen: „Hak Nudeln ab“, „Milch von der Einkaufsliste“, „Streich Milch“
    function (s) {
      var m = s.match(/^hake?\s+(.+?)\s+ab$/i); if (m) return { text: weiter(m[1]) + ' abhaken' };
      m = s.match(re('^(?:(?:nimm|mach) )?(.+?) von (?:der|meiner|unserer) (\\S*liste)(?: (?:weg|runter|nehmen))*$')); if (m && !/^(was|streich|lösch|entfern)/i.test(s)) return { text: weiter(m[1]) + ' von der ' + m[2] + ' streichen' };
      m = s.match(/^(?:streich|streiche|lösch|lösche)\s+(.+)$/i) || s.match(/^(?:(?:nein|nee|ne|ach|ok|okay)[\s,]+)?(?:doch\s+)?kein(?:e|en)?\s+(.+?)(?:\s+(?:mehr|kaufen|holen|bitte))*$/i) || s.match(/^(?:(?:die|den|das)\s+)?(\S+(?:\s\S+)?)\s+(?:streichen|rausnehmen|entfernen)$/i) || s.match(re('^(?:(?:kannst du|nimm|mach|tu) )?(?:(?:bitte|mal) )*(?:(?:die|den|das) )?(.+?) (?:(?:bitte|wieder|doch) )*(?:runter|raus|weg)(?:nehmen|machen|streichen|tun)?$')) || s.match(re('^(?:(?:die|den|das) )?(.+?) (?:(?:lieber )?doch nicht|brauch(?:e|en)? (?:ich|wir) (?:doch )?nicht)(?: mehr)?$')); if (!m) return;   // auch „Doch keine Butter“ und „Butter doch nicht“
      var q = weiter(m[1]).toLowerCase(), l = (LISTEN.einkauf || []).filter(function (x) { var w = String(x.text).toLowerCase(); return !x.erledigt && (w === q || w.replace(/^\d+\s*(?:x\s+)?|\s+\d+(?:[.,]\d+)?\s*(?:€|euro)$/g, '') === q); });
      if (l.length && !bekannt().some(function (t) { return String(t.titel).toLowerCase().indexOf(q) >= 0; })) return { text: l[0].text + ' von der Einkaufsliste streichen' };
      if (!l.length && /(?:runter|raus)(?:nehmen|machen|streichen|tun)?$|^(?:streich|lösch)|streichen$/i.test(s) && ware(weiter(m[1])) && !gemeint(m[1])) return antwort('„' + gross(weiter(m[1])) + '“ steht nicht auf deiner Einkaufsliste.');
    },
    // „Stell einen Timer auf 10 Minuten“
    function (s) { var m = s.match(re('^(?:(?:stell|stelle|starte?|mach) )?(?:mir )?(?:bitte )?(?:einen |den )?timer (?:auf |für |von |in )?' + ZAHL + '\\s*' + EINHEIT + '$')) || s.match(re('^' + ZAHL + '\\s*' + EINHEIT + ' timer$')); if (m) return { text: 'In ' + spanne(m[1] + ' ' + m[2], true) + ' Minuten Timer' }; },
    // „Einkaufen heute um 17 Uhr“ ist ein Termin, keine Ware
    function (s) { var m = s.match(/^(einkaufen(?:\s+gehen)?|einkauf|shoppen)\s+(.+)$/i); if (m && nurZeit(m[2])) return { text: m[2] + ' Einkaufen gehen' }; },
    // „Wann hat Mama Geburtstag?“
    function (s) { var m = s.match(re('^wann (?:hat|ist) (?:denn )?(?:der geburtstag von )?(.+?)(?: geburtstag)?$')); if (m && /geburtstag/i.test(s) && !/\sgeburtstag/i.test(' ' + m[1])) return { text: 'Wann ist ' + m[1].replace(/^(meine|mein|die|der)\s+/i, '') + ' hat Geburtstag?' }; },
    // „Zahnarzt“ auf die Frage „Was soll ich eintragen?“
    function (s, frage) { var o = !frage && fragtNach(); if (!o || o.was !== 'was' || s.split(' ').length > 7 || EIGEN.test(s) || typeof apKaufArtikel === 'function' && apKaufArtikel(s) || window.apBefehl && apBefehl(s)) return; var e = lies(s), a = zeitArt(o.satz), z = zeitArt(s); if (nurZeit(s) ? !(a.tag && z.tag) && !(a.uhr && z.uhr) : e && e.frage === 'wann') return { text: o.satz + ' ' + s }; }
  ];

  // ── So schreiben Menschen wirklich ── ohne Uhrzeit, ohne Liste, als höfliche Frage. Kommt nach allem, was mit dem Gespräch davor zu tun hat
  function umgestellt(s) { return typeof apBitte === 'function' ? apBitte(s) : ''; }   // „Kannst du …?“ (parser.js)
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  // ── Vorarbeit ── Anrede, Dank und Zahlwörter weg, Wiederholungen in die Worte bringen, die der Kalender kennt. Danach erst schaut eine Regel hin
  var WT = '(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)', WOCHE = WT.slice(1, -1).split('|');
  var SERIE = re('(?:^|\\s)(?:jeden?|jedes|täglich|wöchentlich|monatlich|jährlich|werktags|wochenends|' + WT + 's|alle \\S+ (?:tage|wochen|monate|jahre))(?=[\\s,]|$)');
  function glatt(s) { return typeof apGlatt === 'function' ? klar(apGlatt(s)) : s; }

  // ── Erzählt statt aufgetragen ── „Oma hat angerufen“, „Müll schon rausgetragen“, „Kuchen schmeckt super“: Da gibt es nichts einzutragen
  var GETAN = /(?:^|\s)((?:[a-zäöüß]{2,9})?ge(?!(?:hen|ben|nießen|winnen|hören|stalten|nehmigen|wöhnen|schäft|sicht|wicht|richt|burt|halt|biet)$)[a-zäöüß]{2,}(?:t|en)|[a-zäöüß]{3,}iert|(?:[a-zäöüß]{2,4})?(?:ver|be|er|ent|zer|über|unter)(?!(?:reit|stimmt|haupt)$)[a-zäöüß]{2,}t|verloren|vergessen|verstanden|verschwunden|verschoben|überwiesen|unterschrieben|zerbrochen|bekommen|erhalten|begonnen|entschieden|gewesen|bestanden|verschlafen|beworben|verboten|verliehen|verglichen)$/;
  var NOCH_OFFEN = /(eingeladen|verabredet|angemeldet|gebucht|reserviert|geplant|angesetzt|vereinbart|ausgemacht|abgemacht|angekündigt|bestellt|bekommen|geschlossen|geöffnet|gesperrt|gesucht)$/, ESSBAR = /(?:gerieben|gehackt|geräuchert|getrocknet|gefroren|gemahlen|geschnitten|gesalzen|passiert|gemischt|geröstet|gekocht|mariniert|geschält|gekühlt)$/;
  var GEFUEHL = 'gut|super|toll|schön|lecker|köstlich|geschafft|bestanden|gewonnen|schlecht|mies|doof|blöd|müde|krank|gesund|kaputt|nett|lieb|lustig|traurig|glücklich|sauer|genervt|anstrengend|stressig|teuer|billig|kalt|warm|heiß|laut|klasse|spitze|geil|cool|mega|perfekt|prima|wunderbar|herrlich|spaß|leid|weh|egal|interessant|spannend|schwer|schwierig|zu \\S+';
  var NICHTS = ' Eingetragen habe ich nichts.', TAGWORT = '(?:tag|abend|woche|wochenende|morgen|nacht|zeit|wetter|essen|film|idee|feierabend|urlaub|ferien|feiertage?)';
  function gefuehl(s, mehr) { return antwort((/verlor|kaputt|krank|schlecht|mies|ausgefall|verpasst|müde|traurig|gestorben|vergess|leider|mist|blöd|doof|nerv|weh|schmerz|streng|stress|durchgefall|geklaut|gestohlen|unfall|gestürzt|gebroch|verspät|fehlt|kein|nicht|fieber/i.test(s) ? 'Das tut mir leid.' : re('(^|\\s)(' + GEFUEHL.slice(0, 64) + '|(schön|gut|toll|super)e?[rs]? ' + TAGWORT + ')(\\s|$)').test(s) ? 'Das klingt gut.' : 'Alles klar.') + NICHTS + (mehr || '')); }
  function aussage(s) {
    var m = s.match(GETAN), offen = (lies(s) || {}).frage === 'wann', hat = /(?:^|\s)(?:habe?|hat|haben|hatten?|bin|ist|sind|war(?:en)?|wurden?)(?=\s)/i.test(s), v, x;
    if (/^(?:was(?!\s+für)|wann|wie|wer|wen|wem|wo|warum|wieso|welche\S*|ob)\s|^(?:habe?\s+ich|haben\s+wir)\s/i.test(s) || /^(?:hat|ist|sind|waren?|bin)\s+(?:ich|wir|du|er|sie|es|der|die|das|[A-ZÄÖÜ]\S*)\s/.test(s.charAt(0).toLowerCase() + s.slice(1))) return;
    // „Oma anrufen vergessen“, „Ölwechsel ist fällig“: Das ist noch offen
    if (offen && (v = s.match(/^()(.+?)\s+(?:ist|sind|wäre|wären)\s+(?:(?:mal|jetzt|schon|wieder|langsam|bald|dringend)\s+)*(?:(?:über)?fällig|dran|nötig)$/i)) || (v = s.match(/^(.*?)[\s,]*(?:^|\s)(?:(?:ganz|total|leider|schon\s+wieder|fast)\s+)*vergessen(?:[\s,]+(.+))?$/i)) && !/nicht\s+(?:\S+\s+)?vergessen/i.test(s)) {
      x = grundform(weiter((v[2] || v[1]).replace(/^(?:ich|wir)\s+/i, '').replace(/(^|\s)(?:habe?n?(?:\s+(?:ich|wir))?|gestern|heute|mist|oh|ups)(?=[\s,]|$)/gi, ' ').replace(/^[\s,]+|[\s,]+$/g, ''))); if (!x || x.split(' ').length > 7) return;
      return fragen('Soll ich es aufschreiben, damit es nicht untergeht?', [waren(x) || /\skaufen$/.test(x) ? 'Setz ' + x.replace(/\s+kaufen$/, '') + ' auf die Einkaufsliste' : gross(x) + ' auf die To-do-Liste']);
    }
    if (m && !/(?:gekauft|besorgt|nicht\s+(?:\S+\s+)?vergessen)$/.test(s) && (hat ? !NOCH_OFFEN.test(s) : offen && s.split(' ').length > 1 && s.split(' ').length < 9 && !ESSBAR.test(s) && !/(?:^|\s)(?:wird|werden|soll|muss)\s/i.test(s))) {
      // Steht es als To-do da, ist es jetzt erledigt: „Müll rausgebracht“
      x = (LISTEN.todo || []).filter(function (l) { var w = String(l.text).toLowerCase().split(' '), t = w.pop(); return !l.erledigt && (m[1].replace(/ge(?=[a-zäöüß]{2,}(?:t|en)$)/, '').charAt(0) === t.charAt(0) || m[1] === 'gemacht') && w.some(function (y) { return y.length > 2 && (' ' + s.toLowerCase() + ' ').indexOf(' ' + y + ' ') >= 0; }); });
      return x.length === 1 && (!hat || /^(?:ich|wir|habe?)\s|\shabe?n?\s+(?:ich|wir)\s/i.test(s)) ? { text: x[0].text + ' erledigt' } : gefuehl(s);
    }
    if (re('^(?:ich|wir) komme?n? (?:(?:heute|morgen|wohl|leider|etwas|ein bisschen) )*(?:später|früher|nicht)$').test(s)) return gefuehl(s);
    if (re('^(?:(?:ich|wir) wünsche?n? (?:dir|euch) )?(?:(?:noch )?einen |ein )?schöne[ns]? ' + TAGWORT + '(?: (?:noch|dir|euch|auch))*$').test(s)) return antwort('Danke, dir auch.');
    if (re('^(?!guten?\\s)(?:(?:was|so) (?:für )?)?(?:ein(?:e|en)? |endlich )?(?:(?:schön|toll|gut|blöd|lang|anstrengend|wunderbar|super|mies|stressig)e?[rsn]? )+' + TAGWORT + '$|^endlich (?:' + TAGWORT + '|frei)$|^(?:so ein|was für ein)e? \\S+$').test(s) ||
      !/\d/.test(s) && re('(?:^|\\s)(?:ist|sind|war|waren|schmeckt|schmecken|schmeckte|tut|tun|riecht|klingt|nervt|macht|sieht|fühlt|gefällt|bin) (?:\\S+ ){0,4}(?:' + GEFUEHL + ')$').test(s) ||
      !/\d{1,2}(?::\d{2})?\s*uhr|\d\.\s*\d/i.test(s) && /^(?:ich|wir|die|der|das|es|heute|gestern|vorhin)\s+(?:\S+\s+){0,3}?(?:war|waren|hatten?|wurden?|ging|kam|musste|konnte|gab)\s/i.test(s) ||
      re('^(?:ich|wir) (?:freue?n? (?:mich|uns)|glaube?n?|finde?n?|hoffe?n?|hasse?n?|vermisse?n?)\\s|^(?:ich )?habe? (?:(?:so|totale?n?|voll|echt|heute|etwas|ein bisschen|keine?n?) )*(?:hunger|durst|angst|fieber|husten|schnupfen|\\S*schmerzen|recht|glück|pech|spaß|stress|muskelkater|heimweh|feierabend|ahnung|hoffnung)$|^(?:so )?ein mist$').test(s) || offen && /^es\s+(?!gibt|fehl|geht\s+um)\S+t(?:\s|$)/i.test(s)) return gefuehl(s);
    if (re('^(?:ich|wir) \\S+ keine?[nr]? \\S+ mehr$|^(?!was|wer)\\S+ fehl(?:t|en|st) (?:mir|uns)(?: (?:so|sehr))*$').test(s)) return gefuehl(s);
    if (re('^(?:(?:am|letzten?|letztes|vorigen?|vergangenen?) )*(?:' + WOCHE.join('|') + '|woche|wochenende|monat|jahr) (?:war|waren|hatten?|gab|ging|musste|konnte|kam) ').test(s)) return gefuehl(s);   // „Am Montag war ich beim Arzt“
    if (/^(?:gar\s+)?keine?n?\s+(?:lust|bock|zeit|kraft|nerven)\s+\S/i.test(s) || offen && /^(?:ich|wir)\s+(?:will|möchte|mag|kann|wollen|möchten|können)\s+(?:\S+\s+){0,4}?(?:nicht|kein\S*)\s+\S/i.test(s)) return antwort('Musst du auch nicht.' + NICHTS);
  }
  var DATUM = '\\d{1,2}\\.\\s*(?:\\d{1,2}\\.?|(?:' + MONAT + '))(?:\\s*\\d{4})?';
  var FRUEH = /(^|\s)(aufstehen|losfahren|frühschicht|frühstück\S*|sonnenaufgang)(\s|$)/i, FAHRPLAN = /(^|\s)(\S*flug|flieger|zug|ice|ic|re|\S*bahn|\S*bus|abfahrt|boarding|check-?in|fähre|flughafen|bahnhof)(\s|$)/i;
  var ABENDS = /(^|\s)(kino|theater|oper|musical|konzert|party|disco|club|bar|stammtisch|dinner|\S*abend|abend(?:essen|brot)|feierabend\S*|essen|essen\s+gehen|trinken\s+gehen|was\s+trinken|tatort)(\s|$)/i, STUNDE = '(\\sum |^um |\\s(?=(?:halb|viertel|dreiviertel|kurz) ))((?:halb|viertel (?:vor|nach)|kurz (?:vor|nach)|dreiviertel) )?(sechs|sieben|acht|neun|zehn|[6-9]|10)([:.](?:15|30|45))?(\\s*uhr)?(?=\\s|$)';
  function kennt(name) { var q = weiter(String(name || '')).toLowerCase(); return q.length > 2 && bekannt().some(function (t) { return new Date(t.start) > new Date() && String(t.titel).toLowerCase().indexOf(q) >= 0; }); }
  function grundform(t) { return t.replace(/(^|\s)(ab|an|auf|aus|ein|weg|mit|nach|vor|zurück|los|her|hin|raus|rein|runter|hoch|fertig|um)zu([a-zäöüß]{3,}n)$/i, '$1$2$3').replace(/\szu\s+([a-zäöüß]{3,}n)$/i, ' $1'); }   // „abzugeben“ → „abgeben“
  var BITTEND = { 'trägst': 'Trag', schreibst: 'Schreib', machst: 'Mach', merkst: 'Merk', 'löschst': 'Lösch', verschiebst: 'Verschieb', verlegst: 'Verschieb', streichst: 'Streich', setzt: 'Setz', packst: 'Pack', notierst: 'Notier', sagst: 'Sag', stellst: 'Stell', zeigst: 'Zeig', planst: 'Plan', nimmst: 'Nimm', tust: 'Tu' };
  // Fragen, ob AP sich wirklich meldet. 1: „Muss AP dafür offen sein?“, 2: „Vergisst du das auch nicht?“
  var MELDUNG = '(?:erinnerung|mitteilung|benachrichtigung|meldung|nachricht|push\\S*|wecker|alarm|klingeln|ton|bescheid|info)(?:en)?';
  var VERLASS = re('^(?:(?:und|aber|ok|okay|also|ach|sag mal|heißt das) )*(?:' + [
    '(?:klingel|bimmel|piep|vibrier|läute|brumm)\\S*t (?:es|das|da|du|ap|dann|die app|mein handy|das handy|mein telefon|das telefon|mein iphone|das iphone|was|etwas)(?: .*)?',
    '(?:erinnerst|weckst|warnst|benachrichtigst|informierst) du (?:mich|uns)(?: .*)?', 'meldest du dich(?: .*)?', '(?:erinnert|weckt|benachrichtigt) (?:mich )?(?:ap|die app|das handy|jemand|mich)(?: .*)?', 'meldet sich (?:ap|das handy|die app)(?: .*)?',
    '(?:sagst|gibst) du (?:(?:mir|uns|dann|auch|rechtzeitig|vorher) )*bescheid(?: .*)?', '(?:werde|werden) (?:ich|wir) (?:.* )?(?:erinnert|benachrichtigt|geweckt|gewarnt)(?: .*)?',
    '(?:höre?|merke?|bekomme?|kriege?|seh|sehe) (?:ich|man) (?:.*(?:' + MELDUNG + ')|(?:das|es|was|etwas|davon was) (?:auch |dann |trotzdem |überhaupt )*(?:wenn|obwohl|im|in|nachts|mit|ohne)).*', '(?:kommt|kommen|geht|gehen|klappt|funktioniert|funktionieren|läuft|gibt es|gibts) (?:(?:da|dann|auch|die|das|eine|einen|meine|mit|der|den|deine) )*' + MELDUNG + '(?: .*)?',
    'wenn (?:ap|die app|das handy|mein handy|der bildschirm|das telefon) (?:(?:mal|dann|gerade) )*(?:zu|aus|gesperrt|lautlos|stumm|geschlossen|in der (?:hosen)?tasche)(?: (?:ist|bleibt))?', '(?:kann|könnte|darf) (?:ich|man) (?:mich|sich) (?:.* )?verlassen', 'ist (?:auf .+|darauf|da) verlass(?: drauf)?', 'bist du (?:da )?(?:zuverlässig|sicher)',
    '((?:muss|soll) (?:ap|die app|das handy|es|ich ap|ich die app|ich das handy|ich das|ich es) (?:(?:dafür|dazu|dann|denn|immer|auch|die ganze zeit|den ganzen tag|nachts|ständig) )*(?:offen|an|auf|geöffnet|laufen|anlassen|aufhaben|online)(?: (?:sein|bleiben|lassen|haben|halten))?)',
    '(vergisst du (?:(?:das|es|ihn|sie|mich|den termin|die|auch|wirklich|sicher|bestimmt|echt) )*nicht|denkst du (?:(?:auch|wirklich|sicher|bestimmt|echt) )*(?:dar?an|dran|an alles))'
  ].join('|') + ')$');
  var UMFORMEN = [
    // „Neuer Friseurtermin Freitag 10 Uhr“: neu ist der Termin, nicht der Friseur
    function (s) { return s.replace(/^(?:einen?\s+)?neuen?r?\s+(\S{3,}?)-?termin(?=\s)/i, '$1'); },
    // „Lösch den Friseurtermin“, wenn er im Kalender Friseur heißt
    function (s) { return s.replace(/(\S{3,}?)-?termin(?=\s|$)/i, function (x, n) { return kennt(n) && !kennt(x) ? n : x; }); },
    // „Steuererklärung bis 31.7. abgeben“: der letzte Tag gehört in den Kalender
    function (s) { var m = !/hausaufgabe/i.test(s) && s.match(re('^(.+?) (?:spätestens )?bis (?:zum |spätestens )?(' + DATUM + '|' + WANN + ') ([a-zäöüß]+n)$')); return m && (lies(s) || {}).frage === 'wann' && m[1].replace(/^(?:ich|wir)\s+(?:muss|müssen|soll|sollen)\s+(?:noch\s+)?/i, '') + ' ' + m[3] + ' ' + (/^\d/.test(m[2]) ? 'am ' : '') + m[2]; },
    function (s) { return s.replace(/^trag\s+ein:\s+/i, ''); },
    // „Erinnerst du mich morgen um 9 an die Tabletten?“, „Weckst du mich um 7?“: als Frage gestellt, als Bitte gemeint. Ohne Zeit siehe VERLASS
    function (s) {
      var m = s.match(/^(?:(?:und|aber|bitte)\s+)?(erinnerst|weckst)\s+du\s+(mich|uns)\s+(?:(?:bitte|auch|dann|noch|mal)\s+)*(.+)$/i), z; if (!m) return; z = zeitArt(m[3]);
      return (z.uhr || z.tag || /^an\s/i.test(m[3]) && !gemeint(m[3])) && !/\s(?:wenn|obwohl|falls)\s/i.test(m[3]) && (/^w/i.test(m[1]) ? 'Weck ' : 'Erinnere ') + m[2] + ' ' + m[3];
    },
    // „Trägst du mir morgen um 9 Zahnarzt ein?“, „Löschst du den Friseur?“
    function (s) {
      var m = s.match(/^(?:(?:und|bitte|dann)\s+)?(\S+)\s+du\s+(?:(?:bitte|auch|noch|mal)\s+)*(.+)$/i), b = m && BITTEND[m[1].toLowerCase()];
      return b && !(b === 'Sag' && !/\sab$/i.test(m[2])) && glatt(b + ' ' + m[2]);
    },
    // „Mach mir einen Termin beim Friseur am Freitag um 10“: „einen“ heißt neu, auch wenn schon ein Friseur im Kalender steht
    function (s) {
      var m = s.match(/^(?:(?:mach|vereinbar|erstell|leg|plan|trag|notier|setz|schreib|buch|speicher)e?|(?:kannst|könntest|würdest|magst)\s+du|ich\s+(?:brauche?|habe?|möchte|will|hätte\s+gern|bekomme?|kriege?))\s+(?:(?:mir|uns|bitte|mal|doch|noch|jetzt|gern|ap)\s+)*(?:einen?|['’]?nen?)\s+(?:(?:neuen|weiteren|anderen)\s+)?termin[:,]?\s+(.+?)(?:\s+(?:ein|an|aus|auf|rein|fest|machen|eintragen|anlegen|vereinbaren|ausmachen|erstellen|buchen|notieren|aufschreiben|reinschreiben|bekommen|gekriegt|haben))?$/i);
      if (!m && (m = s.match(/^(?:ich|wir)\s+(?:habe?n?|brauche?n?|bekomme?n?|kriege?n?)\s+(.+?)\s+(?:einen?|['’]?nen?)\s+(?:(?:neuen|weiteren)\s+)?termin(\s.+)?$/i))) return 'Termin ' + m[1] + (m[2] || '');   // „Ich hab morgen einen Termin“
      return m && 'Termin ' + m[1].replace(re('^für (?=(?:den |die |das )?(?:\\d|heute|morgen|übermorgen|' + WT + '))'), '');
    },
    // „Hast du den Friseur eingetragen?“, „Steht der Friseur schon drin?“
    function (s) { var m = s.match(re('^(?:hast du|habe? ich|ist|steht) (?:(?:der|die|das|den|dem|mein\\S*|unser\\S*) )?(.+?) (?:(?:schon|auch|jetzt|wirklich|richtig|bereits) )*(?:eingetragen|drin|notiert|gespeichert|im kalender|aufgeschrieben|gemerkt)$')); return m && !/\d/.test(m[1]) && m[1].split(' ').length < 4 && !/^(?:was|es|alles|etwas)$/i.test(m[1]) && 'Wann ist ' + gross(m[1]) + '?'; },
    // „Steffi hat gesagt, sie kommt am Samstag“, „Theater am 9.1. Beginn 19:30“
    function (s) { var m = s.match(re('^(\\S+(?: \\S+)?) (?:hat (?:gesagt|geschrieben|gemeint)|sagt|meint|schreibt),? (?:dass )?(?:er|sie) (.+)$')); return m && zeitArt(m[2]).tag ? m[1] + ' ' + m[2] : s.replace(/\s(?:beginn|start)\s+(?:um\s+)?(?=\d{1,2}(?::\d\d|\s*uhr))/i, ' um '); },
    // „Freitags immer Bier kaufen“: das Immer steckt schon in der Wiederholung
    function (s) { return SERIE.test(s) && s.replace(/\simmer(?=\s)/i, ''); },
    // „Der Termin beim Friseur soll um 15 Uhr sein“, „Der Skatabend verschiebt sich auf Donnerstag“
    function (s) {
      var m = s.match(re('^(?:(?:der|die|das|mein\\S*|unser\\S*) )?(?:termin (?:beim?|mit|zu[mr]?|für) (?:de[rmn] )?)?(.+?) (?:soll|sollte|muss) (?:(?:jetzt|doch|lieber|erst|schon|nun|bitte) )*(.+?) (?:sein|stattfinden|beginnen|anfangen|starten|losgehen)$')); if (m && kennt(m[1]) && nurZeit(m[2])) return 'Verschieb ' + m[1] + ' auf ' + m[2].replace(/^um\s+/i, '');
      m = s.match(re('^(?:(?:der|die|das|mein\\S*|unser\\S*) )?(.+?) (?:(?:verschiebt|verlegt) sich(?: (?:jetzt|leider|doch))*|verschieben|verlegen|(?:(?:ist|wird|wurde) )?(?:verschoben|verlegt)) (um|auf|nach) (.+)$')); return m && 'Verschieb ' + m[1].replace(/^termin\s+/i, '') + ' ' + m[2] + ' ' + m[3];
    },
    // „Karten für den 3. März besorgen“: Der Tag gehört zu den Karten
    function (s) { var m = s.match(re('^(.+? für (?:den )?(?:' + DATUM + ')) (besorgen|kaufen|holen|bestellen|buchen|reservieren)$')); return m && (/^(?:besorg|kauf|hol)/i.test(m[2]) ? 'Setz ' + m[1] + ' auf die Einkaufsliste' : m[1] + ' ' + m[2] + ' auf die To-do-Liste'); },
    // „Pack Butter auf den Zettel“, „Kommt noch Salz auf die Liste“
    function (s) { var m = s.match(re('^((?:kommt|kommen|gehört|gehören|pack|tu|mach|schmeiß|hau)e? )?(?:(?:da|es|noch|auch|bitte|mal|mir|schnell) )*(.+?) (?:(?:noch|auch|mit|bitte) )*auf (?:die|den|meinen?|unseren?) (?:einkaufs)?(liste|zettel)$')); return m && (m[1] || /z/i.test(m[3])) && 'Setz ' + weiter(m[2]) + ' auf die Einkaufsliste'; },
    // „Mach aus Friseur Barbier“
    function (s) { var m = s.match(re('^(?:be)?nenne? (?:(?:den|die|das) )?(.+?)(?: um)?(?: (?:in|zu))? (.+?)(?: um)?$')) || s.match(re('^mache? aus (?:dem |der )?(.+?) (\\S+)$')) || s.match(re('^(?:der |die |das )?(.+?) (?:heißt|soll) (?:jetzt |nun |ab jetzt )?(.+?)(?: heißen)?$')); return m && kennt(m[1]) && !nurZeit(m[2]) && !/^(auf|um|am|wo|was)\s/i.test(m[2]) && m[1] + ' umbenennen in ' + m[2]; },
    // „Neuer Termin morgen 10 Uhr“: das Neue ist kein Name
    function (s) { return s.replace(/^(?:einen?\s+)?neuer?n?\s+(?=termin\s)/i, ''); },
    // „nen Termin“, „ans Mittagessen“
    function (s) { return s.replace(/(^|\s)'?ne[nm]\s/gi, '$1einen ').replace(/\sans\s/gi, ' an das ').replace(/(^|\s)'?ner\s/gi, '$1einer '); },
    // „Kino um 8“ ist abends. Der Parser nimmt sonst acht Uhr früh
    function (s) { if (ABENDS.test(s) && !/(früh|morgens|vormittag|mittag|abends|nachts|heute\s+abend|tag\s*abend|morgen\s+abend|uhr\s+abend)/i.test(s)) return s.replace(re(STUNDE), function (x, um, halb, h, min) { return um + (halb || '') + h + (min || '') + ' Uhr abends'; }); },
    // „Mit Papa Auto abholen Samstag 10 Uhr“
    function (s) {
      var m = s.match(/^[Mm]it\s+((?:(?:meine[rmn]?|der|dem|den)\s+)?\S+(?:\s+und\s+(?:(?:meine[rmn]?|der|dem|den)\s+)?[A-ZÄÖÜ]\S*)?)\s+(.+)$/), e = m && lies(m[2]); if (m && nurZeit(m[2])) return 'Treffen mit ' + m[1] + ' ' + m[2]; if (!e || e.fehler) return;
      return m[2].charAt(0).toUpperCase() + m[2].slice(1) + ' mit ' + m[1];
    },
    // „Sag mir in 10 Minuten Bescheid wegen der Pizza“, „Bitte um 20 Uhr an Tabletten denken“, „Für morgen Grillfleisch kaufen“
    function (s) {
      var m = s.match(re('^(?:bitte )?(?:sag|gib) (?:mir|uns) (.+?) bescheid,? (?:wegen|für) (.+)$')) || s.match(/^(?:bitte\s+)?(.*?)\s*\ban\s+(.+?)\s+denken$/i); if (m) return m[1] ? 'Erinnere mich ' + m[1] + ' an ' + m[2] : 'Denk an ' + m[2];
      m = s.match(re('^für (' + WANN + ') (.+?) (?:ein)?kaufen$')); if (m) return m[2] + ' einkaufen';
    },
    // „Zug 6:42“ fährt am Morgen. Der Parser denkt bei kleinen Zahlen an den Nachmittag
    function (s) {
      if (/(abend|nachmittag|nacht|\smittag)/i.test(s) || !FRUEH.test(s) && !FAHRPLAN.test(s)) return;
      var r = s.replace(/(^|\s)([1-9])([:.]\d{2})(?=\s|$)/g, function (x, v, h, m) { return v + '0' + h + m.replace('.', ':'); }); if (FRUEH.test(s)) r = r.replace(/(\s)halb\s+([5-9]|10)(?=\s|$)/i, function (x, v, h) { return v + '0' + (h - 1) + ':30'; }).replace(/(\sum\s+)([3-9])(?:\s*uhr)?(?=\s|$)/i, function (x, v, h) { return v + '0' + h + ':00'; }); return r;
    },
    // „Meeting heute in einer Stunde“: das Heute steckt schon drin
    function (s) { var m = s.match(re('^(.*?)\\s*(?:^|\\s)heute(?=\\s)(.*\\sin (?:' + ZAHL + '|einer|einem)\\s*(?:min|std|stund|h\\b).*)$')); return m && (m[1] + m[2]).trim(); },
    function (s, frage) { return !frage && typeof apGeburt === 'function' && apGeburt(s); },
    // „Ich geh morgen um 8 zum Arzt“, „Ich fahre am Freitag nach Berlin“: der Termin heißt Arzt und Fahrt nach Berlin
    function (s) {
      var m = s.match(/^(?:ich\s+)?(gehe?|bin|fahre?|fliege?|treffe?|bekomme?|kriege?)\s+(?!(?:ich|wir|du|es)\s)(?:mich\s+)?(.+)$/i), w = m && m[1].toLowerCase(), e = m && lies(m[2]), z = m && zeitArt(m[2]); if (!e || e.fehler || !z.tag && !z.uhr) return;
      return /^geh/.test(w) ? m[2].replace(/\s(ins|(?:in|auf)\s+(?:die|den|das)|zu[mr]?)\s+(?=\S+$)/i, ' ') : (/^fahr/.test(w) ? 'Fahrt ' : /^flieg/.test(w) ? 'Flug ' : /^treff/.test(w) ? 'Treffen ' : '') + m[2];
    },
    // „Zahnarzttermin eintragen“: dann fehlt nur noch das Wann
    function (s) { var m = s.match(re('^(?:(?:ich|wir) (?:möchten?|will|wollen|muss|müssen) )?(?:(?:einen?|den|meinen?) )?(.+?) (?:eintragen|einplanen|anlegen|erstellen)$')); return m && !/(^|\s)(termin|eintrag|liste|erinnerung|konto|passwort|gewohnheit|aufgabe)$/i.test(m[1]) && m[1]; },
    // „Trag mir morgen 10 Uhr Zahnarzt ein“, „Setz Zahnarzt auf Montag 9 Uhr“, „Schreib Milch auf“
    function (s) {
      var m = s.match(/^(?:trage?|schreibe?|notiere?|speichere?|merke?)\s+(?:dir|mir|uns|bitte|mal)\s+(.+?)(?:\s+(?:ein|auf))?$/i) || s.match(/^(?:schreibe?|trage?)\s+(.+?)\s+(?:auf|ein)$/i) || s.match(/^notiere?[:,]?\s+(.+)$/i) || s.match(re('^(?:schreibe?|notiere?) (?:dir |mir |bitte )*auf\\s*[:,]? (?!(?:die|den|meine|unsere)\\s)(.+)$')); if (m && !/(^|\s)(auf|in|zu)\s+(die|den|meine|meinen|unsere)\s/i.test(m[1])) return m[1].replace(/^[:,]\s*/, '');
      m = s.match(re('^(?:setze?|lege?|plane?|packe?|mache?) (?:mir )?(.+?) (?:auf|für) (.+)$')); if (m && nurZeit(m[2]) && !/^(ihn|es|das|den|sie|die|den\s+termin)$/i.test(m[1]) && !kennt(m[1])) return weiter(m[1]) + ' ' + m[2];
    }
  ];
  function umgeformt(s, frage) { for (var i = 0; i < UMFORMEN.length; i++) { var r = UMFORMEN[i](s, frage); if (r && r !== s) return r; } return ''; }
  // „Fisch auftauen“ ist eine Aufgabe: Hinten steht klein geschrieben ein Tunwort, das selbst keine Ware ist
  function bild(t) { return !!(window.apSymbole && apSymbole.name && apSymbole.name(t)); }
  function tut(t) {
    var w = t.split(' '), l = w[w.length - 1], v = w[w.length - 2] || ''; return w.length > 1 && /^[a-zäöüß]{3,}(?:en|ern|eln|tun)$/.test(l) && !bild('x ' + l) && !GETAN.test(l) && !AUCH.test(l) &&
      !/^(?:\d.*|für|ohne|gegen|mit|aus|in|im|von|vom|zum|zur|und|oder|die|der|den|(?:neu|alt|klein|groß|rot|grün|gelb|weiß|schwarz|braun|frisch|süß|dick|dünn|lang|kurz|halb|ganz|bunt|scharf|mild)e[nrs]?)$/.test(v) && !/^(?:flaschen|packungen|dosen|tüten|kisten|scheiben|tafeln|rollen|tuben|schalen|stangen|zehen)$/.test(l);
  }
  var MITWEM = /(^|\s)(mit|bei|beim|für|zum|zur|zu|im|in|am|an|auf|um|ab|bis|nach|vor|von|ich|wir|du|er|sie|es|ist|sind|war|nicht|kein\S*|schon|immer|doch|aber|oder|mag|liebe)\s/i;
  var AUCH = /(^|\s)(babybrei|klebeband|briefmarken?|zeitung|zeitschriften?|ibuprofen|schuhe|socken|unterhosen|strümpfe|handschuhe|t-?shirts?|hosen?|jacke|ladekabel|druckerpatronen?|druckerpapier|stifte|hefte?|collegeblock|ordner|briefumschläge)$/i;   // haben kein Bild, gehören aber eindeutig in den Einkauf
  function ware(t) { return (bild(t) || AUCH.test(t)) && !tut(t) && !MITWEM.test(t) && t.split(' ').length < (/^(?:\d|ein|zwei|drei|halb)/i.test(t) ? 8 : 5); }
  function posten(s) { return window.apRegale && apRegale.posten ? apRegale.posten(s) : s.split(/\s*,\s*|\s+und\s+/i).filter(Boolean); }   // einzelne Sachen, auch ohne Komma: regale.js
  function waren(s) { var l = posten(s); return l.length > 0 && l.length <= 25 && l.every(ware); }
  // ── Einkauf ── Sagt der Satz, dass etwas fehlt (apRegale.bedarf), kommt auch mit auf die Liste, was AP nicht als Ware kennt. Im Zweifel fragt AP
  function einkauf(s, nackt) {
    var R = window.apRegale, m, w = s, art = 1, l, da, tg = wannWort(s), dazu = ''; if (!R || !R.bedarf || zeitArt(s.replace(/halb\s+und\s+halb/i, '')).uhr) return;
    if (nackt && (m = s.match(re('^(?!(?:ich|wir|es|das|man) )(?:(?:der|die|das|unser\\S*|mein\\S*) )?(\\S+) braucht (?:(?:noch|mal|wieder|dringend|bald|eine?n?) )*(.+)$')))) return ware(m[2]) ? setz([gross(m[2]) + ' für ' + m[1]]) : undefined;
    if (!nackt) { if (!(m = R.bedarf(s))) return; w = m.was; art = m.art; }
    if (tg) { if (art && !re('(?:für|bis) ' + tg).test(s)) return; dazu = ' für ' + tg.replace(/^am\s+/i, ''); w = klar((' ' + w + ' ').replace(re(' (?:(?:für|bis) )?' + tg + '(?= )'), ' ').replace(/^\s+(?:(?:noch|auch|wieder)\s+)+/i, '')); }
    l = posten(w); da = l.filter(ware).length; if (!l.length || l.length > 25 || l.some(function (t) { return (art === 1 && m || !ware(t)) && R.keine.test(t) || !ware(t) && (tut(t) || t.split(' ').length > 6 || !/(^|\s)[A-ZÄÖÜ]/.test(t) && s !== s.toLowerCase()); })) return;
    if (!dazu && (typeof apKaufArtikel === 'function' && apKaufArtikel(s) || window.apBefehl && apBefehl(s) && !/\s(?:muss|müssen|kommt|kommen|gehör\S*)\s/i.test(s)) && l.join() === w.split(/\s*,(?!\d)\s*|\s+und\s+/i).join()) return { text: s.replace(/^(kaufe?|besorge?)\s+(?:(?:bitte|noch|mal)\s+)+/i, '$1 ') };   // versteht der Motor von allein
    if (art > 1 || da === l.length || !art && (da || /(?:^|\s)(?:noch|wieder)\s/i.test(s)) || l.length > 2 && da * 3 >= l.length * 2 || !nackt && da * 2 >= l.length) return setz(l.map(function (t) { return t + dazu; }));
    if (!art && l.length < 4 || !nackt && art < 2 && /(?:leer|knapp|zu ende|zur neige)$/i.test(s) || nackt && da && l.length > 1 && !tg && l.every(function (t) { return t.split(' ').length < 4; })) return fragen('Soll das auf die Einkaufsliste?', ['Setz ' + l.join(', ') + dazu + ' auf die Einkaufsliste', gross(l.join(', ')) + ' auf die To-do-Liste']);
  }
  function setz(l) {   // was schon draufsteht, kommt nicht doppelt
    var da = (LISTEN.einkauf || []).map(function (x) { return x.erledigt ? '' : String(x.text).toLowerCase(); }), x = l.filter(function (t) { return da.indexOf(t.toLowerCase()) >= 0; }), n = l.filter(function (t) { return x.indexOf(t) < 0; }), schon = x.length && '„' + gross(aufzaehlen(x)) + '“ steht schon ';
    return n.length ? { text: 'Setz ' + n.join(', ') + ' auf die Einkaufsliste', notiz: schon ? schon + 'drauf.' : undefined } : antwort(schon + 'auf deiner Einkaufsliste.');
  }
  // Ohne Uhrzeit ergeben die keinen Sinn, da fragt AP lieber nach dem Wann
  var BRAUCHT_ZEIT = /(gehen|treffen|trinken|essen|feiern|spielen|schauen|gucken|fahren|fliegen|reisen|besuchen|schwimmen|joggen|laufen|trainieren|turnen|tanzen|grillen|frühstücken|schlafen|wandern|shoppen|zocken|kommen|sein|haben|werden)$/i;
  function sollich() { var o = fragtNach(); return !!o && o.was === 'was'; }   // „Und was soll ich eintragen?“: dann ist jeder Satz die Antwort darauf
  function wannWort(s) { var m = s.match(re('(?:^|\\s)(' + WANN + ')(?=\\s|$)')); return m && m[1]; }
  // „Wann habe ich morgen Zeit?“: die Lücken zwischen den Terminen, von 8 bis 22 Uhr
  function freieZeit(d) {
    return { vorschau: ['kal', 'Ich schaue, wann du Zeit hast'], holen: function () {
      var tagAb = new Date(d.getFullYear(), d.getMonth(), d.getDate()), a = new Date(+tagAb), z = new Date(+tagAb), wort = tag(d).replace(/^am\s/, 'Am ').replace(/^./, function (c) { return c.toUpperCase(); }); a.setHours(8); z.setHours(22); if (new Date() > a) a = new Date(Math.ceil(Date.now() / 9e5) * 9e5);
      return termine(tagAb, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)).then(function (l) {
        var ganz = l.filter(function (t) { return t.ganz; })[0], luecken = [], bis = a, dazu = ganz ? ' Ganztägig steht „' + ganz.titel + '“ da.' : ''; if (a >= z) return { typ: 'text', text: 'Heute ist nicht mehr viel übrig. Frag mich nach morgen.' };
        l = l.filter(function (t) { return !t.ganz && !(window.apNurErinnern && apNurErinnern(t)) && new Date(t.ende || t.start) > a && new Date(t.start) < z; }).sort(function (x, y) { return new Date(x.start) - new Date(y.start); });
        if (!l.length) return { typ: 'text', text: wort + (a.getHours() > 8 ? ' hast du nichts mehr vor.' : ' hast du den ganzen Tag Zeit.') + dazu };
        l.forEach(function (t) { var s = new Date(t.start), e = new Date(t.ende || t.start); if (s - bis >= 18e5) luecken.push([bis, s]); if (e > bis) bis = e; }); if (z - bis >= 18e5) luecken.push([bis, z]);
        return { typ: 'text', text: (luecken.length ? wort + ' hast du Zeit: ' + aufzaehlen(luecken.map(function (x) { return +x[0] === +a ? 'bis ' + uhr(x[1]) : +x[1] === +z ? 'ab ' + uhr(x[0]) : 'von ' + uhr(x[0]) + ' bis ' + uhr(x[1]); })) + ' Uhr.' : wort + ' ist alles voll.') + dazu };
      });
    } };
  }
  function KONTO() { try { return localStorage.getItem('ap_gast') === 'konto'; } catch (e) { return false; } }
  function daten() { var g = typeof GAST !== 'undefined' && GAST; return KONTO() ? 'In deinem AP-Konto, auf einem Server in Frankfurt, und auf deinen Geräten. Keine Werbung, kein Verkauf.' : g ? 'Nur auf diesem Gerät, in diesem Browser. Eine Kopie als Datei bekommst du in den Einstellungen unter „Datensicherung“.' : 'In deinem eigenen Google-Konto und auf diesem Gerät.'; }
  // Fragen zur Bedienung: [worum es geht, Antwort, Seite der Einstellungen]
  function aufsHandy() { return window.apGast && apGast.behalten && apGast.behalten() ? 'Ich zeig dir, wie das geht.' : 'Öffne AP im Browser deines Handys und leg es dort auf den Home‑Bildschirm.'; }
  var BEDIENUNG = [
    [/(installier|home.?bildschirm|app\s?store|playstore|play\s?store|herunterlad|runterlad|download|auf\s+(?:mein|das|dem|meinem)\s+(?:handy|iphone|android))/, /./, aufsHandy, function () { if (window.apGast && apGast.behalten && apGast.behalten()) apGast.behalte(); }],
    [/(dunkel|hell|design|farbe|schrift|hintergrund|aussehen)/, /./, 'Hier stellst du das Aussehen ein.', 'aussehen'],
    [/(ohne|kein|offline)/, /(internet|netz|wlan|empfang|offline)/, function () { return KONTO() || typeof GAST === 'undefined' || !GAST ? 'Ja. Neues bleibt hier gespeichert und geht raus, sobald du wieder online bist.' : 'Ja. Alles liegt auf diesem Gerät und läuft auch ohne Internet.'; }],
    [/(ipad|tablet|laptop|computer|handy|iphone|android|gerät|\bpc\b|\bmac\b|windows)/, /(benutz|nutz|öffn|läuft|geht|funktion|verwend|auch|mehrere)/, 'Ja, öffne AP dort im Browser. Ohne Konto fängst du dort leer an, mit AP\u2011Konto ist alles da.'],
    [/(^wo\s|finde|zurück\s+zu|^wie\s.*(?:sehe|anzeig|anschau))/, /(listen?|einkauf|to-?dos?|aufgaben)/, 'Unten in der Leiste, das dritte Zeichen. Oder du fragst mich einfach „Was brauche ich noch?“', function () { zeigeAnsicht('einkauf'); }],
    [/(^wo\s|finde|^wie\s.*(?:sehe|anzeig|anschau))/, /(termine?|kalender|monat|woche)/, 'Unten in der Leiste, das zweite Zeichen. Oder du fragst mich einfach „Was steht morgen an?“', function () { zeigeAnsicht('kal'); }],
    [/(lösch|absag|entfern|streich|weg)/, /(termin|eintrag|erinnerung|kalender)/, 'Tippe den Termin an und dann auf Löschen. Oder schreib es mir, zum Beispiel „Zahnarzt absagen“.'],
    [/(änder|verschieb|verleg|bearbeit|umbenenn)/, /(termin|eintrag|erinnerung|uhrzeit)/, 'Tippe den Termin an und ändere ihn dort. Oder schreib es mir, zum Beispiel „Zahnarzt auf 17 Uhr“.'],
    [/(erstell|eintrag|trag|anleg|mach|hinzufüg|erinner|bekomm)/, /(termin|erinnerung|kalender)/, 'Schreib mir einfach, was und wann. Zum Beispiel „Zahnarzt morgen um 15 Uhr“.'],
    [/(schreib|setz|hinzufüg|erstell|benutz|führ|eintrag)/, /(liste|einkauf|to-?do|aufgabe)/, 'Schreib mir einfach, was drauf soll. Zum Beispiel „Milch, Brot und Äpfel einkaufen“ oder „Neue Liste Urlaub“.'],
    [/(teil|gemeinsam|zusammen)/, /(liste|einkauf|to-?do|freund|partner|familie|frau|mann)/, teilText],
    [/(mitteilung|benachrichtig|push|erinnerungen\s+(an|ein))/, /./, 'Hier siehst du, was AP dir wann meldet.', 'mitteilungen'],
    [/(kost|preis|bezahl|gratis|umsonst|kostenlos|abo)/, /(^|\s)(ap|app|das|du|es)(\s|$)|^was\s+kost/, 'AP kostet dich im Moment nichts.'],
    [/(daten|gespeichert|datenschutz|server|sicher|^wer\s.*(?:seh|sieht|les|lies))/, /(wo|wer|werden|sind|liegen|wie|ist|datenschutz)/, daten]
  ];
  var ALLTAG = [
    // „Erinnere mich 1 Stunde vor dem Friseur“: der Termin steht schon, nur die Erinnerung ändert sich
    function (s) {
      var m = s.match(re('^(?:bitte )?erinner[en]? (?:mich|uns) (?:bitte )?' + ZAHL + '\\s*' + EINHEIT + ' vor(?:m|her an| dem| der| den| meinem| meiner)? (.+)$')), l, n, t = s.match(re('^((?:bitte )?erinner[en]? (?:mich|uns) )(?:bitte )?an (.+?) (' + ZAHL + '\\s*' + EINHEIT + ') (?:vorher|davor|früher)$')); if (t) return verstehe(t[1] + t[3] + ' vor dem ' + weiter(t[2]), 1); if (!m || !kennt(m[3])) return;
      n = spanne(m[1] + ' ' + m[2], true); l = bekannt().filter(function (t) { return !t.ganz && new Date(t.start) > new Date() && String(t.titel).toLowerCase().indexOf(weiter(m[3]).toLowerCase()) >= 0; }); if (!l.length || !n) return; t = l[0];
      if (+new Date(t.start) - n * 6e4 < Date.now()) return antwort('Das wäre schon vorbei. „' + t.titel + '“ ist ' + tag(new Date(t.start)) + ' um ' + uhr(new Date(t.start)) + ' Uhr.');
      return { vorschau: vorschau(t.titel, new Date(+new Date(t.start) - n * 6e4), 'Erinnerung'), holen: function () { return api({ aktion: 'aendern', id: t.id, start: t.start, vorher: [n] }).then(function (r) { return r && r.typ === 'geaendert' ? { typ: 'text', text: 'Mach ich. Ich erinnere dich ' + tag(new Date(+new Date(t.start) - n * 6e4)) + ' um ' + uhr(new Date(+new Date(t.start) - n * 6e4)) + ' Uhr an „' + t.titel + '“.' + (window.apErinnert && apErinnert() === 'offen' ? ' Das klappt nur, wenn AP dann offen ist.' : '') } : r; }); } };
    },
    // „Friseur jetzt um 17 Uhr“, „mach den Friseur eine Stunde später“, „Friseur hat abgesagt“, „kann morgen doch nicht zum Friseur“
    function (s, frage) {
      var weg = re('(?:^|\\s)(?:fällt (?:\\S+ )*aus|ausgefallen|abgesagt|abgeblasen|storniert|gestrichen|gecancelt|findet (?:\\S+ )?nicht statt|(?:hat )?sich erledigt)(?: worden)?(?=\\s|$)'), g, w, m, l, d, z;
      if (frage && !/^(?:kann|können)/i.test(s) || /^(?:was|wann|wie|wo|wer|trag|erinner)|gestern|(?:^|\s)(?:letzte|war|hatte)\S*\s/i.test(s)) return; g = gemeint(s); w = g ? g.rest.replace(/(?:^|\s)(?:an)?statt\s+(?:um\s+|am\s+)?\S+(?:\s+uhr)?$/i, ' doch') : s;
      if (weg.test(w) || g && /(?:^|\s)(?:nicht|kein\S*)(?=\s|$)/i.test(w)) {
        m = wannWort(w); d = m && nurZeit(m); l = (g ? g.l : bekannt()).filter(function (t) { return new Date(t.start) > new Date() && (!d || new Date(t.start).toDateString() === d.start.toDateString()); }); if (!g && !d) return;
        if (!g) { w = weiter(klar(s.replace(weg, ' ').replace(m, ' ').replace(/(^|\s)(?:wird|wurde|ist|hat|leider|am|der|die|das|den|termin)(?=\s|$)/gi, ' '))).replace(/-?termin$/i, ''); return w && w.split(' ').length < 4 ? l.length ? fragen('„' + gross(w) + '“ finde ich da nicht. Meinst du einen davon?', l.slice(0, 4).map(function (t) { return 'Sag ' + t.titel + ' ' + m.replace(/^am\s+/i, '') + ' ab'; })) : antwort(gross(tag(d.start)) + ' steht kein Termin „' + gross(w) + '“ im Kalender.') : undefined; }
        if (!l.length) return antwort(gross(tag(d.start)) + ' steht „' + g.l[0].titel + '“ nicht im Kalender. Eingetragen ist es ' + tag(new Date(g.l[0].start)) + '.');
        if (weg.test(w) && l[0].serie && l.every(function (t) { return t.id === l[0].id; })) return d || l.length === 1 && !re('(?:^|\\s)(?:immer|ganz|komplett|für immer|ab jetzt)(?=\\s|$)').test(w) ? einmal(l) : fragen('„' + l[0].titel + '“ steht regelmäßig drin. Nur das nächste Mal oder ganz?', [l[0].titel + ' fällt ' + tag(new Date(l[0].start)) + ' aus', 'Lösche alle ' + l[0].titel]);
        if (weg.test(w)) return absagen(l.length > 1 ? { mehrere: l } : { t: l[0], serie: !!l[0].serie });
        return mehrAls(m ? w.replace(m, ' ') : w, ' ich wir ap du kann können schaffe schaffen will wollen gehe gehen brauche brauchen möchte komme kommen muss müssen doch leider nicht nicht mehr kein keine keinen es das klappt geht wird was am zum zur den da hin leider mehr habe zeit ').length ? undefined : fragen('Soll ich „' + l[0].titel + '“ absagen oder verschieben?', ['Sag ' + l[0].titel + ' ab', 'Verschieb ' + l[0].titel + ' um 1 Woche']);
      }
      if (!g && (m = s.match(re('^(?:(?:den|die|das) )?(.+?) ((?:um|auf) .+) (?:verschieben|verlegen|schieben)$')))) return { text: 'Verschieb ' + m[1] + ' ' + m[2] };
      if (!g || !/(?:^|\s)(?:doch|lieber|erst|besser|jetzt|nun|schon|ist|wird|wurde|soll|auf|vorziehen|ver(?:schieb|leg|schob)\S*|schieb\S*|lege?n?|mache?n?|änder\S*|setze?n?|später|früher|eher|hinten|vorne?)(?=\s|$)/i.test(w)) return;
      if ((m = w.match(re('(?:^|\\s)(?:um )?(' + ZAHL + '\\s*' + EINHEIT + '(?: ' + WEIT + ')?)(?=\\s|$)'))) && (m[4] || /schieb|verleg/i.test(w))) z = m[1] + (m[4] ? '' : ' später'); else if ((m = !/(?:^|\s)(?:gleiche|selbe)/i.test(w) || re(WT).test(w) ? null : w.match(/(?:^|\s)(?:(?:auf|in)\s+(?:die\s+|der\s+)?)?(über)?nächste\s+woche(?=\s|$)/i))) z = m[1] ? 'zwei Wochen später' : 'eine Woche später';
      w = (m ? w.replace(m[0], ' ') : w).replace(/(?:^|\s)(?:du|bitte|mal|doch|lieber|erst|schon|besser|jetzt|nun|ver(?:schieb|leg|schob)\S*|schiebe?n?|lege?n?|gelegt|mache?n?|änder\S*|setze?n?|ist|sind|wird|wurde|soll|muss|kann|kannst|können|wir|ich|ihn|leider|spontan|worden|werden|auf|den|die|das|der|gleiche[rn]?|selbe[rn]?|(?:uhr)?zeit|zur|um(?=\s+eine?\s))(?=\s|$)/gi, ' ').trim();
      return z && w ? undefined : verschieben(g.l.length > 1 ? { mehrere: g.l } : { t: g.l[0], serie: !!g.l[0].serie, genannt: true }, z || w) || undefined;
    },
    // „Auf die To-do-Liste: Fenster putzen“
    function (s) {
      var m = s.match(re('^(?:(?:setz|schreib|pack|tu|notier)e? )?(?:auf|in) (?:die|meine|unsere) (?:to-?do-?liste|to-?dos?|aufgaben(?:liste)?)\\s*[:,-]? (.+)$')) || s.match(/^(?:to-?do-?liste|to-?dos?|aufgaben?)\s*(?::|-\s)\s*(.+)$/i); if (m) return { text: m[1] + ' auf die To-do-Liste' };
      m = s.match(/^(?:neue\s+)?aufgabe\s*[:,-]?\s+(?!erstellen|anlegen|hinzufügen)(.+)$/i); if (m && (lies(m[1]) || {}).frage === 'wann') return { text: m[1] + ' auf die To-do-Liste' };
    },
    // „Mach mir eine Packliste“, „Neue Batterien für den Rauchmelder“
    function (s, frage) { var m = !frage && s.match(re('^(?:mach|erstell|leg|schreib)e? (?:(?:mir|uns|bitte|mal) )*(?:eine )?(?:neue )?(?:liste (?:für (?:(?:den|die|das) )?)?(\\S+)|(\\S{3,}liste))(?: an)?$')); if (m && !/^(?:einkaufs?|to-?do|aufgaben)-?(?:liste)?$/i.test(m[1] || m[2])) return { text: 'Neue Liste ' + gross(m[1] || m[2]) }; m = !frage && s.match(re('^(.+?) für (?:(?:den|die|das|mein\\S*|unser\\S*) )?\\S+$')); if (m && ware(m[1]) && !zeitArt(s).tag && !zeitArt(s).uhr) return setz([s]); },
    // „Käse, aber den ohne Löcher“
    function (s, frage) { var m = !frage && s.match(/^([^,]+),\s*(?:aber|und\s+zwar|am\s+besten|möglichst|nur)\s+(?:bitte\s+)?(?!nicht\s|kein)([^,]+)$/i); if (m && ware(m[1]) && !zeitArt(s).tag && !zeitArt(s).uhr) return { text: 'Setz ' + gross(m[1]) + ' (' + m[2] + ') auf die Einkaufsliste' }; },
    // „Wir brauchen noch …“, „Kaffee ist alle“, „Rewe: …“, dann Erzähltes, dann nackte Waren: „Milch“, „500g Hack 1 Becher Schmand“
    function (s, frage) { return frage || sollich() || SERIE.test(s) ? undefined : einkauf(s) || !fest && aussage(s) || (EIGEN.test(s.replace(/^(?:noch|neue[nrs]?)\s+/i, '')) ? undefined : einkauf(s, true)); },
    // „Hab Milch gekauft“, „Alles gekauft“
    function (s) {
      var m = s.match(re('^(?:(?:ich|wir) )?(?:habe?n? )?(?:(?:ich|wir) )?(?:schon )?(.+?) (?:ist |sind )?(?:schon )?(?:gekauft|besorgt|eingekauft)$')) || s.match(re('^(.+?) (?:habe?n?|hab) (?:ich|wir) (?:schon|noch|bereits|noch genug|doch noch)(?: da)?$')) || s.match(re('^(.+?) (?:ist|sind) (?:schon |noch |noch genug )*(?:da|im kühlschrank|zu\\s*hause)$')), w, l; if (!m) return; w = weiter(m[1]).toLowerCase(); if (/^(alles|alle)$/.test(w)) return { text: 'Einkaufsliste' };
      l = (LISTEN.einkauf || []).filter(function (x) { return !x.erledigt && String(x.text).toLowerCase().indexOf(w) >= 0; }); return l.length ? { text: weiter(m[1]) + ' gekauft' } : waren(m[1]) ? antwort('„' + gross(weiter(m[1])) + '“ steht nicht auf deiner Einkaufsliste.') : undefined;
    },
    // „Papa ist im Krankenhaus“
    function (s, frage) { if (!frage && !sollich() && /^(?!(?:ich|mir|du|das|es)\s)(?:\S+\s+){1,4}(?:ist|sind|war|waren)\s+/i.test(s) && !/^(?:was|wann|wie|wer|wo|warum)\s|\s(?:leer|alle|aus|zu\s+ende|knapp|weg)$/i.test(s) && (lies(s) || {}).frage === 'wann') return gefuehl(s, ' Soll etwas in den Kalender, schreib den Tag dazu.'); },
    // „Ist Milch auf der Liste?“, „Brauchen wir noch Milch?“
    function (s, frage) {
      var m = s.match(re('^(?:ist|sind|steht|stehen|habe?n? (?:ich|wir)) (?:(?:schon|noch|auch) )*(.+?) (?:(?:schon|noch|auch|mit) )*auf (?:de[rm]|meine[rm]|unsere[rm]) (?:einkaufs)?(?:liste|zettel)$')) || frage && s.match(re('^(?:brauche?n? (?:ich|wir)|fehl(?:t|en)) (?:(?:noch|auch) )*(.+)$')), n, da; if (!m || window.apRegale && apRegale.keine && apRegale.keine.test(m[1])) return; n = gross(weiter(m[1])); da = (LISTEN.einkauf || []).some(function (x) { return !x.erledigt && String(x.text).toLowerCase().indexOf(n.toLowerCase()) >= 0; });
      return da ? antwort('Ja, „' + n + '“ steht drauf.') : fragen('Nein, „' + n + '“ steht nicht drauf.', ['Setz ' + n + ' auf die Einkaufsliste']);
    },
    // „Denk an Brot“, „Vergiss nicht die Wäsche“, „Merk dir: Müll rausbringen“
    function (s, frage) {
      var m = !frage && s.match(re('^(?:bitte )?(?:(?:denke?|denkt)(?: (?:bitte|doch|mal|noch|auch))* (?:daran[,:]?|an)|vergiss(?: bitte)? nicht(?: an)?|nicht vergessen[:,]?|merke? dir(?: bitte)?[:,]?|(?:ich|wir) (?:darf|dürfen) (?:auf keinen fall |bloß )?nicht vergessen,?) (.+)$')) || !frage && s.match(re('^(?!ich\\s|wir\\s)(.+?)[\\s,]+(?:(?:bitte|bloß|ja|auf keinen fall) )*nicht (?:wieder )?vergessen$')), w = m && grundform(weiter(m[1])); if (!m || (lies(m[1]) || {}).frage !== 'wann') return;
      return { text: waren(w) ? 'Setz ' + w + ' auf die Einkaufsliste' : gross(w) + ' auf die To-do-Liste' };
    },
    // „Einkaufen“, „Liste leeren“: die Liste zeigen. „Neue Liste“: erst der Name
    function (s) {
      if (re('^(?:einkaufen|einkauf|einkaufsliste|(?:die |meine )?(?:einkaufs)?liste (?:leeren|löschen|leer machen|abhaken)|alles abhaken)$').test(s)) return { text: 'Einkaufsliste' };
      if (re('^(?:ich (?:möchte|will) )?(?:eine )?(?:neue )?liste(?: (?:erstellen|anlegen|machen|hinzufügen))?$').test(s) || re('^(?:erstelle?|mach) (?:mir )?eine(?: neue)? liste$').test(s)) return fragen('Wie soll die Liste heißen?', ['Neue Liste Urlaub', 'Neue Liste Baumarkt'], 'Neue Liste ');
    },
    // „Neuer Termin“, „Erinnerung“: noch fehlt alles
    function (s) {
      if (/^(?:lieber\s+)?(?:selbst\s+)?ausfüllen$/i.test(s) && window.apNeuerTermin) return Object.assign(antwort('Hier kannst du alles selbst ausfüllen.'), { vorschau: ['kal', 'Neuen Termin ausfüllen'], danach: function () { apNeuerTermin(null); } });
      if (re('^(?:(?:ich (?:möchte|will|würde gern)|bitte) )?(?:(?:einen?|den) )?(?:neuer?n? )?(?:termin|kalendereintrag|eintrag)(?: (?:erstellen|eintragen|anlegen|machen|hinzufügen|planen|bitte))*$').test(s) || re('^(?:erstelle?|mach) (?:mir )?(?:bitte )?einen(?: neuen)? termin$').test(s)) return fragen('Gern! Schreib mir, was und wann. Zum Beispiel „Zahnarzt morgen um 15 Uhr“.', ['Lieber ausfüllen']);
      if (re('^(?:(?:ich (?:möchte|will)|bitte) )?(?:(?:eine?|die) )?(?:neue )?(?:erinnerung|erinnern)(?: (?:erstellen|eintragen|anlegen|machen|stellen|hinzufügen|bitte))*$').test(s)) return fragen('Woran und wann soll ich dich erinnern?', [], 'Erinnere mich in 20 Minuten an ');
    },
    // „Wann habe ich morgen Zeit?“
    function (s) {
      if (!/^(?:und\s+)?wann\s+(?:habe?|bin|ist|hätte)\s/i.test(s) || !/(^|\s)(zeit|frei|luft)(\s|$)/i.test(s) || /(woche|wochenende|monat)/i.test(s) || mehrAls(s.replace(re(WANN), ' '), FUELL + 'zeit frei luft was etwas hätte bin am ').length) return;
      var w = wannWort(s), e = w && nurZeit(w + ' um 12:00'); return freieZeit(e ? e.start : new Date());
    },
    // „Morgen?“ fragt nach dem Tag. Ohne Fragezeichen will AP wissen, was dann ist
    function (s, frage) { if (frage && nurZeit(s) && !zeitArt(s).uhr && zeitArt(s).tag) return verstehe('Was mache ich ' + s) || undefined; },
    // „abends Blumen gießen“: jeden Abend oder nur heute? „Zweimal die Woche joggen“: an welchen Tagen?
    function (s, frage) {
      if (frage || sollich()) return; var m = s.match(/^(?:(morgens|mittags|abends|nachts)|(vormittags|nachmittags))\s+(.+)$/i), z = m && (m[1] || m[2]).toLowerCase(), x, n;
      if (m && !zeitArt(m[3]).uhr && !zeitArt(m[3]).tag) return fragen('Jeden Tag oder nur einmal?', [m[2] ? 'Täglich ' + z + ' ' + m[3] : (z === 'nachts' ? 'Jede Nacht ' : 'Jeden ' + gross(z.slice(0, -1)) + ' ') + m[3], (z === 'morgens' ? 'Morgen früh ' : 'Heute ' + gross(z.slice(0, -1)) + ' ') + m[3]]);
      m = s.match(re('^(.*?)(?:^|\\s)(?:(zwei|drei|vier|[2-6])\\s?(?:mal|x) (?:(?:die|pro|in der) (woche)|(?:am|pro) tag|täglich)|(regelmäßig|ab und zu|hin und wieder|alle paar (?:tage|wochen)))(?=\\s|$)\\s*(.*)$')); if (!m) return; x = (m[1] + ' ' + m[5]).trim(); if (!x || /\d/.test(x) || zeitArt(x).tag) return;
      n = m[2] && (Number(m[2]) || apZahl(m[2])); if (m[4]) return fragen('Wie oft soll es im Kalender stehen?', ['Jeden Tag ' + x, 'Jede Woche ' + x, 'Jeden Monat ' + x]);
      return m[3] ? fragen('An welchen Tagen?', n > 2 ? ['Montags, mittwochs und freitags ' + x] : ['Montags und donnerstags ' + x, 'Dienstags und freitags ' + x]) : fragen('Zu welchen Zeiten?', [n > 2 ? 'Jeden Tag um 8, 13 und 20 Uhr ' + x : 'Jeden Tag um 8 und 20 Uhr ' + x]);
    },
    // „Jeden ersten Montag im Monat“ kann keiner der Motoren. Ehrlich sagen und das Nächstbeste anbieten
    function (s) {
      var m = s.match(re('^(.*?)(?:^|\\s)(?:(?:immer )?(?:am |jeden ))(ersten|zweiten|dritten|vierten|letzten) (montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag) (?:im|des|eines|jeden) monats?(?=\\s|$)(.*)$')), r = m && (m[1] + m[4]).trim(); if (!m || !/(jeden|immer)/i.test(s)) return;
      return fragen('Jeden ' + m[2].toLowerCase() + ' ' + gross(m[3]) + ' im Monat kann ich noch nicht wiederholen. Das hier geht:', [gross(m[3]) + 's ' + r, 'Alle 4 Wochen ' + gross(m[3]) + ' ' + r]);
    },
    // „Was muss ich heute noch erledigen?“: der Rest vom Tag, Termine und To-dos zusammen. Ohne „heute“ die To-do-Liste
    function (s) {
      if (!/^(?:und\s+)?(?:was|welche|gibt|hab|muss|soll|steht|ist)/i.test(s) || !/(^|\s)(erledigen|machen|tun|schaffen|abarbeiten|offen|übrig|dran)$/i.test(s) || mehrAls(s, FUELL + 'muss müssen muß soll sollen sollte heute noch alles zu erledigen machen tun schaffen abarbeiten offen übrig bleibt gibt etwas irgendwas dran aufgaben sachen dinge ').length) return;
      return /heute|^muss|jetzt/i.test(s) && window.apRestVomTag ? { vorschau: ['kal', 'Ich schaue, was heute noch dran ist'], holen: function () { return Promise.resolve(apRestVomTag()); } } : { text: 'To-do-Liste' };
    },
    // „Was kannst du?“, „Wie funktioniert das hier?“
    function (s) {
      if (re('^(?:kannst du (?:mir )?(?:bitte |mal )*helfen|(?:ich )?brauche? hilfe|hilf mir(?: bitte)?|ich (?:verstehe? (?:das|es|ap) nicht|komme? nicht (?:klar|weiter)))$').test(s)) s = 'hilfe';
      if (!re('^(?:hilfe|help|tutorial|anleitung|einführung|(?:und )?(?:was|wie|wer) (?:kannst du(?: (?:so|alles|denn|eigentlich))*|bist du(?: (?:denn|eigentlich))*|ist (?:ap|das|das hier|diese app)|macht (?:ap|diese app|man hier)|(?:geht|funktioniert)(?: (?:das|ap|hier|die app|diese app|denn))*|(?:kann|soll|muss) (?:ich|man) (?:hier |dir |dich |so |alles )*(?:machen|schreiben|eingeben|tun|fragen|sagen)|benutze? ich (?:das|ap|die app))|(?:erklär|zeig)e? mir(?: (?:mal|bitte))? (?:ap|das|die app|wie (?:das|es|ap) (?:geht|funktioniert)))$').test(s)) return;
      return { vorschau: ['licht', 'Ich zeig dir, was geht'], holen: function () { return Promise.resolve({ typ: 'hilfe', text: (/bist\s+du/i.test(s) ? 'Ich bin AP. ' : '') + 'Schreib mir einfach, woran du denken willst. Ich mache Termine, Listen und Erinnerungen daraus.' }); } };
    },
    // „Klingelt es auch in der Tasche?“, „Weckst du mich?“, „Kann ich mich darauf verlassen?“: Darauf gibt es nur ein klares Ja oder Nein, nie „Wann denn?“
    function (s) {
      var z = zeitArt(s), m = !/\d/.test(s) && !z.tag && s.replace(/,/g, '').match(VERLASS); if (!m) return;
      return antwort(function () {
        var e = window.apErinnert && apErinnert(), um = !!(m[1] || m[2]), nein = um ? 'Ja.' : 'Nein.';   // m[1]: „Muss AP dafür offen sein?“, m[2]: „Vergisst du das auch nicht?“. Da steht das Nein andersherum
        return e === 'zu' ? (um ? 'Nein. Auch wenn AP zu ist, zeigt dein Handy eine Mitteilung.' : 'Ja. Dein Handy zeigt eine Mitteilung, auch wenn AP zu ist.')
          : e === 'aus' ? 'Noch nicht. Schalte dafür in den Einstellungen die Mitteilungen ein.'
          : e === 'nie' ? 'In den Beispielen erinnere ich an nichts. Tippe auf „Selbst anfangen“, dann geht es richtig los.'
          : (m[2] ? '' : nein + ' ') + 'Ich melde mich nur, solange AP offen ist. Stell dir für Wichtiges zusätzlich einen Wecker.';
      });
    },
    // „Wie heißt du?“, „Bist du eine KI?“, „Ich möchte mich abmelden“
    function (s) {
      if (re('^(?:und )?(?:wie heißt du|wie ist dein name)(?: (?:denn|eigentlich))?$').test(s)) return antwort('Ich bin AP. Ich denke für dich an Termine, Listen und Erinnerungen.');
      if (re('^bist du (?:(?:denn|eigentlich|ein|eine|echt|wirklich) )*(?:ki|ai|roboter|bot|computer|mensch|echt|programm|künstliche intelligenz|chatgpt)$').test(s)) return antwort('Ich bin ein Programm. Ich verstehe Sätze über Termine, Listen und Erinnerungen, mehr nicht.');
      if (re('^(?:wer|von wem) (?:hat|wurde?|bist|ist) (?:dich|ap|du|die app|diese app) (?:gemacht|gebaut|entwickelt|programmiert|erfunden)$').test(s)) return antwort('Dominic.M hat mich gebaut.');
      if (re('(?:^|\\s)(?:ap-?)?(?:konto|account|profil) (?:(?:wieder|komplett|ganz|endgültig) )*(?:löschen|kündigen|entfernen|auflösen)$|^(?:(?:wie|wo|kann|bitte) )*(?:lösche?|kündige?|entferne?) (?:ich )?(?:(?:mein|das|den) )?(?:ap-?)?(?:konto|account|profil)$').test(s)) return Object.assign(antwort('Dafür gibt es noch keinen Knopf. Schreib über „Hilfe und Support“, dass dein Konto gelöscht werden soll.'), { danach: function () { if (window.apEinst) apEinst('hilfe'); } });
      if (re('^(?:muss|brauch|benötig|geht).*(?:\\s)(?:konto|account|anmelden|registrieren|einloggen)$').test(s)) return antwort('Nein, AP geht auch ohne Konto. Dann bleibt alles auf diesem Gerät.');
      if (re('^(?:wie|wo) .*(?:konto|account)$').test(s)) return antwort('Neue Konten gibt es gerade nur mit Einladung. Ohne Konto kannst du AP sofort nutzen.');
      if (/(^|\s)(abmelden|ausloggen|anmelden|einloggen|registrieren)$|^(?:ap-?)?konto(?:\s|$)|(^|\s)konto\s+(erstellen|anlegen|löschen|wechseln)$/i.test(s) && !zeitArt(s).tag && !zeitArt(s).uhr && s.split(' ').length < 7) return Object.assign(antwort('Alles zum Konto steht in den Einstellungen.'), { vorschau: ['ich', 'Einstellungen öffnen'], danach: function () { var z = document.getElementById('zahnrad'); if (z) z.click(); } });
    },
    // „Wie lösche ich einen Termin?“, „Was kostet AP?“, „Wo liegen meine Daten?“
    function (s) {
      var t = s.toLowerCase(), wie = /^(?:wie|wo|kann|was|wer|ist|sind|werden|warum|gibt|geht|läuft|funktioniert)\s/.test(t), b = BEDIENUNG.filter(function (x) { return x[0].test(t) && x[1].test(t); })[0]; if (!b || /\d/.test(t)) return;
      if (b[3] ? !wie && !/^(?:die\s+)?(?:mitteilungen|benachrichtigungen|push\S*)(?:\s+(?:an|ein|aus|einschalten|anschalten|aktivieren|erlauben|ausschalten|einstellen|machen))*$/.test(t) : !/^(?:wie\s+(?:kann|lösche?|ändere?|verschiebe?|erstelle?|trage?|mache?|bearbeite?|entferne?|schreibe?|setze?|benutze?|füge?|sage?|geht|bekomme?|teuer|viel|sicher|lege?|teile?|krieg\S*|werde?)|was\s+kost|kost|ist\s+(?:ap|die\s+app|das)\s|wo\s+(?:sind|liegen|werden|speicher)|wer\s+(?:sieht|kann|hat)|datenschutz$|sind\s+meine|werden\s+meine|(?:kann|funktioniert|geht|läuft)\s+(?:ich\s+|man\s+|das\s+|die\s+app\s+|ap\s+))/.test(t)) return;
      return Object.assign(antwort(b[2]), { vorschau: ['info', 'Ich zeig dir, wie das geht'] }, b[3] && (typeof b[3] === 'function' || window.apEinst) ? { danach: function () { typeof b[3] === 'function' ? b[3]() : apEinst(b[3]); } } : null);
    },
    // Wetter: nur mit eigenem Google-Teil und Ort. Sonst ehrlich nein, statt die Frage nicht zu verstehen
    function (s) {
      if (!/(^|\s)(wetter\S*|regnet|regen|schneit|schnee|regenschirm|schirm|temperatur\S*|sonnig|gewitter)(\s|$)|^wie\s+(warm|kalt|heiß)\s/i.test(s) || lies(s) && !lies(s).fehler && !/^(wie|wird|was|brauche?|regnet|schneit|wetter)/i.test(s) || !/^(wie|wird|was|brauche?|regnet|schneit|wetter|gibt|ist|scheint)/i.test(s)) return;
      return { vorschau: ['info', 'Frage zum Wetter'], holen: function () {
        var m = s.match(re('(' + WANN + ')')), e = m && nurZeit(m[1] + ' um 12:00'), d = e ? e.start : new Date(), w = window.apWetterAm && apWetterAm(d);
        return Promise.resolve({ typ: 'text', text: w ? tag(d).replace(/^./, function (c) { return c.toUpperCase(); }) + ': ' + w.text + ', ' + w.min + '° bis ' + w.max + '°.' + (w.tipp ? ' ' + w.tipp : '') : 'Das Wetter kenne ich leider nicht. Ich bin für deine Termine, Listen und Erinnerungen da.' });
      } };
    },
    // „Mach AP dunkel“, „Design Ozean“, „Schrift größer“
    function (s) {
      var m = s.match(re('^(?:(?:mach|schalt|stell)e? )?(?:(?:ap|es|alles|mal|bitte|das|den|die|mir|app|design|hintergrund|bildschirm|farben|auf|in|zu) )*(dunkel|hell|dunkler|heller|dunkelmodus|hellmodus|dark\\s?mode|light\\s?mode|dunkles design|helles design)(?: (?:an|ein|machen|einschalten|anmachen|einstellen|bitte))*$')), n, t;
      if (m && typeof farbenSetzen === 'function') { n = /^(dunk|dark)/i.test(m[1]); return Object.assign(antwort(n ? 'AP ist jetzt dunkel.' : 'AP ist jetzt hell.'), { vorschau: ['farbe', n ? 'AP dunkel machen' : 'AP hell machen'], danach: function () { farbenSetzen('ap_modus', n ? 'dunkel' : 'hell'); } }); }
      m = s.match(re('^(?:(?:nimm|mach|stell|wechsel|ändere?)e? )?(?:(?:das|die|den|auf|zu|zum|in|mir|ap|bitte) )*(?:(?:design|farbe|farbdesign|thema) )?(?:(?:auf|zu|in) )?(aurora|ozean|sonnenuntergang|ros[ée]|rosa|graphit|oled|oled-schwarz|schwarz)(?: (?:design|thema|machen|an|bitte|einstellen))*$'));
      if (m && typeof farbenSetzen === 'function' && (/design|farb|thema|^(nimm|mach|stell|wechsel)/i.test(s) || /^(aurora|graphit|oled)/i.test(s))) { n = m[1].toLowerCase(); t = { sonnenuntergang: 'sonne', 'rosé': 'rose', rosa: 'rose', schwarz: 'oled', 'oled-schwarz': 'oled' }[n] || n; return Object.assign(antwort('Sieht gut aus, oder? Alle Farben findest du in den Einstellungen.'), { vorschau: ['farbe', 'Design wechseln'], danach: function () { farbenSetzen('ap_thema', t); } }); }
      if (/(^|\s)(design|farben?|hintergrund|aussehen|schrift(?:größe)?|erscheinungsbild)(\s|$)/i.test(s) && /(ändern|wechseln|einstellen|anpassen|umstellen|größer|kleiner|anders)(\s+machen)?$/i.test(s) && window.apEinst) return Object.assign(antwort('Hier stellst du das Aussehen ein.'), { vorschau: ['farbe', 'Erscheinungsbild öffnen'], danach: function () { apEinst('aussehen'); } });
    },
    // „Ich will jeden Tag lesen“: ohne Uhrzeit eine Gewohnheit zum Abhaken, kein Termin um 9
    function (s, frage) {
      var m = !frage && window.apZiele && apZiele.anlegen && s.match(re('^(?:(?:ich|wir) (?:will|möchte|wollen|möchten|würde gern|nehme? mir vor) (?:gern |ab jetzt |ab heute |wieder |mehr )*)?(?:jeden tag|täglich) (.+)$')) || !frage && window.apZiele && apZiele.anlegen && s.match(/^(?:ich|wir)\s+(?:will|möchte|wollen|möchten|sollte|sollten)\s+(?:wieder\s+|viel\s+)?(?:öfter|häufiger|regelmäßig(?:er)?|(?=mehr\s))\s*(.+)$/i), n; if (!m || zeitArt(m[1]).uhr || zeitArt(m[1]).tag || !/(^|\s)[a-zäöüß]+(en|ern|eln)$/.test(m[1]) || /erinner|tablette|medikament|pille/i.test(s)) return;
      n = m[1].replace(/\s+zu\s+(\S+)$/, ' $1'); n = n.charAt(0).toUpperCase() + n.slice(1); if (n.length > 40) return;
      return { vorschau: ['ziel', '<b>' + sicher(n) + '</b> wird eine Gewohnheit'], holen: function () { var z = apZiele.anlegen(n); return Promise.resolve({ typ: 'text', text: !z ? 'Mehr als 12 Gewohnheiten gehen leider nicht.' : z.da ? '„' + z.name + '“ ist schon eine Gewohnheit von dir.' : '„' + z.name + '“ ist jetzt eine Gewohnheit. Abhaken kannst du sie jeden Tag auf der Startseite.' }); } };
    },
    // „Erzähl mir einen Witz“, „Rechne 12 mal 13“: ehrlich nein, statt nach der Uhrzeit zu fragen
    function (s) { if (re('^(?:bitte )?(?:erzähl|rechne|berechne|übersetz|google|spiel|sing|programmier|zeichne|mal mir|schreib mir (?:einen?|das)\\s|such im internet|lies (?:mir )?(?:meine )?(?:e-?)?mails?|navigier|fotografier|mach (?:bitte )?(?:(?:das|die|den|ein|mal) )*(?:licht|musik|foto|bild|fernseher|heizung|radio|video))').test(s) && (lies(s) || {}).frage === 'wann') return Object.assign(antwort('Das kann ich nicht. Ich bin für deine Termine, Listen und Erinnerungen da.'), { vorschau: ['info', 'Das kann ich leider nicht'] }); },
    function (s) { if (/^(?:danke|dankeschön|vielen\s+dank|merci|thx)[\s,.!]|\svon\s+dir$/i.test(s) && (lies(s) || {}).frage === 'wann') return { text: 'Danke' }; },
    // „Mir ist langweilig“, „Funktioniert das?“: darauf „Wann denn?“ zu fragen, wäre albern
    function (s) { if (re('^(?:ich bin|mir (?:ist|geht)|du (?:bist|hast|kannst)|bist du|das (?:ist|war|geht)|es (?:ist|geht)|warum|wieso|weshalb|funktioniert|stimmt|gibt es|hast du|magst du|darf ich|wer|ich (?:liebe|mag|hasse|habe? dich))\\s').test(s) && (lies(s) || {}).frage === 'wann') return { vorschau: ['licht', 'Ich zeig dir, was geht'], holen: function () { return Promise.resolve({ typ: 'hilfe', text: 'Da kann ich nicht mitreden. Aber das hier kann ich:' }); } }; },
    // „Ich muss noch die Miete überweisen“, „Müll rausbringen“: eine Aufgabe ohne Zeit gehört auf die To-do-Liste. Eine Uhrzeit kann jederzeit dazu
    function (s, frage) {
      var macht = !frage && s.match(re('^(?:(?:ich|wir) (?:muss|müssen|soll|sollte) (?:noch |mal |endlich )*)?(?:einen |den )?(termin (?:bei|beim|für|zum|zur) .+? (?:machen|ausmachen|vereinbaren|buchen|holen))$')); if (macht && (lies(s) || {}).frage === 'wann') return { text: gross(macht[1]) + ' auf die To-do-Liste' };
      if (frage || sollich() || SERIE.test(s) || EIGEN.test(s) && !(/\S\s+streichen$/i.test(s) && !bild(s)) || typeof apKaufArtikel === 'function' && apKaufArtikel(s) && !(tut(s) && (!/(?:kaufen|besorgen|\sholen|mitbringen)$/i.test(s) || /^\d+\s?(?:€|euro)\s/i.test(s)))) return;
      if (/^(?:ich|wir)\s+(?:möchte|will|wollen|möchten)\s+(?:mich|mir|uns|dich|dir)\s/i.test(s)) return; var m = s.match(/^(?:ich|wir)\s+(?:muss|müssen|muß|soll|sollte|sollten|will|wollen|möchten?)\s+(.+)$/i) || s.match(/^muss\s+(.+)$/i) || s.match(/^((?:der|die|das|mein\S*|unser\S*|[A-ZÄÖÜ]\S+)\s+(?:\S+\s+)?(?:muss|müssen|sollten?)\s+(?:(?:mal|noch|auch|wieder|dringend|unbedingt|bald|endlich)\s+)*(?:raus|rein|weg|hoch|runter|(?:zu[rm]|ins|in\s+die)\s+\S+|\S+(?:t|en)\s+werden))$/), w, n, e, tel; if (m && /\s(?:muss|müssen|sollten?)\s/.test(m[1])) return { text: gross(weiter(m[1])) + ' auf die To-do-Liste' }; w = (m ? m[1] : s).replace(/^(?:(?:unbedingt|noch|dringend|mal|auch|bitte|dann|wieder|endlich|nicht\s+vergessen[:,]?)\s+)+/i, ''), n = w.replace(/[\s,]+(?:bitte\s+)?nicht\s+vergessen$/i, ''), e = lies(n), tel = n.match(/[\s,:(]+(?:tel\.?\s*)?\+?\d[\d\s\/-]{5,}\)?$/i); if (tel) n = n.slice(0, tel.index);
      if (/^(?:staubsaugen|saugen|aufräumen|ausmisten|putzen|bügeln|spülen|abwaschen|wischen|tanken|packen|koffer\s*packen|rasenmähen|unkraut\s*jäten|lernen|waschen)$/i.test(n)) return { text: gross(n) + ' auf die To-do-Liste' };
      n = weiter(n); w = n.replace(/^(\S.*?\s[a-zäöüß]{3,}(?:en|ern|eln))\s(?:wegen|für|bezüglich|über)\s.+$/, '$1');   // „Steuerberater anrufen wegen Unterlagen“
      if (!e || e.frage !== 'wann' || /^(ich|wir|du|er|sie|es)\s/i.test(n) || n.split(' ').length < 2 || !/(^|\s)[a-zäöüß]+(en|ern|eln|tun)$/.test(w) || BRAUCHT_ZEIT.test(w) || /(^|\s)(mit|bei|beim|zum|zur)\s/i.test(n) && !/\s(?:holen|abholen|abgeben|zurückgeben|\S*bringen|bestellen|kündigen|melden|anrufen|nachfragen|bezahlen|beantragen|ausleihen|umtauschen|reklamieren)$/i.test(n)) return;
      return { text: gross(n) + (tel ? tel[0] : '') + ' auf die To-do-Liste' };
    }
  ];
  // Letzter Wächter: Eine Frage wird nie still zum Termin. „Fängt morgen die Schule an?“
  // Eine Frage erkennt man an der Form: vorn das Tunwort, dann ein Fürwort oder Artikel. Eine Liste von Tunwörtern wäre nie fertig
  var FRAGEFORM = re('^(?:(?:und|aber|oder|ach) )?[a-zäöüß]{2,}(?:t|e|en|n|st|ist|mal) (?:du|ich|es|er|sie|wir|ihr|man|dir|dich|euch|ihnen|das|der|die|den|mein\\S*|dein\\S*|unser\\S*|eine?r?) ');
  ALLTAG.push(function (s, frage) {
    var e = (frage || /^(?:wann|wie(?!\s+(?:immer|besprochen|abgemacht|vereinbart|gehabt|letzte|gestern))|wo|wer|wen|wem|warum|wieso|weshalb)\s/i.test(s)) && lies(s), form = frage && FRAGEFORM.test(s);
    if (form && e && e.frage === 'wann') return antwort('Die Frage verstehe ich noch nicht. Frag zum Beispiel: „Was steht morgen an?“ oder „Wann ist der Zahnarzt?“');   // „Holst du mich ab?“: „Wann denn?“ klänge wie ein Ja
    if (!e || e.fehler || /^(?:bin|sind|habe?n?)\s+(?:ich|wir)\s.*(?:frei|zeit|vor|termin)$/i.test(s) || !form && !/^(?:ist|sind|war|steht|stehen|habe?n?|hat|bin|muss|müssen|soll|sollen|kann|können|darf|gibt|geht|kommt|kommen|fängt|beginnt|findet|fährt|läuft|wird|werden|hast|bist|willst|weißt|wie|wo|warum|wieso|wer|wen|wem|welche[rsn]?)\s/i.test(s)) return;
    return fragen('Meinst du das als Frage an deinen Kalender?', [wannWort(s) ? 'Was steht ' + wannWort(s) + ' an?' : 'Was steht heute an?', 'Trag ein: ' + s]);
  });
  // ── Noch nicht fest ── „Vielleicht gehen wir nächste Woche ins Kino“, „Montag oder Dienstag Zahnarzt“, „Am Freitag gehe ich nicht zum Sport“: AP fragt, statt es einzutragen
  var fest = false;
  function unsicher(s, frage) {
    var u = !sollich() && typeof apUnsicher === 'function' && apUnsicher(s, frage), w, e, l; if (!u) return;
    if (u.hoffnung) return antwort('Das hoffe ich auch.' + NICHTS);
    if (u.wahl) return fragen('Welche Zeit soll ich nehmen?', u.wahl);
    if ((w = u.rest)) {
      e = lies(w = grundform(klar(w))) || {}; if (!e.titel) return; l = gross(weiter(e.titel)) + ' auf die To-do-Liste';
      if (!e.fehler) return fragen('Soll ich das schon fest eintragen?', ['Trag ein: ' + (e.ende ? w : gross(e.titel) + ' ' + tag(new Date(e.start)) + (e.ohneZeit ? '' : ' um ' + uhr(e.start) + ' Uhr')), l]);
      return tut(e.titel) || /^(?:gehen|fahren|wollen|sollen|könn)/i.test(w) ? fragen('Weißt du schon, wann? Sonst merke ich es mir als To\u2011do.', [l]) : frage ? undefined : gefuehl(s);
    }
    if (!gemeint(s) && !(lies(s) || { fehler: 1 }).fehler) return fragen('Eingetragen habe ich nichts. Soll es trotzdem in den Kalender?', ['Trag ein: ' + s]);
  }
  function aufzaehlen(l) { return l.length < 2 ? String(l[0]) : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]; }
  function woran(b) {   // eine Erinnerung nochmal: gleicher Name. An einen echten Termin denken: „Denk an Friseur“
    var t = String(b.t.titel), g = t.match(/^(?:🎂\s*)?(.+?)\s+hat\s+Geburtstag$/i); return g ? 'Denk an den Geburtstag von ' + g[1] : /^denk\s/i.test(t) || /erinner|denk\s|vergiss/i.test(b.gesagt) || new Date(b.t.start) <= new Date() ? t : 'Denk an ' + t;
  }

  // ── Ehrlich nein ── Listen, Nachrichten und Anrufe gehen nicht von AP aus. Was sich merken lässt, bietet AP an (apKannNicht in parser.js)
  function teilText() { return 'Tippe oben in der Liste auf das Teilen\u2011Zeichen, dann kannst du sie verschicken.' + (typeof GAST !== 'undefined' && GAST ? '' : ' Eine eigene Liste könnt ihr dort auch gemeinsam abhaken.'); }
  function teilen() { return Object.assign(antwort(teilText()), { danach: function () { zeigeAnsicht('einkauf'); } }); }
  function kannNicht(k, s) {
    if (k.art === 'schule') return Object.assign(antwort(window.apSchuleAn && apSchuleAn() ? 'Deinen Stundenplan trägst du in den Einstellungen ein: erst „Schule“, dann „Stundenplan“.' : 'Den Stundenplan gibt es in den Einstellungen unter „Schule“. Schalte ihn dort ein, dann kannst du deine Fächer eintragen.'), { danach: function () { if (window.apEinst) apEinst('schule'); } });
    if (zeitArt(s).tag || zeitArt(s).uhr) return;
    return k.art === 'liste' ? teilen() : k.art === 'unsinn' ? antwort('Das verstehe ich nicht. Schreib mir zum Beispiel „Zahnarzt morgen um 15 Uhr“.') : k.art === 'nachricht' ? fragen('Nachrichten verschicken kann ich nicht. Soll ich dich daran erinnern?', [k.text + ' auf die To-do-Liste']) : { text: gross(weiter(k.text)) + ' auf die To-do-Liste', notiz: k.verb + ' kann ich nicht selbst.' };
  }
  // ── Mehrere Aufträge in einem Satz ── Geteilt wird in apTeilen (parser.js). Was einen Termin ändert, steht danach so da, dass es für sich allein eindeutig ist
  var GETEILT = {};
  function am(d, ganz) { return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear() + (ganz ? '' : ' um ' + uhr(d) + ' Uhr'); }
  function zerlegt(s) {
    if (GETEILT[s] || typeof apTeilen !== 'function') return;
    var auf = (LISTEN.einkauf || []).filter(function (x) { return !x.erledigt; }).map(function (x) { return x.text; }), VON = ' von der Einkaufsliste', w = apTausch(s), z, l;
    if (re('^(?:mach|räum|lösch|leer|streich)e? (?:.* )?einkaufs(?:liste|zettel)(?: (?:leer|aus|komplett|ganz))*$|^einkaufsliste (?:komplett |ganz )?(?:leeren|löschen|leer machen)$').test(s)) return !auf.length ? antwort('Auf deiner Einkaufsliste steht nichts.') : auf.length > 6 ? antwort('Alles auf einmal löschen kann ich nicht. Hak ab, was weg kann, und tippe dann auf „Wegräumen“.') : fragen('Soll ich wirklich alles streichen?', ['Streich ' + auf.join(', ') + VON]);
    if (w && ware(w[0]) && ware(w[1])) { if (auf.join('|').toLowerCase().split('|').indexOf(w[0].toLowerCase()) < 0) return { text: 'Setz ' + w[1] + ' auf die Einkaufsliste' }; z = { teile: ['Streich ' + w[0] + VON, 'Setz ' + w[1] + ' auf die Einkaufsliste'] }; }
    else z = /[,;.!?+]\s|\s(?:bis|und|dann|danach|außerdem|anschließend|sowie)\s/i.test(s) && apTeilen(s, { ware: ware, tut: tut, posten: posten, einkauf: function (t) { return !!einkauf(t); } });
    if (!z) return; if (z.nur) return verstehe(z.nur, 1) || { text: z.nur };
    if (z.aufgaben) return { text: z.aufgaben.map(function (t) { return t.replace(/\s+und\s+/gi, ' & '); }).join(', ') + ' auf die To-do-Liste' };
    if (z.teile.length > 6) return antwort('Das ist viel auf einmal. Schreib mir bitte höchstens sechs Sachen pro Nachricht.');
    l = z.teile.map(function (t) {
      var v = /ver(?:schieb|leg)|schieb|sag|lösch|streich|storn|\sauf\s/i.test(t) && verstehe(t, 1), x = v && v.termin; if (x && (v.weg || v.neu)) t = v.weg ? 'Sag ' + x.titel + ' ab' : 'Verschieb ' + x.titel + ' auf ' + am(v.neu, x.ganz);
      GETEILT[klar(t)] = 1; return t;
    });
    w = l.map(function (t) { var e = lies(t); return e && e.titel || t; }); z = w.every(function (t) { return t === w[0]; });
    return { teile: l, vorschau: ['licht', '<b>' + (z ? sicher(w[0]) : l.length + ' Sachen') + '</b>', z ? l.length + ' Einträge' : w.join(' · ')] };
  }
  // Was bezug.js von hier braucht
  var BEZUG = { re: re, ZAHL: ZAHL, EINHEIT: EINHEIT, bezug: bezug, bekannt: bekannt, letzte: letzte, fragtNach: fragtNach, gemeint: gemeint, kern: kern, spanne: spanne, nurZeit: nurZeit, neuerStart: neuerStart, zeitArt: zeitArt, fragen: fragen, antwort: antwort, welchen: welchen, absagen: absagen, verschieben: verschieben, vorschau: vorschau, sicher: sicher, uhr: uhr, zwei: zwei, tag: tag, wannWort: wannWort, lies: lies, tut: tut, fristen: function () { return !!(window.apPlan && apPlan.fristen && apPlan.fristen()); }, termine: termine, freieZeit: freieZeit, neu: function (t, f) { if (window.apPlan && apPlan.neu) apPlan.neu(t, f); }, feierabend: function (d) { return window.apGedaechtnis && apGedaechtnis.feierabend ? apGedaechtnis.feierabend(d) : null; },
    api: function (d) { return api(d); }, frisch: function () { if (typeof aktualisieren === 'function') aktualisieren(); }, rueck: function (t, f) { if (window.apRueck) apRueck(t, f); },
    todos: function (name) { return name === 'todo' && window.apPlan ? apPlan.todos() : LISTEN[name] || []; }, planen: function (w) { return window.apPlan ? apPlan.schreiben(w) : Promise.reject(new Error('kein Plan')); } };
  function verstehe(satz, tiefe) {
    var z, n = !tiefe && typeof apNebenfrage === 'function' && apNebenfrage(klar(satz)); if (n) satz = n; var s = klar(satz), frage = /\?\s*$/.test(satz), roh = n ? '' : s; tiefe = tiefe || 0; if (s.length < 2 || s.length > 400 || typeof parseEintrag !== 'function') return null;
    if (!/[a-zäöüß0-9]/i.test(s)) return { text: 'ok' };   // nur ein 👍
    if (!tiefe) s = glatt(s) || s;
    if (!tiefe && sollich() && /\d|halb|viertel/i.test(s) && zeitArt(fragtNach().satz).uhr && nurZeit(z = /^\d{1,2}$/.test(kern(s)) ? 'um ' + kern(s) : kern(s))) return { text: (!zeitArt(z).tag && wannWort(fragtNach().satz) || '') + ' ' + z };   // „Und was soll ich eintragen?“ – „Ne, lieber 16 Uhr“: eine neue Zeit, kein Name
    if (!tiefe) fest = /^trag\s+ein:/i.test(s);   // schon bestätigt, nicht noch einmal fragen
    z = !tiefe && !n && !sollich() && window.apZuhoeren && apZuhoeren(s, frage, BEZUG); if (z && z.bezug && window.apBezug) z = apBezug(z.text, false, BEZUG, z.text); if (z) return z.nochmal ? verstehe(z.text, 1) || z : z;   // „Ich mache heute Überstunden“, „Ist das gespeichert?“ (zuhoeren.js)
    z = !tiefe && !n && !sollich() && window.apBezug && apBezug(s, frage, BEZUG, klar(satz)); if (z) return z.nochmal ? verstehe(z.text, 1) || z : z;   // „Den anderen Termin“, „Erinnere mich eine Stunde vorher“ (bezug.js)
    if (!tiefe && !n && !sollich() && window.apMerkSatz && (n = apMerkSatz(satz))) return n;   // „Ich brauche 25 Minuten zur Schule“ (gedaechtnis.js)
    if (!tiefe && !sollich() && window.apTagSatz && (n = apTagSatz(roh || s))) return n;   // „Was ist heute wichtig?“, „Feierabend“ (begleiter.js)
    if (!tiefe && !sollich() && window.apWochenSatz && (n = apWochenSatz(roh || s))) return n;   // „Plane meine Woche“ (woche.js)
    if (!tiefe && !sollich() && window.apPlanSatz && (n = apPlanSatz(roh || s))) return n;   // „Ich hab verschlafen“ (planen.js)
    var bitte = umgestellt(s), l = REGELN.concat(ALLTAG), v, k = !tiefe && !sollich() && typeof apKannNicht === 'function' && apKannNicht(bitte || s), u = !tiefe && (k && k.art === 'schule' && kannNicht(k) || (bitte || !frage) && !sollich() && zerlegt(bitte || s) || k && kannNicht(k, s) || !bitte && unsicher(s, frage)); if (u) return u;
    u = bitte || !sollich() && umgeformt(s, frage); if (u && u !== s && tiefe < 3) return verstehe(u + (frage && !bitte ? '?' : ''), tiefe + 1) || { text: u };
    for (var i = 0; i < l.length; i++) if ((v = l[i](s, frage))) return v; return s !== roh ? { text: s + (frage ? '?' : '') } : null;
  }
  var zuletzt = null;   // die Vorschau hat den Satz beim Tippen schon verstanden, Absenden soll nicht nochmal nachdenken
  window.apVerstehen = function (satz) {
    var l = VERLAUF[VERLAUF.length - 1], jetzt = Date.now(); satz = String(satz || '').trim();
    if (!zuletzt || zuletzt.satz !== satz || zuletzt.l !== l || jetzt - zuletzt.z > 2000 || jetzt < zuletzt.z || zuletzt.da !== window.apBezug) zuletzt = { satz: satz, l: l, z: jetzt, da: window.apBezug, v: window.apKopfSatz && apKopfSatz(satz) || verstehe(satz) }; return zuletzt.v;
  };
})();
