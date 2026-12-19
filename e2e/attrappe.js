// Attrappe (Mock) des Google-Teils von AP (Apps Script, google/*.gs).
// Antwortet im selben Format wie das echte Backend – aber im Speicher, ohne Google.
// So lassen sich alle App-Funktionen testen, ohne echten Kalender und ohne Geheimcode.
'use strict';

const CODE = 'TESTCODE0123456789abcdefXYZ';   // Fake-Geheimcode (mind. 24 Zeichen)
const ADRESSE = 'https://script.google.com/macros/s/AKfycbTESTtestTESTtestTEST0123456789/exec';

const TAGE = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'];
const WOCHENTAGE = { sonntag: 0, montag: 1, dienstag: 2, mittwoch: 3, donnerstag: 4, freitag: 5, samstag: 6 };
const zz = (n) => (n < 10 ? '0' : '') + n;
const tagAnfang = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const plusTage = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const gross = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function tagText(d, jetzt) {
  const diff = Math.round((tagAnfang(d) - tagAnfang(jetzt)) / 86400000);
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Morgen';
  return TAGE[d.getDay()] + ', ' + zz(d.getDate()) + '.' + zz(d.getMonth() + 1) + '.';
}
function wannText(d, jetzt) { return tagText(d, jetzt || new Date()) + ' · ' + zz(d.getHours()) + ':' + zz(d.getMinutes()) + ' Uhr'; }

class Attrappe {
  constructor() {
    this.termine = [];
    this.listen = { einkauf: [], todo: [] };
    this.name = 'Testi';
    this.anfragen = [];       // alle Anfragen (zum Prüfen in Tests)
    this.verzoegerung = 0;    // ms, simuliert langsames Netz
    this.kaputt = false;      // true → HTTP 500
    this.offline = false;     // true → Netzwerkfehler
    this.skriptFehler = false; // true oder (anfrage) → true: Apps Script wirft intern einen Fehler (Antwort 200 mit Fehlertext, wie doPost)
    this.version = 3;         // AP_VERSION des Google-Teils (google/Robust.gs); ab 3: 'stapel' + 'heute' mitschicken
    this.eigene = [];         // eigene Listen [{ name: 'l_abc123', titel }]
    this.wetter = { ort: 'Berlin', tage: [] };   // tage: [{ datum: 'JJJJ-MM-TT', icon, text, min, max, regen, tipp }]
    this.naechsteId = 1;
    this.erledigt = {};       // Auftragsnummer → Antwort
    this.versatz = 0;         // ms: gleiche (falsche) Uhrzeit wie im Browser
    this.ziele = [];          // Gewohnheiten (google/Ziele.gs), null = alter Google-Teil ohne Ziele
  }
  jetzt() { return new Date(Date.now() + this.versatz); }

  // ── Testdaten anlegen ──
  termin(titel, start, extra) {
    const s = new Date(start);
    const t = Object.assign({ id: 'ev' + this.naechsteId++ + '@google.com', titel, start: s.toISOString(),
      ende: new Date(s.getTime() + 30 * 60000).toISOString(), ganz: false, serie: false, vonAP: true, vorher: [0, 30] }, extra || {});
    this.termine.push(t);
    return t;
  }
  eintrag(name, text, erledigt) {
    const x = { id: 'L' + this.naechsteId++, text, erledigt: !!erledigt, zeit: Date.now() };
    this.listen[name].push(x);
    return x;
  }
  aktionen() { return this.anfragen.map((a) => a.aktion); }
  eigeneListe(titel) {
    const name = 'l_' + Math.random().toString(36).slice(2, 8);
    this.eigene.push({ name, titel }); this.listen[name] = [];
    return name;
  }
  listenTitel(name) {
    if (name === 'einkauf') return 'Einkauf';
    if (name === 'todo') return 'To-dos';
    const e = this.eigene.find((x) => x.name === name);
    return e ? e.titel : name;
  }
  listenUebersicht(text) {
    const alle = [{ name: 'einkauf', titel: 'Einkauf' }, { name: 'todo', titel: 'To-dos' }].concat(this.eigene.map((x) => ({ name: x.name, titel: x.titel, eigen: true })));
    alle.forEach((x) => { x.offen = (this.listen[x.name] || []).filter((y) => !y.erledigt).length; });
    return { typ: 'listen', text: text || '', listen: alle };
  }
  wetterTag(tag, werte) {   // Testdaten: Wetter für heute + tag
    const d = new Date(2026, 11, 16 + tag);
    this.wetter.tage.push(Object.assign({ datum: d.getFullYear() + '-' + zz(d.getMonth() + 1) + '-' + zz(d.getDate()), icon: '☀️', text: 'Sonnig', min: 2, max: 7, regen: 0, tipp: '' }, werte || {}));
  }

  // ── Antwortformat wie apEvJson ──
  json(t) { return Object.assign({}, t, { wann: t.ganz ? tagText(new Date(t.start), this.jetzt()) + ' · ganztägig' : wannText(new Date(t.start), this.jetzt()) }); }
  zwischen(von, bis) {
    return this.termine.filter((t) => new Date(t.start) < bis && new Date(t.ende) > von)
      .sort((a, b) => new Date(a.start) - new Date(b.start)).map((t) => this.json(t));
  }
  listeAntwort(name, text) {
    const l = this.listen[name];
    const offen = l.filter((x) => !x.erledigt).length;
    const leer = name === 'einkauf' ? 'Deine Einkaufsliste ist leer. 🛒✨' : 'Keine offenen To-dos – stark! 💪';
    return { typ: 'liste2', name, listenTitel: this.listenTitel(name), titel: text || (offen ? (name === 'einkauf' ? 'Das musst du noch kaufen:' : 'Das steht noch an:') : leer),
      eintraege: JSON.parse(JSON.stringify(l)) };
  }
  listeHinzu(name, text) {
    const teile = String(text).split(/\s*(?:(?<!\d),|,(?!\d))\s*|\s+und\s+/i).map((x) => x.trim()).filter(Boolean).map(gross);
    if (!teile.length) return { typ: 'text', text: 'Was soll ich draufschreiben?' };
    teile.forEach((x) => this.eintrag(name, x.slice(0, 120)));
    const was = teile.length === 1 ? '„' + teile[0] + '“ ist' : teile.length + ' Sachen sind';
    return this.listeAntwort(name, was + ' auf der ' + (name === 'einkauf' ? 'Einkaufsliste' : 'To-do-Liste') + '. ' + (name === 'einkauf' ? '🛒' : '✅'));
  }

  // ── Mini-Parser für Chat-Nachrichten (deckt die Beispiele der App ab) ──
  nachricht(text, vorher) {
    const t = String(text || '').trim();
    const jetzt = this.jetzt();
    if (!t) return { typ: 'text', text: 'Schreib mir einfach, woran ich denken soll.' };
    if (/^(was steht an|termine|meine termine)\??$/i.test(t)) {
      const l = this.zwischen(jetzt, plusTage(jetzt, 14));
      if (!l.length) return { typ: 'text', text: 'In den nächsten zwei Wochen steht nichts an. 🌴' };
      return { typ: 'liste', titel: 'Das steht an:', eintraege: l.slice(0, 10), mehr: Math.max(0, l.length - 10) };
    }
    let m;
    if ((m = t.match(/^(.+?)\s+auf die (einkaufsliste|liste|to-?do-?liste)$/i))) return this.listeHinzu(/to-?do/i.test(m[2]) ? 'todo' : 'einkauf', m[1]);
    if (/^(einkaufsliste|was muss ich kaufen\??)$/i.test(t)) return this.listeAntwort('einkauf');
    if (/^(to-?dos?|to-?do-?liste)$/i.test(t)) return this.listeAntwort('todo');
    if ((m = t.match(/^(.+?)\s+absagen$/i))) {
      const f = this.termine.find((x) => x.titel.toLowerCase().includes(m[1].toLowerCase()) && new Date(x.start) > jetzt);
      if (!f) return { typ: 'text', text: 'Hm, ich finde keinen Termin „' + m[1] + '“ in den nächsten 6 Monaten. 🤔' };
      this.termine = this.termine.filter((x) => x !== f);
      return { typ: 'text', text: 'Erledigt – „' + f.titel + '“ (' + wannText(new Date(f.start), jetzt) + ') ist abgesagt. 👋' };
    }
    if (/^(hallo|hi|hey|danke)!?$/i.test(t)) return { typ: 'text', text: 'Hey! 😊 Woran soll ich denken?' };

    let start = null, titel = t, serie = false, ganz = false;
    if ((m = t.match(/^(?:erinner(?:e)? mich )?in (\d+) (minuten|min|stunden?)\s+(?:an\s+)?(.+)$/i))) {
      const n = Number(m[1]) * (/^stund/i.test(m[2]) ? 60 : 1);
      start = new Date(jetzt.getTime() + n * 60000); start.setSeconds(0, 0); titel = m[3];
    } else if ((m = t.match(/^(heute|morgen|übermorgen)\s+(?:um\s+)?(\d{1,2})(?::(\d{2}))?\s*uhr\s+(.+)$/i))) {
      const tag = plusTage(jetzt, { heute: 0, morgen: 1, 'übermorgen': 2 }[m[1].toLowerCase()]);
      start = new Date(tag.getFullYear(), tag.getMonth(), tag.getDate(), Number(m[2]), Number(m[3] || 0)); titel = m[4];
    } else if ((m = t.match(/^(heute|morgen|übermorgen)\s+ganztägig\s+(.+)$/i))) {
      start = plusTage(jetzt, { heute: 0, morgen: 1, 'übermorgen': 2 }[m[1].toLowerCase()]); titel = m[2]; ganz = true;
    } else if ((m = t.match(/^jeden (\w+)\s+(\d{1,2})(?::(\d{2}))?\s*uhr\s+(.+)$/i)) && WOCHENTAGE[m[1].toLowerCase()] != null) {
      const ziel = WOCHENTAGE[m[1].toLowerCase()];
      let tag = tagAnfang(jetzt);
      while (tag.getDay() !== ziel) tag = plusTage(tag, 1);
      start = new Date(tag.getFullYear(), tag.getMonth(), tag.getDate(), Number(m[2]), Number(m[3] || 0)); titel = m[4]; serie = true;
    }
    if (!start) return { typ: 'text', text: 'Hm, das verstehe ich nicht ganz. 🤔 Schreib z. B. „Morgen 9 Uhr Zahnarzt“.' };
    if (ganz) {   // wie google/Code.gs: ganztägig, Erinnerung am Vortag um 9:00
      titel = gross(titel.trim());
      const ev = this.termin(titel, start, { ganz: true, ende: plusTage(start, 1).toISOString(), vorher: [] });
      return { typ: 'eingetragen', titel, wann: tagText(start, jetzt) + ' · ganztägig', hinweis: 'Ich erinnere dich am Vortag um 9:00.', id: ev.id, start: ev.start, ende: ev.ende, ganz: true };
    }
    if (start <= jetzt) return { typ: 'text', text: 'Hoppla, der Zeitpunkt ist schon vorbei. 🙈' };
    titel = gross(titel.trim());
    const minuten = Array.isArray(vorher) ? vorher : [0, 30];
    const ev = this.termin(titel, start, { serie, vorher: minuten });
    const hinweis = minuten.length > 1 || minuten[0] ? 'Ich sag dir ' + Math.max.apply(null, minuten) + ' Minuten vorher Bescheid – und nochmal pünktlich.' : 'Ich sag dir pünktlich Bescheid.';
    const r = { typ: 'eingetragen', titel, wann: (serie ? '🔁 Jeden ' + gross(m[1]) + ' · ab ' : '') + wannText(start, jetzt), hinweis, id: ev.id, start: ev.start };
    if (serie) r.serie = true;
    return r;
  }

  // ── Die Schnittstelle (wie doPost / apApi) ──
  antwort(d) {
    this.anfragen.push(d);
    const code = this.code || CODE;   // wie google/Code.gs: nach „code_neu“ gilt nur noch der neue Code
    if (d.aktion === 'stapel' && d.k === code && this.version >= 3) {   // wie apStapel_ in google/Code.gs
      return { typ: 'stapel', antworten: (d.auftraege || []).slice(0, 25).map((x) => {
        if (!x || !/^liste_/.test(String(x.aktion))) return { typ: 'text', text: 'Das verstehe ich nicht.', fehler: true };
        return this.antwortEinzeln(Object.assign({}, x, { k: d.k }));
      }) };
    }
    const r = this.antwortEinzeln(d);
    // wie apHeuteDazu_: nach Termin-Änderungen die Heute-Leiste gleich mitschicken
    if (this.version >= 3 && d.heute && r && !r.fehler && (r.typ === 'eingetragen' || r.typ === 'geaendert' || d.aktion === 'loeschen' || d.aktion === 'aendern')) {
      r.heute = this.zwischen(new Date(d.heute.von), new Date(d.heute.bis));
    }
    return r;
  }
  antwortEinzeln(d) {   // wie apNurEinmal_ in google/Code.gs: gleiche Auftragsnummer = nur einmal ausführen, gleiche Antwort nochmal
    const nr = d.auftrag && d.k === (this.code || CODE) ? d.aktion + '_' + d.auftrag : '';
    if (nr && this.erledigt[nr]) { if (d !== this.anfragen[this.anfragen.length - 1]) this.anfragen.push(d); return JSON.parse(this.erledigt[nr]); }
    const r = this.ausfuehren(d);
    if (nr && r) this.erledigt[nr] = JSON.stringify(r);
    return r;
  }
  ausfuehren(d) {
    if (d !== this.anfragen[this.anfragen.length - 1] && d.aktion !== 'pruefen') this.anfragen.push(Object.assign({ imStapel: true }, d));
    const code = this.code || CODE;
    if (d.aktion === 'pruefen') return d.k === code ? { ok: true, name: this.name, v: this.version } : { ok: false };
    if (d.k !== code) return d.k && d.k === this.altCode ? { typ: 'text', text: 'Kein Zugriff.', codeAlt: true } : { typ: 'text', text: 'Kein Zugriff.' };
    switch (d.aktion) {
      case 'code_neu': this.altCode = code; this.code = 'NEU' + Math.random().toString(36).slice(2).padEnd(30, 'x'); this.mails = (this.mails || 0) + 1; return { ok: true, k: this.code, mailOk: true };
      case 'nachricht': return this.nachricht(d.text, d.vorher);
      case 'start': {
        const r = { typ: 'start', v: this.version, name: this.name, listen: { einkauf: JSON.parse(JSON.stringify(this.listen.einkauf)), todo: JSON.parse(JSON.stringify(this.listen.todo)) } };
        const von = new Date(d.von), bis = new Date(d.bis);
        if (!isNaN(von) && !isNaN(bis) && bis > von) r.termine = this.zwischen(von, bis);
        return r;
      }
      case 'termine': {
        const von = new Date(d.von), bis = new Date(d.bis);
        if (isNaN(von) || isNaN(bis) || bis - von > 45 * 86400000 || bis <= von) return { typ: 'text', text: 'Zeitraum ungültig.' };
        return { typ: 'termine', termine: this.zwischen(von, bis) };
      }
      case 'aendern': {
        const ev = this.termine.find((x) => x.id === d.id);
        if (!ev) return { typ: 'text', text: 'Den Termin finde ich nicht mehr.' };
        if (d.titel) ev.titel = String(d.titel).trim();
        if (d.neuStart) {
          const n = new Date(d.neuStart);
          if (isNaN(n)) return { typ: 'text', text: 'Die Zeit verstehe ich nicht.' };
          const dauer = new Date(ev.ende) - new Date(ev.start);
          if (ev.ganz) {   // wie google/Funktionen.gs: ganztägig bleibt ganztägig, nur um ganze Tage
            if (n.getHours() || n.getMinutes()) return { typ: 'text', text: 'Ganztägige Termine verschiebe ich nur um ganze Tage.' };
            ev.start = n.toISOString(); ev.ende = plusTage(n, Math.max(1, Math.round(dauer / 86400000))).toISOString();
          } else { ev.start = n.toISOString(); ev.ende = new Date(n.getTime() + dauer).toISOString(); }
        }
        if (Array.isArray(d.vorher)) ev.vorher = d.vorher;
        return { typ: 'geaendert', text: 'Gespeichert! ✨', termin: this.json(ev) };
      }
      case 'loeschen': {
        const ev = this.termine.find((x) => x.id === d.id);
        if (!ev) return { typ: 'text', text: 'Den Eintrag finde ich nicht mehr.' };
        if (!ev.vonAP) return { typ: 'text', text: 'Den hat nicht AP angelegt – den lösche ich lieber nicht. Das geht im Kalender.' };
        this.termine = this.termine.filter((x) => x !== ev);
        return { typ: 'text', text: d.serie ? 'Okay, „' + ev.titel + '“ ist komplett raus – auch alle Wiederholungen.' : 'Okay, „' + ev.titel + '“ ist wieder raus.' };
      }
      case 'suche': {
        const q = String(d.q || '').trim().toLowerCase();
        if (!q) return { typ: 'text', text: 'Wonach soll ich suchen?' };
        const l = this.termine.filter((x) => x.titel.toLowerCase().includes(q)).map((x) => this.json(x));
        if (!l.length) return { typ: 'text', text: 'Zu „' + d.q + '“ finde ich nichts – weder im letzten noch im nächsten Jahr. 🤔' };
        return { typ: 'liste', titel: 'Das hab ich zu „' + d.q + '“ gefunden:', mehr: 0, eintraege: l };
      }
      case 'liste': return this.listen[d.name] ? this.listeAntwort(d.name) : { typ: 'text', text: 'Das verstehe ich nicht.' };
      case 'liste_neu': return this.listen[d.name] ? this.listeHinzu(d.name, d.text) : { typ: 'text', text: 'Diese Liste gibt es nicht (mehr).' };
      case 'liste_ab': {
        const x = this.listen[d.name].find((y) => y.id === d.id);
        if (x) x.erledigt = typeof d.erledigt === 'boolean' ? d.erledigt : !x.erledigt;   // Wunsch-Zustand wie google/Funktionen.gs
        return this.listeAntwort(d.name);
      }
      case 'liste_text': {
        const x = this.listen[d.name].find((y) => y.id === d.id);
        const t = String(d.text || '').trim().slice(0, 120);
        if (x && t) x.text = t;
        return this.listeAntwort(d.name);
      }
      case 'liste_wieder': {
        const x = this.listen[d.name].find((y) => y.id === d.id);
        if (x) { if (['tag', 'woche', 'monat'].includes(d.wieder)) x.wieder = d.wieder; else delete x.wieder; }
        return this.listeAntwort(d.name);
      }
      case 'listen': return this.listenUebersicht();
      case 'liste_anlegen': {
        const t = String(d.titel || '').trim();
        if (!t) return this.listenUebersicht('Wie soll die Liste heißen?');
        if (/^(einkauf|einkaufsliste|to-?dos?)$/i.test(t)) return this.listenUebersicht('Einkauf und To-dos gibt es schon. Nimm bitte einen anderen Namen.');
        if (this.eigene.some((x) => x.titel.toLowerCase() === t.toLowerCase())) return this.listenUebersicht('„' + t + '“ gibt es schon.');
        const name = this.eigeneListe(t);
        const r = this.listenUebersicht('Neue Liste „' + t + '“ ist da. ✨'); r.neu = name; return r;
      }
      case 'liste_umbenennen': {
        const e = this.eigene.find((x) => x.name === d.name);
        if (!e) return this.listenUebersicht('Diese Liste gibt es nicht (mehr).');
        e.titel = String(d.titel || '').trim() || e.titel;
        return this.listenUebersicht('Umbenannt in „' + e.titel + '“.');
      }
      case 'liste_loeschen': {
        const e = this.eigene.find((x) => x.name === d.name);
        if (!e) return this.listenUebersicht('Diese Liste gibt es nicht (mehr).');
        this.eigene = this.eigene.filter((x) => x !== e); delete this.listen[d.name];
        return this.listenUebersicht('Liste „' + e.titel + '“ ist gelöscht.');
      }
      case 'termin_neu': {
        const titel = String(d.titel || '').trim();
        if (!titel) return { typ: 'text', text: 'Wie soll der Termin heißen?' };
        const start = new Date(d.start);
        if (isNaN(start)) return { typ: 'text', text: 'Die Zeit verstehe ich nicht.' };
        const dauer = Math.max(5, parseInt(d.dauer, 10) || 30);
        const ev = this.termin(titel, start, { ende: new Date(start.getTime() + dauer * 60000).toISOString(), ganz: !!d.ganz, serie: !!d.wieder, vorher: d.vorher || [] });
        const wann = d.ganz ? tagText(start, this.jetzt()) + ' · ganztägig' : wannText(start, this.jetzt());
        const r = { typ: 'eingetragen', titel, wann: (d.wieder ? '🔁 ' + d.wieder + ' · ab ' : '') + wann, hinweis: d.ganz ? 'Ganztägig, ohne extra Erinnerung.' : 'Ich sag dir pünktlich Bescheid.', id: ev.id, start: ev.start };
        if (d.wieder) r.serie = true;
        return r;
      }
      case 'wetter': return { typ: 'wetter', ort: this.wetter.ort, tage: this.wetter.tage };
      case 'push_schluessel': return this.version >= 4 ? { ok: true, schluessel: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4' } : { typ: 'text', text: 'Das verstehe ich nicht.' };
      case 'push_an': this.geraete = (this.geraete || []).filter((x) => x !== d.abo.endpoint).concat(d.abo.endpoint); return { ok: true };
      case 'push_aus': this.geraete = (this.geraete || []).filter((x) => x !== d.endpoint); return { ok: true };
      case 'push_test': return { ok: (this.geraete || []).includes(d.endpoint), weg: !(this.geraete || []).includes(d.endpoint) };
      case 'ziele': return this.ziele ? { typ: 'ziele', stand: 1, ziele: this.ziele.filter((z) => !z.weg) } : { typ: 'text', text: 'Das verstehe ich nicht.' };
      case 'ziele_speichern': {   // wie apZieleSpeichern: pro Gewohnheit gewinnt die neuere Änderung
        if (!this.ziele) return { typ: 'text', text: 'Das verstehe ich nicht.' };
        const nachId = {};
        this.ziele.forEach((z) => { nachId[z.id] = z; });
        (d.ziele || []).forEach((z) => { if (!nachId[z.id] || (z.geaendert || 0) >= (nachId[z.id].geaendert || 0)) nachId[z.id] = JSON.parse(JSON.stringify(z)); });
        this.ziele = Object.values(nachId);
        return { typ: 'ziele', stand: 2, ziele: this.ziele.filter((z) => !z.weg) };
      }
      case 'liste_weg': this.listen[d.name] = this.listen[d.name].filter((y) => y.id !== d.id); return this.listeAntwort(d.name);
      case 'liste_aufraeumen': this.listen[d.name] = this.listen[d.name].filter((y) => !y.erledigt); return this.listeAntwort(d.name);
      default: return { typ: 'text', text: 'Das verstehe ich nicht.' };
    }
  }

  // An einen Browser-Kontext hängen: alle Anfragen an script.google.com landen hier.
  async verbinden(ziel) {
    await ziel.route(/script\.google(usercontent)?\.com/, async (route) => {
      const req = route.request();
      let d = {};
      try { d = JSON.parse(req.postData() || '{}'); } catch (e) {}
      // verzoegerung: feste ms oder Funktion (anfrage) → ms, z. B. um langsame/überholte Antworten zu testen
      const warten = typeof this.verzoegerung === 'function' ? this.verzoegerung(d) : this.verzoegerung;
      if (warten) await new Promise((r) => setTimeout(r, warten));
      if (this.offline) return route.abort('internetdisconnected');
      if (typeof this.kaputt === 'function' ? this.kaputt(d) : this.kaputt) return route.fulfill({ status: 500, body: 'Fehler' });
      if (typeof this.skriptFehler === 'function' ? this.skriptFehler(d) : this.skriptFehler) {
        this.anfragen.push(d);
        return route.fulfill({ status: 200, contentType: 'application/json',
          body: JSON.stringify({ typ: 'text', text: 'Da ist bei mir etwas schiefgelaufen. 😕 Versuch es bitte nochmal.' }) });
      }
      const antwort = this.antwort(d);
      if (this.nachlauf) await new Promise((r) => setTimeout(r, this.nachlauf));   // verarbeitet, aber die Antwort ist noch unterwegs
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(antwort) });
    });
  }
}

module.exports = { Attrappe, CODE, ADRESSE };
