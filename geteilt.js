// AP – geteilte Listen: eine eigene Liste mit Freunden gemeinsam sehen und abhaken.
// Braucht beim Besitzer der Liste google/Teilen.gs. Kosten: 0 €.
//
// Sicherheit: Der Teilen-Link enthält die Web-App-Adresse des Besitzers und einen Teilen-Schlüssel NUR für
// diese eine Liste – nie den Geheimcode. Damit kommt man an keine Termine, keine anderen Listen, nichts sonst.
// Der Besitzer kann den Link jederzeit beenden oder erneuern; der alte geht dann sofort nicht mehr.
// Anfragen gehen nur an echte Google-Web-App-Adressen (adresseOk) und schicken nie den eigenen Code mit.
//
//  • Besitzer: In einer eigenen Liste „Teilen“ → „Mit Freunden teilen“ → Link schicken (oder beenden/erneuern).
//  • Freund:   Link öffnen (oder im Chat einfügen) → Liste erscheint oben in der Listen-Leiste mit 👥.
//  • Beide sehen Änderungen nach ein paar Sekunden (Abgleich alle 12 s, solange die Liste offen ist).
(function () {
  'use strict';
  if (typeof zeigeAnsicht !== 'function' || typeof api !== 'function' || typeof wischbar !== 'function') return;

  function lies(k, s) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : s; } catch (e) { return s; } }
  function schreib(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var SCHLUESSEL_FORM = /^[a-f0-9]{40}$/;
  var GL = lies('ap_geteilt', []).filter(function (g) { return g && adresseOk(g.u) && SCHLUESSEL_FORM.test(g.t || ''); });
  var aktuellG = '';           // id der gerade offenen geteilten Liste (g_…)
  function finde(id) { return GL.filter(function (g) { return g.id === id; })[0] || null; }
  function speichern() { schreib('ap_geteilt', GL); if (window.apLeisteZeichnen) window.apLeisteZeichnen(); }
  function meinName() { try { return typeof apName === 'function' ? apName() : ''; } catch (e) { return ''; } }

  // ── Link bauen / lesen: #geteilt/<base64url von {u, t, n}> (ohne „=“, damit index.html es nicht für u=/k= hält) ──
  function b64(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function ent64(s) { try { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); } catch (e) { return ''; } }
  function linkBauen(schluessel, titel) {
    var basis = location.origin + location.pathname.replace(/index\.html$/, '');
    return basis + '#geteilt/' + b64(JSON.stringify({ u: API, t: schluessel, n: String(titel || '').slice(0, 30) }));
  }
  function linkLesen(text) {
    var m = String(text || '').match(/#geteilt\/([A-Za-z0-9_-]{20,1200})/);
    if (!m) return null;
    var o; try { o = JSON.parse(ent64(m[1])); } catch (e) { return null; }
    if (!o || !adresseOk(o.u) || !SCHLUESSEL_FORM.test(o.t || '')) return null;   // nur echte Google-Web-Apps
    return { u: o.u, t: o.t, n: String(o.n || 'Geteilte Liste').slice(0, 30) };
  }

  // ── Anfrage an die Web-App des Besitzers (ohne eigenen Code!) ──
  function frag(g, d) {
    if (!adresseOk(g.u)) return Promise.reject(new Error('adresse'));
    var daten = { aktion: d.aktion, t: g.t };
    ['id', 'text', 'erledigt', 'cid', 'wer'].forEach(function (n) { if (d[n] != null) daten[n] = d[n]; });
    var abbruch = window.AbortController ? new AbortController() : null;
    var uhr = abbruch && setTimeout(function () { abbruch.abort(); }, 25000);
    return fetch(g.u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(daten), signal: abbruch ? abbruch.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (r) { clearTimeout(uhr); if (!r || typeof r !== 'object') throw new Error('Antwort'); return r; },
            function (e) { clearTimeout(uhr); throw e; });
  }

  // ── Stil ──
  var css = document.createElement('style');
  css.textContent = [
    '#v-geteilt .listenkopf b { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-right: 10px; }',
    '#v-geteilt .listenkopf button { white-space: nowrap; }',
    '.geteiltvon { margin: -4px 18px 8px; font-size: 13px; color: var(--leise); display: flex; align-items: center; gap: 6px; }',
    '.geteiltvon i { width: 8px; height: 8px; border-radius: 50%; background: var(--gruen); box-shadow: 0 0 0 0 rgba(47,191,113,.6); animation: geteiltPuls 2.4s ease-out infinite; }',
    '.geteiltvon.aus i { background: var(--leise); animation: none; }',
    '@keyframes geteiltPuls { 0% { box-shadow: 0 0 0 0 rgba(47,191,113,.55); } 70% { box-shadow: 0 0 0 7px rgba(47,191,113,0); } 100% { box-shadow: 0 0 0 0 rgba(47,191,113,0); } }',
    '.eintrag .werzeichen { flex: none; font-size: 12px; color: var(--leise); white-space: nowrap; max-width: 34%; overflow: hidden; text-overflow: ellipsis; }',
    '.eintrag.unterwegs .vorne { opacity: .65; }',
    '.listenwahl button.geteilt::before { content: ""; display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--gruen); margin-right: 6px; vertical-align: 1px; }',
    '.listenwahl button.an.geteilt::before { background: #fff; }',
    '#blattTeilen .erklaer { font-size: 14px; color: var(--leise); line-height: 1.45; margin: 2px 0 14px; }',
    '#blattTeilen .linkfeld { font-size: 12px; word-break: break-all; background: var(--feld); border-radius: 12px; padding: 10px 12px; margin-bottom: 12px; color: var(--leise); user-select: all; -webkit-user-select: all; }',
    '@media (prefers-reduced-motion: reduce) { .geteiltvon i { animation: none; } }'
  ].join('\n');
  document.head.appendChild(css);

  // ── Ansicht für geteilte Listen (vom Freund) ──
  var sektion = el('section', 'ansicht'); sektion.id = 'v-geteilt';
  sektion.innerHTML =
    '<div class="scroll">' +
    '  <div class="listenkopf"><b id="gTitel"></b><div style="display:flex;gap:14px;align-items:center">' +
    '    <button type="button" id="gAufr">Aufräumen</button><button type="button" id="gMehr" aria-label="Geteilte Liste verlassen">•••</button></div></div>' +
    '  <div class="geteiltvon" id="gVon"><i></i><span></span></div>' +
    '  <div class="listenhinweis">Wischen: → erledigt · ← löschen</div>' +
    '  <div id="g-box" role="list"></div>' +
    '</div>' +
    '<form class="eingabe" id="gForm"><input placeholder="Neuer Eintrag" autocomplete="off" enterkeyhint="done" aria-label="Neuer Eintrag auf der geteilten Liste"><button class="rund" aria-label="Hinzufügen"></button></form>';
  document.querySelector('main').appendChild(sektion);
  $('gForm').querySelector('.rund').appendChild(ico('plus'));
  var box = $('g-box'), gezeigt = null;

  function zeichne() {
    var g = finde(aktuellG); if (!g) return;
    $('gTitel').textContent = g.titel;
    var von = $('gVon'); von.classList.toggle('aus', !!g.beendet);
    von.querySelector('span').textContent = g.beendet ? 'Teilen wurde beendet' : 'Gemeinsam mit ' + (g.von || 'Freunden');
    box.textContent = '';
    if (g.beendet) {
      box.appendChild(el('div', 'leerhinweis', (g.von || 'Der Besitzer') + ' hat das Teilen beendet.\nTipp oben auf ••• → „Liste entfernen“.'));
      return;
    }
    var l = (g.eintraege || []).slice().sort(function (a, b) { return (a.erledigt ? 1 : 0) - (b.erledigt ? 1 : 0); });
    if (!l.length) { box.appendChild(el('div', 'leerhinweis', g.geladen ? 'Noch nichts auf „' + g.titel + '“.\nSchreib unten, was draufsoll.' : 'Lädt …')); return; }
    var jetzt = {}, n = 0;
    l.forEach(function (x) {
      jetzt[x.id] = 1;
      var e = el('div', 'eintrag' + (x.erledigt ? ' erledigt' : '') + (/^neu-/.test(x.id) ? ' unterwegs' : ''));
      e.setAttribute('role', 'listitem');
      if (gezeigt ? !gezeigt[x.id] : n < 12) { e.classList.add('neu'); e.style.animationDelay = (gezeigt ? 0 : n++ * 35) + 'ms'; }
      e.appendChild(el('div', 'hinten'));
      var vorne = el('div', 'vorne');
      var h = el('button', 'haken'); h.type = 'button'; h.appendChild(ico('haken'));
      h.setAttribute('aria-label', x.text + ' erledigt'); h.setAttribute('aria-pressed', x.erledigt ? 'true' : 'false');
      h.onclick = function () { var an = !e.classList.contains('erledigt'); e.classList.toggle('erledigt', an); haptik(an); setTimeout(function () { aendern(g, { aktion: 'geteilt_ab', id: x.id, erledigt: an }); }, 220); };
      vorne.appendChild(h);
      vorne.appendChild(el('div', 'txt', x.text));
      var wer = x.erledigt && x.abVon ? '✓ ' + x.abVon : x.wer;
      if (wer) vorne.appendChild(el('span', 'werzeichen', wer));
      e.appendChild(vorne);
      wischbar(e, vorne, function (richtung) {
        aendern(g, richtung > 0 ? { aktion: 'geteilt_ab', id: x.id, erledigt: !x.erledigt } : { aktion: 'geteilt_weg', id: x.id });
        if (richtung < 0) toast('„' + x.text + '“ gelöscht');
      });
      box.appendChild(e);
    });
    gezeigt = jetzt;
  }

  // Sofort anzeigen, dann der Reihe nach senden; die Antwort ist immer der ganze Stand der Liste
  var kette = Promise.resolve(), offen = 0;
  function vorab(g, d) {
    var l = g.eintraege || [];
    if (d.aktion === 'geteilt_neu') l = l.concat([{ id: d.cid, text: d.text, erledigt: false, wer: d.wer }]);
    else if (d.aktion === 'geteilt_ab') l = l.map(function (x) { return x.id === d.id ? Object.assign({}, x, { erledigt: d.erledigt }) : x; });
    else if (d.aktion === 'geteilt_weg') l = l.filter(function (x) { return x.id !== d.id; });
    else if (d.aktion === 'geteilt_aufraeumen') l = l.filter(function (x) { return !x.erledigt || x.wieder; });
    g.eintraege = l;
  }
  function stand(g, r) {
    if (r && r.typ === 'geteilt_liste') { g.eintraege = r.eintraege; g.titel = r.titel || g.titel; g.von = r.von || g.von; g.beendet = false; g.geladen = true; }
    else if (r && r.weg) g.beendet = true;
    speichern(); if (aktiv === 'geteilt' && aktuellG === g.id) zeichne();
  }
  function aendern(g, d) {
    if (g.beendet) return;
    d.wer = meinName();
    if (d.aktion === 'geteilt_neu') d.cid = 'neu-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    vorab(g, d); speichern(); zeichne();
    offen++;
    kette = kette.then(function () {
      return frag(g, d).then(function (r) {
        offen--;
        if (r.typ === 'text' && !r.weg) toast(r.text);
        if (!offen || r.weg) stand(g, r);   // solange noch etwas unterwegs ist, nicht zurückspringen
      }, function () {
        offen--; toast('Nicht gespeichert – keine Verbindung.');
        if (!offen) laden(g);
      });
    });
  }
  function laden(g) {
    if (!g || offen) return Promise.resolve();
    return frag(g, { aktion: 'geteilt_liste' }).then(function (r) { if (!offen) stand(g, r); }).catch(function () {});
  }

  $('gForm').onsubmit = function (ev) {
    ev.preventDefault();
    var i = this.querySelector('input'), v = i.value.trim(), g = finde(aktuellG);
    if (!v || !g) return;
    i.value = ''; haptik();
    aendern(g, { aktion: 'geteilt_neu', text: v });
  };
  $('gAufr').onclick = function () {
    var g = finde(aktuellG); if (!g || !(g.eintraege || []).some(function (x) { return x.erledigt; })) return;
    aendern(g, { aktion: 'geteilt_aufraeumen' });
  };
  $('gMehr').onclick = function () {
    var g = finde(aktuellG); if (!g) return;
    var b = blatt('Geteilte Liste');
    b.appendChild(el('div', 'erklaer', '„' + g.titel + '“ gehört ' + (g.von || 'einem Freund') + '. Wenn du sie entfernst, verschwindet sie nur bei dir – die Liste selbst bleibt.'));
    knopf(b, 'Aktualisieren', '', function () { blattZu(); laden(g); });
    var sicher = false;
    knopf(b, 'Liste entfernen', 'rot', function (k) {
      if (!sicher) { sicher = true; k.textContent = 'Wirklich entfernen?'; return; }
      GL = GL.filter(function (x) { return x.id !== g.id; }); speichern(); blattZu(); aktuellG = ''; zeigeAnsicht('todo');
    });
    blattAuf(b);
  };

  // ── Beitreten: Link öffnen oder im Chat einfügen ──
  function beitreten(link) {
    if (link.u === API) return Promise.resolve('Das ist deine eigene Liste „' + link.n + '“ – die findest du schon bei deinen Listen.');
    var g = GL.filter(function (x) { return x.t === link.t; })[0];
    if (g) { zeigeAnsicht(g.id); return Promise.resolve('„' + g.titel + '“ hast du schon. 👥'); }
    g = { id: 'g_' + link.t.slice(0, 10), u: link.u, t: link.t, titel: link.n, von: '', eintraege: [] };
    return frag(g, { aktion: 'geteilt_liste' }).then(function (r) {
      if (r.typ !== 'geteilt_liste') return r.weg ? 'Diese Liste ist nicht mehr geteilt. Frag nach einem neuen Link.' : (r.text || 'Das hat nicht geklappt.');
      stand(g, r); GL.push(g); speichern();
      zeigeAnsicht(g.id); haptik(true);
      return '„' + g.titel + '“ von ' + (g.von || 'deinem Freund') + ' ist jetzt bei deinen Listen 👥';
    }, function () { return 'Ich komme gerade nicht an die Liste. Bist du online?'; });
  }
  function ausAdresse() {
    var link = linkLesen(location.hash); if (!location.hash.match(/#geteilt\//)) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (!link) { toast('Dieser Teilen-Link ist kaputt.'); return; }
    if (!K) { schreib('ap_geteilt_neu', link); toast('Richte erst AP ein – danach taucht die Liste auf.'); return; }
    beitreten(link).then(toast);
  }

  // Chat: eingefügten Teilen-Link nicht an Google schicken, sondern hier beitreten.
  // (iPhone: Die App vom Home-Bildschirm hat einen eigenen Speicher – darum geht auch Einfügen.)
  var altApi = api;
  window.api = api = function (d) {
    var link = d && d.aktion === 'nachricht' && /#geteilt\//.test(d.text || '') ? linkLesen(d.text) : null;
    if (d && d.aktion === 'nachricht' && /#geteilt\//.test(d.text || '')) {
      if (!link) return Promise.resolve({ typ: 'text', text: 'Dieser Teilen-Link ist kaputt. Frag nach einem neuen.' });
      return beitreten(link).then(function (t) { return { typ: 'text', text: t }; });
    }
    return altApi.apply(this, arguments);
  };

  // ── Ansicht wechseln ──
  var altZeige = zeigeAnsicht;
  window.zeigeAnsicht = zeigeAnsicht = function (v) {
    if (/^g_/.test(String(v)) && finde(v)) {
      var anders = aktuellG !== v;
      altZeige.call(this, 'geteilt');
      aktuellG = v; if (anders) gezeigt = null;
      document.querySelectorAll('nav button').forEach(function (b) { b.classList.toggle('an', b.dataset.v === 'todo'); });
      zeichne(); laden(finde(v));
      if (window.apLeisteZeichnen) window.apLeisteZeichnen();
      return;
    }
    return altZeige.apply(this, arguments);
  };

  // Für die Listen-Leiste (listen.js)
  window.apGeteiltLeiste = function () {
    return GL.map(function (g) { return { name: g.id, titel: g.titel, geteilt: true, offen: g.beendet ? 0 : (g.eintraege || []).filter(function (x) { return !x.erledigt; }).length }; });
  };
  window.apGeteiltAn = function () { return aktiv === 'geteilt' ? aktuellG : ''; };

  // ── Besitzer: Blatt „Liste teilen“ (aus listen.js) ──
  function blatt(titel) {
    var b = $('blattTeilen');
    if (!b) { b = el('div', 'blatt'); b.id = 'blattTeilen'; document.body.appendChild(b); }
    b.textContent = '';
    b.appendChild(el('div', 'griff'));
    b.appendChild(el('h2', null, titel));
    return b;
  }
  function knopf(b, text, art, fn) {
    var k = el('button', 'knopf' + (art ? ' ' + art : ''), text); k.type = 'button';
    k.onclick = function () { fn(k); }; b.appendChild(k); return k;
  }
  function linkSchicken(link, titel) {
    var text = 'Lass uns „' + titel + '“ zusammen in AP abhaken 👥';
    if (navigator.share) return navigator.share({ title: titel, text: text, url: link }).catch(function () {});
    if (navigator.clipboard) return navigator.clipboard.writeText(text + '\n' + link).then(function () { toast('Link kopiert – jetzt einfach schicken.'); });
  }
  window.apTeilenBlatt = function (name, titel, alsText) {
    var b = blatt('„' + titel + '“ teilen');
    b.appendChild(el('div', 'erklaer', 'Wer den Link hat, sieht nur diese eine Liste und kann mit abhaken und dazuschreiben. ' +
      'An deine Termine, Einkauf, To-dos und anderen Listen kommt niemand. Du kannst das Teilen jederzeit beenden.'));
    var inhalt = el('div'); b.appendChild(inhalt);
    inhalt.appendChild(el('div', 'hinweisleise', 'Einen Moment …'));
    knopf(b, 'Nur als Text schicken', 'leise', function () { blattZu(); alsText(); });
    blattAuf(b);
    function zeigen(schluessel) {
      inhalt.textContent = '';
      if (!schluessel) {
        knopf(inhalt, 'Mit Freunden teilen', '', function (k) {
          k.disabled = true; k.textContent = 'Einen Moment …';
          api({ aktion: 'teilen_an', name: name }).then(function (r) {
            if (!r || r.typ !== 'geteilt' || !r.schluessel) { k.disabled = false; k.textContent = 'Mit Freunden teilen'; toast((r && r.text) || 'Hat nicht geklappt.'); return; }
            zeigen(r.schluessel); markieren(name, true); haptik(true);
            linkSchicken(linkBauen(r.schluessel, titel), titel);
          }, function () { k.disabled = false; k.textContent = 'Mit Freunden teilen'; toast('Hat nicht geklappt. Bist du online?'); });
        });
        return;
      }
      var link = linkBauen(schluessel, titel);
      inhalt.appendChild(el('div', 'linkfeld', link));
      knopf(inhalt, 'Link schicken', '', function () { linkSchicken(link, titel); });
      var neuSicher = false;
      knopf(inhalt, 'Neuer Link (alter geht nicht mehr)', 'leise', function (k) {
        if (!neuSicher) { neuSicher = true; k.textContent = 'Sicher? Wer den alten Link hat, fliegt raus.'; return; }
        api({ aktion: 'teilen_an', name: name, neu: true }).then(function (r) { if (r && r.schluessel) { zeigen(r.schluessel); toast('Neuer Link ist da. Der alte geht nicht mehr.'); } });
      });
      var ausSicher = false;
      knopf(inhalt, 'Teilen beenden', 'rot', function (k) {
        if (!ausSicher) { ausSicher = true; k.textContent = 'Wirklich beenden? Der Link geht dann nicht mehr.'; return; }
        api({ aktion: 'teilen_aus', name: name }).then(function (r) { if (r && r.typ === 'geteilt') { zeigen(''); markieren(name, false); toast(r.text); } });
      });
    }
    api({ aktion: 'teilen_status', name: name }).then(function (r) {
      if (r && r.typ === 'geteilt') zeigen(r.schluessel);
      else { inhalt.textContent = ''; inhalt.appendChild(el('div', 'hinweisleise', (r && r.text) || 'Teilen geht mit deinem Google-Teil noch nicht.')); }
    }, function () { inhalt.textContent = ''; inhalt.appendChild(el('div', 'hinweisleise', 'Gerade keine Verbindung.')); });
  };
  function markieren(name, an) {
    var info = window.apListenInfo ? window.apListenInfo() : null;
    (info || []).forEach(function (x) { if (x.name === name) x.geteilt = an; });
    if (window.apLeisteZeichnen) window.apLeisteZeichnen();
  }

  // ── Abgleich: offene geteilte Liste (Freund) bzw. eigene geteilte Liste (Besitzer) alle 12 s ──
  setInterval(function () {
    if (document.hidden || !navigator.onLine) return;
    if (aktiv === 'geteilt') { laden(finde(aktuellG)); return; }
    if (aktiv === 'liste' && window.apEigeneAktuell && typeof ladeListe === 'function') {
      var n = window.apEigeneAktuell(), info = window.apListenInfo ? window.apListenInfo() : null;
      var x = (info || []).filter(function (l) { return l.name === n; })[0];
      if (x && x.geteilt && !(typeof SCHLANGE !== 'undefined' && SCHLANGE.some(function (d) { return d.name === n; }))) ladeListe(n);
    }
  }, 12000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && aktiv === 'geteilt') laden(finde(aktuellG)); });

  ausAdresse();
  window.addEventListener('hashchange', ausAdresse);
  // Link wurde geöffnet, bevor AP eingerichtet war
  var wartet = lies('ap_geteilt_neu', null);
  if (wartet && K) { schreib('ap_geteilt_neu', null); var l = linkLesen('#geteilt/' + b64(JSON.stringify(wartet))); if (l) beitreten(l).then(toast); }
})();
