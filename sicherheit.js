// AP – Sicherheit (im Blatt „Farben“ ganz unten)
//  • Geheimcode wechseln: neuer Code sofort aktiv, der alte Link geht nirgends mehr (Handy weg, Link weitergegeben …).
//    Der neue Link kommt per Mail – für die anderen Geräte und Siri. Braucht den Google-Teil ab diesem Update.
//  • Siri: eigener Code nur zum Eintragen, einzeln erneuerbar und abschaltbar (google/Siri.gs).
//  • Hier abmelden: Code, Termine, Listen und Chat-Verlauf von DIESEM Gerät löschen (Design bleibt).
// Hängt sich nur an vorhandene globale Funktionen (api, K, codeSpeichern, kontoKennung, cacheSchreiben, toast, el).
(function () {
  var GOOGLE_NEU = window.GOOGLE_ALT || 'Dafür muss dein AP bei Google einmal aktualisiert werden.';   // fehlt nur, solange ein Update erst halb angekommen ist
  var blatt = document.getElementById('blattThema');
  if (!blatt || typeof api !== 'function') return;
  var BLEIBT = ['ap_thema', 'ap_modus', 'ap_akzent', 'ap_groesse', 'ap_kalmodus', 'ap_willkommen', 'ap_neu', 'ap_kennt'];   // nur Aussehen und „schon gesehen“, nichts Privates

  function aktion(symbol, text) { var b = el('button'); b.type = 'button'; b.appendChild(ico(symbol)); b.appendChild(el('span', null, text || '')); return b; }
  function nenne(b, text) { b.lastChild.textContent = text; }
  var titel = el('h3', 'gruppe', 'Sicherheit');
  var reihe = el('div', 'aktionen');
  var wechsel = aktion('schluessel', 'AP‑Link erneuern'), abmelden = aktion('raus', 'Hier abmelden');
  reihe.appendChild(wechsel); reihe.appendChild(abmelden);
  // Anmeldung mit E-Mail oder Google statt AP-Link (konto.js)
  var kReihe = el('div', 'aktionen'), kNeu = aktion('schild', 'Anmeldung einrichten'), kInfo = el('div', 'hinweisleise');
  kInfo.style.marginBottom = '18px'; kReihe.id = 'kontoVerbinden'; kReihe.appendChild(kNeu); kNeu.onclick = function () { apKonto.verbinden(); };
  var info = el('div', 'hinweisleise', 'Wer deinen AP‑Link hat, kommt an deine Termine und Listen. ' +
    'Link weitergegeben oder Handy verloren? Erneuere ihn, der alte geht dann sofort nicht mehr.');
  [titel, kReihe, kInfo, reihe, info].forEach(function (x) { blatt.appendChild(x); });

  // ── Siri: eigener Code, der nur Neues eintragen darf (google/Siri.gs) ──
  var sTitel = el('h3', 'gruppe', 'Siri'), sReihe = el('div', 'aktionen'), sBox = el('div', 'siricode'), sInfo = el('div', 'hinweisleise');
  var sNeu = aktion('mikro', 'Siri-Code einrichten'), sAus = aktion('zu', 'Siri-Code abschalten'), sAlt = aktion('wieder');
  [sNeu, sAus, sAlt].forEach(function (b) { sReihe.appendChild(b); });
  sBox.id = 'siriBox';
  sAus.hidden = sAlt.hidden = sBox.hidden = true;
  [sTitel, sReihe, sBox, sInfo].forEach(function (x) { blatt.appendChild(x); });
  var SIRI_TEXT = 'Mit einem eigenen Code kann Siri nur Neues eintragen, nichts vorlesen, ändern oder löschen.';
  sInfo.textContent = SIRI_TEXT;
  var siriStand = null;
  function siriZeigen(r) {
    siriStand = r;
    nenne(sNeu, r.an ? 'Siri-Code erneuern' : 'Siri-Code einrichten');
    sAus.hidden = !r.an;
    sAlt.hidden = r.altAn && !r.an;   // erst den neuen Weg einrichten, dann den alten abschalten
    nenne(sAlt, r.altAn ? 'Alten Siri-Link abschalten' : 'Alten Siri-Link wieder anschalten');
    var zuletzt = /^(\d{4})-(\d\d)-(\d\d)$/.exec(r.altZuletzt || '');
    sInfo.textContent = SIRI_TEXT + (!r.altAn ? ' Der alte Siri-Link ist abgeschaltet.'
      : zuletzt ? ' Der alte Siri-Link wurde zuletzt am ' + (+zuletzt[3]) + '.' + (+zuletzt[2]) + '. benutzt und geht weiter, bis du ihn abschaltest.' : '');
  }
  function siriFrage(aktion, knopf) {
    if (!K || GAST || (knopf && knopf.disabled)) return Promise.resolve(null);
    if (knopf) knopf.disabled = true;
    return api({ aktion: aktion }).then(function (r) {
      if (!r || r.typ !== 'siri') throw new Error('alt');
      siriZeigen(r); return r;
    }).catch(function (e) {
      if (knopf) toast(e && e.netz ? 'Keine Verbindung. Es hat sich nichts geändert.' : GOOGLE_NEU);
      return null;
    }).then(function (r) { if (knopf) knopf.disabled = false; return r; });
  }
  function kopierZeile(name, wert) {
    var z = el('div', 'sirizeile'), w = el('code', null, wert), b = el('button', null, name + ' kopieren'); b.type = 'button';
    b.onclick = function () {
      var markieren = function () { var a = document.createRange(); a.selectNodeContents(w); var s = getSelection(); s.removeAllRanges(); s.addRange(a); toast('Markiert. Jetzt kopieren.'); };
      if (navigator.clipboard) navigator.clipboard.writeText(wert).then(function () { toast(name + ' kopiert'); }, markieren); else markieren();
    };
    z.appendChild(el('span', null, name)); z.appendChild(w); z.appendChild(b);
    return z;
  }
  sNeu.onclick = function () {
    if (siriStand && siriStand.an && !confirm('Neuen Siri-Code erstellen?\n\nDer bisherige Siri-Code gilt dann sofort nicht mehr. Trag den neuen danach im Kurzbefehl ein.')) return;
    siriFrage('siri_neu', sNeu).then(function (r) {
      if (!r) return;
      sBox.textContent = '';
      sBox.appendChild(el('p', null, 'Trag beides in deinen AP-Kurzbefehl ein. Der Code steht nur jetzt hier.'));
      sBox.appendChild(kopierZeile('Adresse', r.adresse)); sBox.appendChild(kopierZeile('Siri-Code', r.code));
      var a = el('a', null, 'So geht es Schritt für Schritt'); a.href = 'anleitung.html#siri-neu'; a.target = '_blank'; a.rel = 'noopener'; sBox.appendChild(a);
      sBox.hidden = false;
    });
  };
  sAus.onclick = function () {
    if (!confirm('Siri-Code abschalten?\n\nDein neuer Kurzbefehl kann dann nichts mehr eintragen.')) return;
    siriFrage('siri_aus', sAus).then(function (r) { if (r) { sBox.hidden = true; sBox.textContent = ''; toast('Siri-Code ist abgeschaltet'); } });
  };
  sAlt.onclick = function () {
    var an = siriStand && siriStand.altAn;
    if (an && !confirm('Alten Siri-Link abschalten?\n\nMach das erst, wenn der neue Kurzbefehl auf allen Geräten funktioniert. Du kannst ihn hier wieder anschalten.')) return;
    siriFrage(an ? 'siri_alt_aus' : 'siri_alt_an', sAlt).then(function (r) { if (r) toast(r.altAn ? 'Alter Siri-Link geht wieder' : 'Alter Siri-Link ist abgeschaltet'); });
  };

  function sichtbar() {
    reihe.style.display = K && !GAST ? '' : 'none';   // als Gast gibt es keinen Geheimcode
    [titel, kReihe, kInfo, info, sTitel, sReihe, sInfo].forEach(function (x) { x.style.display = reihe.style.display; });
    var mail = apKonto.mail(); if (mail) kReihe.style.display = 'none';
    kInfo.textContent = mail ? 'Dein AP gehört zu deinem Konto ' + mail + '. Auf neuen Geräten meldest du dich einfach damit an.'
      : 'Einmal mit E‑Mail oder Google anmelden. Auf neuen Geräten brauchst du dann keinen AP‑Link mehr.';
    sBox.hidden = true; sBox.textContent = '';   // ein gezeigter Code bleibt nicht stehen
  }
  sichtbar(); window.addEventListener('ap-konto', sichtbar);
  document.getElementById('themaKnopf') && document.getElementById('themaKnopf').addEventListener('click', function () { sichtbar(); siriFrage('siri_status'); });

  wechsel.onclick = function () {
    if (!K || wechsel.disabled) return;
    if (!confirm('AP‑Link erneuern?\n\nDer alte geht dann auf deinen anderen Geräten und bei Siri nicht mehr. ' +
      'Den neuen bekommst du per Mail. Öffne ihn dort einmal.')) return;
    wechsel.disabled = true; wechsel.setAttribute('aria-busy', 'true'); nenne(wechsel, 'Einen Moment …');
    window.apCodeWechsel = true;
    var fertigWechsel = function () { window.apCodeWechsel = false; };
    api({ aktion: 'code_neu' }).then(function (r) {
      if (!r || r.ok !== true || !/^[A-Za-z0-9]{24,}$/.test(r.k || '')) throw new Error('alt');
      var pushAn = window.apPushAn && apPushAn();
      K = r.k; codeSpeichern(r.k);
      cacheSchreiben('konto', kontoKennung());   // gleiches Konto: gespeicherte Termine behalten
      apKonto.googleAbgleich();   // das AP-Konto kennt sonst nur den alten Code
      if (window.apPushNeuerCode) apPushNeuerCode(pushAn);
      if (typeof haptik === 'function') haptik(true);
      toast(r.mailOk ? 'Dein neuer AP‑Link gilt. Für deine anderen Geräte hast du ihn per Mail.'
        : 'Dein neuer AP‑Link gilt. Die Mail ging nicht raus. Führe im Google‑Editor „meineLinks“ aus.');
    }).catch(function (e) {
      toast(e && e.netz ? 'Keine Verbindung. Dein AP‑Link bleibt, wie er ist.'
        : GOOGLE_NEU);
    }).then(function () { fertigWechsel(); wechsel.disabled = false; wechsel.removeAttribute('aria-busy'); nenne(wechsel, 'AP‑Link erneuern'); });
  };

  abmelden.onclick = function () {
    if (!confirm('Auf diesem Gerät abmelden?\n\nTermine, Listen und Chat‑Verlauf werden hier gelöscht. ' +
      'In deinem Google Kalender bleibt alles. Wieder rein kommst du mit ' + (apKonto.mail() ? 'deiner Anmeldung.' : 'deinem Link aus der Mail.'))) return;
    K = '';   // Laufende Anfragen gehören ab jetzt nicht mehr zum aktiven Konto.
    try {
      var mitKonto = !!apKonto.mail();
      Object.keys(localStorage).forEach(function (n) { if (n.indexOf('ap_') === 0 && BLEIBT.indexOf(n) < 0 && !/^ap_kennt_/.test(n)) localStorage.removeItem(n); });
      sessionStorage.setItem('ap_ab', '1'); localStorage.setItem('ap_zuletzt', mitKonto ? 'konto' : 'link');   // die erste Seite zeigt dann den passenden Weg zuerst
    } catch (e) {}
    document.cookie = 'ap_k=; max-age=0; path=/; secure; samesite=strict';
    location.replace(location.pathname);
  };
})();
