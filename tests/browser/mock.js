// Mock des Apps-Script-Backends: Termine im Speicher
module.exports = function makeMock(opts) {
  opts = opts || {};
  const tag = (d, h, m) => { const x = new Date(); x.setHours(0,0,0,0); x.setDate(x.getDate() + d); x.setHours(h, m || 0); return x; };
  let nr = 1;
  const wann = d => d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }) + ' · ' + d.toTimeString().slice(0,5);
  const T = (titel, d, h, m, extra) => { const s = tag(d, h, m); return Object.assign({ id: 'ev' + (nr++), titel, start: s.toISOString(), ende: new Date(s.getTime() + 3600e3).toISOString(), ganz: false, serie: false, vonAP: true }, extra || {}); };
  const termine = [
    T('Zahnarzt', 0, 9), T('Training', 0, 18, 30, { serie: true }), T('Mathe-Test', 1, 8),
    T('Kino mit Lea', 3, 20), T('Oma Geburtstag', 5, 0, 0, { ganz: true, ende: tag(6, 0).toISOString() }),
    T('Fahrstunde', 12, 15), T('Selbst eingetragen', 2, 11, 0, { vonAP: false })
  ];
  const listen = { einkauf: [{ id: 'e1', text: 'Milch', erledigt: false }, { id: 'e2', text: 'Brot', erledigt: true }], todo: [{ id: 't1', text: 'Hausaufgaben', erledigt: false }] };
  let lnr = 10;
  const log = [];
  function mitWann(t) { return Object.assign({}, t, { wann: wann(new Date(t.start)) }); }
  function handle(d) {
    log.push(d.aktion);
    if (opts.fail && opts.fail(d)) return null;
    switch (d.aktion) {
      case 'start': { if (opts.alt) return { typ: 'text', text: 'Unbekannt' }; const v = new Date(d.von), b = new Date(d.bis); return { typ: 'start', v: 99, name: 'Dominic', termine: termine.filter(t => new Date(t.ende) > v && new Date(t.start) < b).map(mitWann), listen }; }
      case 'pruefen': return { ok: true, name: 'Dominic' };
      case 'termine': { const v = new Date(d.von), b = new Date(d.bis); return { typ: 'termine', termine: termine.filter(t => new Date(t.ende) > v && new Date(t.start) < b).map(mitWann) }; }
      case 'aendern': {
        const t = termine.find(t => t.id === d.id && (!d.start || new Date(t.start).getTime() === new Date(d.start).getTime()));
        if (!t) return { typ: 'fehler', text: 'Termin nicht gefunden.' };
        if (d.titel) t.titel = d.titel;
        if (d.neuStart) { const diff = new Date(d.neuStart) - new Date(t.start); t.start = new Date(d.neuStart).toISOString(); t.ende = new Date(new Date(t.ende).getTime() + diff).toISOString(); }
        return { typ: 'geaendert', text: 'Geändert ✨', termin: mitWann(t) };
      }
      case 'loeschen': { const i = termine.findIndex(t => t.id === d.id); if (i >= 0) termine.splice(i, 1); return { typ: 'text', text: 'Gelöscht 🗑️' }; }
      case 'suche': { const r = termine.filter(t => t.titel.toLowerCase().includes(String(d.q).toLowerCase())).map(mitWann); return r.length ? { typ: 'liste', eintraege: r } : { typ: 'text', text: 'Nichts gefunden.' }; }
      case 'nachricht': { const t = T(d.text, 1, 10); termine.push(t); return { typ: 'eingetragen', text: 'Eingetragen', titel: t.titel, wann: mitWann(t).wann, termin: mitWann(t), id: t.id, start: t.start }; }
      case 'liste': return { typ: 'liste2', name: d.name, eintraege: listen[d.name] };
      case 'liste_neu': listen[d.name].push({ id: 'x' + (lnr++), text: d.text, erledigt: false }); return { typ: 'liste2', name: d.name, eintraege: listen[d.name] };
      case 'liste_ab': listen[d.name].forEach(x => { if (x.id === d.id) x.erledigt = !x.erledigt; }); return { typ: 'liste2', name: d.name, eintraege: listen[d.name] };
      case 'liste_weg': listen[d.name] = listen[d.name].filter(x => x.id !== d.id); return { typ: 'liste2', name: d.name, eintraege: listen[d.name] };
      case 'liste_aufraeumen': listen[d.name] = listen[d.name].filter(x => !x.erledigt); return { typ: 'liste2', name: d.name, eintraege: listen[d.name] };
    }
    return { typ: 'text', text: '?' };
  }
  return { handle, termine, listen, log };
};
