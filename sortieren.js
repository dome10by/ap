// AP – Sortieren: Aus „alles auf einmal“ wird Termin, To-do oder Einkauf. Und: Hab ich was vergessen?
// Nur Rechnen, ohne Anzeige, Netz und Speicher (tests/sortieren.test.js). Die Karte dazu steht in kopf.js.
// Grundsatz: Nichts verschwindet. Jedes Stück des Satzes taucht in der Antwort auf, Unklares ist abgewählt. Eine Uhrzeit wird nie erfunden: Ohne Uhrzeit wird es ein To-do.
(function (wurzel) {
  'use strict';
  function zz(n) { return (n < 10 ? '0' : '') + n; }
  function tagText(d) { return d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()); }
  function uhrText(d) { return zz(d.getHours()) + ':' + zz(d.getMinutes()); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function re(t) { return new RegExp(t.replace(/ /g, '\\s+'), 'i'); }
  var TAGE = '(?:mo(?:ntag)?|di(?:enstag)?|mi(?:ttwoch)?|do(?:nnerstag)?|fr(?:eitag)?|sa(?:mstag)?|sonnabend|so(?:nntag)?)', TAG = '(?:heute|morgen|übermorgen|(?:nächsten? |kommenden? |diesen? )?' + TAGE + '|(?:zum )?wochenende|\\d{1,2}\\.(?: ?\\d{1,2}\\.?(?:\\d{2,4})?| (?:jan|feb|mär|apr|mai|jun|jul|aug|sep|okt|nov|dez)[a-zä]*)?)';

  // ── Was ist los? ── Sätze, in denen jemand nicht weiß, wohin mit allem. „voll“: zu viel im Kopf, „vergessen“: war da nicht noch was?, „anfang“: womit beginnen?
  var LAGEN = [
    ['vergessen', /^(?:was hab(?:e)? ich (?:noch |heute |alles |denn |schon wieder |bloß )*vergessen|hab(?:e)? ich (?:(?:auch |noch |irgend|heute |nicht |vielleicht |eigentlich )*)(?:et)?was (?:wichtiges )?vergessen|(?:ich )?(?:glaube?|hab(?:e)? das gefühl|denke?|fürchte?|befürchte)[, ]+(?:dass )?(?:ich )?(?:hab(?:e)? )?(?:ich )?(?:(?:noch |irgend|da |bestimmt )*)(?:et)?was (?:wichtiges )?vergessen(?: (?:zu )?hab(?:en|e)?)?|(?:ich )?hab(?:e)? (?:bestimmt |sicher |irgend|glaub ich )*(?:et)?was (?:wichtiges )?vergessen|(?:vergesse ich|vergess ich|übersehe ich|habe? ich) (?:gerade |heute |noch )*(?:et)?was(?: übersehen)?|war da (?:heute |morgen )?(?:nicht )?noch (?:et)?was|(?:ist|steht) (?:heute |morgen |noch )*(?:et)?was (?:wichtiges )?(?:offen|liegen geblieben)|(?:check|prüf|schau)e? (?:mal |bitte |kurz )*(?:nach |durch )?,? ?ob ich (?:et)?was vergessen habe?|an was muss ich (?:noch )?denken|woran muss ich (?:heute |morgen |noch |alles )*denken|(?:hab(?:e)? ich )?an alles gedacht)$/],
    ['anfang', /^(?:(?:ich )?(?:weiß|weiss|hab keine ahnung|keine ahnung)(?: gerade| echt| gar| überhaupt)* ?(?:nicht|nich|net)?,? ?(?:wo|womit|mit was) (?:ich )?(?:zuerst |als erstes |bloß |nur )*(?:anfangen|beginnen|starten)(?: soll(?:te)?)?(?: soll ich)?|(?:wo|womit|mit was) (?:soll(?:te)? ich |fang(?:e)? ich |beginne? ich |starte? ich )(?:jetzt |bloß |nur |denn |am besten |heute |zuerst )*(?:an|anfangen|beginnen|starten|loslegen)?|was (?:soll ich|mach(?:e)? ich) (?:jetzt |denn )?(?:als erstes|zuerst|als nächstes)(?: machen| tun)?|(?:ich )?(?:hab(?:e)? )?(?:gerade |echt |gar |überhaupt )*(?:keine ahnung|kein plan|keinen plan|weiß nicht|weiss nicht|weiß nich),? was ich (?:jetzt |heute |zuerst |als erstes |noch |alles )*(?:machen|tun)(?: soll(?:te)?| muss)?|was ist (?:jetzt |heute |gerade )*(?:am wichtigsten|das wichtigste))$/],
    ['voll', /(?:(?:so |zu |viel zu |total |echt |gerade |sau|mega)*viel(?:e sachen|e dinge|es)? (?:im|in meinem|um die) (?:kopf|ohren)|kopf (?:ist |so )*(?:voll|platzt|explodiert|raucht)|voller kopf|über den kopf|(?:kein(?:en)?|verlier(?:e|t)?|verloren|fehlt mir (?:der|gerade)|hab(?:e)? (?:völlig |total |komplett )?(?:den|jeden)).{0,30}(?:überblick|durchblick)|überfordert|überwältigt|kopf (?:aus)?leeren|kopf freikriegen|kopf frei (?:kriegen|bekommen|machen)|^(?:ich )?(?:hab(?:e)? )?(?:gerade |heute |so |zu |total |echt |noch |viel )*(?:viel|vieles|tausend sachen|tausend dinge|1000 sachen|zehn sachen|10 sachen|einiges|eine menge) (?:zu tun|zu erledigen|vor|um die ohren|auf dem zettel)(?: heute)?$|^(?:ich )?(?:komm(?:e)? |blick(?:e)? )(?:gerade |einfach |überhaupt |gar )*(?:nicht|nicht mehr) (?:mehr )?(?:hinterher|durch|klar)$|^(?:ich )?(?:hab(?:e)? |bin )(?:gerade |heute |so |total |voll |echt |im )*(?:stress|gestresst|unter strom)$|^alles (?:ist |wird )?(?:mir )?zu viel$|(?:wird|ist) mir (?:gerade |alles |langsam |das )*(?:alles )?zu viel$|^(?:ich )?(?:schaff|pack|krieg)(?:e)? (?:das |es |heute |einfach |echt |überhaupt |gar )*(?:alles )(?:einfach |echt |heute |gar )*nicht(?: mehr)?(?: hin)?$|^(?:ich )?(?:hab(?:e)? )?(?:völlig |total |gerade |komplett )*(?:den|keinen) (?:roten )?faden (?:mehr )?(?:verloren)?$|^(?:das |mir )?wächst mir (?:gerade |alles )*über den kopf$)/]
  ];
  function lage(s) {
    var t = String(s || '').toLowerCase().replace(/[.!?…]+\s*$/, '').replace(/^(?:hey |hallo |hi |ap[, ]+|puh[, ]*|oh mann[, ]*|hilfe[,! ]*|oh nein[,! ]*|och[, ]*|ok(?:ay)?[, ]+|also[, ]+|mist[,! ]*)+/, '').replace(/\s+/g, ' ').trim(); if (!t || t.length > 90 || /\d{1,2}(?::\d\d)? ?uhr|\bum \d/.test(t)) return null;
    for (var i = 0; i < LAGEN.length; i++) if (LAGEN[i][1].test(t)) return LAGEN[i][0]; return null;
  }

  // ── Zerlegen ── an Zeilen, Satzenden, Kommas und an „und“, wenn davor etwas Fertiges steht („Bad putzen und Mama anrufen“, aber „Anna und Ben abholen“ bleibt zusammen)
  var VERB = /(?:^|\s)[a-zäöüß]+(?:en|ern|eln|tun)$/, KEINVERB = /(?:^|\s)(?:an|in|den|einen|meinen|deinen|seinen|ihren|unseren|keinen|diesen|morgen|übermorgen|neben|gegen|zwischen|wegen|sieben|allen|vielen|beiden|gestern|oder|aber|unter|über|hinter|außer|lieber|wieder|sonntags|kleinen|großen|neuen|alten|ersten|letzten|nächsten|zweiten)$/;
  function verb(t) { return VERB.test(t) && !KEINVERB.test(t); }
  function einleitung(t) {   // „Ich muss heute noch …“ → Tag für alles, und weg damit
    var m = re('^(?:(?:also|okay|ok|hey|hallo|ap|puh|hm+|ja|gut|so|na gut|oh gott|mist)[,.! ]+)*(?:(?:ich|wir) (?:muss|müssen|müsste|soll|sollte|sollten|will|wollte|wollen|möchte|darf|hab|habe|haben)|(?:heute|morgen|dann|danach|außerdem|und|auch|noch|jetzt) (?:muss|müssen|soll|sollte|will) (?:ich|wir)|(?:heute|morgen) steht an|es steht an|was ansteht|zu erledigen|noch zu tun|noch offen|to-?dos?(?: ?liste)?|aufgaben|erledigen|liste|nicht vergessen)(?=[ :,]|$)((?: (?:heute|morgen|übermorgen|noch|alles|auch|unbedingt|dringend|mal|folgendes|abend|früh|und|zwar|zu tun|zu erledigen|nicht vergessen))*)[:, ]*').exec(t);
    if (!m) return { t: t, tag: '' }; var w = m[0].toLowerCase(), rest = t.slice(m[0].length).trim(); if (!rest) return { t: t, tag: '' };
    return { t: rest, wichtig: /unbedingt|dringend/.test(w), tag: /übermorgen/.test(w) ? 'übermorgen' : /morgen/.test(w) ? 'morgen' : /heute/.test(w) ? 'heute' : '', muss: true };
  }
  function ohneZeichen(text) {   // gesprochen, ohne Punkt und Komma: Nach einem Tunwort fängt mit einem großen Buchstaben oder einer Zeit das Nächste an
    var w = text.split(' '), l = [], a = []; w.forEach(function (x, i) { a.push(x); var n = w[i + 1]; if (n && a.length > 1 && verb(a.join(' ')) && (/^[A-ZÄÖÜ]/.test(n) || re('^(?:um|bis|dann|danach|außerdem|heute|morgen|übermorgen|am|zum|zur|noch)$').test(n))) { l.push(a.join(' ')); a = []; } }); if (a.length) l.push(a.join(' ')); return l;
  }
  function stuecke(text, h) {
    var s = String(text || '').replace(/\r/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/([a-zäöüß)]{3,})[.!?;]+ +(?=\S)/gi, '$1\n').replace(/\s*[;•·]\s*|\s+[–—]\s+/g, '\n').replace(/,(?!\d)\s*/g, '\n,'), l = [], tag = '';
    s.split('\n').forEach(function (z, nr) {
      var komma = z.charAt(0) === ','; z = z.replace(/^,/, '').replace(/^\s*(?:(?:[-*–>]|\[[ x]?\]|\(?\d{1,2}[.)](?=\s))\s*)+/, '').trim(); if (!z) return; var e = einleitung(z); if (e.tag && (!nr || !komma)) tag = e.tag; else if (!komma && nr && !e.muss) tag = tag || '';
      z = e.t; und(z).forEach(function (x, i) { l.push({ t: x, komma: komma && !i, zeile: !komma && !i, tag: tag, wichtig: e.wichtig && !i }); });
    });
    if (l.length === 1) { var g = ohneZeichen(l[0].t); if (g.length > 1) l = g.map(function (x) { return { t: x, tag: tag }; }); }
    // „Milch, Brot und Eier kaufen“: Einzelne Waren gehören zum Kaufen danach
    for (var i = l.length - 2; i >= 0; i--) if (l[i + 1].komma && kurz(l[i].t) && h.kauf(l[i + 1].t) && !h.kauf(l[i].t)) { l[i].t += ', ' + l[i + 1].t; l.splice(i + 1, 1); }
    return l;
    function kurz(t) { return t.split(' ').length <= 3 && !verb(t) && !/\d{1,2}(?::\d\d)? ?uhr|\bum \d/i.test(t) && !re('(?:^| )' + TAG + '(?= |$)').test(t) && (!h.ware || h.ware(t)); }
  }
  function und(z) {
    var w = z.split(/\s+(?:und(?:\s+(?:dann|danach|außerdem|auch|noch))*|dann|danach|außerdem|anschließend|sowie)\s+/i), tr = z.match(/\s+(?:und(?:\s+(?:dann|danach|außerdem|auch|noch))*|dann|danach|außerdem|anschließend|sowie)\s+/gi) || [], l = [w[0]];
    for (var i = 1; i < w.length; i++) { var a = l[l.length - 1], b = w[i], fertig = verb(a) || w.length > 2 && z.length < 200 && /\s(?:weg|raus|rein|ab|los|hin|zurück|fertig)$/i.test(a) || /\d{1,2}(?::\d\d)? ?uhr|\bum \d/i.test(a) || re('(?:^| )(?:zum|zur|beim) \\S+$').test(a) || re('(?:^| )' + TAG + '$').test(a); if (fertig && (w.length > 2 || b.indexOf(' ') > 0 || /^[A-ZÄÖÜ]/.test(b) || /^(?:einkaufen|aufräumen|putzen|kochen|lernen|tanken|duschen|packen|staubsaugen|saugen|bügeln|abwaschen|spülen|trainieren|joggen)$/.test(b)) && !/^(?:zurück|wieder|weiter)\b/i.test(b)) l.push(b); else l[l.length - 1] = a + tr[i - 1] + b; }
    return l;
  }

  // ── Einordnen ── h: { eintrag: parseEintrag, kauf: apKaufArtikel, ware: kennt AP das als Ware? }
  var EREIGNIS = /geburtstag|klausur|prüfung|\btest\b|tüv|termin|arzt|elternabend|elternsprechtag|feier\b|fest\b|party|hochzeit|urlaub|reise|konzert|treffen|besuch\b|ferien|ausflug|flug\b|taufe|beerdigung|umzug|spiel\b|turnier|vorstellungsgespräch|besprechung|meeting/i;
  var FUELL = /^(?:(?:und|dann|danach|außerdem|auch|noch|ach ja|ach|ja|oh|genau|achso|ach so|ah|hm+|mal|bitte|unbedingt|dringend|irgendwann|vielleicht|eigentlich|nicht vergessen:?|wichtig:?|to-?do:?)[,: ]+)+/i;
  function ordne(x, jetzt, h) {
    var roh = x.t.replace(/[\s.!,;:]+$/, '').trim(), wichtig = x.wichtig || /\b(?:unbedingt|dringend|wichtig|ganz wichtig)\b/i.test(roh), t = einleitung(roh.replace(FUELL, '')).t.replace(FUELL, '').replace(/\s*\(?\b(?:unbedingt|dringend|ganz wichtig|wichtig)\b\)?!?/gi, '').trim(), m, e, dauer = null, tag = x.tag, bis = '';
    if (!/[a-zäöüß]{2}/i.test(t) || /^(?:(?:ja|nein|ne|nö|okay|ok|alles gut|schon gut)(?:,? danke)?|danke(?: dir)?|(?:gar |sonst )?nichts(?: mehr)?|egal|passt(?: schon)?|nichts|weiß nicht|alles gut|okay|ok|bitte)$/i.test(t)) return null;
    if ((m = /^(?:(?:ich|wir) )?brauche?n?(?: (?:ich|wir))? (?:(?:noch|auch|unbedingt|wieder|dringend) )*(.+)$/i.exec(t)) && !/\b(?:zeit|hilfe|ruhe|pause|urlaub|geld)\b/i.test(m[1])) t = m[1].replace(/^(?:eine?n?|die|das|den|etwas) /i, '') + (h.ware && h.ware(m[1]) ? ' kaufen' : ' besorgen');   // „Ich brauche noch ein Geschenk“
    if (/^(?:ich (?:bin|fühle|weiß|hab keine|habe keine|kann nicht)|mir (?:ist|geht)|es (?:ist|geht)|keine ahnung|das war'?s|das ist alles|mehr nicht|sonst nichts|glaub ich|oder so|usw|etc)\b/i.test(t)) return /^(?:das war|das ist alles|mehr nicht|sonst nichts|oder so|usw|etc|glaub ich)/i.test(t) ? null : { art: 'todo', text: gross(t), aus: true };
    if ((m = /[,(]?\s*(?:(?:das )?(?:dauert|braucht)(?: (?:ca\.?|etwa|ungefähr|so|circa))?|ca\.?|etwa|ungefähr|circa)?\s*(\d{1,3})\s?(min(?:uten?)?|std\.?|stunden?|h)\b\)?(?: lang)?/i.exec(t)) && !/\b(?:in|vor|nach|alle)\s*$/i.test(t.slice(0, m.index)) && !/^\s*(?:vorher|später|vor\b)/i.test(t.slice(m.index + m[0].length))) { dauer = +m[1] * (/^m/i.test(m[2]) ? 1 : 60); if (dauer < 5 || dauer > 600) dauer = null; else t = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); }
    if ((m = re('(?:^| )(?:bis |spätestens )(?:spätestens |zum |zu |am )*(' + TAG + ')(?= |$)').exec(t)) && !/\bvon\b/i.test(t)) { bis = datum(m[1].replace(/^zum\s+/i, ''), jetzt, h); if (bis) t = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); }
    if (!t) return null;
    if (h.geburt && (m = /^(.+) hat am (\d{1,2})\.(\d{1,2})\. Geburtstag$/.exec(h.geburt(t) || ''))) { e = re('(?:^| )(?:am )?(' + TAG + ')(?= |$)').exec(t); e = (e && datum(e[1], jetzt, h) || datum(m[2] + '.' + m[3] + '.', jetzt, h)).split('-'); if (e.length === 3) return { art: 'termin', titel: gross(m[1]) + ' hat Geburtstag', start: new Date(+e[0], e[1] - 1, +e[2], 12), ganz: true, wieder: 'jahr' }; }
    if (/^(?:groß|wochen)?einkaufen(?: gehen)?$/i.test(t)) return auf({ art: 'todo', text: gross(t) });
    var kauf = !bis && !/\d{1,2}(?::\d\d)? ?uhr/i.test(t) ? h.kauf(t.replace(re('^(?:' + TAG + ') '), '')) : null;
    if (kauf && !/\b(?:für|von|zum|zur|neue[ns]?|geschenk)\b/i.test(kauf)) { m = kauf.split(/\s*(?:,(?!\d)|\s+und\s+)\s*/i).filter(Boolean); if (m.every(function (y) { return y.split(' ').length <= 4; })) return m.map(function (y) { return { art: 'einkauf', text: gross(y) }; }); }
    try { e = h.eintrag(t, jetzt); } catch (f) { e = null; }
    var name = gross(String(e && e.titel || t).replace(/^(?:zu|zum|zur|noch|dann)\s+(?=\S)/i, '').replace(/^(?:die|der|das|den)\s+(?=\S+\s+[a-zäöüß]+(?:en|ern|eln|tun)$)/i, '').trim()).slice(0, 120), vage = e && (e.annahmen || []).some(function (a) { return /als \d/.test(a); }), s = e && e.start ? new Date(e.start) : null;
    if (/^X?$/.test(name)) return null;
    if (s && !e.ohneZeit && !bis) {
      if (tag && !re('(?:^| )' + TAG + '(?= |$)').test(t)) { var d = datum(tag, jetzt, h); if (d) { m = d.split('-'); s = new Date(+m[0], m[1] - 1, +m[2], s.getHours(), s.getMinutes()); } }
      if (vage && (verb(name) || !EREIGNIS.test(name))) return auf({ art: 'todo', text: name, tag: tagText(s) + 'T' + uhrText(s) });
      m = { art: 'termin', titel: name, start: s }; if (e.ende) m.ende = new Date(e.ende); else if (dauer) m.ende = new Date(+s + dauer * 6e4); return m;
    }
    if (s && !bis) { if (EREIGNIS.test(name) && !verb(name)) return { art: 'termin', titel: name, start: new Date(s.getFullYear(), s.getMonth(), s.getDate(), 12), ganz: true }; return auf({ art: 'todo', text: name, tag: tagText(s) }); }
    return auf({ art: 'todo', text: name, tag: tag && !bis ? datum(tag, jetzt, h) : '' });
    function auf(o) { if (o.tag === undefined && tag && !bis) o.tag = datum(tag, jetzt, h); if (!o.tag) delete o.tag; if (bis) o.bis = bis; if (dauer) o.dauer = dauer; if (wichtig) o.wichtig = true; return o; }
  }
  function datum(w, jetzt, h) { w = String(w).toLowerCase().trim(); if (w === 'heute') return tagText(jetzt); if (w === 'morgen') return tagText(plus(jetzt, 1)); if (w === 'übermorgen') return tagText(plus(jetzt, 2)); if (/wochenende/.test(w)) w = 'samstag'; try { var e = h.eintrag('X ' + (/^\d/.test(w) ? 'am ' : '') + w, jetzt); return e && e.start ? tagText(new Date(e.start)) : ''; } catch (f) { return ''; } }

  // → { liste: [{ art: 'termin', titel, start, ende?, ganz? } | { art: 'todo', text, tag?, bis?, dauer?, wichtig? } | { art: 'einkauf', text }] } oder null
  // offen: AP hat gerade gefragt, was im Kopf ist. Dann genügen zwei Sachen. Sonst muss es klar eine Aufzählung sein: drei Zeilen, „Ich muss noch a, b und c“ oder mehr als sechs Sachen
  // „Kopf leeren: …“, „Mein Kopf ist voll, Müll raus, …, keine Ahnung wo ich anfangen soll“: Das Drumherum ist keine Aufgabe
  function vorrede(roh) { var m = /^([^:\n]{4,60}?)\s*(?::|\n|\s[–—-]\s)\s*(?=\S)/.exec(roh); return m && lage(m[1]) === 'voll' ? roh.slice(m[0].length) : null; }
  function drumherum(l) { function weg(x) { return x && l.length > 1 && x.t.split(' ').length <= 10 && /^(?:voll|anfang)$/.test(lage(x.t) || ''); } while (weg(l[0])) l.shift(); while (weg(l[l.length - 1])) l.pop(); return l; }
  function sortiere(text, jetzt, h, offen) {
    var roh = String(text || '').trim(), zeilen = roh.split('\n').filter(function (z) { return z.trim(); }).length; if (roh.length < 6 || roh.length > 4000 || /\?\s*$/.test(roh)) return null;
    var ohne = vorrede(roh); if (ohne !== null) { roh = ohne; offen = true; }
    var vor = stuecke(roh, h), n0 = vor.length, l = drumherum(vor); if (l.length < n0) offen = true; var muss = einleitung(roh).muss; if (l.length < (offen ? 1 : 3) || !offen && zeilen < 3 && !muss && !gemischt(l, roh)) return null; if (l.length > 60) l = l.slice(0, 60);
    var bei = '', alle = false; l.forEach(function (x, i) { var w = re('(bis )?(?:^| )(?:am )?(' + TAG + ')(?= |$)').exec(x.t); if (x.zeile) bei = ''; if (w) { bei = /(?:^| )bis /i.test(x.t) ? bei : w[2]; alle = !i && !uhr(x.t) && re('^(?:am )?' + TAG + ' ').test(x.t); } else if (bei && !x.tag && (alle || uhr(x.t))) x.tag = bei; });   // „Morgen 9 Uhr Zahnarzt, 18 Uhr Training“: beides morgen. „Morgen Paket abholen, Oma anrufen“: der Tag vorn gilt für alles
    var aus = [], da = {}; l.forEach(function (x) { [].concat(ordne(x, jetzt, h) || []).forEach(function (o) { var k = o.art + '|' + (o.titel || o.text).toLowerCase() + '|' + (o.start ? +o.start : o.tag || ''); if (da[k]) return; da[k] = 1; aus.push(o); }); });
    if (aus.filter(function (o) { return !o.aus; }).length < (offen ? 1 : 3)) return null; var rang = { termin: 0, todo: 1, einkauf: 2 };
    aus = aus.map(function (o, i) { return [o, i]; }).sort(function (a, b) { return rang[a[0].art] - rang[b[0].art] || (a[0].art === 'termin' ? a[0].start - b[0].start : a[0].art === 'todo' ? (wann(a[0]) < wann(b[0]) ? -1 : wann(a[0]) > wann(b[0]) ? 1 : 0) : 0) || a[1] - b[1]; }).map(function (a) { return a[0]; }); return { liste: aus, vorrede: ohne !== null || l.length < n0 };
  }
  function uhr(t) { return /\d{1,2}(?::\d\d)? ?uhr|\bum \d/i.test(t); }
  function wann(o) { return o.tag || o.bis || '9'; }
  // Ohne „ich muss noch“: ab vier Sachen, wenn es wirklich verschiedene Dinge sind. Sonst käme für jede eine eigene Karte
  function gemischt(l, roh) {
    var ohne = l.filter(function (x) { return !uhr(x.t) && verb(x.t); }).length;   // drei reichen, wenn ein Tag dabei ist und zwei keine Uhrzeit haben: Sonst lägen beide am selben Tag um 9 im Kalender
    if (l.length < 4 && !(l.length === 3 && ohne > 1 && re('(?:^| )' + TAG + '(?=[ ,]|$)').test(roh) && l.every(function (x) { return uhr(x.t) || verb(x.t); })) || l.some(function (x) { return x.t.split(' ').length > 8; }) || /^[^,;\n]{0,24}:|\b(?:liste|zettel|erinner\S*|absagen|verschieb\S*|lösch\S*|streich\S*)\b|\bdann\s+(?:um\s+)?\d/i.test(roh)) return false; if (l.length > 6) return true;
    return l.filter(function (x) { return verb(x.t) || uhr(x.t) || re('(?:^| )' + TAG + '(?= |$)').test(x.t); }).length * 2 > l.length;
  }

  // ── Hab ich was vergessen? ── Sieht nach, was in den nächsten Tagen auffällt. Höchstens fünf Punkte, das Dringendste zuerst
  // d: { jetzt, aufgaben, termine: [{ titel, start, ganz }], einkauf: offene Artikel, vorbereitet: fn(termin) → gibt es dafür schon etwas? }
  function pruefe(d) {
    var j = d.jetzt, h = tagText(j), m = tagText(plus(j, 1)), in3 = tagText(plus(j, 3)), in7 = tagText(plus(j, 7)), l = [];
    (d.aufgaben || []).forEach(function (a) {
      if (a.erledigt) return; var bis = (a.bis || '').slice(0, 10), plan = a.plan || '', nur = plan.slice(0, 10);
      if (bis && bis < h) l.push({ rang: 0, art: 'vorbei', a: a, wann: bis }); else if (bis && bis <= in3 && (!nur || nur < h)) l.push({ rang: bis <= m ? 1 : 3, art: 'frist', a: a, wann: bis });
      else if (plan && (plan.length > 10 ? plan < h + 'T' + uhrText(j) : plan < h) && nur > tagText(plus(j, -8))) l.push({ rang: 2, art: 'liegt', a: a, wann: plan });
      else if (a.wichtig && !plan && !bis) l.push({ rang: 5, art: 'wichtig', a: a, wann: '' });
    });
    (d.termine || []).forEach(function (t) {
      var s = new Date(t.start), tag = tagText(s); if (tag > in7 || s < j && !(t.ganz && tag >= h)) return; if (tag === m && !t.ganz && s.getHours() < 10) l.push({ rang: 2.5, art: 'früh', t: t, wann: tag });
      else if (tag > h && d.vorbereitet && d.vorbereitet(t) === false) l.push({ rang: tag <= in3 ? 3.5 : 4, art: 'vor', t: t, wann: tag });
    });
    l.sort(function (a, b) { return a.rang - b.rang || (a.wann < b.wann ? -1 : a.wann > b.wann ? 1 : 0); }); return { liste: l.slice(0, 5), mehr: Math.max(0, l.length - 5), einkauf: (d.einkauf || []).length };
  }

  var A = { lage: lage, sortiere: sortiere, pruefe: pruefe, stuecke: stuecke }; if (typeof module !== 'undefined' && module.exports) module.exports = A; else wurzel.ApSortieren = A;
})(typeof window !== 'undefined' ? window : this);
