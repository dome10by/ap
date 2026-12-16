// Tests für den Text-Versteher (google/Parser.gs = parser.js): TZ=Europe/Berlin node tests/parser.test.js
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const quelle = fs.readFileSync(path.join(__dirname, '..', 'google', 'Parser.gs'), 'utf8');
const ctx = {}; vm.createContext(ctx); vm.runInContext(quelle, ctx);

const MI = new Date(2026, 11, 16, 10, 30);   // Mittwoch 16.12.2026, 10:30
const SO = new Date(2026, 11, 20, 20, 0);    // Sonntag 20.12.2026, 20:00
const z = n => String(n).padStart(2, '0');
const fmt = d => `${z(d.getDate())}.${z(d.getMonth() + 1)}.${d.getFullYear()} ${z(d.getHours())}:${z(d.getMinutes())}`;

let ok = 0, fehler = 0;
function fall(text, erwartet, jetzt = MI) {
  const r = ctx.parseEintrag(text, jetzt);
  try {
    if (erwartet.fehler) { assert(r.fehler, 'Fehler erwartet, bekam ' + JSON.stringify(r)); assert(new RegExp(erwartet.fehler, 'i').test(r.fehler), r.fehler); }
    else {
      assert(!r.fehler, 'Unerwarteter Fehler: ' + r.fehler);
      if (erwartet.start) assert.equal(fmt(r.start), erwartet.start);
      if (erwartet.ende) assert.equal(r.ende && fmt(r.ende), erwartet.ende);
      if (erwartet.titel) assert.equal(r.titel, erwartet.titel);
      if ('ganz' in erwartet) assert.equal(!!r.ganz, erwartet.ganz);
      if ('erinnerung' in erwartet) assert.equal(r.erinnerung, erwartet.erinnerung);
      if (erwartet.annahme) assert(r.annahmen.some(a => new RegExp(erwartet.annahme, 'i').test(a)), 'Annahme fehlt: ' + r.annahmen.join(' | '));
      if (erwartet.keineAnnahme) assert.equal(r.annahmen.length, 0, r.annahmen.join(' | '));
    }
    ok++;
  } catch (e) { fehler++; console.log('✗', JSON.stringify(text), '→', e.message); }
}

// Grundlagen (wie bisher)
fall('Morgen 9 Uhr Zahnarzt', { start: '17.12.2026 09:00', titel: 'Zahnarzt', keineAnnahme: true });
fall('übermorgen 14:30 Friseur', { start: '18.12.2026 14:30', titel: 'Friseur' });
fall('Freitag 15:30 Friseur', { start: '18.12.2026 15:30' });
fall('am 24.12. um 18 Uhr Bescherung', { start: '24.12.2026 18:00', titel: 'Bescherung' });
fall('3. Mai Mama anrufen', { start: '03.05.2027 09:00', titel: 'Mama anrufen' });
fall('erinner mich in 20 Minuten an Wäsche', { start: '16.12.2026 10:50', titel: 'Wäsche', erinnerung: true });
fall('in 3 Tagen Paket abholen', { start: '19.12.2026 09:00' });
fall('halb 5 Kaffee', { start: '16.12.2026 16:30' });
fall('morgen früh Joggen', { start: '17.12.2026 08:00', titel: 'Joggen' });
fall('heute abend Kino', { start: '16.12.2026 18:00', annahme: 'Abend' });

// Tippfehler
fall('morgn 9 uhr Zahnarzt', { start: '17.12.2026 09:00', titel: 'Zahnarzt' });
fall('übermorgn 10 Uhr Arzt', { start: '18.12.2026 10:00' });
fall('uebermorgen 10 Uhr Arzt', { start: '18.12.2026 10:00' });
fall('Donerstag 9 Uhr Arzt', { start: '17.12.2026 09:00', titel: 'Arzt' });
fall('mitwoch 10 uhr Meeting', { start: '23.12.2026 10:00', annahme: 'selbst Mittwoch' });
fall('samtag 11 Uhr Party', { start: '19.12.2026 11:00' });
fall('Freitg 20 Uhr Party', { start: '18.12.2026 20:00' });
fall('am 3. dezmber Party', { start: '03.12.2027 09:00' });
fall('in einem Monat Vertrag kündigen', { start: '16.01.2027 09:00', titel: 'Vertrag kündigen' });   // "Monat" ist kein Montag
fall('Dienste planen morgen 10 Uhr', { titel: 'Dienste planen' });
fall('morgen 14h Training', { start: '17.12.2026 14:00' });
fall('morgen 9 uhr 30 Arzt', { start: '17.12.2026 09:30' });

// Abkürzungen und Wochentag + Datum
fall('Fr 18.12. 20 Uhr Party', { start: '18.12.2026 20:00', titel: 'Party' });
fall('Mo 9 Uhr Meeting', { start: '21.12.2026 09:00', titel: 'Meeting' });
fall('Freitag, 18.12. 20 Uhr Kino', { start: '18.12.2026 20:00', titel: 'Kino', keineAnnahme: true });
fall('Freitag, 19.12. 20 Uhr Kino', { start: '19.12.2026 20:00', titel: 'Kino', annahme: 'ist ein Samstag' });
fall('24.12 um 18 Uhr Bescherung', { start: '24.12.2026 18:00', titel: 'Bescherung' });
fall('am 24. Party', { start: '24.12.2026 09:00', titel: 'Party' });
fall('am 10. Zahnarzt', { start: '10.01.2027 09:00' });

// Wochen-Angaben
fall('nächste Woche Freitag Meeting', { start: '25.12.2026 09:00', titel: 'Meeting' });
fall('Freitag nächste Woche Meeting', { start: '25.12.2026 09:00', titel: 'Meeting' });
fall('Montag in der nächsten Woche Arzt', { start: '21.12.2026 09:00', titel: 'Arzt' });
fall('übernächsten Montag Arzt', { start: '28.12.2026 09:00' });
fall('nächste Woche Steuer machen', { start: '21.12.2026 09:00', titel: 'Steuer machen', annahme: 'Montag' });
fall('am Wochenende Oma besuchen', { start: '19.12.2026 09:00', titel: 'Oma besuchen' });
fall('Monatsende Miete prüfen', { start: '31.12.2026 09:00', titel: 'Miete prüfen' });
fall('nächsten Monat Auto TÜV', { start: '01.01.2027 09:00', titel: 'Auto TÜV' });
fall('in 2 Wochen Friseur', { start: '30.12.2026 09:00' });
fall('in 3 Monaten Zahnarzt', { start: '16.03.2027 09:00' });

// Uhrzeiten
fall('viertel nach 3 Kaffee', { start: '16.12.2026 15:15' });
fall('morgen viertel vor 8 Bus', { start: '17.12.2026 07:45', titel: 'Bus' });
fall('dreiviertel 5 Tee', { start: '16.12.2026 16:45' });
fall('morgen 10 nach 7 Bus', { start: '17.12.2026 07:10' });
fall('morgen 5 vor 12 Essen', { start: '17.12.2026 11:55' });
fall('morgen um neun Uhr Zahnarzt', { start: '17.12.2026 09:00' });
fall('morgen um zwölf Mittagessen', { start: '17.12.2026 12:00', titel: 'Mittagessen' });
fall('morgen um 3 Kaffee', { start: '17.12.2026 15:00', annahme: '15:00' });
fall('morgen 06:00 Flug', { start: '17.12.2026 06:00', keineAnnahme: true });
fall('morgen um 3 früh Flug', { start: '17.12.2026 03:00', keineAnnahme: true });
fall('morgen um 10 nachts Party', { start: '17.12.2026 22:00' });
fall('um 9 Uhr Zahnarzt', { start: '17.12.2026 09:00', annahme: 'schon vorbei' });
fall('um 14.30 Uhr Arzt', { start: '16.12.2026 14:30', titel: 'Arzt' });
fall('morgen 10.30 Arzt', { start: '17.12.2026 10:30', titel: 'Arzt' });
fall('morgen 10 Zahnarzt', { start: '17.12.2026 10:00', titel: 'Zahnarzt' });
fall('Zahnarzt morgen 10', { start: '17.12.2026 10:00', titel: 'Zahnarzt' });
fall('morgen 2 Pakete abholen', { start: '17.12.2026 09:00', titel: '2 Pakete abholen' });   // 2 ist eine Anzahl
fall('in einer halben Stunde Pizza raus', { start: '16.12.2026 11:00', titel: 'Pizza raus' });
fall('in einer Viertelstunde Tee', { start: '16.12.2026 10:45' });
fall('in anderthalb Stunden Wäsche', { start: '16.12.2026 12:00' });
fall('in 1,5 Stunden Wäsche', { start: '16.12.2026 12:00' });
fall('in 2h Wäsche', { start: '16.12.2026 12:30', titel: 'Wäsche' });
fall('heute Wäsche', { start: '16.12.2026 11:00', annahme: '11:00' });

// Zeiträume und Dauer
fall('morgen von 14 bis 16 Uhr Training', { start: '17.12.2026 14:00', ende: '17.12.2026 16:00', titel: 'Training' });
fall('morgen 14-16 Uhr Training', { start: '17.12.2026 14:00', ende: '17.12.2026 16:00' });
fall('morgen 10:00-11:30 Call', { start: '17.12.2026 10:00', ende: '17.12.2026 11:30', titel: 'Call' });
fall('morgen zwischen 10 und 12 Handwerker', { start: '17.12.2026 10:00', ende: '17.12.2026 12:00', titel: 'Handwerker' });
fall('morgen 3-5 Kaffee', { start: '17.12.2026 09:00' });   // ohne "Uhr" kein Zeitraum (könnte eine Anzahl sein)
fall('morgen von 2 bis 4 Uhr Kaffee', { start: '17.12.2026 14:00', ende: '17.12.2026 16:00' });
fall('Freitag 22 bis 2 Uhr Party', { start: '18.12.2026 22:00', ende: '19.12.2026 02:00' });
fall('morgen 18 Uhr Kino 2h lang', { start: '17.12.2026 18:00', ende: '17.12.2026 20:00', titel: 'Kino' });
fall('morgen 10 Uhr für 90 Minuten lernen', { ende: '17.12.2026 11:30', titel: 'Lernen' });
fall('morgen 10 Uhr für eine halbe Stunde Yoga', { ende: '17.12.2026 10:30', titel: 'Yoga' });

// Ganztägig
fall('24.12. ganztägig Heiligabend', { start: '24.12.2026 00:00', ende: '25.12.2026 00:00', ganz: true, titel: 'Heiligabend' });
fall('morgen den ganzen Tag Ausflug', { ganz: true, titel: 'Ausflug' });
fall('vom 22. bis 26.12. Urlaub', { start: '22.12.2026 00:00', ende: '27.12.2026 00:00', ganz: true, titel: 'Urlaub' });
fall('22.-26.12. Urlaub', { start: '22.12.2026 00:00', ende: '27.12.2026 00:00', ganz: true });
fall('vom 28.12. bis 3.1. Skifahren', { start: '28.12.2026 00:00', ende: '04.01.2027 00:00', ganz: true, titel: 'Skifahren' });
fall('heute ganztägig Homeoffice', { ganz: true }, new Date(2026, 11, 16, 15, 0));

// Titel
fall('Termin beim Zahnarzt morgen 10 Uhr', { titel: 'Zahnarzt' });
fall('morgen Termin mit Lisa um 12', { titel: 'Treffen mit Lisa', start: '17.12.2026 12:00' });
fall('ich muss morgen einkaufen', { titel: 'Einkaufen' });
fall('ich hab morgen um 9 Zahnarzt', { titel: 'Zahnarzt' });
fall('neue Uhr kaufen morgen', { titel: 'Neue Uhr kaufen' });
fall('denk dran morgen Müll rausbringen', { titel: 'Müll rausbringen', erinnerung: true });
fall('um ein Geschenk zu kaufen morgen', { start: '17.12.2026 09:00' });   // "um ein" ist keine Uhrzeit

// Fehler und Rückfragen
fall('Zahnarzt', { fehler: 'wann denn' });
fall('morgen 9 Uhr', { fehler: 'was soll ich' });
fall('heute 8 Uhr Joggen', { fehler: 'schon vorbei' });
fall('31.2. Party', { fehler: 'gibt es nicht' });
fall('um 25 Uhr Party', { fehler: 'Uhrzeit' });

// Sonntagabend
fall('am Wochenende Oma', { start: '26.12.2026 09:00' }, SO);
fall('Montag 8 Uhr Schule', { start: '21.12.2026 08:00' }, SO);
fall('nächste Woche Freitag Meeting', { start: '25.12.2026 09:00' }, SO);   // Woche beginnt Montag
fall('heute abend Wochenende', { start: '20.12.2026 21:00' }, SO);

// Vorschläge bei Rückfragen
const w = ctx.parseEintrag('Zahnarzt', MI);
if (w.vorschlaege.length === 3 && w.vorschlaege.every(v => !ctx.parseEintrag(v, MI).fehler)) ok++; else { fehler++; console.log('✗ Vorschläge bei "wann" nicht eintragbar', w.vorschlaege); }
const v = ctx.parseEintrag('heute 8 Uhr Joggen', MI);
if (v.vorschlaege.length && v.vorschlaege.every(x => !ctx.parseEintrag(x, MI).fehler)) ok++; else { fehler++; console.log('✗ Vorschläge bei "vorbei" nicht eintragbar', v.vorschlaege); }
const was = ctx.parseEintrag('morgen 9 Uhr', MI);
if (was.ergaenzen === 'morgen 09:00 ') ok++; else { fehler++; console.log('✗ ergaenzen', was.ergaenzen); }

// App und Google benutzen denselben Parser
const app = fs.readFileSync(path.join(__dirname, '..', 'parser.js'), 'utf8');
if (app === quelle) ok++; else { fehler++; console.log('✗ parser.js ist nicht gleich google/Parser.gs – bitte kopieren: cp google/Parser.gs parser.js'); }

console.log(ok + ' Parser-Tests ok' + (fehler ? ', ' + fehler + ' FEHLGESCHLAGEN' : ''));
if (fehler) process.exit(1);
