// AP – eigene Listen und wiederkehrende Einträge.
// Braucht die neue Funktionen.gs im Google-Teil (Aktionen listen, liste_anlegen, liste_loeschen,
// liste_umbenennen, liste_wieder, liste_text). Mit altem Google-Teil bleibt alles wie bisher.
//
//  • Listen-Leiste oben in Einkauf/To-dos: Einkauf · To-dos · eigene Listen · + Neue Liste
//  • Eigene Liste: hinzufügen, wischen, teilen, umbenennen, löschen
//  • Eintrag antippen → Blatt: Text ändern, „Wiederholen: täglich / wöchentlich / monatlich“
//    (abgehakt taucht er dann automatisch wieder auf)
(function () {
  'use strict';
  if (typeof api !== 'function' || typeof zeichneListe !== 'function' || typeof zeigeAnsicht !== 'function') return;

  function lies(k, s) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : s; } catch (e) { return s; } }
  function schreib(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function eigen(name) { return /^l_[a-z0-9]+$/i.test(String(name || '')); }
  var WIEDER = [['', 'Nie'], ['tag', 'Täglich'], ['woche', 'Wöchentlich'], ['monat', 'Monatlich']];
  var WIEDER_TEXT = { tag: 'täglich', woche: 'wöchentlich', monat: 'monatlich' };

  // Gespeichertes gehört zu genau einem AP-Konto (wie der Zwischenspeicher in index.html)
  function konto() { try { return typeof kontoKennung === 'function' ? kontoKennung() : ''; } catch (e) { return ''; } }
  var gespeichert = lies('ap_listen', null);
  var INFO = gespeichert && gespeichert.konto === konto() ? gespeichert.listen : null;   // [{name, titel, offen, eigen}] – null = Google-Teil kann (noch) keine eigenen Listen
  var INFO_KONTO = konto();
  var aktuell = '';                       // gerade offene eigene Liste


  // ── Ansicht für eigene Listen ──
  var sektion = el('section', 'ansicht'); sektion.id = 'v-liste';
  sektion.innerHTML =
    '<div class="scroll">' +
    '  <div class="listenkopf"><b id="eigenTitel"></b><div class="rechtsknoepfe">' +
    '    <button type="button" id="eigenTeilen" class="teilen"><svg class="ico" aria-hidden="true"><use href="#i-teilen"/></svg><span class="unsichtbar">Teilen</span></button><button type="button" id="eigenMehr" aria-label="Liste umbenennen oder löschen"><svg class="ico" aria-hidden="true"><use href="#i-mehr"/></svg></button></div></div>' +
    '  <div id="l-eigen" class="liste-glas" role="list"></div>' +
    '  <div class="listenhinweis">Nach rechts wischen heißt erledigt, nach links löschen, antippen bearbeiten</div>' +
    '</div>' +
    '<form class="eingabe" id="eigenForm"><input placeholder="Neuer Eintrag" autocomplete="off" enterkeyhint="done"><button class="rund" aria-label="Hinzufügen"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg></button></form>';
  document.querySelector('main').appendChild(sektion);
  var eigenBox = $('l-eigen');

  function titelVon(name) {
    if (name === 'einkauf') return 'Einkauf';
    if (name === 'todo') return 'To-dos';
    var x = (INFO || []).filter(function (l) { return l.name === name; })[0];
    return x ? x.titel : 'Liste';
  }

  // ── Listen-Leiste ──
  var leisten = [];
  ['v-einkauf', 'v-todo', 'v-liste', 'v-geteilt'].forEach(function (id) {   // v-geteilt: geteilt.js
    var s = $(id), scroll = s && s.querySelector('.scroll'); if (!scroll) return;
    var l = el('div', 'listenwahl'); l.hidden = true;
    scroll.insertBefore(l, scroll.firstChild);
    leisten.push(l);
  });
  var GRUND = [{ name: 'einkauf', titel: 'Einkauf', offen: 0 }, { name: 'todo', titel: 'To-dos', offen: 0 }];
  function leisteZeichnen() {
    if (INFO && INFO_KONTO !== konto()) { INFO = null; listenHolen.alt = false; schreib('ap_listen', null); }   // Konto gewechselt
    var an = aktiv === 'liste' || eigen(aktiv) ? aktuell : aktiv === 'geteilt' && window.apGeteiltAn ? window.apGeteiltAn() : aktiv;
    var mit = window.apGeteiltLeiste ? window.apGeteiltLeiste() : [];   // Listen von Freunden (geteilt.js)
    leisten.forEach(function (l) {
      l.textContent = '';
      l.hidden = false;   // Einkauf und To-dos wechseln immer hier, auch wenn der Server eigene Listen noch nicht kennt
      (INFO || GRUND).concat(mit).forEach(function (x) {
        var b = el('button', (x.name === an ? 'an' : '') + (x.geteilt ? ' geteilt' : '')); b.type = 'button';
        if (x.geteilt) { b.setAttribute('aria-label', x.titel + ' (geteilt)'); b.appendChild(ico('leute')); }
        b.appendChild(document.createTextNode(x.titel));
        var n = LISTEN[x.name] ? LISTEN[x.name].filter(function (y) { return !y.erledigt; }).length : x.offen;
        if (n) b.appendChild(el('span', 'n', String(n)));
        b.onclick = function () { zeigeAnsicht(x.name); };
        l.appendChild(b);
      });
      if (INFO) { var neu = el('button', 'neu', '+ Neue Liste'); neu.type = 'button'; neu.onclick = neueListe; l.appendChild(neu); }
      // nur die Leiste waagerecht scrollen und nur beim Wechsel – sonst springt eine lange Liste nach oben
      var aktivKnopf = l.querySelector('.an');
      if (aktivKnopf && l.dataset.an !== an) {
        var links = aktivKnopf.offsetLeft - l.offsetLeft - 22, rechts = links + aktivKnopf.offsetWidth + 44;
        if (links < l.scrollLeft || rechts > l.scrollLeft + l.clientWidth) l.scrollLeft = Math.max(0, links);
      }
      l.dataset.an = an || '';
    });
    ['v-einkauf', 'v-todo'].forEach(function (id) {   // Hinweis: Antippen geht nur mit neuem Google-Teil
      var h = document.querySelector('#' + id + ' .listenhinweis'); if (!h) return;
      if (!h.dataset.basis) h.dataset.basis = h.textContent;
      h.textContent = h.dataset.basis + (INFO ? ', antippen bearbeiten' : '');
    });
  }
  function infoSetzen(listen) {
    infoSetzen.nr = (infoSetzen.nr || 0) + 1;   // neuerer Stand: ältere „listen“-Antworten zählen nicht mehr
    INFO = listen; INFO_KONTO = konto(); schreib('ap_listen', { konto: INFO_KONTO, listen: INFO }); leisteZeichnen();
    if (aktuell && !INFO.some(function (x) { return x.name === aktuell; })) { aktuell = ''; if (aktiv === 'liste') zeigeAnsicht('todo'); }
    if (aktuell) $('eigenTitel').textContent = titelVon(aktuell);
  }
  var holtGerade = false;
  function listenHolen() {
    if (holtGerade || listenHolen.alt) return; holtGerade = true;
    var nr = infoSetzen.nr;
    api({ aktion: 'listen' }).then(function (r) {
      holtGerade = false;
      if (r && r.typ === 'listen' && r.listen) { if (nr === infoSetzen.nr) infoSetzen(r.listen); }   // inzwischen neuerer Stand (z. B. Liste angelegt) → alte Antwort verwerfen
      else if (r && !r.fehler) { listenHolen.alt = true; if (INFO) { INFO = null; schreib('ap_listen', null); leisteZeichnen(); } }   // alter Google-Teil: in dieser Sitzung nicht nochmal fragen
    }).catch(function () { holtGerade = false; });
  }

  // ── Ansichten: eigene Listen dazunehmen ──
  var altZeige = zeigeAnsicht;
  window.zeigeAnsicht = zeigeAnsicht = function (v) {
    if (eigen(v)) {
      altZeige.call(this, 'liste');
      aktiv = 'liste'; aktuell = v;
      document.querySelectorAll('nav button').forEach(function (b) { b.classList.toggle('an', b.dataset.v === 'todo'); });
      eigenBox.id = 'l-' + v;
      $('eigenTitel').textContent = titelVon(v);
      eigenBox.textContent = '';
      if (LISTEN[v]) zeichneListe(v);                                              // schon bekannt: sofort zeigen (auch offline)
      else if (typeof BASIS !== 'undefined' && BASIS && BASIS[v] && typeof neuBerechnen === 'function') neuBerechnen(v);
      ladeListe(v);
      leisteZeichnen();
      return;
    }
    var r = altZeige.apply(this, arguments);
    if (v === 'einkauf' || v === 'todo') { leisteZeichnen(); listenHolen(); }
    return r;
  };

  // Zähler: eigene Listen haben keinen Zähler unten in der Leiste
  var altZahlen = zahlen;
  window.zahlen = zahlen = function (name, eintraege) {
    altZahlen.apply(this, arguments);
    if (INFO) INFO.forEach(function (x) { if (x.name === name) x.offen = (eintraege || []).filter(function (y) { return !y.erledigt; }).length; });
    leisteZeichnen();
  };

  // Nach dem Zeichnen: Einträge markieren (für Antippen) und „täglich“ mit Zeichen anzeigen
  var altZeichne = zeichneListe;
  window.zeichneListe = zeichneListe = function (name) {
    var r = altZeichne.apply(this, arguments);
    try {
      var box = $('l-' + name); if (!box) return r;
      var l = listenFolge(name);
      var els = box.querySelectorAll('.eintrag');
      if (els.length !== l.length) return r;
      l.forEach(function (x, i) {
        var e = els[i]; if (e.dataset.id === String(x.id)) return;   // Zeile stand schon da und ist beschriftet
        e.dataset.id = x.id;
        if (x.wer || (x.erledigt && x.abVon)) {   // von einem Freund (geteilte Liste)
          var vw = e.querySelector('.vorne'); if (vw) vw.appendChild(apVonWem(x));
        }
        if (x.wieder && WIEDER_TEXT[x.wieder]) {
          var z = el('span', 'wiederzeichen'); z.append(ico('wieder'), x.erledigt && x.wiederAb ? 'ab ' + kurzTag(new Date(x.wiederAb)) : WIEDER_TEXT[x.wieder]);
          var v = e.querySelector('.vorne'); if (v) v.appendChild(z);
        }
      });
    } catch (e) {}
    return r;
  };
  function kurzTag(d) {
    var diff = Math.round((tagAnfang(d) - tagAnfang(new Date())) / 86400000);
    return diff <= 0 ? 'heute' : diff === 1 ? 'morgen' : TAGE[d.getDay()] + ' ' + d.getDate() + '.' + (d.getMonth() + 1) + '.';
  }

  function serverStand(name, eintraege) {
    if (typeof listeVomServer === 'function') listeVomServer(name, eintraege);
    else { LISTEN[name] = eintraege; zahlen(name, eintraege); zeichneListe(name); }
  }

  // Erst wenn der Eintrag auf der neuen Liste steht, verschwindet er von der alten
  function verlegen(von, nach, x) {
    api({ aktion: 'liste_neu', name: nach, text: x.text, genau: true, cid: 'neu-' + Date.now() + '-' + Math.random().toString(36).slice(2) }).then(function (r) {
      if (!r || !r.eintraege) throw { text: r && r.text };
      var alt = (LISTEN[nach] || []).map(function (y) { return y.id; }), da = r.eintraege.filter(function (y) { return y.text === x.text && alt.indexOf(y.id) < 0; }).pop() || r.eintraege[r.eintraege.length - 1];
      serverStand(nach, r.eintraege); listeAktion({ aktion: 'liste_weg', name: von, id: x.id });
      if (window.apRueck) apRueck('„' + x.text + '“ liegt jetzt auf ' + titelVon(nach), function () { verlegen(nach, von, Object.assign({}, x, { id: da.id })); });
    }).catch(function (e) { toast(e && e.text ? e.text : 'Hat nicht geklappt. Versuch es nochmal.'); });
  }

  // ── Eintrag antippen → Blatt ──
  function eintragBlatt(name, x) {
    var b = $('blattEintrag');
    if (!b) { b = el('div', 'blatt'); b.id = 'blattEintrag'; document.body.appendChild(b); }
    b.textContent = '';
    b.appendChild(el('div', 'griff'));
    var kopf = el('h2', null, 'Eintrag bearbeiten'); b.appendChild(kopf);
    if (mitBildern(name, LISTEN[name] || [])) { var f = el('i', 'fassung gross'); f.appendChild(apSymbole.bild(x.text)); kopf.classList.add('mitbild'); kopf.insertBefore(f, kopf.firstChild); }
    b.appendChild(el('label', null, 'Text'));
    var feldT = el('input'); feldT.value = x.text; feldT.maxLength = 300; b.appendChild(feldT);
    var planung = name === 'todo' && !x.erledigt && window.apPlan ? apPlan.felder(x) : null; if (planung) b.appendChild(planung.e);   // Dauer, Frist, wichtig (planen.js)
    b.appendChild(el('label', null, 'Wiederholen'));
    var wahl = x.wieder || '', kn = el('div', 'knoepfe gitter');
    WIEDER.forEach(function (w) {
      var p = el('button', 'pille' + (w[0] === wahl ? ' an' : ''), w[1]); p.type = 'button'; p.setAttribute('aria-pressed', w[0] === wahl ? 'true' : 'false');
      p.onclick = function () { haptik(); wahl = w[0]; kn.querySelectorAll('.pille').forEach(function (q) { q.classList.toggle('an', q === p); q.setAttribute('aria-pressed', q === p ? 'true' : 'false'); }); };
      kn.appendChild(p);
    });
    b.appendChild(kn);
    b.appendChild(el('div', 'hinweisleise', 'Nach dem Abhaken kommt der Eintrag von selbst wieder, zum Beispiel jede Woche.'));
    var andere = INFO.filter(function (y) { return y.name !== name; }), ziele = el('div', 'knoepfe');
    if (andere.length && !x.wieder) {
      b.appendChild(el('label', null, 'Auf eine andere Liste legen'));
      andere.forEach(function (y) { var p = el('button', 'pille', y.titel); p.type = 'button'; p.onclick = function () { blattZu(); verlegen(name, y.name, x); }; ziele.appendChild(p); });
      b.appendChild(ziele);
    }
    var ok = el('button', 'knopf', 'Speichern'); ok.type = 'button';
    ok.onclick = function () {
      var t = feldT.value.trim(), schritte = [], w = planung && planung.werte(), plaene = {};
      if (t && t !== x.text) schritte.push({ aktion: 'liste_text', name: name, id: x.id, text: t });
      if (wahl !== (x.wieder || '')) schritte.push({ aktion: 'liste_wieder', name: name, id: x.id, wieder: wahl });
      blattZu();
      if (!schritte.length && !w) return;
      // Direkt senden (die Warteschlange in index.html kennt diese Aktionen nicht) und dann den Server-Stand übernehmen
      var p = Promise.resolve(), letzte = null;
      schritte.forEach(function (d) { p = p.then(function () { return api(d).then(function (r) { if (!r || !r.eintraege) throw { text: (r && r.text) || 'Hat nicht geklappt.' }; letzte = r.eintraege; }); }); });
      p.then(function () {
        if (letzte) serverStand(name, letzte); if (!w) return; plaene[x.id] = w; return apPlan.schreiben(plaene);
      }).then(function () {
        toast(wahl && wahl !== (x.wieder || '') ? 'Wiederholt sich jetzt ' + WIEDER_TEXT[wahl] + '.' : 'Gespeichert');
      }, function (e) { if (letzte) serverStand(name, letzte); toast(e && e.text ? e.text : 'Hat nicht geklappt. Versuch es nochmal.'); });
    };
    b.appendChild(ok);
    if (typeof apNeuerTermin === 'function' && !x.erledigt) {   // termin.js: Erinnerung als Termin im Kalender
      var erinn = el('button', 'knopf leise', 'Daran erinnern …'); erinn.type = 'button';
      erinn.onclick = function () {
        apNeuerTermin(null, { titel: x.text, vorher: [0], kopf: 'Erinnerung für „' + x.text + '“' });   // löst dieses Blatt direkt ab
      };
      b.appendChild(erinn);
    }
    var weg = el('button', 'knopf rot', 'Löschen'); weg.type = 'button';
    weg.onclick = function () { blattZu(); listeAktion({ aktion: 'liste_weg', name: name, id: x.id }); };
    b.appendChild(weg);
    blattAuf(b);
  }
  document.querySelector('main').addEventListener('click', function (ev) {
    if (!INFO) return;   // alter Google-Teil kann Texte/Wiederholen nicht speichern
    var txt = ev.target.closest && ev.target.closest('.eintrag .txt'); if (!txt) return;
    var e = txt.closest('.eintrag'), box = e.parentNode, name = box && box.id ? box.id.slice(2) : '';
    if (e.querySelector('.vorne').gewischt) return;   // war ein Wischen
    var x = (LISTEN[name] || []).filter(function (y) { return y.id === e.dataset.id; })[0];
    if (x && !/^neu-/.test(x.id)) eintragBlatt(name, x);   // noch unterwegs → erst nach dem Speichern bearbeitbar
  });

  document.querySelector('main').addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('.eintrag .txt > [role="button"]')) { ev.preventDefault(); ev.target.click(); } });

  // ── Neue Liste / Liste bearbeiten ──
  function listenBlatt(titel, wert, knopfText, fertig, mitLoeschen) {
    var b = $('blattListe');
    if (!b) { b = el('div', 'blatt'); b.id = 'blattListe'; document.body.appendChild(b); }
    b.textContent = '';
    b.appendChild(el('div', 'griff'));
    b.appendChild(el('h2', null, titel));
    b.appendChild(el('label', null, 'Name der Liste'));
    var f = el('form'), feldN = el('input'); feldN.value = wert; feldN.maxLength = 30; feldN.placeholder = 'z. B. Baumarkt oder Urlaub';
    feldN.setAttribute('enterkeyhint', 'done'); f.appendChild(feldN); b.appendChild(f);
    var vorschlaege = el('div', 'knoepfe');
    if (!wert) ['Baumarkt', 'Drogerie', 'Packliste', 'Geschenkideen', 'Filme & Serien'].forEach(function (v) {
      var p = el('button', 'pille', v); p.type = 'button'; p.onclick = function () { feldN.value = v; feldN.focus(); }; vorschlaege.appendChild(p);
    });
    b.appendChild(vorschlaege);
    var ok = el('button', 'knopf', knopfText); ok.type = 'button';
    function los() {
      var v = feldN.value.trim(); if (!v) { feldN.focus(); return; }
      ok.disabled = true; ok.textContent = 'Einen Moment …';
      fertig(v).then(function () { blattZu(); }, function () { ok.disabled = false; ok.textContent = knopfText; toast('Hat nicht geklappt. Versuch es nochmal.'); });
    }
    ok.onclick = los; f.onsubmit = function (ev) { ev.preventDefault(); los(); };
    b.appendChild(ok);
    if (mitLoeschen) {
      var weg = el('button', 'knopf rot', 'Liste löschen'); weg.type = 'button'; var sicher = false;
      weg.onclick = function () {
        if (!sicher) { sicher = true; weg.textContent = 'Wirklich löschen? Alle Einträge sind dann weg.'; return; }
        weg.disabled = true;
        mitLoeschen().then(function () { blattZu(); }, function () { weg.disabled = false; toast('Hat nicht geklappt.'); });
      };
      b.appendChild(weg);
    }
    blattAuf(b);
    feldN.focus({ preventScroll: true });
  }
  function neueListe() {
    listenBlatt('Neue Liste', '', 'Liste anlegen', function (titel) {
      return api({ aktion: 'liste_anlegen', titel: titel }).then(function (r) {
        if (!r || r.typ !== 'listen') throw new Error('alt');
        infoSetzen(r.listen);
        if (r.text) toast(r.text);
        if (r.neu) zeigeAnsicht(r.neu);
      });
    });
  }
  $('eigenMehr').onclick = function () {
    var name = aktuell; if (!name) return;
    listenBlatt('Liste bearbeiten', titelVon(name), 'Umbenennen', function (titel) {
      return api({ aktion: 'liste_umbenennen', name: name, titel: titel }).then(function (r) { if (r && r.listen) infoSetzen(r.listen); });
    }, function () {
      return api({ aktion: 'liste_loeschen', name: name }).then(function (r) {
        if (r && r.listen) { delete LISTEN[name]; if (typeof BASIS !== 'undefined' && BASIS) delete BASIS[name]; infoSetzen(r.listen); toast(r.text); zeigeAnsicht('todo'); }
      });
    });
  };
  function alsText(name) {
    var l = (LISTEN[name] || []).filter(function (x) { return !x.erledigt; });
    if (!l.length) { toast('Die Liste ist leer.'); return; }
    var text = titelVon(name) + ':\n' + l.map(function (x) { return '• ' + x.text; }).join('\n');
    if (navigator.share) navigator.share({ title: titelVon(name), text: text }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Kopiert – jetzt einfach einfügen.'); });
  }
  $('eigenTeilen').onclick = function () {
    var name = aktuell; if (!name) return;
    if (window.apTeilenBlatt) window.apTeilenBlatt(name, titelVon(name), function () { alsText(name); });   // geteilt.js: mit Freunden gemeinsam
    else alsText(name);
  };
  // Für geteilt.js
  window.apLeisteZeichnen = function () { leisteZeichnen(); };
  window.apListenTitel = titelVon;
  window.apEigeneAktuell = function () { return aktiv === 'liste' ? aktuell : ''; };
  window.apListenInfo = function () { return INFO; };
  $('eigenForm').onsubmit = function (ev) {
    ev.preventDefault();
    var i = this.querySelector('input'), v = i.value.trim();
    if (!v || !aktuell) return;
    var d = { aktion: 'liste_neu', name: aktuell, text: v };
    i.value = ''; listeAktion(d); zeigeNeue(d);
  };

  // Chat: „Neue Liste Baumarkt“ → Leiste sofort aktualisieren
  var altApi = api;
  window.api = api = function (d) {
    return altApi.apply(this, arguments).then(function (r) {
      try { if (r && r.typ === 'listen' && r.listen && d && d.aktion === 'nachricht') infoSetzen(r.listen); } catch (e) {}
      return r;
    });
  };

  document.addEventListener('visibilitychange', function () { if (!document.hidden && K && aktiv === 'liste' && aktuell) ladeListe(aktuell); });
  leisteZeichnen();
  if (K && (aktiv === 'einkauf' || aktiv === 'todo')) listenHolen();   // z. B. Start über ?v=todo, bevor diese Datei geladen war
  ['einkauf', 'todo'].forEach(function (n) { if (LISTEN[n]) zeichneListe(n); });   // index.html hat beim Start schon gezeichnet, bevor es diese Hülle gab (↻, Antippen)
})();
