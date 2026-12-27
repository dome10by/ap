// AP – Zuhören: Alltagssätze, die keinen neuen Termin meinen, aber etwas bedeuten.
// „Nein halt, doch nicht löschen“, „Ich mache heute Überstunden bis 20 Uhr“, „Zahnarzt um 9 verpasst“, „Ich warte auf die Antwort von Frau Schmidt“, „Wer holt Paul am Donnerstag ab?“, „Ist das jetzt gespeichert?“
// Läuft in verstehen.js vor bezug.js. apZuhoeren(satz, frage, h) → wie apVerstehen, h sind dieselben Helfer. Ohne Oberfläche, darum auch in Node prüfbar
(function (wurzel) {
  'use strict';
  var FACH = '(mathe(?:matik)?|deutsch|englisch|bio(?:logie)?|chemie|physik|geschichte|geo(?:gra(?:f|ph)ie)?|erdkunde|reli(?:gion)?|ethik|info(?:rmatik)?|französisch|latein|spanisch|politik|wirtschaft|sozialkunde|philosophie)', PRUEF = '(arbeit|klausur|klassenarbeit|schulaufgabe|test|prüfung|ex)';
  var ARBEIT = /(^|[\s-])(?:arbeite?n?|büro|homeoffice|\S*schicht|\S*dienst|job|praktikum|praxis)(?=[\s,-]|$)/i, NACHHAKEN = /^(?:bei .+ nachhaken|nachhaken: .+)$/i, PERSON = /^(?:(?:[Ff]rau|[Hh]errn?|[Dd]r\.?|[Pp]rof\.?|der|dem|den|die|meine[mnrs]?|unsere[mnrs]?)\s|[A-ZÄÖÜ][a-zäöüß-]+$)/;
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  function zuhoeren(s, frage, h) {
    var re = h.re, m, b, t, l, n, g, d, w, jetzt = new Date(), a = h.letzte('ap'), r = a && Date.now() - a.zeit < 9e5 ? a.r : null, k = s.replace(/^(?:(?:und|ach|oh|ups|okay|ok|sorry|hm|also|du|ap)[\s,]+)+(?=\S)/i, '');

    // ── Doch nicht löschen ── der letzte Termin kommt genauso zurück
    if (!frage && re('^(?:(?:nein|nee|halt|stopp|stop|warte|moment|mist|doch|bitte|das)[\\s,!]+)*(?:nicht (?:löschen|absagen|streichen|entfernen|rausnehmen)|(?:trag|nimm|setz)e? (?:ihn|es|das|den|den termin) (?:(?:doch|bitte) )*wieder (?:ein|rein)|wieder (?:eintragen|rein)|(?:(?:ihn|es|den|den termin) )?(?:doch )?behalten)$').test(k)) {
      t = r && (r.weg && (r.termin || r.typ === 'eingetragen' && r) || !r.zurueck && r.abgesagt); if (t && t.start && !t.serie) return wieder(t, h);
      if (r && (t || /abgesagt|wieder raus|komplett raus|fällt .+ aus\./.test(r.text || ''))) return h.antwort('Tipp dort auf „Wieder eintragen“, dann steht alles wie vorher da. Oder schreib mir kurz, was und wann.'); return h.antwort('Alles klar, ich lösche nichts.');
    }

    // ── „Soll ich das schon fest eintragen?“ ── „Ja“ oder gleich die Uhrzeit dazu
    if (r && r.frage && /^Soll ich das schon fest eintragen/.test(r.text || '') && (m = r.vorschlaege && r.vorschlaege[0])) {
      if (re('^(?:ja|jo|jep|jup|klar|gern|gerne|okay|ok|bitte|genau|mach das|trag ein|trag es ein|ja bitte)$').test(s)) return { text: m, nochmal: true };
      t = h.kern(k); if (/^\d{1,2}$/.test(t)) t = 'um ' + t; n = h.nurZeit(t); b = n && h.lies(m.replace(/^trag ein:\s*/i, '')); if (b && b.titel && b.start) return { text: 'Trag ein: ' + gross(b.titel) + ' ' + (h.zeitArt(t).tag ? '' : h.tag(new Date(b.start)) + ' ') + t + (h.zeitArt(t).uhr || b.ohneZeit ? '' : ' um ' + h.uhr(new Date(b.start)) + ' Uhr'), nochmal: true };
    }

    // ── „Hab das Paket weggebracht“ ── passt genau eine offene Aufgabe dazu, hakt AP sie ab. Ist es nur das gleiche Wort, fragt AP
    m = !frage && k.match(re('^((?:(?:ich|wir) )?(?:habe?n?|bin|sind) )?(?:(?:ich|wir|gerade|schon|eben|jetzt|heute|endlich|die|das|den|der|dem|meine?[nmr]?|unsere?[nmr]?|zum|zur|beim) )*(.+?) ([a-zäöüß]*(?:ge[a-zäöüß]+|[a-zäöüß]{3,}iert|(?:be|ver|er|ent|über|unter)[a-zäöüß]+)(?:t|en))$'));
    if (m && !/(?:bekommen|erhalten|gesehen|vergessen|verloren|gehört|gefunden|gelesen|gewesen|verpasst|verschlafen|versucht|begonnen|angefangen|gehasst|geliebt|verschoben)$/i.test(m[3])) {
      n = (m[2].toLowerCase().match(/[a-zäöüß0-9]{3,}/g) || []).filter(function (x) { return !/^(?:die|der|das|den|dem|noch|und|mit|bei|für|alle|alles)$/.test(x); }); w = m[3].toLowerCase().replace(/ge(?=[a-zäöüß]{3})/, '').replace(/(?:t|en)$/, '');
      l = !n.length ? [] : h.todos('todo').filter(function (x) { var y = ' ' + x.text.toLowerCase(); return !x.erledigt && n.every(function (z) { return y.indexOf(z) > 0; }); }); if (l.length === 1) { t = l[0].text.toLowerCase().split(/\s+/).pop(); if (w.length > 3 && (t.slice(0, 5) === w.slice(0, 5) || t.replace(/(?:en|n)$/, '') === w || w.indexOf(t) === 0)) return { text: l[0].text + ' erledigt' }; if (m[1]) return h.fragen('Soll ich „' + l[0].text + '“ abhaken?', [l[0].text + ' erledigt']); }
    }

    // ── Die ganze Serie ── nur, wenn „alle“ dasteht
    m = !frage && k.match(re('^(?:sag|lösch|streich|entfern|nimm)e? (?:bitte )?(?:alle|jede[ns]?|die (?:ganze )?serie) (.+?)(?:-?termine)?(?: (?:ab|raus|weg))?$')); if (m && (g = h.gemeint(m[1])) && g.l[0].serie && g.l.every(function (x) { return x.id === g.l[0].id; })) return h.absagen({ t: g.l[0], serie: true });

    // ── Länger arbeiten ── verlängert den Arbeitstermin und sagt, was dadurch nicht mehr passt
    m = r && r.thema === 'laenger' && k.match(re('^(?:(?:so|etwa|ungefähr|circa|wahrscheinlich|wohl|bis|gegen|um) )*(\\d{1,2}(?:[:.]\\d\\d)?|halb \\S+)(?: uhr)?$')); if (m) return laenger(m[1], h);
    if (!frage && re('(?:^|\\s)(?:überstunden|länger (?:arbeiten|im büro|auf (?:der )?arbeit|auf arbeit|im dienst|bleiben)|arbeite (?:heute |leider )*länger|bleibe (?:heute |leider )*länger)(?=\\s|$)').test(k) && !/morgen|übermorgen|woche|(?:mon|diens|donners|frei|sams|sonn)tag|mittwoch|\d\.\d/i.test(k)) {
      m = k.match(re('(?:^|\\s)bis (?:(?:um|gegen|ca|etwa|ungefähr) )*(\\d{1,2}(?:[:.]\\d\\d)?|halb \\S+)(?: uhr)?(?=\\s|$)')); if (m) return laenger(m[1], h);
      t = h.feierabend && h.feierabend(jetzt); n = Math.max(jetzt.getHours() + 1, t ? t.getHours() + 1 : 17); return n > 21 ? undefined : h.antwort('Bis wann ungefähr?', { frage: true, thema: 'laenger', vorschlaege: [n, n + 1, n + 2].map(function (x) { return 'Überstunden bis ' + x + ' Uhr'; }) });
    }

    // ── Verpasst ── kein neuer Termin „Zahnarzt verpasst“, sondern der nächste Schritt
    m = !frage && k.match(re('^(?:(?:ich|wir|mist|verdammt|oh nein)[\\s,]+)*(?:habe?n? )?(?:(?:ich|wir|den|die|das|meine[nm]?|unsere[nm]?|heute|leider|gerade|total|echt) )*(.+?) (?:total |leider |heute |echt )*(?:verpasst|verpennt|versäumt|verschwitzt)$'));
    if (m && (t = m[1].replace(re('(?:^| )(?:heute|gestern|vorhin|um \\S+(?: uhr)?|\\d{1,2}(?:[:.]\\d\\d)? uhr)(?= |$)'), ' ').replace(/\s+/g, ' ').trim()) && t.split(' ').length < 5) {
      if (/^(?:es|alles|was|etwas|nichts|viel)$/i.test(t)) return; if (/(^|\s|-)(?:bus|zug|bahn|flieger|flug|s-bahn|u-bahn|tram|straßenbahn|ice)$/i.test(t)) return h.antwort('Ärgerlich. Kommst du dadurch später an? Schreib mir zum Beispiel „Ich bin erst um ' + Math.min(23, jetzt.getHours() + 2) + ' Uhr da“, dann passe ich den Tag an.');
      return h.fragen('Das kann passieren. Soll ich mir merken, dass du einen neuen Termin brauchst?', ['To-do: Neuen Termin ausmachen (' + gross(t) + ')']);
    }

    // ── Klausuren, wie man sie sagt ── „Am Donnerstag schreiben wir Mathe“, danach „und am Freitag Englisch“
    m = !frage && k.match(re('^(?:(.+?) )?schreibe?n? (?:ich|wir) (?:(.+?) )??(?:(?:noch|auch|eine?n?|ne) )*' + FACH + '-?' + PRUEF + '?(?: (.+))?$')) || !frage && k.match(re('^(?:ich|wir) schreibe?n? (?:(.+?) )??(?:(?:noch|auch|eine?n?|ne) )*' + FACH + '-?' + PRUEF + '?(?: (.+))?$'));
    if (m) { l = m.slice(1).filter(Boolean); n = l.filter(function (x) { return h.nurZeit(x); }); g = l.filter(function (x) { return n.indexOf(x) < 0; }); if (n.length === 1 && g.length && g.length < 3 && re('^' + FACH + '$').test(g[0]) && (!g[1] || re('^' + PRUEF + '$').test(g[1]))) return { text: gross(g[0]) + (g[1] || 'arbeit').toLowerCase() + ' ' + n[0], nochmal: true }; }
    t = r && r.typ === 'eingetragen' && String(r.titel || '').match(re('^' + FACH + PRUEF + '$'));
    if (t && (m = s.match(re('^(?:und )?(?:(?:dann|noch|auch) )*(.+?) (?:(?:dann|noch|auch) )*' + FACH + '$')) || s.match(re('^(?:und )?(?:(?:dann|noch|auch) )*' + FACH + ' (.+)$')))) { n = [m[1], m[2]].filter(function (x) { return h.nurZeit(x); })[0]; if (n) return { text: gross(m[1] === n ? m[2] : m[1]) + t[2].toLowerCase() + ' ' + n, nochmal: true }; }

    // ── Warten auf andere ── AP behält es im Blick und erinnert ans Nachhaken
    m = !frage && k.match(re('^(?:ich|wir) warten? (?:(?:noch|immer|gerade|schon|seit \\S+(?: \\S+)?) )*auf (?:(?:die|eine|ne|den|das|einen|ein|mein(?:e[nrm]?)?|unser(?:e[nrm]?)?) )?(?:(?:antwort|rückmeldung|rückruf|anruf|nachricht|zusage|bescheid|e-?mail|mail|angebot) (?:von|vom|der|des|aus) )?(.+)$')) || !frage && k.match(re('^(.+?) (?:wollte|will|wird|soll|muss) sich (?:(?:noch|nochmal|wieder|bei mir|bei uns) )*melden$'));
    if (m && !h.zeitArt(m[1]).tag && !/^(?:dich|mich|uns|etwas|nichts|alles|besser\S*|den tag|das wochenende|weihnachten|ferien|urlaub)$/i.test(m[1]) && m[1].length < 60 && h.neu) {
      n = werktage(jetzt, 3); t = /antwort|rück|anruf|nachricht|zusage|bescheid|mail|angebot|melden/i.test(k) && PERSON.test(m[1]) ? 'Bei ' + m[1].replace(/^herr(?=\s)/i, 'Herrn').replace(/^der(?=\s)/i, 'dem').replace(/^die(?=\s)/i, 'der') + ' nachhaken' : 'Nachhaken: ' + gross(m[1]);
      return { vorschau: ['uhr', 'Ich behalte es im Blick'], holen: function () { h.neu(t, { plan: n.getFullYear() + '-' + h.zwei(n.getMonth() + 1) + '-' + h.zwei(n.getDate()) }); return Promise.resolve({ typ: 'text', text: 'Behalte ich im Blick. Tut sich bis ' + h.tag(n).replace(/^am /, '') + ' nichts, erinnere ich dich ans Nachhaken.', sache: { name: 'todo', neu: [t] }, vorschlaege: ['Doch lieber nächste Woche'] }); } };
    }
    m = !frage && (k.match(re('^(.+?) hat (?:sich )?(?:(?:endlich|schon|jetzt|gerade|heute|mir) )*(?:gemeldet|geantwortet|zurückgerufen|zugesagt|geschrieben)$')) || k.match(re('^(?:die )?(?:antwort|rückmeldung|zusage) (?:(?:von|vom) (.+?) )?ist (?:endlich |jetzt )?(?:da|gekommen)$')));
    if (m) { l = h.todos('todo').filter(function (x) { return !x.erledigt && NACHHAKEN.test(x.text) && (!m[1] || m[1].split(/\s+/).some(function (y) { return y.length > 3 && x.text.toLowerCase().indexOf(y.toLowerCase()) >= 0; })); }); if (l.length === 1) return { text: l[0].text + ' erledigt' }; }

    // ── Bescheid geben ── (bescheid.js) AP schreibt den Entwurf, abschicken kann nur der Nutzer
    b = !frage && wurzel.apBescheid && apBescheid.lies(k, { naechster: h.bekannt().filter(function (x) { var y = new Date(x.start) - jetzt; return !x.ganz && y > -18e5 && y < 108e5; }).sort(function (x, y) { return new Date(x.start) - new Date(y.start); })[0] });
    if (b && b.offen) { t = h.bekannt().filter(function (x) { var y = apBescheid.ausTitel(x.titel); return y && y.name === b.wer.name && new Date(x.start) > jetzt; }).sort(function (x, y) { return new Date(x.start) - new Date(y.start); })[0]; return h.antwort('Was soll ' + b.wer.name + ' wissen? Schreib zum Beispiel: „Sag ' + b.wer.name + ', dass ich 10 Minuten später komme“.' + (t ? ' Euer nächster Termin ist „' + t.titel + '“ ' + h.tag(new Date(t.start)) + '.' : '')); }
    if (b) return { vorschau: ['chat', 'Nachricht' + (b.wer ? ' an <b>' + h.sicher(b.wer.name) + '</b>' : '') + ' vorbereiten'], holen: function () { return Promise.resolve({ typ: 'bescheid', text: (b.wer ? 'Für ' + b.wer.name + '. ' : 'So kannst du es schreiben. ') + 'Abschicken kannst nur du.', wer: b.wer ? b.wer.name : '', nachricht: b.text }); } };

    // ── Fristen ── „Bis Freitag muss der Quartalsbericht fertig sein“ ist eine Aufgabe mit Frist, kein Termin am Freitag um 9
    m = !frage && !/[,;\n]|\sund\s.*\s(?:und|bis)\s/i.test(k) && h.fristen && h.fristen() && k.match(re('(^|^.*\\s)bis (?:spätestens )?(?:zum |am )?(\\S.*)$')); w = m && h.wannWort(m[2]);
    if (w && m[2].toLowerCase().indexOf(w.toLowerCase()) === 0 && (d = h.nurZeit(w)) && !h.zeitArt(k).uhr && !/^wochenende/i.test(w) && !/(?:^|\s)(?:von|vom|ab|jede\S*|täglich|urlaub|ferien|krank\S*|frei|weg|hausaufgaben?|ha|noch|geöffnet|auf|warten?|verreist)(?=\s|$)|(?:tag|mittwoch|\d\.?)\s+bis\s/i.test(k)) {
      t = h.lies(k); t = t && !t.fehler && String(t.titel || '').replace(/^(?:ich|wir)\s+(?:muss|müssen|soll|sollen|sollte)\s+/i, ''); n = /(?:^|\s)(?:muss|müssen|soll|sollte|sollen)(?=\s|$)/i.test(k);
      if (t && !(/\d/.test(t) && re(FACH).test(t)) && (n || h.tut(t) || /(?:bewerbung|bericht|steuererklärung|rechnung|anmeldung|antrag|abgabe|referat|präsentation|hausarbeit|kündigung|angebot|protokoll|rückgabe|überweisung)$/i.test(t))) {
        t = gross(t.replace(/\s+(?:muss|müssen|soll|sollen|sollte)(?=\s|$)/gi, '').replace(/\s+(?:raus|weg|rausgehen|raus sein)$/i, ' abschicken').replace(/\s+(?:fertig|erledigt|gemacht)(?:\s+(?:sein|haben|werden))?$/i, ' fertig machen').replace(/\s+(?:da|abgegeben|eingereicht)\s+(?:sein|werden)$/i, ' abgeben').trim());
        g = d.start.getFullYear() + '-' + h.zwei(d.start.getMonth() + 1) + '-' + h.zwei(d.start.getDate()); l = h.todos('todo').filter(function (x) { return !x.erledigt && x.text.toLowerCase() === t.toLowerCase(); })[0]; w = h.tag(d.start).replace(/^am /, '');
        return { vorschau: ['licht', '<b>' + h.sicher(t) + '</b> bis ' + w], holen: function () { var f = { bis: g }; return Promise.resolve(l ? (function () { var x = {}; x[l.id] = f; return h.planen(x); })() : h.neu(t, f)).then(function () { return { typ: 'text', text: '„' + t + '“ steht auf deiner To\u2011do\u2011Liste, fertig bis ' + w + '.', sache: { name: 'todo', neu: [t] }, frist: t }; }); } };
      }
    }

    // ── Weg und wieder da ──
    if (!frage && re('^(?:(?:ich|wir) )?(?:(?:muss|müssen|bin|sind|geh|gehe|fahre?) )(?:(?:jetzt|dann|mal|kurz|gleich|schnell|leider) )*(?:los|weg|losfahren|losgehen)$').test(k)) { t = h.bekannt().filter(function (x) { return !x.ganz && new Date(x.start) > jetzt && new Date(x.start).toDateString() === jetzt.toDateString(); })[0]; return h.antwort('Alles klar, bis später!' + (t ? ' Als Nächstes kommt „' + t.titel + '“ um ' + h.uhr(new Date(t.start)) + ' Uhr.' : '')); }
    m = !frage && k.match(re('^(?:(?:ich|wir) )?(?:bin|sind|komme?n?) (?:heute )?(?:um |gegen |so gegen |ab )(\\d{1,2}(?:[:.]\\d\\d)?)(?: uhr)? (?:wieder )?(?:da|zurück|zu ?hause|daheim|nach hause|heim)$'));
    if (m) return wurzel.apPlanSatz && h.todos('todo').some(function (x) { return !x.erledigt; }) && apPlanSatz('Ich bin erst um ' + m[1] + ' Uhr wieder da') || h.antwort('Alles klar, bis dann!');

    // ── „Mach alles auf morgen“ ──
    if (!frage && re('^(?:mach|leg|schieb|verschieb|pack|setz)e? (?:bitte |mir )*alles (?:(?:von )?heute )?(?:auf |für )?morgen$').test(k)) return { text: 'Den Rest auf morgen', nochmal: true, bezug: true };

    return fragt(k, frage, h, r, jetzt);
  }

  // ── Fragen, auf die AP die Antwort schon hat ──
  function fragt(k, frage, h, r, jetzt) {
    var re = h.re, m, b, l, d, w;
    if (re('^(?:ist|sind|hast du|steht) (?:(?:das|es|der termin|er|alles|den|dir|jetzt|schon|nun|auch|denn) )*(?:gespeichert|eingetragen|notiert|gemerkt|drin|drauf|im kalender)$').test(k)) {
      b = h.bezug(); if (!b) return h.antwort('Gerade habe ich nichts Neues eingetragen. Schreib mir einfach, was und wann.');
      return h.antwort(b.t ? 'Ja. „' + b.t.titel + '“ steht ' + h.tag(new Date(b.t.start)) + (b.t.ganz ? '' : ' um ' + h.uhr(new Date(b.t.start)) + ' Uhr') + ' im Kalender.' : b.sachen ? 'Ja. ' + (b.sachen.length === 1 ? '„' + b.sachen[0] + '“ steht' : 'Alles steht') + ' auf deiner Liste.' : 'Ja, das steht alles im Kalender.');
    }
    if (re('^wo (?:(?:sehe|finde|steht|stehen|ist|kann) )(?:(?:ich|man) )?(?:(?:das|es|den termin|der termin|ihn|die|sie|denn|jetzt|nachher|wieder|später|alles) )*(?:das|es|ihn|sehen|finden|nachsehen|jetzt|denn|wieder|nachher|später)$').test(k)) {
      b = h.bezug(); return b && b.sachen ? h.antwort('Bei deinen Listen: unten in der Leiste das dritte Zeichen.') : h.antwort('Im Kalender: unten in der Leiste das zweite Zeichen. Oder frag mich.', { vorschlaege: ['Was steht ' + (b && b.t ? h.tag(new Date(b.t.start)) : 'diese Woche') + ' an?'] });
    }
    if (re('^(?:wie|wo) (?:lösche?|entferne?|ändere?|verschiebe?|bearbeite?|korrigiere?) (?:ich|man) (?:(?:hier|denn|wieder|einen|ein|den|die) )*(?:etwas|was|das|es|ihn|sachen|einträge)(?: wieder| hier| denn)?$').test(k)) return h.antwort(/^(?:wie|wo)\s+(?:lösch|entfern)/i.test(k) ? 'Tippe den Eintrag an und dann auf Löschen. Oder schreib es mir, zum Beispiel „Zahnarzt absagen“.' : 'Tippe den Eintrag an und ändere ihn dort. Oder schreib es mir, zum Beispiel „Zahnarzt auf 17 Uhr“.');
    if ((m = k.match(re('^wie ?viel (?:freie )?(?:zeit|luft) (?:habe?n?|bleibt|ist) (?:(?:ich|wir|mir|uns|denn|noch) )*(.*?)(?: noch| frei| übrig)*$'))) && h.freieZeit) { d = m[1] ? h.nurZeit(m[1]) : { start: jetzt }; if (d && !h.zeitArt(m[1] || 'heute').uhr) return h.freieZeit(d.start); }

    // „Was habe ich morgen nach der Arbeit vor?“
    m = k.match(re('^was (?:habe ich|haben wir|steht|mache ich|ist) (?:(.+?) )?nach (?:der |dem |meine[rm] )?(arbeit|schule|uni|training|dienst|schicht|sport)(?: (.+?))?(?: (?:noch|vor|an|los|geplant|machen))*$'));
    if (m) { w = m[1] || m[3] || 'heute'; d = h.nurZeit(w); if (!d) return; return { vorschau: ['kal', 'Ich schaue in deinen Kalender'], holen: function () {
      var von = new Date(d.start.getFullYear(), d.start.getMonth(), d.start.getDate()), bis = new Date(+von + 864e5), aus = re('(^|[\\s-])' + (/arbeit|dienst|schicht/i.test(m[2]) ? '(?:arbeite?n?|büro|\\S*dienst|\\S*schicht)' : m[2]) + '(?=\\s|$)');
      return h.termine(von, bis).then(function (l) { var x = l.filter(function (t) { return !t.ganz && aus.test(t.titel); }).pop(), ab = x ? new Date(x.ende) : h.feierabend && /arbeit/i.test(m[2]) ? h.feierabend(von) : null, wort = gross(h.tag(von)); if (!ab) ab = new Date(von.getFullYear(), von.getMonth(), von.getDate(), /schule/i.test(m[2]) ? 13 : 16);
        l = l.filter(function (t) { return !t.ganz && t !== x && new Date(t.start) >= ab; }); return l.length ? { typ: 'liste', titel: wort + ' ab ' + h.uhr(ab) + ' Uhr', eintraege: l } : { typ: 'text', text: wort + ' ab ' + h.uhr(ab) + ' Uhr hast du nichts mehr vor.' }; }); } }; }

    // „Ist am Donnerstag etwas doppelt?“, „Überschneidet sich diese Woche was?“
    if (re('(?:^|\\s)(?:doppelt(?: belegt| verplant)?|überschneide[tn]|überschneidung(?:en)?|gleichzeitig|terminkonflikte?|kollidier(?:t|en))(?=\\s|$)').test(k) && re('^(?:ist|sind|gibt|habe?|überschneide|kollidier|bin|was|welche)').test(k)) {
      w = h.wannWort(k); d = w && !/woche/i.test(w) ? h.nurZeit(w) : null; var von = d ? new Date(d.start.getFullYear(), d.start.getMonth(), d.start.getDate()) : jetzt, bis = new Date(von.getFullYear(), von.getMonth(), von.getDate() + (d ? 1 : 7));
      return { vorschau: ['kal', 'Ich prüfe deine Termine'], holen: function () { return h.termine(von, bis).then(function (l) { return stoesse(l, d ? gross(h.tag(von)) : 'In den nächsten sieben Tagen', h); }); } };
    }

    // „Was muss ich diese Woche lernen?“, „Was brauche ich noch für Samstag?“
    m = k.match(re('^was (?:muss|soll|sollte) ich (?:(.+?) )??(?:(?:noch|alles|denn|heute noch) )*(?:lernen|üben|wiederholen)$')); w = m && (m[1] || '').replace(/(?:^|\s)(?:noch|alles|denn)(?=\s|$)/gi, ' ').trim();
    if (m) return offenes(w || 'diese woche', /lern|üb|wiederhol|vokabel|hausaufgab|referat|einpacken/i, 'Zum Lernen', h, jetzt, function () { var p = h.bekannt().filter(function (t) { return new Date(t.start) > jetzt && re(PRUEF + '(?=\\s|$)').test(t.titel) && !/^arbeit$/i.test(t.titel); })[0]; return p ? 'Für „' + p.titel + '“ ' + h.tag(new Date(p.start)) + ' ist noch nichts eingeplant.' : ''; });
    m = k.match(re('^was (?:(?:brauchen?|fehlt|muss|müssen|sollte|soll) )(?:(?:ich|wir|mir|uns|noch|alles|denn) )*(?:für|bis|vor) (.+?)(?: (?:noch|alles|erledigen|besorgen|machen|vorbereiten|erledigt sein|fertig sein))*$')); if (m && h.nurZeit(m[1]) && h.zeitArt(m[1]).tag) return offenes(m[1], null, 'Bis dahin', h, jetzt);

    // „Wer holt Paul am Donnerstag ab?“ AP weiß es nicht, aber genau diese offene Frage soll niemand im Kopf behalten müssen
    m = frage && k.match(re('^wer (holt|bringt|fährt|kocht|kauft|macht|kümmert|passt|nimmt|besorgt|backt|bäckt|geht|kommt|übernimmt|begleitet) (.+?)(?: (ab|mit|auf|ein|an|hin|zu|her|vor|vorbei))?$'));
    if (m) return h.fragen('Das weiß ich nicht. Soll ich es als offene Frage auf deine Liste setzen?', ['To-do: Klären: wer ' + m[2] + ' ' + (m[3] || '') + m[1]]);
  }

  // ── Was dabei passiert ──
  function wieder(t, h) { var s = new Date(t.start), e = new Date(t.ende || +s + 18e5); if (s <= new Date()) return h.antwort('„' + t.titel + '“ wäre inzwischen vorbei, ich lasse es draußen.'); return { neu: { titel: t.titel, start: s, ende: e, ganz: !!t.ganz }, daten: { aktion: 'termin_neu', titel: t.titel, start: s.toISOString(), ganz: !!t.ganz, dauer: Math.max(5, Math.round((e - s) / 6e4)), vorher: t.vorher || [] }, vorschau: h.vorschau(t.titel, s, 'kommt wieder rein') }; }
  function werktage(d, n) { d = new Date(d.getFullYear(), d.getMonth(), d.getDate()); while (n) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n--; } return d; }
  function laenger(wort, h) {
    var jetzt = new Date(), e = h.nurZeit('heute um ' + wort.replace('.', ':') + ' Uhr', new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate(), 0, 0, 1)), bis = e && new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate(), e.start.getHours(), e.start.getMinutes()), da, start; if (!bis) return; if (bis < jetzt && bis.getHours() < 12) bis.setHours(bis.getHours() + 12); if (bis <= jetzt) return h.antwort('Das wäre schon vorbei. Bis wann arbeitest du heute?', { frage: true, thema: 'laenger' });
    var heute = h.bekannt().filter(function (t) { return !t.ganz && new Date(t.start).toDateString() === jetzt.toDateString(); }); da = heute.filter(function (t) { return ARBEIT.test(t.titel) && new Date(t.start) < bis && +new Date(t.ende) > jetzt - 72e5; }).pop();
    start = da ? new Date(da.ende) : h.feierabend && h.feierabend(jetzt) || jetzt; if (start < jetzt && !da) start = jetzt; if (start >= bis) start = jetzt; start = new Date(Math.floor(start / 3e5) * 3e5);
    var name = !da && start > jetzt ? 'Länger arbeiten' : 'Arbeit', ab = da && /^(?:Länger arbeiten|Arbeit)$/.test(da.titel) ? new Date(da.start) : start, eng = heute.filter(function (t) { return (!da || t.id !== da.id) && new Date(t.start) < bis && new Date(t.ende || t.start) > ab; }), dann = eng.length ? eng.length === 1 ? ' „' + eng[0].titel + '“ um ' + h.uhr(new Date(eng[0].start)) + ' Uhr passt dann nicht mehr.' : ' ' + eng.map(function (t) { return '„' + t.titel + '“'; }).join(' und ') + ' passen dann nicht mehr.' : '', mehr = eng.slice(0, 2).map(function (t) { return 'Verschieb ' + t.titel + ' auf morgen'; }).concat(eng.length === 1 ? ['Sag ' + eng[0].titel + ' ab'] : []);
    return { vorschau: h.vorschau(da ? da.titel : name, da ? new Date(da.start) : start, 'bis ' + h.uhr(bis)), danach: h.frisch, holen: function () {
      return h.api(da ? { aktion: 'aendern', id: da.id, start: da.start, dauer: Math.round((bis - new Date(da.start)) / 6e4) } : { aktion: 'termin_neu', titel: name, start: start.toISOString(), dauer: Math.max(5, Math.round((bis - start) / 6e4)), vorher: [] }).then(function (r) {
        if (!r || r.typ !== (da ? 'geaendert' : 'eingetragen')) return r; if (da && (!r.termin || Math.abs(new Date(r.termin.ende) - bis) > 6e4)) return { typ: 'text', text: 'Das Ende ändern kann dein Google‑Teil noch nicht. Tipp den Termin im Kalender an, dort geht es.' };
        var t = da ? r.termin : r; return { typ: 'text', text: 'Notiert, heute bis ' + h.uhr(bis) + '\u00a0Uhr.' + dann + (dann ? '' : ' Alles andere passt noch.'), vorschlaege: mehr, bezug: { id: t.id, titel: da ? t.titel : name, start: t.start, ende: t.ende || bis.toISOString(), ganz: false, serie: !!(da && da.serie), vonAP: true } };
      });
    } };
  }
  function stoesse(l, wann, h) {
    l = l.filter(function (t) { return !t.ganz && !(wurzel.apNurErinnern && apNurErinnern(t)); }).map(function (t) { return { t: t, a: new Date(t.start), e: new Date(t.ende || t.start) }; }).sort(function (x, y) { return x.a - y.a; }); var hart = [], knapp = [];
    l.forEach(function (x, i) { l.slice(i + 1).forEach(function (y) { if (x.a.toDateString() !== y.a.toDateString()) return; var luft = (y.a - x.e) / 6e4; if (luft < 0) hart.push([x, y]); else if (luft < 15) knapp.push([x, y]); }); });
    function paar(p) { return '„' + p[0].t.titel + '“ (' + h.uhr(p[0].a) + ' bis ' + h.uhr(p[0].e) + ') und „' + p[1].t.titel + '“ (ab ' + h.uhr(p[1].a) + ')'; } var p = (hart[0] || knapp[0]);
    if (!p) return { typ: 'text', text: 'Nein. ' + wann + ' überschneidet sich nichts.' }; var tag = /sieben/.test(wann) ? gross(h.tag(p[0].a)) : wann;
    return { typ: 'text', text: (hart.length ? 'Ja. ' + tag + ' überschneiden sich ' + paar(p) + '.' : 'Doppelt nicht, aber knapp. ' + tag + ' liegen ' + paar(p) + ' direkt hintereinander.') + (hart.length > 1 ? ' Und ' + (hart.length - 1) + ' weitere.' : ''), vorschlaege: ['Verschieb ' + p[1].t.titel + ' um 1 Stunde'] };
  }
  function offenes(wort, art, kopf, h, jetzt, sonst) {   // To-dos mit Tag oder Frist bis dahin
    var woche = /woche/i.test(wort), d = woche ? null : h.nurZeit(wort), ende = woche ? new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + (7 - (jetzt.getDay() || 7)) + (/nächste/i.test(wort) ? 7 : 0)) : d && d.start; if (!ende) return;
    var bis = ende.getFullYear() + '-' + h.zwei(ende.getMonth() + 1) + '-' + h.zwei(ende.getDate()); function tag(x) { return String(x.plan || x.bis || '').slice(0, 10); }
    var l = h.todos('todo').filter(function (x) { return !x.erledigt && tag(x) && tag(x) <= bis && (!art || art.test(x.text)); }).sort(function (x, y) { return tag(x) < tag(y) ? -1 : 1; }), w = woche ? /nächste/i.test(wort) ? 'nächste Woche' : 'diese Woche' : h.tag(ende);
    if (!l.length) { var extra = sonst && sonst() || ''; return h.antwort((art ? 'Fürs Lernen steht ' + w + ' nichts auf deiner Liste.' : 'Bis ' + w.replace(/^am /, '') + ' steht nichts mit Datum auf deiner Liste.') + (extra ? ' ' + extra : '')); }
    return h.antwort((art ? kopf + ' steht ' + w + ' an: ' : 'Bis ' + w.replace(/^am /, '') + ' ist noch offen: ') + l.slice(0, 6).map(function (x) { return x.text + ' (' + h.tag(new Date(tag(x) + 'T12:00')).replace(/^am /, '') + ')'; }).join(', ') + (l.length > 6 ? ' und ' + (l.length - 6) + ' weitere' : '') + '.', { sache: { name: 'todo', neu: l.map(function (x) { return x.text; }) } });
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = zuhoeren; else wurzel.apZuhoeren = zuhoeren;
})(typeof window !== 'undefined' ? window : this);
