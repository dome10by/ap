// AP – Sicherheit (im Blatt „Farben“ ganz unten)
//  • Geheimcode wechseln: neuer Code sofort aktiv, der alte Link geht nirgends mehr (Handy weg, Link weitergegeben …).
//    Der neue Link kommt per Mail – für die anderen Geräte und Siri. Braucht den Google-Teil ab diesem Update.
//  • Hier abmelden: Code, Termine, Listen und Chat-Verlauf von DIESEM Gerät löschen (Design bleibt).
// Hängt sich nur an vorhandene globale Funktionen (api, K, codeSpeichern, kontoKennung, cacheSchreiben, toast, el).
(function () {
  var blatt = document.getElementById('blattThema');
  if (!blatt || typeof api !== 'function') return;
  var BLEIBT = ['ap_thema', 'ap_modus', 'ap_akzent', 'ap_groesse', 'ap_kalmodus', 'ap_willkommen', 'ap_neu'];   // nur Aussehen und „schon gesehen“, nichts Privates

  var titel = el('label', null, 'Sicherheit');
  var reihe = el('div', 'modi sicherheit');
  var wechsel = el('button', null, 'Geheimcode wechseln'); wechsel.type = 'button';
  var abmelden = el('button', null, 'Hier abmelden'); abmelden.type = 'button';
  reihe.appendChild(wechsel); reihe.appendChild(abmelden);
  var info = el('div', 'hinweisleise', 'Nur wer deinen Link mit Code hat, kommt an deine Termine und Listen. ' +
    'Link weitergegeben oder Handy verloren? Wechsle den Code – der alte geht dann sofort nicht mehr.');
  [titel, reihe, info].forEach(function (x) { blatt.appendChild(x); });

  function sichtbar() { reihe.style.display = K ? '' : 'none'; titel.style.display = info.style.display = reihe.style.display; }
  sichtbar();
  document.getElementById('themaKnopf') && document.getElementById('themaKnopf').addEventListener('click', sichtbar);

  wechsel.onclick = function () {
    if (!K || wechsel.disabled) return;
    if (!confirm('Neuen Geheimcode erstellen?\n\nDer alte Link geht dann auf deinen anderen Geräten und bei Siri nicht mehr. ' +
      'Den neuen Link bekommst du per Mail – öffne ihn dort einmal.')) return;
    wechsel.disabled = true; wechsel.textContent = 'Einen Moment …';
    api({ aktion: 'code_neu' }).then(function (r) {
      if (!r || r.ok !== true || !/^[A-Za-z0-9]{24,}$/.test(r.k || '')) throw new Error('alt');
      var pushAn = window.apPushAn && apPushAn();
      K = r.k; codeSpeichern(r.k);
      cacheSchreiben('konto', kontoKennung());   // gleiches Konto: gespeicherte Termine behalten
      if (window.apPushNeuerCode) apPushNeuerCode(pushAn);
      if (typeof haptik === 'function') haptik(true);
      toast(r.mailOk ? 'Neuer Code ist aktiv 🔐 Den Link für deine anderen Geräte hast du per Mail.'
        : 'Neuer Code ist aktiv 🔐 Die Mail ging nicht raus – im Google-Editor „meineLinks“ ausführen.');
    }).catch(function (e) {
      toast(e && e.netz ? 'Keine Verbindung – dein Code bleibt, wie er ist.'
        : 'Das geht erst mit dem neuesten Google-Teil (Anleitung: „AP aktualisieren“).');
    }).then(function () { wechsel.disabled = false; wechsel.textContent = 'Geheimcode wechseln'; });
  };

  abmelden.onclick = function () {
    if (!confirm('Auf diesem Gerät abmelden?\n\nCode, Termine, Listen und Chat-Verlauf werden hier gelöscht. ' +
      'In deinem Google Kalender bleibt alles. Wieder rein kommst du mit deinem Link aus der Mail.')) return;
    K = '';   // Laufende Anfragen gehören ab jetzt nicht mehr zum aktiven Konto.
    try {
      Object.keys(localStorage).forEach(function (n) { if (n.indexOf('ap_') === 0 && BLEIBT.indexOf(n) < 0) localStorage.removeItem(n); });
    } catch (e) {}
    document.cookie = 'ap_k=; max-age=0; path=/; secure; samesite=strict';
    location.replace(location.pathname);
  };
})();
