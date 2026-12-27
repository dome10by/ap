// AP – Mitteilungen aufs Handy (Schalter in den Einstellungen). Mit AP-Link verschickt der Google-Teil (google/Push.gs), mit AP-Konto der eigene Dienst (zukunft/push), sobald er eingeschaltet ist.
// Nichts passiert ungefragt: Erst der Tipp auf „Einschalten“ fragt nach der Erlaubnis.
// ap_push = { konto, am }: dieses Gerät ist für dieses AP-Konto angemeldet.
(function () {
  var GOOGLE_NEU = window.GOOGLE_ALT || 'Dafür muss dein AP bei Google einmal aktualisiert werden.';   // fehlt nur, solange ein Update erst halb angekommen ist
  var widget = document.querySelector('#blattThema .widgetbox');
  if (!widget || typeof api !== 'function') return;
  var MIN_VERSION = 4;   // AP_VERSION in google/Robust.gs, ab der es Push gibt
  var titel = el('label', null, 'Erinnerungen als Mitteilung'), box = el('div'), info = el('div', 'hinweisleise'), ehrlich = el('div', 'gastbox');
  box.id = 'pushBox'; info.id = 'pushInfo'; info.setAttribute('role', 'status'); ehrlich.id = 'erinnertBox'; ehrlich.append(el('b'), el('p'));
  var vor = widget.previousElementSibling;
  [ehrlich, titel, box, info].forEach(function (x) { vor.parentNode.insertBefore(x, vor); });
  // Wer schickt? null: niemand, dann erinnert AP nur, solange es offen ist
  var GOOGLE = {
    kennung: function () { return kontoKennung(); },
    schluessel: function () { return api({ aktion: 'push_schluessel' }).then(function (r) { if (!r.schluessel) throw new Error('alt'); return r.schluessel; }); },
    an: function (abo) { return api({ aktion: 'push_an', abo: abo }); },
    aus: function (adresse) { return api({ aktion: 'push_aus', endpoint: adresse }); },
    test: function (adresse) { return api({ aktion: 'push_test', endpoint: adresse }); },
    stand: function (adresse) { return api({ aktion: 'push_status', endpoint: adresse }); }
  };
  function dienst() { return !GAST ? K ? GOOGLE : null : apGast.stand() === 'konto' && window.apKonto && apKonto.push || null; }
  var steht = false;   // der eigene Dienst antwortet gerade nicht: dann ist auf Mitteilungen kein Verlass
  // Worauf ist Verlass? 'zu': Mitteilung auch bei geschlossener App. 'aus': ginge, ist hier aber nicht eingeschaltet. 'offen': nur, wenn AP dann offen ist. 'nie': Beispiele
  window.apErinnert = function () { return !GAST ? an() ? 'zu' : 'aus' : apGast.stand() === 'probe' ? 'nie' : an() && !steht ? 'zu' : 'offen'; };
  // Steht überall dort, wo man eine Erinnerung einstellt: gleich neben dem Wort „Erinnerung“, also vor der Auswahl. Unter den Knöpfen läse man es erst, wenn man sich schon darauf verlässt
  window.apNurOffen = function (kopf) { if (apErinnert() === 'offen') kopf.append(' ', el('small', 'nuroffen', 'nur, solange AP offen ist')); };
  var laeuft = false;

  function lies() { try { return JSON.parse(localStorage.getItem('ap_push') || 'null'); } catch (e) { return null; } }
  function merken(v) { try { if (v) localStorage.setItem('ap_push', JSON.stringify(v)); else localStorage.removeItem('ap_push'); } catch (e) {} }
  function an() { var p = lies(), d = dienst(); return !!(p && d && p.konto === d.kennung() && window.Notification && Notification.permission === 'granted'); }
  function zone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } }
  function kann() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function iosImBrowser() {
    var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return ios && !(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
  }
  function bytes(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); });
  }
  function bereit() {   // .ready würde ohne Service Worker ewig warten
    return Promise.race([navigator.serviceWorker.ready, new Promise(function (_, nein) { setTimeout(function () { nein(new Error('sw')); }, 8000); })]);
  }

  function anmelden(frisch) {   // frisch: Der Dienst kennt dieses Gerät nicht mehr. Dann ist oft auch die alte Adresse tot, also eine neue holen
    var d = dienst(), konto = d.kennung(), abo;
    return d.schluessel().then(function (s) {
      var neu = bytes(s);
      return bereit().then(function (reg) {
        return reg.pushManager.getSubscription().then(function (da) {
          var alt = da && da.options && da.options.applicationServerKey;
          if (da && !frisch && alt && String(new Uint8Array(alt)) === String(neu)) return da;
          return (da ? da.unsubscribe() : Promise.resolve()).then(function () { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: neu }); });
        });
      });
    }).then(function (s) { abo = s; return d.an(s.toJSON()); }).then(function (r) {
      if (!dienst() || dienst().kennung() !== konto) { abo.unsubscribe(); throw new Error('konto'); }   // inzwischen abgemeldet
      if (!r.ok) { var f = new Error('abgelehnt'); f.text = r.text; throw f; }
      merken({ konto: konto, am: Date.now(), zone: zone() });
    });
  }
  // Auf diesem Gerät abmelden. Der Zustelldienst meldet die Adresse danach selbst als ungültig, auch wenn Google gerade nicht erreichbar ist.
  function loesen() {
    merken(null);
    if (!kann()) return Promise.resolve(null);
    return navigator.serviceWorker.getRegistration().then(function (reg) { return reg && reg.pushManager.getSubscription(); })
      .then(function (s) { return s ? s.unsubscribe().then(function () { return s.endpoint; }) : null; }).catch(function () { return null; });
  }

  function knopf(text, leise, fn) {
    var b = el('button', 'knopf' + (leise ? ' leise' : ''), text); b.type = 'button'; b.disabled = laeuft; b.onclick = fn; box.appendChild(b); return b;
  }
  function malen(text) {
    var d = dienst(), google = d === GOOGLE; [titel, box, info].forEach(function (x) { x.hidden = !d; }); ehrlich.hidden = !GAST || !!d;
    if (GAST && !d) { var probe = apErinnert() === 'nie'; ehrlich.firstChild.textContent = probe ? 'Beispiele erinnern nicht' : 'AP erinnert dich, wenn es offen ist'; ehrlich.lastChild.textContent = probe ? 'Fang selbst an, dann meldet sich AP zu deinen Terminen, solange es offen ist.' : 'Ist AP zu oder das Handy gesperrt, kommt noch keine Mitteilung. Was du verpasst hast, siehst du beim nächsten Öffnen. Stell dir für Wichtiges zusätzlich einen Wecker.'; }
    box.textContent = '';
    var v = google && typeof SERVER_V === 'number' ? SERVER_V : 0;
    if (iosImBrowser()) info.textContent = 'Am iPhone geht das nur, wenn du AP über das Symbol auf dem Home‑Bildschirm öffnest.';
    else if (!kann()) info.textContent = 'Dieser Browser kann das nicht. Nimm Safari oder Chrome.';
    else if (v && v < MIN_VERSION) info.textContent = GOOGLE_NEU;
    else if (Notification.permission === 'denied') info.textContent = 'Mitteilungen sind für AP gesperrt. Erlaube sie in den Einstellungen deines Geräts unter „Mitteilungen“ und öffne AP neu.';
    else if (an()) {
      knopf('Testmitteilung schicken', true, testen); knopf('Ausschalten', true, ausschalten);
      info.textContent = 'An. Deine Termin-Erinnerungen kommen auf dieses Gerät, höchstens 1 Minute früher.' + (google ? ' Erinnert dich auch Google Kalender, schalte es dort aus, sonst kommt alles doppelt.' : steht ? ' Gerade antwortet der Dienst aber nicht. Bis er wieder läuft, erinnert AP dich nur, wenn es offen ist.' : ' Kommt einmal etwas nicht an, sagt AP es dir beim nächsten Öffnen.');
    } else {
      knopf('Einschalten', false, einschalten);
      info.textContent = 'AP meldet sich dann zu deinen Termin-Erinnerungen direkt auf dem Sperrbildschirm, auch wenn die App zu ist.';
    }
    if (text) info.textContent = text;
  }
  // Diagnose: wann ging zuletzt etwas an den Zustelldienst? Kennt Google dieses Gerät nicht mehr, neu anmelden.
  function zeit(t) { var d = new Date(t); return (d.toDateString() === new Date().toDateString() ? 'heute' : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })) + ', ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr'; }
  function diagnose() {
    if (laeuft || !an() || !kann()) return;
    bereit().then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) {
      return dienst().stand(s ? s.endpoint : '');
    }).then(function (r) {
      if (!r || !r.ok || !an() || laeuft) return;   // alter Google-Teil kennt das nicht
      if (!r.geraet) return anmelden(true).then(function () { malen('Dieses Gerät war nicht mehr angemeldet. Jetzt ist es das wieder.'); });
      var t = [];
      if (r.angezeigt) t.push('Zuletzt angezeigt: ' + zeit(r.angezeigt) + '.'); else if (r.uebergeben) t.push('Zuletzt verschickt: ' + zeit(r.uebergeben) + '.');
      if (r.fehler && r.fehler >= (r.uebergeben || 0)) t.push('Letzter Versuch ging schief (' + zeit(r.fehler) + '), AP versucht es wieder.');
      if (t.length) info.textContent += ' ' + t.join(' ');
    }).catch(function () {});
  }
  function fertig(text) { laeuft = false; malen(text); hinweis(); }

  function einschalten() {
    if (laeuft) return;
    laeuft = true;
    var frage = Notification.requestPermission();   // muss direkt im Tipp passieren, sonst lehnt iOS ab
    malen('Einen Moment …');
    Promise.resolve(frage).then(function (e) {
      if (e !== 'granted') { fertig(e === 'denied' ? '' : 'Ohne Erlaubnis kann AP keine Mitteilungen schicken.'); return; }
      return anmelden().then(function () { haptik(true); fertig(); toast('Mitteilungen sind an'); });
    }).catch(function (e) {
      fertig(e && e.netz ? 'Keine Verbindung. Versuch es gleich nochmal.' : e && e.text ? e.text
        : e && e.message === 'alt' ? GOOGLE_NEU : 'Das hat nicht geklappt. Versuch es gleich nochmal.');
    });
  }
  // Nach Neuinstallation sind Mitteilungen still aus: in der installierten App einmal darauf hinweisen
  var hinweisBox = null;
  function installiert() { return !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)); }
  function weggeklickt(setzen) { try { if (setzen) localStorage.setItem('ap_push_hinweis', '1'); return !!localStorage.getItem('ap_push_hinweis'); } catch (e) { return true; } }
  function hinweis() {
    var d = dienst(), zeigen = !!d && installiert() && kann() && !an() && !weggeklickt() && Notification.permission !== 'denied' && (d !== GOOGLE || typeof SERVER_V === 'number' && SERVER_V >= MIN_VERSION);
    if (!zeigen) { if (hinweisBox) { hinweisBox.remove(); hinweisBox = null; } return; }
    var heute = document.getElementById('heute');
    if (hinweisBox || !heute) return;
    hinweisBox = el('div'); hinweisBox.id = 'pushHinweis';
    var ein = el('button', 'ph-ein', 'Einschalten'), zu = el('button', 'ph-zu', 'Nicht jetzt'); ein.type = zu.type = 'button';
    hinweisBox.appendChild(el('span', null, d === GOOGLE ? 'Mitteilungen sind auf diesem Gerät aus.' : 'AP kann dich auch erinnern, wenn es zu ist.'));
    hinweisBox.appendChild(ein); hinweisBox.appendChild(zu);
    ein.onclick = function () { apEinst('mitteilungen'); einschalten(); };
    zu.onclick = function () { weggeklickt(true); hinweis(); };
    heute.parentNode.insertBefore(hinweisBox, heute);
  }
  // ── Nachfragen auch als Mitteilung ── nur mit AP-Konto und nur, wenn Mitteilungen auf diesem Gerät an sind. Die Regeln stehen unter „Mitdenken“ und gelten für das ganze Konto
  var fragenAn = null, geheim = false, meldeUhr = 0; try { fragenAn = localStorage.getItem('ap_push_fragen') === '1'; geheim = localStorage.getItem('ap_push_geheim') === '1'; } catch (e) {}
  function fragenKann() { var d = dienst(); return !!(d && d.regeln && an()); }
  function fragenMerken(ja, still) { fragenAn = ja; geheim = still; try { localStorage.setItem('ap_push_fragen', ja ? '1' : ''); localStorage.setItem('ap_push_geheim', still ? '1' : ''); } catch (e) {} }
  function regelSatz() { var r = apMit.regeln(); return { fragen: !!fragenAn && r.dran && r.was !== 'termine', privat: geheim, von: r.von, bis: r.bis, warten: r.warten, am_tag: r.amTag }; }
  function fragenMelden(jetzt) { clearTimeout(meldeUhr); if (!fragenKann() || !window.apMit) return Promise.resolve(false); return new Promise(function (ok) { meldeUhr = setTimeout(function () { dienst().regeln(regelSatz()).then(function (r) { ok(!!r && r.ok); }, function () { ok(false); }); }, jetzt ? 0 : 800); }); }
  function fragenSeite(s) {
    if (!fragenKann()) { if (dienst() && dienst().regeln) s.append(el('div', 'hinweisleise', 'Als Mitteilung geht das auch. Schalte dafür zuerst „Erinnerungen als Mitteilung“ ein.')); return; }
    function schalter(id, name, klein, war, fn) { var l = el('label', 'schul-schalter'), t = el('span', null, name), c = el('input'); t.append(el('small', null, klein)); c.type = 'checkbox'; c.id = id; c.checked = war; c.onchange = function () { haptik(); var ja = c.checked; c.disabled = true; fn(ja); fragenMelden(true).then(function (gut) { c.disabled = false; if (!gut) { fn(!ja); c.checked = !ja; toast('Das hat gerade nicht geklappt. Versuch es nochmal.'); } else if (id === 'fragenPush') apMit.seite(); }); }; l.append(t, c); s.append(l); }
    schalter('fragenPush', 'Auch als Mitteilung', 'Wenn AP zu ist. Nie in der Ruhezeit, mit mindestens 90 Minuten Abstand, und mehreres kommt zusammen.', !!fragenAn, function (ja) { fragenMerken(ja, geheim); });
    schalter('fragenGeheim', 'Auf dem Sperrbildschirm ohne Namen', 'Dann steht dort nur „Eine Aufgabe ist noch offen“. Gilt auch für Termine.', geheim, function (ja) { fragenMerken(!!fragenAn, ja); });
  }
  window.apFragen = { an: function () { return !!fragenAn && fragenKann(); }, seite: fragenSeite, melden: function () { return fragenMelden(); } };
  // Woanders abgehakt? Dann verschwindet auch die Karte auf diesem Gerät, sobald AP offen ist
  function kartenWeg() { if (document.hidden || !navigator.serviceWorker || !fragenAn) return; navigator.serviceWorker.getRegistration().then(function (reg) { return reg && reg.getNotifications ? reg.getNotifications({ tag: 'ap-frage' }) : []; }).then(function (l) { l.forEach(function (n) { n.close(); }); }).catch(function () {}); }
  document.addEventListener('visibilitychange', kartenWeg); setTimeout(kartenWeg, 3000);
  function ausschalten() {
    if (laeuft) return;
    weggeklickt(true);   // bewusst ausgeschaltet: nicht nachfragen
    laeuft = true; malen('Einen Moment …');
    var d = dienst(); loesen().then(function (adresse) { if (d && (adresse || d !== GOOGLE)) return d.aus(adresse).catch(function () {}); })
      .then(function () { haptik(); fertig(); toast('Mitteilungen sind aus'); });
  }
  function testen() {
    if (laeuft) return;
    laeuft = true; malen('Wird geschickt …');
    bereit().then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) {
      if (!s) return { weg: true };
      return dienst().test(s.endpoint);
    }).then(function (r) {
      if (r.ok) { fertig('Ist unterwegs und sollte gleich auftauchen.'); return; }
      if (r.text && !r.weg && dienst() !== GOOGLE) { fertig(r.text); return; }
      if (r.weg || r.text) return anmelden(true).then(function () { fertig('Dieses Gerät war nicht mehr angemeldet. Jetzt ist es das wieder, versuch den Test nochmal.'); });
      fertig('Die Mitteilung kam nicht durch. Versuch es später nochmal.');
    }).catch(function (e) { fertig(e && e.netz ? 'Keine Verbindung. Versuch es gleich nochmal.' : 'Das hat nicht geklappt. Versuch es gleich nochmal.'); });
  }

  // Beim Start und täglich: Anmeldung auffrischen. Abgemeldet oder anderes Konto: dieses Gerät bekommt nichts mehr.
  function pflegen() {
    if (laeuft || document.hidden || !kann()) return;
    var p = lies(), d = dienst();
    if (p && (!d || p.konto !== d.kennung())) { loesen(); return; }
    if (!p) { if (Notification.permission === 'granted') loesen(); return; }
    if (Notification.permission !== 'granted') { merken(null); return; }
    if (navigator.onLine === false) return;
    if (Date.now() - p.am > 86400000 || (d !== GOOGLE && p.zone !== zone())) { laeuft = true; anmelden().catch(function () {}).then(function () { laeuft = false; }); }
    else if (d !== GOOGLE) nachsehen(d);
  }
  // Eigener Dienst: Kennt er dieses Gerät noch, läuft er, und ist etwas auf keinem Gerät angekommen? Höchstens alle fünf Minuten
  var gesehen = 0;
  function nachsehen(d) {
    if (Date.now() - gesehen < 300000) return; gesehen = Date.now();
    d.stand('').then(function (r) {
      steht = !!r.steht; if (!r.geraet && !laeuft) { laeuft = true; anmelden(true).catch(function () {}).then(function () { laeuft = false; }); }
      if (r.nicht && r.nicht.length && window.apNichtAngekommen) apNichtAngekommen(r.nicht);
    }).catch(function () { gesehen = 0; });
  }
  document.getElementById('themaKnopf').addEventListener('click', function () { if (!laeuft) { malen(); diagnose(); } });
  document.addEventListener('visibilitychange', pflegen);
  setTimeout(pflegen, 4000);   // nach den wichtigen Abfragen
  setTimeout(hinweis, 2500); setTimeout(hinweis, 7000);
  document.addEventListener('visibilitychange', hinweis);
  malen();
  // Nach „Geheimcode wechseln“ sind alle Geräte abgemeldet. Dieses hier meldet sich mit dem neuen Code wieder an.
  window.apPushNeuerCode = function (warAn) { if (warAn && kann()) { laeuft = true; anmelden().catch(function () { merken(null); }).then(function () { fertig(); }); } };
  window.apPushAn = an;
})();
