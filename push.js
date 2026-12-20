// AP – Mitteilungen aufs Handy (Schalter in den Einstellungen). Der Versand steckt im Google-Teil: google/Push.gs.
// Nichts passiert ungefragt: Erst der Tipp auf „Einschalten“ fragt nach der Erlaubnis.
// ap_push = { konto, am }: dieses Gerät ist für dieses AP-Konto angemeldet.
(function () {
  var widget = document.querySelector('#blattThema .widgetbox');
  if (!widget || typeof api !== 'function') return;
  var MIN_VERSION = 4;   // AP_VERSION in google/Robust.gs, ab der es Push gibt
  var titel = el('label', null, 'Erinnerungen als Mitteilung'), box = el('div'), info = el('div', 'hinweisleise');
  box.id = 'pushBox'; info.id = 'pushInfo'; info.setAttribute('role', 'status');
  var vor = widget.previousElementSibling;
  [titel, box, info].forEach(function (x) { vor.parentNode.insertBefore(x, vor); });
  var laeuft = false;

  function lies() { try { return JSON.parse(localStorage.getItem('ap_push') || 'null'); } catch (e) { return null; } }
  function merken(v) { try { if (v) localStorage.setItem('ap_push', JSON.stringify(v)); else localStorage.removeItem('ap_push'); } catch (e) {} }
  function an() { var p = lies(); return !!(p && K && p.konto === kontoKennung() && window.Notification && Notification.permission === 'granted'); }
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

  function anmelden() {
    var konto = kontoKennung(), abo;
    return api({ aktion: 'push_schluessel' }).then(function (r) {
      if (!r.schluessel) throw new Error('alt');
      var neu = bytes(r.schluessel);
      return bereit().then(function (reg) {
        return reg.pushManager.getSubscription().then(function (da) {
          var alt = da && da.options && da.options.applicationServerKey;
          if (da && alt && String(new Uint8Array(alt)) === String(neu)) return da;
          return (da ? da.unsubscribe() : Promise.resolve()).then(function () { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: neu }); });
        });
      });
    }).then(function (s) { abo = s; return api({ aktion: 'push_an', abo: s.toJSON() }); }).then(function (r) {
      if (!K || kontoKennung() !== konto) { abo.unsubscribe(); throw new Error('konto'); }   // inzwischen abgemeldet
      if (!r.ok) { var f = new Error('abgelehnt'); f.text = r.text; throw f; }
      merken({ konto: konto, am: Date.now() });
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
    [titel, box, info].forEach(function (x) { x.hidden = !K || GAST; });
    box.textContent = '';
    var v = typeof SERVER_V === 'number' ? SERVER_V : 0;
    if (iosImBrowser()) info.textContent = 'Am iPhone geht das nur in der installierten App: AP über das Symbol auf dem Home-Bildschirm öffnen und hier einschalten.';
    else if (!kann()) info.textContent = 'Dieser Browser kann keine Mitteilungen empfangen.';
    else if (v && v < MIN_VERSION) info.textContent = 'Dafür braucht dein Google-Teil noch das neueste Update (Anleitung: „AP aktualisieren“).';
    else if (Notification.permission === 'denied') info.textContent = 'Mitteilungen sind für AP gesperrt. Erlaube sie in den Einstellungen deines Geräts unter „Mitteilungen“ und öffne AP neu.';
    else if (an()) {
      knopf('Testmitteilung schicken', true, testen); knopf('Ausschalten', true, ausschalten);
      info.textContent = 'An. Deine Termin-Erinnerungen kommen auf dieses Gerät, höchstens 1 Minute früher. Erinnert dich auch Google Kalender, schalte es dort aus, sonst kommt alles doppelt.';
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
      return api({ aktion: 'push_status', endpoint: s ? s.endpoint : '' });
    }).then(function (r) {
      if (!r || !r.ok || !an() || laeuft) return;   // alter Google-Teil kennt das nicht
      if (!r.geraet) return anmelden().then(function () { malen('Dieses Gerät war nicht mehr angemeldet. Jetzt ist es das wieder.'); });
      var t = [];
      if (r.uebergeben) t.push('Zuletzt an den Zustelldienst übergeben: ' + zeit(r.uebergeben) + '.');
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
      return anmelden().then(function () { haptik(true); fertig(); toast('Mitteilungen sind an 🔔'); });
    }).catch(function (e) {
      fertig(e && e.netz ? 'Keine Verbindung. Versuch es gleich nochmal.' : e && e.text ? e.text
        : e && e.message === 'alt' ? 'Dafür braucht dein Google-Teil noch das neueste Update (Anleitung: „AP aktualisieren“).' : 'Das hat nicht geklappt. Versuch es gleich nochmal.');
    });
  }
  // Nach Neuinstallation sind Mitteilungen still aus: in der installierten App einmal darauf hinweisen
  var hinweisBox = null;
  function installiert() { return !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)); }
  function weggeklickt(setzen) { try { if (setzen) localStorage.setItem('ap_push_hinweis', '1'); return !!localStorage.getItem('ap_push_hinweis'); } catch (e) { return true; } }
  function hinweis() {
    var zeigen = !!K && installiert() && kann() && !an() && !weggeklickt() && Notification.permission !== 'denied' && typeof SERVER_V === 'number' && SERVER_V >= MIN_VERSION;
    if (!zeigen) { if (hinweisBox) { hinweisBox.remove(); hinweisBox = null; } return; }
    var heute = document.getElementById('heute');
    if (hinweisBox || !heute) return;
    hinweisBox = el('div'); hinweisBox.id = 'pushHinweis';
    var ein = el('button', 'ph-ein', 'Einschalten'), zu = el('button', 'ph-zu', 'Nicht jetzt'); ein.type = zu.type = 'button';
    hinweisBox.appendChild(el('span', null, 'Mitteilungen sind auf diesem Gerät aus.'));
    hinweisBox.appendChild(ein); hinweisBox.appendChild(zu);
    ein.onclick = function () { document.getElementById('themaKnopf').click(); einschalten(); };
    zu.onclick = function () { weggeklickt(true); hinweis(); };
    heute.parentNode.insertBefore(hinweisBox, heute);
  }
  function ausschalten() {
    if (laeuft) return;
    weggeklickt(true);   // bewusst ausgeschaltet: nicht nachfragen
    laeuft = true; malen('Einen Moment …');
    loesen().then(function (adresse) { if (adresse) return api({ aktion: 'push_aus', endpoint: adresse }).catch(function () {}); })
      .then(function () { haptik(); fertig(); toast('Mitteilungen sind aus'); });
  }
  function testen() {
    if (laeuft) return;
    laeuft = true; malen('Wird geschickt …');
    bereit().then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) {
      if (!s) return { weg: true };
      return api({ aktion: 'push_test', endpoint: s.endpoint });
    }).then(function (r) {
      if (r.ok) { fertig('Ist unterwegs und sollte gleich auftauchen.'); return; }
      if (r.weg || r.text) return anmelden().then(function () { fertig('Dieses Gerät war nicht mehr angemeldet. Jetzt ist es das wieder, versuch den Test nochmal.'); });
      fertig('Der Zustelldienst hat die Mitteilung nicht angenommen. Versuch es später nochmal.');
    }).catch(function (e) { fertig(e && e.netz ? 'Keine Verbindung. Versuch es gleich nochmal.' : 'Das hat nicht geklappt. Versuch es gleich nochmal.'); });
  }

  // Beim Start und täglich: Anmeldung auffrischen. Abgemeldet oder anderes Konto: dieses Gerät bekommt nichts mehr.
  function pflegen() {
    if (laeuft || document.hidden || !kann()) return;
    var p = lies();
    if (!K || (p && p.konto !== kontoKennung())) { loesen(); return; }
    if (!p) { if (Notification.permission === 'granted') loesen(); return; }
    if (Notification.permission !== 'granted') { merken(null); return; }
    if (Date.now() - p.am > 86400000 && navigator.onLine !== false) { laeuft = true; anmelden().catch(function () {}).then(function () { laeuft = false; }); }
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
