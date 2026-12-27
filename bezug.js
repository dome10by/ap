// AP – Bezug: Sätze, die ohne das Gespräch davor nichts bedeuten. „Mach daraus lieber 18 Uhr“ steht schon in verstehen.js, hier ist der Rest:
// „Erinnere mich eine halbe Stunde vorher“, „Den anderen Termin“, „Bis 19 Uhr“, „Das habe ich schon erledigt“, „Dafür habe ich heute keine Zeit mehr“, „Den Rest auf morgen“.
// Grundsatz: Ist klar, was gemeint ist, macht AP es und lässt es sich zurücknehmen. Kommt mehreres infrage, fragt AP. Geraten wird nie.
// apBezug(satz, frage, h, wieGetippt) → wie apVerstehen. h sind die Helfer aus verstehen.js, darum läuft hier alles auch ohne Oberfläche
(function (wurzel) {
  'use strict';
  var GILT = 18e5;   // so lange darf auf ein Angebot noch „Ja“ kommen
  var TUWORT = '(?:verschieb|schieb|leg|verleg|setz|pack|mach|nimm)e?', ZEIGER = '(?:das|es|ihn|sie|die|den|beides|alles|alle)';

  function bezug(s, frage, h, roh) {
    var re = h.re, m, b, n, k, l, t, jetzt = new Date(); s = s.replace(/^(?:und|dann|ach|oh|ups|okay|ok|sorry)[\s,]+(?=\S)/i, '');
    function kann() { return h.bezug(true); }

    // ── Ja auf ein Angebot ──
    var a = h.letzte('ap'), an = a && a.r && a.r.angebot, ohne = (roh || s).toLowerCase().replace(/[.,!]+/g, '');
    if (an && Date.now() - a.zeit < GILT && (ohne === an.ja.toLowerCase().replace(/[.,!]+/g, '') || /^(?:(?:ja|jo|jep|jup|genau|klar|gern|gerne|okay|ok|bitte|passt|richtig|mach das|mach es|so machen)\s*)+$/.test(ohne))) return { vorschau: ['licht', h.sicher(an.kurz)], holen: function () { return fuehre(an, h); }, danach: h.frisch };

    // ── „Den anderen (Termin)“ ── gleich nach einer Änderung heißt das: falscher erwischt
    if (!frage && /(^|\s)(?:den|der|das|dem)\s+anderen?(?:\s+termin)?(?=\s|$)/i.test(s)) {
      b = kann(); if (!b || !b.t) return; l = andere(b.t, h); if (!l.length) return /^(?:(?:nein|nee|ne|nicht\s+den)[\s,]+)*(?:ich\s+mein\S*\s+)?(?:den|das|der)\s+andere/i.test(s) ? h.antwort('Einen anderen Termin sehe ich in der nächsten Zeit nicht. Schreib mir den Namen dazu.') : null;
      k = s.replace(/^(?:(?:nein|nee|ne|nö|doch|nicht\s+den|ich\s+mein(?:e|te)(?:\s+doch)?)[\s,]+)+/i, '');
      if (/^(?:den|das|der)\s+anderen?(?:\s+termin)?$/i.test(k)) {
        var v = a && a.r, war = v && v.typ === 'geaendert' && v.war && v.termin ? new Date(v.war) : null;
        if (war && l.length === 1 && war > jetzt) return tausch(b.t, war, l[0], h);
        return h.fragen(l.length === 1 ? 'Was soll ich mit „' + l[0].titel + '“ machen?' : 'Welchen meinst du, und was soll damit passieren?', l.length === 1 ? ['Verschieb ' + name(l[0], h) + ' um 1 Stunde', 'Verschieb ' + name(l[0], h) + ' um 1 Tag', 'Sag ' + name(l[0], h) + ' ab'] : l.slice(0, 3).map(function (x) { return 'Verschieb ' + name(x, h) + ' um 1 Stunde'; }));
      }
      if (!re('^(?:kannst du )?(?:' + TUWORT + '|sag|lösch|streich|absag)\\S* ').test(k)) return; function mit(x) { return k.replace(/(?:den|das|der|dem)\s+anderen?(?:\s+termin)?/i, name(x, h)); }
      return l.length === 1 ? { text: mit(l[0]), nochmal: true } : h.fragen('Welchen meinst du?', l.slice(0, 4).map(mit));
    }

    // ── „Geht das auch um 18 Uhr?“ ── eine Frage, also erst nachfragen und nichts verschieben
    m = s.match(re('^(?:(?:geht|passt|ginge|klappt) (?:(?:das|es|er|der termin|auch|vielleicht|noch) )+|(?:können|könnten) wir (?:(?:das|es|ihn|den termin|auch|nicht|lieber) )*|wäre (?:(?:es|das|auch|nicht) )*)(.+?)(?: (?:möglich|gehen|machen|legen|verschieben|sagen|nehmen|besser))*$'));
    if (m && (h.nurZeit(k = m[1].replace(/^(?:auf|nach)\s+/i, '')) || h.spanne(k)) && (b = kann())) {
      if (b.mehrere) return h.welchen(b.mehrere, function (x) { return 'Verschieb ' + x + ' auf ' + k.replace(/^um\s+/i, ''); }); n = h.verschieben(b, k); if (!n) return; if (!n.termin) return n;
      return biete('Soll ich „' + b.t.titel + '“ auf ' + wann(n.neu, h) + ' legen? Noch steht es ' + h.tag(new Date(b.t.start)) + ' um ' + h.uhr(new Date(b.t.start)) + '.', { ja: 'Ja, verschieben', kurz: b.t.titel + ' verschieben', fertig: '„' + b.t.titel + '“ steht jetzt ' + h.tag(n.neu) + ' um ' + h.uhr(n.neu) + ' Uhr.', schritte: [{ aktion: 'aendern', id: b.t.id, start: b.t.start, neuStart: n.neu.toISOString() }] });
    }

    // ── „Erinnere mich eine halbe Stunde vorher“ ──
    m = s.match(re('^(?:(?:bitte|doch|lieber|dann|kannst du|könntest du|nein) )*(?:mich |uns )?(?:(erinner[en]?|erinnre|sag|gib)n? (?:mich|uns|mir) )?(?:(?:bitte|doch|lieber|auch|schon|daran|dran|immer|bescheid|nochmal) )*(?:(' + h.ZAHL + ' ?' + h.EINHEIT + '|am (?:vor)?abend|am (?:vor)?tag) )?(?:vorher|davor|zuvor|früher)(?: (?:daran|dran|bitte|nochmal|bescheid|erinnern?|noch))*$'));
    if (m && (m[1] || /erinner|bescheid/i.test(s) || (b = kann()) && b.eben && m[2])) {
      b = kann(); if (!m[1] && !/erinner|bescheid/i.test(s) && !(a && a.r && (a.r.typ === 'eingetragen' || a.r.erinnert))) return;   // „eine Stunde früher“ allein verschiebt (verstehen.js)
      if (/früher$/i.test(s) && !m[1]) return; if (!b) { l = h.bekannt().filter(function (x) { return !x.ganz && new Date(x.start) > jetzt; }); return l.length && m[2] ? h.fragen('Vor welchem Termin?', l.slice(0, 3).map(function (x) { return 'Erinnere mich ' + m[2] + ' vor dem ' + x.titel; })) : null; }
      if (b.mehrere) return h.fragen('Vor welchem Termin?', b.mehrere.slice(0, 4).map(function (x) { return 'Erinnere mich ' + (m[2] || '30 Minuten') + ' vor dem ' + x.titel; }));
      if (b.t.ganz) return h.fragen('„' + b.t.titel + '“ geht den ganzen Tag. Um wie viel Uhr soll ich dich erinnern?', [], 'Erinnere mich ' + h.tag(new Date(b.t.start)) + ' um ');
      n = !m[2] ? 0 : /abend/i.test(m[2]) ? vorabend(b.t) : /tag/i.test(m[2]) && /^am/i.test(m[2]) ? 1440 : h.spanne(m[2], true);
      if (!n) { t = wurzel.apGedaechtnis && apGedaechtnis.vorlauf && apGedaechtnis.vorlauf(b.t); return h.fragen('Wie lange vorher?', (t ? ['Erinnere mich ' + t.vor + ' Minuten vorher'] : []).concat(['Erinnere mich 10 Minuten vorher', 'Erinnere mich 30 Minuten vorher', 'Erinnere mich 1 Stunde vorher'])); }
      return erinnere(b, n, h);
    }

    // ── Das Ende ── „Bis 19 Uhr“, „Das dauert zwei Stunden“, „Eine halbe Stunde länger“
    m = !frage && s.match(re('^(?:(?:nein|doch|also|nur|erst|und) )*(?:(?:das|es|er|sie|der termin) )?(?:(?:geht|dauert|läuft|ist) )?(?:(?:aber|nur|etwa|ungefähr|circa|so|lieber|doch|wahrscheinlich|immer) )*(?:(bis) (?:um |gegen )?(.+)|' + h.ZAHL + ' ?' + h.EINHEIT + '( lang| länger| kürzer)?)$'));
    if (m && (m[1] ? h.zeitArt(m[2]).uhr && !h.zeitArt(m[2]).tag || /^\d{1,2}$/.test(m[2]) : m[5] || /(?:^|\s)(?:dauert|geht)\s/i.test(s)) && !/tag|woche/i.test(m[4] || '')) {
      b = kann(); if (!b || !b.t || !b.eben || b.t.ganz) return; t = new Date(b.t.start); var ende = new Date(b.t.ende), dauer = (ende - t) / 6e4;
      if (m[1]) {   // „Bis 7“ nach einem Beginn um 17 Uhr heißt 19 Uhr, „bis 2“ nach 20 Uhr heißt nachts. Es zählt das nächste passende Ende
        var e = h.neuerStart(b.t, /^\d{1,2}$/.test(m[2]) ? m[2] + ' Uhr' : m[2]); if (!e) return; var st = (m[2].match(/\d{1,2}/) || [13])[0], l12 = +st < 13 && !/^0\d/.test(m[2]) || /halb|viertel/i.test(m[2]) ? [0, 432e5, 864e5, 1296e5, -432e5] : [0, 864e5]; dauer = Math.min.apply(null, l12.map(function (x) { return (+e + x - t) / 6e4; }).filter(function (x) { return x > 0; })); }
      else { n = h.spanne(m[3] + ' ' + m[4], true); dauer = /länger/i.test(m[5] || '') ? dauer + n : /kürzer/i.test(m[5] || '') ? dauer - n : n; }
      if (b.serie) return h.antwort('Das ist eine Serie. Schreib erst „Doch nicht“ und dann den ganzen Satz neu.'); if (dauer < 5 || dauer > 1440) return h.antwort('Das passt nicht zusammen: „' + b.t.titel + '“ beginnt um ' + h.uhr(t) + ' Uhr.');
      return laenge(b.t, Math.round(dauer), h);
    }

    // ── Ein neuer Name ── „Nenn es Fußball“
    m = !frage && s.match(re('^(?:(?:nenne?|tauf) (?:es|das|ihn|den termin|den)|(?:das|es|der termin) (?:heißt|soll heißen|soll)) (?:(?:lieber|doch|bitte|eigentlich) )*(.+?)(?: heißen| nennen)?$'));
    if (m && !/\d/.test(m[1]) && m[1].split(' ').length < 6 && (b = kann()) && b.t && (b.eben || /^(?:nenn|tauf)/i.test(s))) { n = m[1].replace(/^[„"“]|[“"”]$/g, ''); return umbenannt(b, n.charAt(0).toUpperCase() + n.slice(1), h); }

    // ── „Das ist jede Woche“ ── erst fragen: Aus einem Termin werden viele
    m = !frage && s.match(re('^(?:(?:das|es|er) (?:ist|geht|kommt|findet) |das (?:machen? (?:ich|wir)|habe?n? (?:ich|wir)) )?(?:(?:jetzt|immer|ab jetzt|übrigens) )*(jede woche|wöchentlich|jeden tag|täglich|jeden (?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag))(?: statt)?$'));
    if (m && (b = kann()) && b.t && b.eben && !b.serie && !b.t.ganz) {
      t = new Date(b.t.start); var WT = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'], wie = /tag$/i.test(m[1]) && /^jeden tag$/i.test(m[1]) || /täglich/i.test(m[1]) ? 'jeden Tag' : 'jeden ' + (/^jeden \S+$/i.test(m[1]) ? m[1].slice(6).replace(/^./, function (c) { return c.toUpperCase(); }) : WT[t.getDay()]); if (wie !== 'jeden Tag' && wie !== 'jeden ' + WT[t.getDay()]) return;
      return biete('Soll „' + b.t.titel + '“ ab jetzt ' + wie + ' von ' + h.uhr(t) + ' bis ' + h.uhr(new Date(b.t.ende)) + ' Uhr stehen?', { ja: 'Ja, ' + wie, kurz: b.t.titel + ' ' + wie, fertig: 'Steht, ab jetzt ' + wie + ' um ' + h.uhr(t) + ' Uhr.', schritte: [{ aktion: 'nachricht', text: wie.charAt(0).toUpperCase() + wie.slice(1) + ' von ' + h.uhr(t) + ' bis ' + h.uhr(new Date(b.t.ende)) + ' Uhr ' + b.t.titel }, { aktion: 'loeschen', id: b.t.id, start: b.t.start }] });
    }

    // ── Schon erledigt ──
    if (!frage && (re('^(?:(?:' + ZEIGER + ') )?(?:(?:habe?n?|ist|sind|bin) (?:(?:ich|wir) )?(?:' + ZEIGER + ' )?)?(?:(?:schon|bereits|gerade|eben|längst|heute|gestern|jetzt|alle[sr]?|beide[sr]?|damit) )*(?:erledigt|gemacht|fertig|geschafft|getan|abgehakt|durch|passiert)$').test(s) || re('^(?:(?:das|es|ihn|sie|die|den) )?habe? ich (?:(?:das|es|ihn|sie|die) )?(?:schon|bereits|längst)$').test(s))) {
      b = h.bezug(); if (!b) return; if (b.sachen) { l = offen(b, h); if (!l.length) return h.antwort('Das ist schon abgehakt.'); n = b.name === 'todo' ? ' erledigt' : b.name === 'einkauf' ? ' gekauft' : ' abhaken'; return l.length === 1 ? { text: l[0].text + n } : /(^|\s)(?:alles|alle|beide[sr]?|beides)(\s|$)/i.test(s) && l.length < 7 ? { teile: l.map(function (x) { return x.text + n; }), vorschau: ['licht', l.length + ' Sachen abhaken'] } : h.fragen('Was davon?', l.slice(0, 4).map(function (x) { return x.text + n; })); }
      if (b.mehrere) return h.welchen(b.mehrere, function (x) { return 'Sag ' + x + ' ab'; }); if (/^denk\s/i.test(b.t.titel) || wurzel.apNurErinnern && apNurErinnern(b.t)) return h.absagen(b, 'brauchst du nicht mehr');
      return h.fragen('Gut. Soll „' + b.t.titel + '“ dann raus aus dem Kalender?', ['Sag ' + name(b.t, h) + ' ab']);
    }

    // „Paket abholen erledigt“: beim Namen genannt
    m = !frage && s.match(/^(.+?)\s+(?:(?:ist|sind|habe?n?\s+(?:ich|wir))\s+)?(?:(?:schon|jetzt|gerade|bereits|eben)\s+)*(?:erledigt|fertig|gemacht|geschafft)$/i);
    if (m && (l = aufgabe(m[1], h)).length) { n = l.filter(function (x) { return x.text.toLowerCase() === m[1].toLowerCase(); }); if (n.length) l = n.slice(0, 1); return l.length === 1 ? { text: l[0].text + ' erledigt' } : h.fragen('Was davon?', l.slice(0, 4).map(function (x) { return x.text + ' erledigt'; })); }

    // ── Heute nicht mehr ── „Dafür habe ich heute keine Zeit mehr“, „Das schaffe ich heute nicht“
    if (!frage && re('^(?:(?:dafür|dazu) (?:habe?n?|hab) (?:ich|wir) (?:heute )?(?:leider )?keine (?:zeit|kraft|lust|nerven)(?: mehr)?(?: heute)?|(?:das|es|den|die) (?:schaffe?n?|packe?|kriege?) (?:ich|wir) (?:heute )?(?:leider )?(?:nicht|nimmer)(?: mehr)?(?: hin)?(?: heute)?|(?:das|es) (?:wird|klappt|geht|passt) (?:heute )?(?:leider )?(?:nichts|nicht)(?: mehr)?(?: heute)?|(?:das )?(?:heute )?(?:lieber )?nicht mehr(?: heute)?)$').test(s)) {
      b = h.bezug(); if (!b) return /^(?:dafür|dazu)/i.test(s) ? h.fragen('Was soll warten?', heuteOffen(h).slice(0, 3).map(function (x) { return 'Verschieb ' + x.text + ' auf morgen'; })) : null;
      if (b.sachen) return b.name === 'todo' ? aufTag(offen(b, h), 'morgen', h) : null; if (b.mehrere) return;
      return h.fragen('Soll ich „' + b.t.titel + '“ verschieben oder absagen?', b.serie ? ['Sag ' + name(b.t, h) + ' ab'] : ['Verschieb ' + name(b.t, h) + ' um 1 Tag', 'Verschieb ' + name(b.t, h) + ' um 1 Woche', 'Sag ' + name(b.t, h) + ' ab']);
    }

    // ── Der Rest auf morgen ── dasselbe wie „Verschieb den Rest auf morgen“ (auftrag.js), nur anders gesagt
    if (re('^(?:(?:kannst|könntest|würdest) du (?:mir |bitte |mal )*|' + TUWORT + ' (?:mir |bitte |mal )*)?(?:den |alles )?(?:ganzen |andere )?(?:rest|andere|übrige|alles andere|alles)(?: des tages| von heute)? (?:(?:bitte|dann|lieber|erst) )*(?:(?:mache?|erledige?) ich (?:dann |erst |lieber )*)?(?:auf |für )?morgen(?: (?:legen|verschieben|schieben|packen|machen|erledigen|planen))?$').test(s)) {
      var hier = heuteText(h); l = h.todos('todo').filter(function (x) { return !x.erledigt; }); if (!l.length) return h.antwort('Auf deiner To\u2011do\u2011Liste ist nichts offen. Der Tag gehört dir.');
      if (l.some(function (x) { return x.plan && String(x.plan).slice(0, 10) <= hier; })) return wurzel.apPlanSatz ? apPlanSatz('Verschieb den Rest auf morgen') : null;
      l = l.filter(function (x) { return !x.plan; }); if (!l.length || l.length > 6) return h.antwort('Für heute ist nichts fest geplant, du musst also nichts verschieben.');   // vierzig Aufgaben auf morgen wären keine Hilfe
      n = h.nurZeit('morgen').start; var auf = n.getFullYear() + '-' + h.zwei(n.getMonth() + 1) + '-' + h.zwei(n.getDate()), eins = l.length === 1; return biete('Für heute ist nichts fest geplant. Soll ich ' + (eins ? '„' + l[0].text + '“' : 'deine ' + l.length + ' offenen Aufgaben') + ' auf morgen legen?', { ja: 'Ja, auf morgen', kurz: 'Auf morgen legen', fertig: (eins ? '„' + l[0].text + '“ steht' : l.length === 2 ? 'Beides steht' : 'Alle ' + l.length + ' stehen') + ' jetzt morgen auf deiner Liste.', plan: l.map(function (x) { return { id: x.id, text: x.text, plan: auf, war: null }; }) });
    }

    // ── Aufgaben auf einen anderen Tag ── „Doch lieber morgen“, „Mach das morgen“, „Das mache ich am Freitag“, „Verschieb Paket abholen auf morgen“
    // „Mach daraus 17 Uhr“, und es gibt nichts, woraus: nachfragen. Sonst stünde ein Termin „Daraus machen“ im Kalender
    if ((m = s.match(re('^(?:(?:bitte|doch|nein|kannst du) )*mache? (?:(?:bitte|doch|lieber) )*(?:daraus|draus) (?:(?:bitte|doch|lieber) )*(.+)$'))) && !h.bezug() && !kann() && !h.fragtNach()) { l = h.bekannt().filter(function (x) { return !x.ganz && new Date(x.start) > jetzt; }).slice(0, 3); return h.fragen('Woraus denn? Schreib mir den Namen dazu.', h.nurZeit(m[1]) ? l.map(function (x) { return 'Verschieb ' + name(x, h) + ' auf ' + m[1].replace(/^um\s+/i, ''); }) : []); }
    if (frage) return; k = h.kern(s).replace(re('^' + TUWORT + ' ' + ZEIGER + ' (?:(?:bitte|doch|lieber|erst) )*'), '').replace(re('^(?:(?:' + ZEIGER + ') )?(?:mache?n?|erledige?n?|schaffe?n?) (?:ich|wir) (?:(?:' + ZEIGER + '|dann|lieber|erst|doch) )*'), '').replace(/^(?:auf|für|bis)\s+/i, '').replace(/\s+(?:machen|erledigen|verschieben|legen)$/i, '');
    if (k !== s && (n = h.nurZeit(k)) && h.zeitArt(k).tag) {
      b = h.bezug(); if (b && b.sachen && b.name === 'todo') return aufTag(offen(b, h), k, h, n);
      if (!b && !h.fragtNach()) { l = heuteOffen(h).slice(0, 3); return h.fragen('Worum geht es? Schreib mir den Namen dazu.', l.map(function (x) { return 'Verschieb ' + x.text + ' auf ' + k; })); }
      if (b && b.sachen && !kann() && /(^|\s)(?:lieber|doch|erst)(\s|$)/i.test(s)) return h.antwort('Auf der Liste steht nichts mit Datum. Willst du eine Erinnerung, schreib zum Beispiel „Morgen um 17 Uhr einkaufen“.');
    }
    m = s.match(re('^(?:bitte |kannst du )*' + TUWORT + ' (?:(?:bitte|mir|mal) )*(.+?) (?:(?:lieber|doch|erst|bitte) )*(?:auf|für) (.+?)(?: (?:legen|verschieben|schieben))?$')) || s.match(re('^(.+?) (?:mache?|erledige?) ich (?:(?:lieber|doch|erst|dann) )*(.+)$')) || s.match(re('^(.+?) (?:doch |erst )*(?:lieber|erst) (.+)$'));
    if (m && (n = h.nurZeit(m[2])) && h.zeitArt(m[2]).tag && !h.gemeint(m[1]) && (l = aufgabe(m[1], h)).length) return l.length === 1 ? aufTag(l, m[2], h, n) : h.fragen('Welche Aufgabe meinst du?', l.slice(0, 4).map(function (x) { return 'Verschieb ' + x.text + ' auf ' + m[2]; }));
  }

  // ── Was dabei passiert ──
  function name(t, h) { var d = new Date(t.start); return t.titel + ' ' + (wurzel.apWannKurz ? apWannKurz(d, new Date()).replace(/ \d{2}:\d{2}$/, '') : h.tag(d)) + (t.ganz ? '' : ' um ' + h.uhr(d)); }
  function andere(t, h) {   // am selben Tag, sonst in den nächsten sieben Tagen
    var j = new Date(), l = h.bekannt().filter(function (x) { return (x.id !== t.id || +new Date(x.start) !== +new Date(t.start)) && new Date(x.start) > j && new Date(x.start) - j < 6048e5 && !/^denk\s/i.test(x.titel); }), heute = l.filter(function (x) { return new Date(x.start).toDateString() === new Date(t.start).toDateString(); }); return heute.length ? heute : l;
  }
  function vorabend(t) { var d = new Date(t.start), a = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 19); return Math.round((d - a) / 6e4); }
  function offen(b, h) { return h.todos(b.name).filter(function (x) { return !x.erledigt && b.sachen.indexOf(x.text) >= 0; }); }
  function heuteText(h) { var j = new Date(); return j.getFullYear() + '-' + h.zwei(j.getMonth() + 1) + '-' + h.zwei(j.getDate()); }
  function heuteOffen(h) { var tag = heuteText(h), l = h.todos('todo').filter(function (x) { return !x.erledigt; }), g = l.filter(function (x) { return x.plan && String(x.plan).slice(0, 10) <= tag; }); return g.length ? g : l; }
  function aufgabe(q, h) {   // jedes größere Wort muss passen, sonst ist es eine andere Aufgabe
    var w = (String(q).toLowerCase().match(/[a-zäöüß0-9]{3,}/g) || []).filter(function (x) { return !/^(?:die|der|das|den|dem|mein\S*|bitte|noch|mal|und|zum|zur)$/.test(x); }); return !w.length ? [] : h.todos('todo').filter(function (x) { var t = ' ' + String(x.text).toLowerCase(); return !x.erledigt && w.every(function (y) { return t.indexOf(y) >= 0 || y.length > 5 && t.indexOf(y.slice(0, -2)) >= 0; }); });
  }
  function aufTag(l, wort, h, n) {
    if (!l.length) return h.antwort('Das ist schon abgehakt.'); n = n || h.nurZeit(wort); var a = h.zeitArt(wort), d = n.start, tag = d.getFullYear() + '-' + h.zwei(d.getMonth() + 1) + '-' + h.zwei(d.getDate()), plan = a.uhr ? tag + 'T' + h.uhr(d) : tag, wo = h.tag(d) + (a.uhr ? ' um ' + h.uhr(d) + ' Uhr' : ''), was = l.length === 1 ? '„' + l[0].text + '“' : l.length === 2 ? 'Beides' : 'Alle ' + l.length;
    if (d < new Date() && a.uhr) return h.antwort('Das wäre schon vorbei. Sag mir eine Zeit, die noch kommt.'); var eng = l.filter(function (x) { return x.bis && String(x.bis).slice(0, 10) < tag; })[0];
    if (eng) return biete('„' + eng.text + '“ muss bis ' + h.tag(new Date(String(eng.bis).slice(0, 10) + 'T12:00')).replace(/^am /, '') + ' fertig sein. Trotzdem auf ' + h.tag(d).replace(/^am /, '') + ' legen?', { ja: 'Ja, trotzdem', kurz: 'Trotzdem verschieben', fertig: was + (l.length > 2 ? ' stehen' : ' steht') + ' jetzt ' + wo + '.', plan: l.map(function (x) { return { id: x.id, text: x.text, plan: plan, war: x.plan || null }; }) });
    var p = { plan: l.map(function (x) { return { id: x.id, text: x.text, plan: plan, war: x.plan || null }; }), fertig: was + (l.length > 2 ? ' stehen' : ' steht') + ' jetzt ' + wo + ' auf deiner Liste.' }; return { vorschau: ['kal', h.sicher(was) + ' auf ' + h.tag(d).replace(/^am /, '')], holen: function () { return fuehre(p, h); } };
  }
  function erinnere(b, n, h) {
    var t = b.t, d = new Date(+new Date(t.start) - n * 6e4), heute = new Date(); if (d <= heute) return h.antwort('Das wäre schon vorbei. „' + t.titel + '“ ist ' + h.tag(new Date(t.start)) + ' um ' + h.uhr(new Date(t.start)) + ' Uhr.');
    return { vorschau: h.vorschau(t.titel, d, 'Erinnerung'), holen: function () { return h.api({ aktion: 'aendern', id: t.id, start: t.start, vorher: [n] }).then(function (r) { return r && r.typ === 'geaendert' ? { typ: 'text', text: 'Mach ich. Ich erinnere dich ' + h.tag(d) + ' um ' + h.uhr(d) + ' Uhr an „' + t.titel + '“' + (b.serie ? ', aber nur dieses eine Mal' : '') + '.' + (wurzel.apErinnert && apErinnert() === 'offen' ? ' Das klappt nur, wenn AP dann offen ist.' : ''), bezug: rest(t), erinnert: n } : r; }); } };
  }
  function laenge(t, min, h) {
    var ende = new Date(+new Date(t.start) + min * 6e4); return { vorschau: h.vorschau(t.titel, new Date(t.start), 'bis ' + h.uhr(ende)), danach: h.frisch, holen: function () { return h.api({ aktion: 'aendern', id: t.id, start: t.start, dauer: min }).then(function (r) {
      if (!r || r.typ !== 'geaendert') return r; if (!r.termin || Math.abs(new Date(r.termin.ende) - ende) > 6e4) return { typ: 'text', text: 'Das Ende ändern kann dein Google‑Teil noch nicht. Tipp den Termin im Kalender an, dort geht es.' };   // ältere Google-Teile kennen „dauer“ nicht und sagen trotzdem ja
      return { typ: 'text', text: '„' + t.titel + '“ geht jetzt von ' + h.uhr(new Date(t.start)) + ' bis ' + h.uhr(ende) + ' Uhr.', bezug: rest(r.termin) };
    }); } };
  }
  function umbenannt(b, neu, h) { return { vorschau: ['kal', '<b>' + h.sicher(neu) + '</b> statt ' + h.sicher(b.t.titel)], danach: h.frisch, holen: function () { return h.api({ aktion: 'aendern', id: b.t.id, start: b.t.start, titel: neu }).then(function (r) { return r && r.typ === 'geaendert' ? { typ: 'text', text: 'Heißt jetzt „' + neu + '“.', bezug: rest(r.termin || Object.assign({}, b.t, { titel: neu })) } : r; }); } }; }
  function tausch(a, war, b, h) {   // den Falschen verschoben: zurück damit, und dasselbe mit dem anderen
    var um = new Date(a.start) - war, neu = new Date(+new Date(b.start) + um); if (neu <= new Date()) return h.fragen('Was soll ich mit „' + b.titel + '“ machen?', ['Sag ' + name(b, h) + ' ab']);
    return biete('Dann kommt „' + a.titel + '“ zurück auf ' + wann(war, h) + ' und „' + b.titel + '“ auf ' + wann(neu, h) + '. Passt das?', { ja: 'Ja, so machen', kurz: b.titel + ' statt ' + a.titel, fertig: '„' + b.titel + '“ steht jetzt ' + h.tag(neu) + ' um ' + h.uhr(neu) + ' Uhr, „' + a.titel + '“ wieder um ' + h.uhr(war) + ' Uhr.', schritte: [{ aktion: 'aendern', id: a.id, start: a.start, neuStart: war.toISOString() }, { aktion: 'aendern', id: b.id, start: b.start, neuStart: neu.toISOString() }] });
  }
  function wann(d, h) { return h.tag(d).replace(/^am /, '') + ' um ' + h.uhr(d); }
  function rest(t) { return { id: t.id, titel: t.titel, start: t.start, ende: t.ende, ganz: !!t.ganz, serie: !!t.serie, vonAP: t.vonAP !== false }; }
  function biete(text, an) { return { vorschau: ['info', 'Ich frage gleich nach'], holen: function () { return Promise.resolve({ typ: 'text', text: text, frage: true, vorschlaege: [an.ja], angebot: an }); } }; }
  function fuehre(an, h) {   // Schritt für Schritt. Bleibt einer hängen, sagt AP genau das, statt „erledigt“ zu melden
    if (an.plan) { var w = {}, alt = {}; an.plan.forEach(function (x) { w[x.id] = { plan: x.plan }; alt[x.id] = { plan: x.war }; }); return h.planen(w).then(function () { if (h.rueck) h.rueck('Verschoben', function () { h.planen(alt); }); return { typ: 'text', text: an.fertig, sache: { name: 'todo', neu: an.plan.map(function (x) { return x.text; }) } }; }); }
    var letzte = null, l = an.schritte.slice(); function weiter() { if (!l.length) return Promise.resolve({ typ: 'text', text: an.fertig, bezug: letzte && letzte.termin ? rest(letzte.termin) : letzte && letzte.id ? rest(letzte) : undefined }); var s = l.shift(); return h.api(s).then(function (r) { var gut = r && (r.typ === 'geaendert' || r.typ === 'eingetragen' || s.aktion === 'loeschen' && /wieder raus|komplett raus/.test(r.text || '')); if (!gut) return { typ: 'text', text: 'Das hat nur zum Teil geklappt. Schau bitte kurz in den Kalender.' }; if (r.typ !== 'text') letzte = r; return weiter(); }); }
    return weiter();
  }
  bezug.laenge = laenge;
  if (typeof module !== 'undefined' && module.exports) module.exports = bezug; else wurzel.apBezug = bezug;
})(typeof window !== 'undefined' ? window : this);
