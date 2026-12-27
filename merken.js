// AP – Gedächtnis: versteht Sätze wie „Ich brauche 25 Minuten zur Schule“ und sagt dem Planer, was daraus folgt. Reine Logik ohne Anzeige, ohne Netz.
// Gemerkt wird nur, was du ausdrücklich sagst oder bestätigst. Jeder Eintrag ist ein lesbarer Satz (wort), den du ändern und löschen kannst.
// Im Zweifel null: Dann behandelt AP den Satz wie immer, also als Termin, To-do oder Frage. Passwörter und Bankdaten nimmt es nicht an.
// Arten: weg, vor (Vorbereitung), dauer, zeit (wann etwas gut geht), frei, arbeit, grenze, wichtig, notiz, nein
(function (wurzel) {
  'use strict';
  var P = wurzel.ApPlaner || (typeof require !== 'undefined' ? require('./planer.js') : null), RESERVE = 5;
  var TAGE = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'], TAG = '(?:' + TAGE.join('|') + ')';
  var TEIL = { morgens: [360, 720], mittags: [660, 840], nachmittags: [780, 1020], abends: [1020, 1440] }, TEILTAG = { morgen: [0, 720], 'früh': [0, 720], vormittag: [0, 720], mittag: [660, 840], nachmittag: [720, 1020], abend: [1020, 1440] };
  var GEWOHNT = 'normalerweise|meistens|meist|immer|gewöhnlich|eigentlich|generell|grundsätzlich|durchschnittlich|oft|in der regel|für gewöhnlich|im schnitt|jedes mal', TUN = 'umziehen|packen|fertigmachen|duschen|anziehen|vorbereiten|frühstücken|schminken|aufwärmen|aufbauen|zusammenpacken';
  var FUELL = 'ich wir mir mich bei auch so etwa ungefähr circa ca rund gut knapp bis es ja doch dafür ' + GEWOHNT.replace(/\|/g, ' ') + ' ', BRAUCHT = 'brauche brauch brauchen benötige dauert dauern ', ARTIKEL = 'der die das den dem mein meine meinen meiner meinem ';
  var THEMA = { lernen: /lern|hausaufgabe|vokabel|wiederhol|klausur|prüfung|referat|übungsaufgabe/i, konzentrieren: /lern|steuer|bewerbung|schreib|referat|präsentation|hausarbeit|klausur|prüfung|bericht/i, sport: /sport|training|trainier|joggen|laufen gehen|fitness|schwimm|yoga/i, haushalt: /putz|aufräum|wäsche|saug|wisch|bügel|haushalt|küche|\bbad\b/i };
  var GEHEIM = /passw[oö]rt|kennwort|(?:^|[\s-])pins?(?:[\s:]|$)|geheimzahl|geheimcode|zugangsdaten|(?:^|\s)tan(?:\s|$)|iban|kreditkarte|kontonummer|sicherheitscode/i;
  var DATUM = /(?:^|\s)(?:heute|morgen|übermorgen|gestern|vorgestern|nachher|gleich|später|diese[nrsm]?|nächste[nrsm]?|kommende[nrsm]?|\d{1,2}\.(?:\d|\s|$)|um \d{1,2}|\d{1,2}(?::\d\d)? uhr)/;
  function re(q) { return new RegExp(q, 'i'); }
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  function uhr(m) { return Math.floor(m / 60) + (m % 60 ? ':' + zz(m % 60) : ''); }
  // Was bleibt übrig, wenn man das Verstandene und die Füllwörter streicht? Nur wenn nichts Fremdes übrig ist, war der Satz wirklich so gemeint
  function rest(t, weg, woerter) { weg.forEach(function (x) { if (x) t = t.replace(x, ' '); }); GEWOHNT.split('|').forEach(function (g) { if (/ /.test(g)) t = t.replace(' ' + g + ' ', ' '); }); var w = ' ' + FUELL + woerter + ' '; return t.split(' ').filter(function (x) { return x && w.indexOf(' ' + x + ' ') < 0; }); }
  function original(k, woerter) { return gross(woerter.map(function (w) { var m = k.split(/[\s,;:„“"]+/).filter(function (x) { return x.toLowerCase() === w; })[0]; return m || w; }).join(' ')); }

  // jetzt: nur nötig für „Diesen Freitag möchte ich frei haben“, das gilt dann für genau einen Tag
  function lies(satz, jetzt) {
    var s = String(satz || '').replace(/\s+/g, ' ').trim(), m, k, dass, sagt, t, f; if (/\?$/.test(s) || s.length < 6 || s.length > 200) return null; s = s.replace(/[.!]+$/, '');
    m = s.match(/^(?:(?:bitte|ap|hey|und|okay|ok)[, ]+)*merke? dir(?: (?:bitte|mal|auch))*[:,]?\s+(?:(dass|das(?=\s+(?:ich|wir|mein\S*|unser\S*)\s))\s+)?(.+)$/i); k = m ? m[2] : s; dass = !!(m && m[1]); sagt = !!m || /(?:^|\s)du(?:\s|$)/i.test(s) && !m;
    if (m && GEHEIM.test(k)) return { art: 'nein', text: 'Passwörter, PINs und Bankdaten merke ich mir nicht. Dafür ist die Passwort\u2011App auf deinem Handy sicherer.' };
    t = (' ' + k.toLowerCase().replace(/[,;:„“"]+(?!\d)/g, ' ') + ' ').replace(/\s+/g, ' ').replace(/ am (morgen|vormittag|mittag|nachmittag|abend) /g, ' $1s ').replace(/ '?nen? /g, ' eine ').replace(/ fertig machen /g, ' fertigmachen ').replace(/ um (?:mich )?umzuziehen /g, ' zum umziehen ').replace(/ um mich fertigzumachen /g, ' zum fertigmachen ').replace(/ du /g, ' ich ').replace(/ dir /g, ' mir ').replace(/ dich /g, ' mich ').replace(/ (kann|brauch|möchte|arbeite|will|mach|lern)s?t /g, function (x, v) { return ' ' + ({ brauch: 'brauche', mach: 'mache', lern: 'lerne' }[v] || v) + ' '; });
    f = [frei, arbeit, grenze, weg, dauer, zeit, wichtig]; for (var i = 0; i < f.length; i++) if ((m = f[i](t, k, sagt, jetzt))) return m;
    return sagt && !/ du /i.test(' ' + s + ' ') ? notiz(t, k, dass) : null;
  }
  function gewohnt(t) { return re('\\s(?:' + GEWOHNT + '|bei mir)\\s').test(t); }
  function spanneIn(t) { var m = re('\\s' + P.SPANNE + '(?=\\s)').exec(t), n = m ? P.inMinuten(m[0]) : 0; return n > 0 && n <= 600 ? { min: n, text: m[0] } : null; }

  // „Ich brauche 25 Minuten zur Schule“, „Vor dem Training brauche ich 10 Minuten zum Umziehen“
  function weg(t, k, sagt) {
    var z = spanneIn(t), m, w, was, zu, ort; if (!z || !/\s(?:brauche?n?|benötige|dauer[nt]|fahre|laufe|gehe|unterwegs|\S*weg)\s/.test(t)) return null; t = t.replace(z.text, ' ').replace(/\s+/g, ' ');
    was = re('\\s(?:zum|fürs|für das|um mich zu|mit)?\\s?(' + TUN + ')(?=\\s)').exec(t); if (was) {
      t = t.replace(was[0], ' '); w = /\s(vor|fürs?|beim?)( (?:dem|der|das|den|die|meinem|meiner|mein|meinen|meine|jedem|jeder))? (\S+)(?=\s)/.exec(t); if (!w || rest(t, [w[0]], BRAUCHT + 'zum ').length) return null;
      return { art: 'vor', ort: w[3], name: original(k, [w[3]]), min: z.min, was: original(k, [was[1]]), zu: /der|die|meiner|meine|jeder/.test((w[2] || '').trim()) && !/^ d?em/.test(w[2]) ? 'vor der' : 'vor dem' };
    }
    m = /\s(schul|arbeits)weg(?=\s)/.exec(t); if (m) { ort = m[1] === 'schul' ? 'schule' : 'arbeit'; zu = 'zur'; w = m[0]; }
    else { m = /\s(?:bis )?(zur|zum|nach|ins|in die|in den|auf den|auf die|an die|zu(?: meine[rm]| de[rm])?) (\S+)(?=\s)/.exec(t.replace(/ zu fuß /, ' ')); if (!m || m[2] === 'hause') return null; ort = m[2]; zu = m[1]; w = m[0]; t = t.replace(/ zu fuß /, ' '); }
    if (/\s(?:fahre|laufe|gehe)\s/.test(t) && !sagt && !gewohnt(t)) return null; if (z.min > 300 || rest(t, [w], BRAUCHT + ARTIKEL + 'weg fahrt fahrzeit anfahrt für von mit auto rad fahrrad bus bahn zug roller s-bahn u-bahn straßenbahn fahre laufe gehe bin unterwegs hin ').length) return null;
    return { art: 'weg', ort: ort, name: original(k, [ort]), min: z.min, zu: zu };
  }
  // „Für meine Hausaufgaben brauche ich meistens eine Stunde“. Ohne „meistens“ oder „merk dir“ wäre es nur eine Aussage über heute
  function dauer(t, k, sagt) {
    var z = spanneIn(t), r; if (!z || z.min < 5 || !sagt && !gewohnt(t) || !/\s(?:für|dauer[nt])\s/.test(t) || !/\s(?:brauche?n?|benötige|dauer[nt])\s/.test(t) || DATUM.test(t.replace(z.text, ' '))) return null;
    r = rest(t, [z.text], BRAUCHT + ARTIKEL + 'für '); return r.length && r.length < 4 && !/^(?:länger|kürzer|noch|mehr|weniger|nur|zu|nicht|fast|keine?)$/.test(r[r.length - 1]) && r.every(function (x) { return x.length > 2 && !/\d/.test(x); }) ? { art: 'dauer', name: original(k, r), min: z.min } : null;
  }
  // „Ich lerne lieber morgens“
  function zeit(t) {
    var z = /\s(?:früh |spät )?(morgens|vormittags|mittags|nachmittags|abends)(?=\s)/.exec(t), b = /\s(?:besser|am besten|lieber|am liebsten|leichter)(?=\s)/.exec(t), v = /\s(?:(lernen?)|(konzentriere?n?|konzentriert)|(sport|trainieren?)|(haushalt|putzen?|aufräumen))(?=\s)/.exec(t); if (!z || !b || !v) return null;
    if (rest(t, [z[0], b[0], v[0]], 'kann können mache machen den die das zum für am ').length) return null; return { art: 'zeit', thema: v[1] ? 'lernen' : v[2] ? 'konzentrieren' : v[3] ? 'sport' : 'haushalt', zeit: z[1] === 'vormittags' ? 'morgens' : z[1] };
  }
  // Wochentage im Satz: „montags bis freitags“, „dienstags und donnerstags“, „am Wochenende“, „werktags“. weg: was davon verstanden ist
  function tageIn(t) {
    var weg = [], l = [], teil = null, m = re('\\s(' + TAG + ')s? bis (' + TAG + ')s?(?=\\s)').exec(t), i; function dazu(n) { if (l.indexOf(n) < 0) l.push(n); }
    if (m) { for (i = TAGE.indexOf(m[1]); ; i = (i + 1) % 7) { dazu(i); if (i === TAGE.indexOf(m[2]) || l.length > 6) break; } weg.push(m[0]); }
    else { var q = re('\\s(?:jeden |am )?(' + TAG + ')(früh|morgen|vormittag|mittag|nachmittag|abend)?s?(?: (früh|morgen|vormittag|mittag|nachmittag|abend)s?)?(?=\\s)'); while ((m = q.exec(t)) && weg.length < 7) { dazu(TAGE.indexOf(m[1])); teil = teil || m[2] || m[3] || null; weg.push(m[0]); t = t.replace(m[0], ' '); } }
    if ((m = /\s(?:am |an |jedes )?wochenenden?(?=\s)/.exec(t))) { dazu(6); dazu(0); weg.push(m[0]); } if ((m = /\s(?:werktags|unter der woche|in der woche)(?=\s)/.exec(t))) { [1, 2, 3, 4, 5].forEach(dazu); weg.push(m[0]); }
    return l.length ? { l: l.sort(function (a, b) { return a - b; }), weg: weg, teil: teil } : null;
  }
  function minutenAus(h, n) { h = +h; n = +(n || 0); return h < 25 && n < 60 ? h * 60 + n : null; }
  function vonBis(t) { var m = /\s(?:von )?(\d{1,2})(?::(\d\d))?(?: uhr)? bis (\d{1,2})(?::(\d\d))?(?: uhr)?(?=\s)/.exec(t), a = m && minutenAus(m[1], m[2]), b = m && minutenAus(m[3], m[4]); return m && a !== null && b !== null && b > a ? { von: a, bis: b, weg: m[0] } : null; }
  // „Freitagabend möchte ich möglichst frei haben“. Bloß „Freitag möchte ich frei haben“ kann auch nur der nächste sein: offen = AP fragt nach
  function naechster(jetzt, tag) { var d = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + (tag - jetzt.getDay() + 7) % 7); return P.tagText(d); }
  function frei(t, k, sagt, jetzt) {
    var nur = / (?:diesen|dieses|kommenden|nächsten)(?= )/.exec(t); if (nur) { if (!jetzt) return null; t = t.replace(nur[0], ' am').replace(/ am am /, ' am '); }
    var immer = sagt || gewohnt(t) || /\s(?:möglichst|jeden|werktags|abends|\S+tags|\S+(?:abend|mittag|morgen)s)\s/.test(t) || / wochenenden /.test(t), d = tageIn(t), n = /\s(?:frei|nichts(?: mehr)? (?:machen|tun|vorhaben|planen|geplant)|meine ruhe|keine aufgaben)(?=\s)/.exec(t), z, ab, von = 0, bis = 1440; if (!d || !n || !/\s(?:möchte|will|hätte|brauche|soll)\s/.test(t)) return null;
    if ((z = vonBis(t))) { von = z.von; bis = z.bis; } else if ((ab = /\s(?:ab|nach) (\d{1,2})(?::(\d\d))?(?: uhr)?(?=\s)/.exec(t))) { von = minutenAus(ab[1], ab[2]); if (von === null) return null; } else if (d.teil) { von = TEILTAG[d.teil][0]; bis = TEILTAG[d.teil][1]; }
    return rest(t, d.weg.concat([n[0], z && z.weg, ab && ab[0]]), 'am an den und möglichst gern gerne lieber haben halten sein machen möchte will hätte brauche soll mehr ').length ? null : nur ? d.l.length < 3 ? { art: 'frei', tage: d.l, von: von, bis: bis, nur: d.l.map(function (x) { return naechster(jetzt, x); }) } : null : Object.assign({ art: 'frei', tage: d.l, von: von, bis: bis }, immer ? null : { offen: true });
  }
  function arbeit(t, k, sagt) {
    var d = tageIn(t), z = vonBis(t); if (!d || !z || !/\s(?:arbeite|arbeitszeit(?:en)?)\s/.test(t) || !sagt && !/arbeitszeit/.test(t) && (!/^ ich arbeite /.test(t) || d.l.length < 3 && !gewohnt(t)) || rest(t, d.weg.concat([z.weg]), 'meine die arbeite arbeitszeit arbeitszeiten ist sind geht von und am uhr ').length) return null; return { art: 'arbeit', tage: d.l, von: z.von, bis: z.bis };
  }
  // „Nach 21 Uhr will ich nichts mehr machen“: Das ist schon eine Einstellung (mitdenken.js), kein eigener Eintrag
  function grenze(t) {
    var m = /\s(nach|ab|vor) (\d{1,2})(?: uhr)(?=\s)/.exec(t), n = /\s(?:nichts(?: mehr)?(?: (?:machen|tun|planen|vorhaben))?|keine aufgaben(?: mehr)?(?: machen)?)(?=\s)/.exec(t), h = m && +m[2]; if (!m || !n || !/\s(?:möchte|will)\s/.test(t) || rest(t, [m[0], n[0]], 'möchte will haben machen mehr ').length) return null;
    return m[1] === 'vor' ? h >= 5 && h <= 12 ? { art: 'grenze', ab: h } : null : h >= 16 && h <= 23 ? { art: 'grenze', bis: h } : null;
  }
  function wichtig(t, k, sagt) {
    var m = /^ (?:(?:der|die|das|meine?) )?(\S{3,}) (?:geht|gehen|kommt|kommen|steht|stehen) (?:bei mir |mir |für mich |immer )*(?:vor|an erster stelle|zuerst) $/.exec(t) || /^ (?:(?:der|die|das|meine?) )?(\S{3,}) (?:hat|haben) (?:bei mir |für mich |immer )*vorrang $/.exec(t) || (sagt || / am wichtigsten /.test(t)) && /^ (?:(?:der|die|das|meine?) )?(\S{3,}) (?:ist|sind) mir (?:am |sehr |besonders |immer )*wichtig(?:sten)? $/.exec(t);
    return m && !/^(?:das|dies|alles|nichts|etwas|es|er|sie|wecker|uhr|handy|armbanduhr)$/.test(m[1]) ? { art: 'wichtig', ort: m[1], name: original(k, [m[1]]) } : null;
  }
  // „Merk dir, dass der Ersatzschlüssel bei Oma liegt“. Mit Datum ist es ein Termin, mit „muss“ oder einem Tunwort am Ende ein To-do
  var STEHT = /\s(?:ist|sind|liegt|liegen|steht|stehen|heißt|heißen|hat|haben|mag|mögen|wohnt|wohnen|kostet|gehört|gehören|hängt|verträgt|isst|trinkt|arbeitet|braucht|parkt|passt|trägt)\s/;
  function notiz(t, k, dass) { if (DATUM.test(t) || t.trim().split(' ').length < 3 || re('\\s' + TAG + 's?(?=\\s)').test(t)) return null; return dass ? /\s(?:muss|müssen|soll|sollen|will|wollen)\s$/.test(t) ? null : { art: 'notiz', satz: k, dass: true } : STEHT.test(t.replace(/^ \S+/, '')) ? { art: 'notiz', satz: gross(k) } : null; }

  // „der Ersatzschlüssel bei Oma liegt“ → „Der Ersatzschlüssel liegt bei Oma“. Nur wo klar ist, was das Subjekt ist, sonst bleibt der Satz, wie er war
  function hauptsatz(s) {
    var w = s.split(' '), v = w[w.length - 1], n = 1; if (w.length < 3 || !/^(?:ist|sind|bin|war|waren|liegt|liegen|steht|stehen|heißt|heißen|hat|haben|habe|mag|mögen|wohnt|wohnen|kostet|gehört|gehören|hängt|hängen|verträgt|isst|trinkt|braucht|parkt|passt|trägt|wird|kann)$/.test(v)) return null;
    if (/^(?:der|die|das|mein|meine|unser|unsere|sein|seine|ihr|ihre|ein|eine)$/i.test(w[0])) { while (n < w.length - 1 && !/^[A-ZÄÖÜ0-9]/.test(w[n])) n++; n++; if (/^(?:von|vom)$/.test(w[n])) { while (n < w.length - 1 && !/^[A-ZÄÖÜ]/.test(w[n])) n++; n++; } } else if (!/^(?:ich|wir|er|sie|es|man)$/i.test(w[0]) && (!/^[A-ZÄÖÜ]/.test(w[0]) || /s$/.test(w[0]))) return null;
    return n < w.length - 1 ? w.slice(0, n).concat([v], w.slice(n, -1)).join(' ') : null;
  }

  // ── Als Satz ── so steht es in den Einstellungen und in der Antwort. Jeder dieser Sätze lässt sich auch wieder eintippen
  function tageWort(l) {
    var s = l.slice().sort(function (a, b) { return (a + 6) % 7 - (b + 6) % 7; }), n = s.map(function (i) { return TAGE[i] + 's'; }); if (s.length === 2 && s[0] === 6 && s[1] === 0) return 'Am Wochenende'; if (s.length === 7) return 'Montags bis sonntags';
    return gross(s.length > 2 && s.every(function (d, i) { return !i || (d + 6) % 7 === (s[i - 1] + 6) % 7 + 1; }) ? n[0] + ' bis ' + n[n.length - 1] : n.length > 1 ? n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1] : n[0]);
  }
  function minWort(m) { return m === 60 ? 'eine Stunde' : m % 60 || m > 600 ? m + ' Minuten' : m / 60 + ' Stunden'; }
  function wort(e) {
    if (e.art === 'weg') return gross(e.zu || 'zu') + ' ' + e.name + ' brauchst du ' + minWort(e.min) + '.'; if (e.art === 'vor') return gross(e.zu || 'vor dem') + ' ' + e.name + ' brauchst du ' + minWort(e.min) + ' zum ' + e.was + '.';
    if (e.art === 'dauer') return 'Für ' + e.name + ' brauchst du meistens ' + minWort(e.min) + '.'; if (e.art === 'grenze') return e.ab ? 'Vor ' + e.ab + ' Uhr möchtest du nichts machen.' : 'Nach ' + e.bis + ' Uhr möchtest du nichts mehr machen.';
    if (e.art === 'zeit') return e.thema === 'sport' || e.thema === 'haushalt' ? gross(e.thema) + ' machst du am liebsten ' + e.zeit + '.' : gross(e.zeit) + ' kannst du ' + (e.thema === 'lernen' ? 'besser lernen.' : 'dich besser konzentrieren.');
    if (e.art === 'frei') return (e.nur ? e.nur.map(function (x) { var d = P.lies(x).d; return 'Am ' + gross(TAGE[d.getDay()]) + ', ' + d.getDate() + '.' + (d.getMonth() + 1) + '.'; }).join(' und ') : tageWort(e.tage)) + (e.von || e.bis < 1440 ? e.bis < 1440 ? ' von ' + uhr(e.von) + ' bis ' + uhr(e.bis) + ' Uhr' : ' ab ' + uhr(e.von) + ' Uhr' : '') + ' möchtest du frei haben.';
    if (e.art === 'arbeit') return tageWort(e.tage) + ' von ' + uhr(e.von) + ' bis ' + uhr(e.bis) + ' Uhr arbeitest du.'; if (e.art === 'wichtig') return e.name + ' geht bei dir vor.'; if (e.art !== 'notiz') return ''; var h = e.dass && hauptsatz(e.satz), t = gross(h || (e.dass ? 'dass ' : '') + e.satz); return /(?:^|\s)(?:ich|wir|mir|mich|uns|meine?[nmrs]?)(?:\s|$)/i.test(t) ? '„' + t + '“' : t + '.';   // deine eigenen Worte stehen in Anführungszeichen
  }

  // ── Die Liste ── eine Sache steht nur einmal da: Neues ersetzt Altes
  function kennung(e) { return e.art === 'weg' || e.art === 'wichtig' ? e.art + '|' + e.ort : e.art === 'vor' ? 'vor|' + e.ort + '|' + String(e.was).toLowerCase() : e.art === 'zeit' ? 'zeit|' + e.thema : e.art === 'frei' ? 'frei|' + (e.nur || e.tage).join('') + '|' + e.von : e.art === 'arbeit' ? 'arbeit' : 'notiz|' + String(e.satz).toLowerCase(); }
  function gueltig(e) {
    if (!e || typeof e !== 'object') return false; var zeiten = Array.isArray(e.tage) && e.tage.length > 0 && e.tage.every(function (d) { return d >= 0 && d < 7; }) && e.von >= 0 && e.bis > e.von && e.bis <= 1440 && (e.nur === undefined || Array.isArray(e.nur) && e.nur.length > 0 && e.nur.every(function (x) { return !!P.lies(x); })), ort = typeof e.ort === 'string' && e.ort.length > 1 && typeof e.name === 'string';
    return e.art === 'weg' ? ort && e.min > 0 && e.min <= 300 : e.art === 'vor' ? ort && e.min > 0 && e.min <= 600 && typeof e.was === 'string' : e.art === 'zeit' ? !!THEMA[e.thema] && !!TEIL[e.zeit] : e.art === 'frei' || e.art === 'arbeit' ? zeiten : e.art === 'wichtig' ? ort : e.art === 'notiz' && typeof e.satz === 'string' && e.satz.length > 2;
  }
  function lade(x) { return Array.isArray(x) ? x.filter(gueltig).slice(0, 200) : []; }
  function dazu(l, e, am) { if (!gueltig(e)) return l; var n = Object.assign({}, e, { id: kennung(e), am: am }); delete n.offen; n.text = wort(n); return l.filter(function (x) { return x.id !== n.id && !(x.nur && x.nur.every(function (t) { return t < am; })); }).concat([n]); }   // Einmaliges verfällt, wenn der Tag vorbei ist

  // ── Was folgt daraus? ──
  function woerter(t) { return String(t || '').toLowerCase().split(/[^a-zäöüß0-9]+/).filter(Boolean); }
  // „Fußballtraining“ ist ein Training. „Fahrschule“ ist nicht die Schule, „Klassenarbeit“ nicht die Arbeit, „Zahnarzt“ nicht der Arzt: Da führt der Weg woanders hin
  function gehtNach(ort, titel) { return woerter(titel).some(function (w) { return w === ort || /^(?:training|sport|probe)$/.test(ort) && w.length > ort.length && w.slice(-ort.length) === ort; }); }
  function termine(l, liste) {
    if (!liste.length) return l; return l.map(function (t) {
      if (t.ganz) return t; var teile = [], nach = 0; liste.forEach(function (e) { if (e.art === 'vor' && gehtNach(e.ort, t.titel)) teile.push([e.was, e.min]); }); liste.forEach(function (e) { if (e.art === 'weg' && !nach && gehtNach(e.ort, t.titel)) { teile.push(['Weg', e.min]); nach = e.min; } });
      if (!teile.length) return t; teile.push(['Reserve', RESERVE]); return Object.assign({}, t, { vor: teile.reduce(function (n, x) { return n + x[1]; }, 0), nach: nach, teile: teile });
    });
  }
  function um(d, m) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m); }
  function meide(liste, d) { return liste.filter(function (e) { return e.art === 'frei' && (e.nur ? e.nur.indexOf(P.tagText(d)) >= 0 : e.tage.indexOf(d.getDay()) >= 0); }).map(function (e) { return { a: um(d, e.von), e: um(d, e.bis) }; }); }
  function arbeitAm(liste, d) { return liste.filter(function (e) { return e.art === 'arbeit' && e.tage.indexOf(d.getDay()) >= 0; }).map(function (e) { return { id: 'arbeit', titel: 'Arbeit', start: um(d, e.von), ende: um(d, e.bis), ganz: false, nurErinnern: false, gemerkt: true }; }); }
  function wunsch(liste, text) { var e = liste.filter(function (x) { return x.art === 'zeit' && THEMA[x.thema].test(text); }).sort(function (a, b) { return (a.thema === 'konzentrieren') - (b.thema === 'konzentrieren'); })[0]; return e ? { von: TEIL[e.zeit][0], bis: TEIL[e.zeit][1], wort: e.zeit } : null; }
  function stamm(w) { return w.length > 5 ? w.replace(/(?:en|e|n|s)$/, '') : w; }
  function vorrang(liste, text) { var w = woerter(text); return liste.some(function (e) { return e.art === 'wichtig' && w.some(function (x) { return x === e.ort || e.ort.length > 4 && x.indexOf(stamm(e.ort)) === 0; }); }); }

  // ── Gewusst wo ── „Wo ist der Ersatzschlüssel?“: nur, wenn die Worte der Frage wirklich in einem Merksatz stehen
  var STOPP = ' der die das den dem des ein eine einen einer einem mein meine meinen meiner meinem dein deine unser unsere ist sind war hat habe haben hast wird werden kann kannst mag muss wo wie was wer wem wen wann welche welcher welches welchen warum und oder von vom für mit auf aus bei beim zum zur nach nicht kein keine noch schon nochmal eigentlich denn ich du er sie es wir ihr mir dir mich dich uns ap weißt sag sage gesagt gemerkt geht heißt heißen liegt liegen steht stehen gibt viel viele lange alles etwas hier dort ';
  function frage(s, liste) {
    var t = String(s || '').trim(), w, best = null; if (!/^(?:(?:und|ap|sag mal|weißt du)[, ]+(?:noch[, ]+)?)*(?:wo|wohin|wie|was|wer|wem|wen|welche[rsnm]?|hat|mag|ist|sind|darf|kann|verträgt|isst)\s/i.test(t) || DATUM.test(' ' + t.toLowerCase()) || /\ssteht\s.*an\??$/i.test(t)) return null;
    w = woerter(t).filter(function (x) { return x.length > 2 && STOPP.indexOf(' ' + x + ' ') < 0; }); if (!w.length) return null;
    liste.forEach(function (e) { if (e.art !== 'notiz') return; var d = woerter(e.satz), n = w.filter(function (x) { return d.some(function (y) { return y === x || x.length > 4 && y.length > 4 && (y.indexOf(stamm(x)) === 0 || x.indexOf(stamm(y)) === 0); }); }), p = n.length / w.length; if (p >= .6 && n.some(function (x) { return x.length > 3; }) && (!best || p >= best.p)) best = { p: p, e: e }; });
    if (!best) return null; var satz = best.e.satz, ichform = /(?:^|\s)(?:ich|wir|mir|mich|uns)(?:\s|$)/i.test(satz); return { id: best.e.id, text: best.e.dass && !ichform ? 'Du hast mir gesagt, dass ' + satz.replace(/(^|\s)mein/g, '$1dein') + '.' : 'Du hast mir gesagt: „' + (best.e.dass ? hauptsatz(satz) && gross(hauptsatz(satz)) || 'Merk dir, dass ' + satz : satz) + '“.' };
  }

  // ── Lernen aus Bestätigtem ── nur wenn du es erlaubt hast (gedaechtnis.js). Notiert werden ein allgemeines Wort oder ein Thema und eine Zahl, nie ganze Texte, Namen oder etwas über Gesundheit, Recht und Glauben
  var HEIKEL = /therap|tablett|medikament|arzt|ärzt|klinik|krank|anwalt|gericht|kündig|gebet|beten|kirche|moschee|synagoge|gottesdienst|schuld|scheidung|schwanger|diät|abnehm|partei|gewerkschaft|bewährung/i, SPUR = 80, FRISCH = 60;
  function themaVon(text) { return ['lernen', 'sport', 'haushalt'].filter(function (t) { return THEMA[t].test(text); })[0] || ''; }
  function beobachte(spur, x) {
    if (HEIKEL.test(x.text)) return spur; var n = { w: x.w, wert: x.wert, am: x.am }; if (x.w === 'zeit') { if (!(n.thema = themaVon(x.text))) return spur; }
    else { n.k = woerter(x.text).filter(function (w, i, a) { return w.length > 3 && P.kennt(w) && a.indexOf(w) === i; }).slice(0, 3); if (!n.k.length) return spur; } return spur.concat([n]).slice(-SPUR);
  }
  function tageHer(am, heute) { return Math.round((P.lies(heute).d - P.lies(am).d) / 864e5); }
  function haeufigst(l) { var z = {}, best = null; l.forEach(function (x) { z[x] = (z[x] || 0) + 1; if (best === null || z[x] > z[best]) best = x; }); return { was: best, n: z[best] || 0 }; }
  // Eine Vermutung als Frage oder null. o: { liste, gelernt, nein: { key: 'nie' | Tag, ab dem AP wieder fragen darf } }
  function muster(spur, o, heute) {
    var l = (spur || []).filter(function (x) { return x && x.am && tageHer(x.am, heute) >= 0 && tageHer(x.am, heute) <= FRISCH; }), nein = o.nein || {}, aus = null; function darf(k) { return !nein[k] || nein[k] !== 'nie' && nein[k] <= heute; } function tage(a) { return a.map(function (x) { return x.am; }).filter(function (x, i, b) { return b.indexOf(x) === i; }).length; }
    var worte = {}; l.forEach(function (x) { if (x.w === 'dauer') x.k.forEach(function (w) { (worte[w] = worte[w] || []).push(x); }); });
    Object.keys(worte).some(function (w) {
      var a = worte[w].slice(-5), h = haeufigst(a.map(function (x) { return x.wert; })), min = +h.was, key = 'dauer|' + w + '|' + min, g = (o.gelernt || {})[w]; if (h.n < 3 || h.n / a.length < .6 || tage(a) < 2 || g && g.min === min || !darf(key)) return false;
      aus = { key: key, e: { art: 'dauer', name: gross(w), min: min }, text: 'Für „' + gross(w) + '“ hast du zuletzt meistens ' + minWort(min) + ' eingeplant. Soll ich das künftig berücksichtigen?' }; return true;
    }); if (aus) return aus;
    var TEILNAME = { morgens: 'den Morgen', nachmittags: 'den Nachmittag', abends: 'den Abend' }, WOZU = { lernen: 'Zum Lernen', sport: 'Für Sport', haushalt: 'Für den Haushalt' };
    Object.keys(WOZU).some(function (t) {
      var a = l.filter(function (x) { return x.w === 'zeit' && x.thema === t; }).slice(-8), h = haeufigst(a.map(function (x) { return x.wert < 720 ? 'morgens' : x.wert < 1020 ? 'nachmittags' : 'abends'; })), key = 'zeit|' + t + '|' + h.was; if (h.n < 4 || h.n / a.length < .75 || tage(a) < 3 || (o.liste || []).some(function (e) { return e.art === 'zeit' && e.thema === t; }) || !darf(key)) return false;
      aus = { key: key, e: { art: 'zeit', thema: t, zeit: h.was }, text: WOZU[t] + ' suchst du dir meistens ' + TEILNAME[h.was] + ' aus. Soll ich das künftig berücksichtigen?' }; return true;
    }); return aus;
  }

  // ── Nachfragen und Vergessen im Gespräch ── „Was weißt du über mich?“, „Vergiss, dass ich 25 Minuten zur Schule brauche“
  function wasWeisst(s) { return /^(?:(?:ap|sag mal|und)[, ]+)*(?:was (?:weißt|weisst) du (?:alles |so |eigentlich |noch )*(?:über|von) (?:mich|mir)|was hast du dir (?:alles |so )*(?:über mich |von mir )?gemerkt|was merkst du dir(?: über mich)?|zeig(?:e)? mir,? was du (?:dir gemerkt hast|über mich weißt))\s*[?.!]*$/i.test(String(s || '').trim()); }
  // { alles } | { treffer: [Einträge] } | null. l: [{ id, text, stich }], stich sind die Worte, an denen man den Eintrag erkennt
  function vergiss(s, l) {
    var m = String(s || '').trim().replace(/[.!]+$/, '').match(/^(?:bitte )?(?:vergiss|vergesse)(?: bitte)?,?\s+(.+)$/i), t = m && m[1], e, k, w; if (!m || /^(?:nicht|das nicht|bloß nicht|ja nicht|auf keinen fall)(?:\s|,|$)/i.test(t) || DATUM.test(' ' + t.toLowerCase())) return null;
    if (/^alles(?:,? was du (?:über mich weißt|dir gemerkt hast|weißt)| über mich| gemerkte)?$/i.test(t)) return { alles: true };
    e = lies('Merk dir, dass ' + t.replace(/^dass\s+/i, '')); k = e && e.art !== 'nein' ? kennung(e) : ''; w = l.filter(function (x) { return x.id === k; }); if (w.length) return { treffer: w };
    var such = woerter(t.replace(/^dass\s+/i, '')).filter(function (x) { return x.length > 2 && STOPP.indexOf(' ' + x + ' ') < 0 && (' ' + FUELL + BRAUCHT + 'weg dauer minuten stunde stunden zeit ').indexOf(' ' + x + ' ') < 0; }); if (!such.length) return null;
    w = l.filter(function (x) { var d = woerter(x.text); return such.every(function (y) { return d.some(function (z) { return z === y || y.length > 4 && z.indexOf(stamm(y)) === 0; }); }); }); return w.length ? { treffer: w } : /^dass\s/i.test(t) ? { treffer: [] } : null;
  }

  var M = { beobachte: beobachte, muster: muster, lies: lies, wasWeisst: wasWeisst, vergiss: vergiss, naechster: naechster, tageWort: tageWort, uhr: uhr, kennung: kennung, wort: wort, lade: lade, dazu: dazu, termine: termine, meide: meide, arbeit: arbeitAm, wunsch: wunsch, vorrang: vorrang, frage: frage, gehtNach: gehtNach, RESERVE: RESERVE };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else wurzel.ApMerken = M;
})(typeof window !== 'undefined' ? window : this);
