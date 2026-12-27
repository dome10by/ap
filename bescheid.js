// AP – Bescheid geben: Nach dem Verschieben fehlt oft noch die Nachricht. AP schreibt den Entwurf, abschicken kann ihn nur der Nutzer selbst.
// „Sag Tim, dass ich 15 Minuten später komme“, „Ich verspäte mich um 10 Minuten“, dazu ein leiser Knopf nach Verschieben und Absagen, wenn ein Name im Termin steht
// Oben Rechnen (auch in Node prüfbar), unten die Karte. Kein Netz: Teilen öffnet das Menü des Geräts
(function (wurzel) {
  'use strict';
  var GRUPPE = /^(?:freunde?n?|freundinnen|kolleg(?:en|innen)|team|familie|leuten?|jungs|mädels|eltern|großeltern|allen?|nachbarn|klasse|mannschaft)$/i, KEINER = /^(?:auto|bahn|bus|zug|rad|fahrrad|hund|katze|baby|kind|kindern|kaffee|kuchen|geschenk|musik|abstand|karte|bargeld|termin|chef|chefin|arzt|ärztin|kunden?|mir|uns|dir|euch|sich|ihm|ihr|ihnen|dem|der|den|die|das|einem|einer|meine[mnr]|unsere[mnr])$/i;
  function gross(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function zwei(n) { return (n < 10 ? '0' : '') + n; }
  // Wer ist gemeint? → { name, dir: 'dir'|'Ihnen'|'euch', anrede } oder null
  function mensch(w) {
    w = String(w || '').trim().replace(/[.,!]+$/, ''); var m = /^(frau|herrn?|dr\.?|prof\.?)\s+(?:(dr\.?|prof\.?)\s+)?([a-zäöüß-]+)$/i.exec(w); if (m) { var t = /^frau/i.test(m[1]) ? 'Frau' : /^herr/i.test(m[1]) ? 'Herr' : ''; return { name: (t === 'Herr' ? 'Herrn ' : t ? t + ' ' : gross(m[1]) + ' ') + (m[2] ? gross(m[2]) + ' ' : '') + gross(m[3]), dir: 'Ihnen', anrede: t ? 'Hallo ' + t + ' ' + (m[2] ? gross(m[2]) + ' ' : '') + gross(m[3]) : 'Guten Tag ' + gross(m[1]) + ' ' + gross(m[3]) }; }
    m = /^(?:(?:den|die|der|dem|meinen?|meiner|meinem|unseren?|unserem)\s+)?([a-zäöüß-]+)$/i.exec(w); if (!m) return null; if (GRUPPE.test(m[1])) return { name: w === m[1] ? gross(w) : w, dir: 'euch', anrede: 'Hi zusammen' }; var rolle = /^(?:(frau|freundin|tochter|schwester|cousine|mutter|nachbarin|kollegin|mitbewohnerin|trainerin)|mann|freund|sohn|bruder|cousin|vater|nachbarn?|kollegen?|mitbewohner|trainer)$/i.exec(m[1]); if (rolle) return { name: (rolle[1] ? 'deine ' : 'deinen ') + gross(m[1]), wem: (rolle[1] ? 'deiner ' : 'deinem ') + gross(m[1]), dir: 'dir', anrede: 'Hi' };
    if (KEINER.test(m[1]) || m[1].length < 2) return null; return { name: gross(m[1]), dir: 'dir', anrede: 'Hi ' + gross(m[1]) };
  }
  // „Mittagessen mit Tim“ → Tim und „Mittagessen“, „Oma kommt“ → Oma. Namen im Titel stehen groß, sonst ist es keiner
  function ausTitel(titel) {
    var m = /^(.*?)\s*\bmit\s+((?:(?:Frau|Herrn?|Dr\.?|Prof\.?)\s+)*(?:(?:den|meinen?|meiner|unseren)\s+)?[A-ZÄÖÜ][a-zäöüß-]+)(?=\s|$|,)/.exec(titel || ''), p; if (m && (p = mensch(m[2]))) { p.was = m[1].trim(); return p; }
    m = /^([A-ZÄÖÜ][a-zäöüß-]+)\s+(?:kommt|besucht uns|besuchen|treffen)\b/.exec(titel || ''); if (m && (p = mensch(m[1]))) { p.was = ''; return p; } return null;
  }
  function uhr(d) { return d.getHours() + (d.getMinutes() ? ':' + zwei(d.getMinutes()) : '') + ' Uhr'; }
  function wann(d, jetzt, ganz) {
    var n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate())) / 864e5), t = n === 0 ? 'heute' : n === 1 ? 'morgen' : n > 1 && n < 7 ? 'am ' + d.toLocaleDateString('de-DE', { weekday: 'long' }) : 'am ' + d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }); return ganz ? t : t + ' um ' + uhr(d);
  }
  // o: { person, was, alt, neu, ganz, jetzt }
  function entwurf(art, o) {
    var p = o.person, a = p ? p.anrede + ', ' : '', dir = p ? p.dir : 'dir', was = o.was ? ' (' + o.was + ')' : '';
    if (art === 'spaeter') { var s = 'ich komme ' + (o.dauer ? 'etwa ' + o.dauer : 'etwas') + ' später.'; return (a ? a + s : gross(s)) + (dir === 'Ihnen' ? '' : ' Bis gleich!'); }
    var alt = wann(o.alt, o.jetzt, o.ganz) + was; if (art === 'abgesagt') return (a ? a + alt : gross(alt)) + ' muss ich leider absagen. ' + (dir === 'Ihnen' ? 'Können wir einen neuen Termin ausmachen?' : 'Wollen wir einen neuen Termin ausmachen?');
    return (a ? a + alt : gross(alt)) + ' klappt bei mir leider nicht. Passt ' + dir + ' stattdessen ' + (o.neu.toDateString() === o.alt.toDateString() && !o.ganz ? uhr(o.neu) : wann(o.neu, o.jetzt, o.ganz)) + '?';
  }
  // „dass ich später ankomme“ → „ich komme später an“. Ist der Satzbau unklar, bleibt es bei „ich wollte dir sagen, dass …“
  var VOR = /^(an|ab|auf|aus|ein|mit|los|zurück|vorbei|nach|weg|rein|raus|vor|hin|her)(?=[a-zäöüß]{3,}$)/, GANZ = /^(?:antworte|absolviere|ausdrücke|anders|einige|abends|aber|auch|vorher|nachher|mitte|heran)$/, HILF = /^(?:bin|ist|sind|war|habe?|hat|haben|hatte|werde|wird|werden|kann|können|muss|müssen|will|wollen|möchte|soll|sollen|darf|könnte|müsste|würde)$/i;
  function wende(t) {
    var m = /^((?:der|die|das|mein|meine|unser|unsere)\s+[A-ZÄÖÜ][a-zäöüß-]+|ich|wir|es|das|[A-ZÄÖÜ][a-zäöüß-]+)\s+(.+)$/.exec(t.trim().replace(/[.!\s]+$/, '')), w, v, x; if (!m) return ''; w = m[2].split(' '); v = w.pop();
    if (!/^[a-zäöüß]+$/.test(v) || /[,;]/.test(m[2])) return ''; if (HILF.test(v)) return m[1] + ' ' + v + (w.length ? ' ' + w.join(' ') : ''); if (!/(?:e|en|t)$/.test(v)) return ''; x = !GANZ.test(v) && VOR.exec(v); return m[1] + ' ' + (x ? v.slice(x[1].length) : v) + (w.length ? ' ' + w.join(' ') : '') + (x ? ' ' + x[1] : '');
  }
  // → { wer, text } | { frag } | null
  function lies(s, o) {
    s = String(s).trim().replace(/\s+/g, ' '); var m, p, t, d;
    m = /^(?:kannst du (?:bitte )?)?(?:sage?|schreibe?|gib|gebe?|richte?)\s+(?:bitte\s+)?((?:(?:frau|herrn?|dr\.?|prof\.?)\s+)*(?:(?:den|der|dem|meiner|meinem|meinen|unseren)\s+)?[a-zäöüß-]+)(?:\s+(?:doch|bitte|kurz|mal|schnell))*(?:\s+bescheid|\s+aus)?\s*(?:[,:]\s*|\s+)(?:(dass|das)\s+(.+)|((?:er|sie)\s+(?:soll|sollen|kann|könnte)\s+.+))$/i.exec(s);
    if (m && !/^(?:mir|uns|mich|ap|mal|das|es)$/i.test(m[1]) && (p = mensch(m[1]))) {
      if (m[4]) { t = m[4].replace(/^(?:er|sie)\s+(?:soll|sollen|kann|könnte)\s+(?:bitte\s+)?/i, ''); return { wer: p, text: p.anrede + ', ' + (p.dir === 'Ihnen' ? 'könnten Sie' : p.dir === 'euch' ? 'könnt ihr' : 'kannst du') + ' bitte ' + t.replace(/[.!\s]+$/, '') + '?' }; }
      if (/^(?:er|sie|du|ihr)\s/i.test(m[3])) return { wer: p, text: p.anrede + ', ' }; t = wende(m[3].replace(/^(ich|wir|es|das)\b/i, function (x) { return x.toLowerCase(); })); return { wer: p, text: p.anrede + ', ' + (t || 'ich wollte ' + p.dir + ' sagen, dass ' + m[3].replace(/[.!\s]+$/, '')) + '.' };
    }
    m = /^(?:sage?|gib|schreibe?)\s+((?:(?:frau|herrn?|dr\.?)\s+)*[a-zäöüß-]+)\s+(?:kurz\s+|bitte\s+)*(?:bescheid|eine nachricht|ne nachricht)[.!]?$/i.exec(s); if (m && !/^(?:mir|uns|mich|dir)$/i.test(m[1]) && (p = mensch(m[1]))) return { wer: p, offen: true };
    m = /^(?:mist |oh |ups |sorry )?(?:ich (?:komme?|bin) (?:(?:heute|wohl|leider|wahrscheinlich|gerade) )*(?:(?:etwa |ungefähr |ca\.? |so )?(\d{1,3} ?(?:min(?:uten?)?|stunden?)|eine (?:halbe |viertel)?stunde|ein paar minuten) )?(?:später|zu spät|verspätet)|ich verspäte mich(?: (?:leider|wohl))?(?: (?:um )?(?:etwa |ungefähr |ca\.? )?(\d{1,3} ?(?:min(?:uten?)?|stunden?)|eine (?:halbe |viertel)?stunde|ein paar minuten))?)[.!]?$/i.exec(s);
    if (m) { d = (m[1] || m[2] || '').replace(/(\d) ?min(?:uten?)?$/i, '$1 Minuten').toLowerCase().replace(/minuten/, 'Minuten').replace(/stunde/, 'Stunde').replace('viertelStunde', 'Viertelstunde').replace(/^1 Minuten$/, '1 Minute'); if (/paar/.test(d)) d = ''; var n = (o && o.naechster) || null; p = n && ausTitel(n.titel); if (!d && !p) return null; return { wer: p || null, text: entwurf('spaeter', { person: p, dauer: d }), zu: n && p ? n.titel : '' }; }
    return null;
  }
  var B = { mensch: mensch, ausTitel: ausTitel, entwurf: entwurf, wende: wende, lies: lies, wann: wann }; if (typeof module !== 'undefined' && module.exports) { module.exports = B; return; }

  // ── Karte ── ein Feld zum Ändern, darunter Teilen und Kopieren
  function el(t, k, x) { var e = document.createElement(t); if (k) e.className = k; if (x) e.textContent = x; return e; }
  function feld(b, text, wer) {
    var G = wurzel.apGespraech, k = el('div', 'karte bescheid'), f = el('textarea'), kn = el('div', 'knoepfe'); f.value = text; f.rows = 2; f.setAttribute('aria-label', 'Nachricht' + (wer ? ' an ' + wer : '')); f.oninput = hoch; function hoch() { f.style.height = 'auto'; f.style.height = f.scrollHeight + 'px'; }
    function kopieren() { haptik(); (navigator.clipboard ? navigator.clipboard.writeText(f.value) : Promise.reject()).then(function () { toast('Kopiert. Jetzt einfach einfügen.'); }, function () { f.focus(); f.select(); toast('Text ist markiert. Jetzt kopieren.'); }); }
    k.append(f); if (navigator.share) { kn.append(G.knopf('Teilen', function () { haptik(); navigator.share({ text: f.value }).catch(function () {}); }, 'an'), G.knopf('Kopieren', kopieren, 'leise')); } else kn.append(G.knopf('Kopieren', kopieren, 'an')); b.append(k, kn); requestAnimationFrame(hoch); return f;
  }
  B.karte = function (b, r, alt) { wurzel.apGespraech.satz(b, r.text); if (alt) { b.append(el('p', 'neben', r.nachricht)); return; } feld(b, r.nachricht, r.wer); };
  // Nach Verschieben oder Absagen: ein leiser Knopf, wenn jemand davon wissen sollte
  B.angebot = function (b, art, t, war) {
    var p = !t.serie && ausTitel(t.titel), jetzt = new Date(), alt = new Date(war || t.start); if (!p || alt < jetzt && art === 'abgesagt' || new Date(t.start) < jetzt) return; var kn = el('div', 'knoepfe weitersagen');
    kn.append(wurzel.apGespraech.knopf(gross(p.wem || p.name) + ' Bescheid geben', function () { haptik(); kn.remove(); feld(b, entwurf(art, { person: p, was: p.was, alt: alt, neu: new Date(t.start), ganz: !!t.ganz, jetzt: new Date() }), p.name); }, 'leise')); b.append(kn);
  };
  wurzel.apBescheid = B;
})(typeof window !== 'undefined' ? window : globalThis);
