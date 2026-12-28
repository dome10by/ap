// ── Push: Erinnerungen direkt aufs Handy (Web Push) ──────────────────────────
// Kostenlos: Apple, Google und Mozilla stellen Web-Push ohne Konto und ohne Gebühr zu.
// Der Text ist Ende-zu-Ende verschlüsselt (RFC 8291), der Zustelldienst kann ihn nicht lesen.
// Apps Script kann die nötige Kryptografie nicht selbst (P-256, AES-GCM), darum steht sie unten in reinem JavaScript.
// Optional: Ohne diese Datei läuft alles andere weiter, nur der Push-Schalter in der App geht dann nicht.

var AP_PUSH_TAKT_MIN = 1;            // Zeitauslöser: jede Minute, damit die Erinnerung pünktlich kommt
var AP_PUSH_LESEN_MIN = 5;          // spätestens so oft den Kalender neu lesen (Änderungen direkt im Google Kalender)
var AP_PUSH_VERSUCHE = 10;           // so oft bei Störungen erneut versuchen, dann aufgeben
var AP_PUSH_VORAUS_TAGE = 15;        // so weit schaut AP nach Terminen (Vorlauf bis 2 Wochen)
var AP_PUSH_MAX_GERAETE = 8;
var AP_PUSH_ABSENDER = 'https://dome10by.github.io/ap/';   // Kontaktangabe für die Zustelldienste, keine Mail-Adresse
// Nur an echte Zustelldienste senden, nie an eine beliebige Adresse
var AP_PUSH_DIENSTE = /^https:\/\/(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)\/[^\s]+$/i;

// ── Schnittstelle (aus doPost, Code ist dort schon geprüft) ──
function apPush_(d) {
  apTuer_();
  if (d.aktion === 'push_schluessel') return { ok: true, schluessel: apPushSchluessel_().oeffentlich };
  if (d.aktion === 'push_an') return apPushAn_(d);
  if (d.aktion === 'push_aus') {
    apPushMitSperre_(function () { apPushAbosSpeichern_(apPushAbos_().filter(function (a) { return a.e !== d.endpoint; })); });
    return { ok: true };
  }
  if (d.aktion === 'push_status') {   // für die Diagnose in den Einstellungen: nur Zeiten, keine Inhalte
    var st = apPushStatus_();
    return { ok: true, geraet: apPushAbos_().some(function (a) { return a.e === d.endpoint; }), uebergeben: st.ok || 0, fehler: st.fehler || 0 };
  }
  if (d.aktion === 'push_test') {
    var abo = apPushAbos_().filter(function (a) { return a.e === d.endpoint; })[0];
    if (!abo) return { ok: false, text: 'Dieses Gerät ist nicht angemeldet.' };
    var s = apPushSenden_(abo, { titel: 'AP ist bereit', text: 'So sehen deine Mitteilungen aus.', tag: 'ap-test' });
    if (s === 'weg') apPushEntfernen_([abo.e]);
    return { ok: s === 'ok', weg: s === 'weg' };
  }
  return { ok: false };
}

function apPushAn_(d) {
  var a = d.abo || {}, k = a.keys || {};
  if (!AP_PUSH_DIENSTE.test(String(a.endpoint || '')) || a.endpoint.length > 1200) return { ok: false, text: 'Dieser Browser wird nicht unterstützt.' };
  var p, auth;
  try { p = apB64Aus_(k.p256dh); auth = apB64Aus_(k.auth); apPunktAus_(p); } catch (x) { return { ok: false, text: 'Die Anmeldung ist unvollständig.' }; }
  if (auth.length !== 16) return { ok: false, text: 'Die Anmeldung ist unvollständig.' };
  apPushMitSperre_(function () {
    var liste = apPushAbos_().filter(function (x) { return x.e !== a.endpoint; });
    liste.push({ e: a.endpoint, p: String(k.p256dh), a: String(k.auth) });
    apPushAbosSpeichern_(liste.slice(-AP_PUSH_MAX_GERAETE));
  });
  return { ok: true };
}

function apPushMitSperre_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function apPushAbos_() {
  try { var l = JSON.parse(PropertiesService.getScriptProperties().getProperty('AP_PUSH_ABOS') || '[]'); return Array.isArray(l) ? l : []; } catch (x) { return []; }
}
function apPushAbosSpeichern_(liste) {
  while (JSON.stringify(liste).length > 8800) liste.shift();   // eine Eigenschaft fasst 9 KB: ältestes Gerät zuerst weg
  var p = PropertiesService.getScriptProperties();
  if (liste.length) p.setProperty('AP_PUSH_ABOS', JSON.stringify(liste)); else p.deleteProperty('AP_PUSH_ABOS');
  apPushTaktStellen_(liste.length > 0);
}
function apPushEntfernen_(adressen) {
  if (adressen.length) apPushMitSperre_(function () {
    apPushAbosSpeichern_(apPushAbos_().filter(function (a) { return adressen.indexOf(a.e) < 0; }));
  });
}
// („Geheimcode wechseln“ meldet alle Geräte ab, siehe apCodeWechseln_ in Code.gs.)

// Zeitauslöser nur, solange mindestens ein Gerät Push möchte
function apPushTaktStellen_(an) {
  var da = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'apPushTakt'; });
  var p = PropertiesService.getScriptProperties(), takt = String(AP_PUSH_TAKT_MIN);
  var veraltet = an && da.length && p.getProperty('AP_PUSH_TAKT') !== takt;   // Auslöser läuft noch im alten Abstand
  da.slice(an && !veraltet ? 1 : 0).forEach(function (t) { ScriptApp.deleteTrigger(t); });
  if (an && (veraltet || !da.length)) {
    ScriptApp.newTrigger('apPushTakt').timeBased().everyMinutes(AP_PUSH_TAKT_MIN).create();
    p.setProperty('AP_PUSH_TAKT', takt);
  }
}

// ── Takt: fällige Erinnerungen verschicken ──
// Auch von der Einrichtungsseite aufrufbar (wie apMorgenMail): gibt nichts zurück und sendet nichts doppelt.
function apPushTakt() { apMitTuer_(function () { apPushTaktSenden_(new Date()); }); }

function apPushTaktSenden_(jetzt) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 0;   // der nächste Takt holt es nach
  var tot = [], anzahl = 0;
  try {
    var abos = apPushAbos_();
    if (!abos.length) { apPushTaktStellen_(false); return 0; }   // z. B. nach „Geheimcode wechseln“
    var p = PropertiesService.getScriptProperties(), n = jetzt.getTime(), merk = {};
    if (p.getProperty('AP_PUSH_TAKT') !== String(AP_PUSH_TAKT_MIN)) apPushTaktStellen_(true);
    if (typeof apMeldenPush_ === 'function') try { tot = apMeldenPush_(jetzt, abos); } catch (x) { console.warn('Zusammenfassung ging nicht: ' + x); }   // Mails.gs. Eine Störung dort darf keine Erinnerung aufhalten
    try { merk = JSON.parse(p.getProperty('AP_PUSH_GESENDET') || '{}') || {}; } catch (x) {}
    var zuletzt = Number(merk.takt || 0);
    // Meistens ist nichts dran: dann ohne Kalender-Abfrage beenden, das spart Googles Tageslaufzeit.
    // Gelesen wird bei jeder Änderung über AP, kurz vor der nächsten Erinnerung, bei offenen Versuchen und alle 5 Minuten.
    var stand = typeof apStand_ === 'function' ? apStand_() : String(n);
    if (!tot.length && zuletzt && n >= zuletzt && n - zuletzt < AP_PUSH_LESEN_MIN * 60000 && merk.stand === stand
        && !Object.keys(merk.offen || {}).length && !(merk.naechste <= n + AP_PUSH_TAKT_MIN * 60000)) return 0;
    var geheim = typeof apMeldenDa_ === 'function' && !!(apMeldenDa_() || {}).geheim;
    var termine = apTermineLesen(jetzt, new Date(n + AP_PUSH_VORAUS_TAGE * 86400000));
    var gesendet = merk.ids || {}, offen = merk.offen || {}, status = null;
    Object.keys(gesendet).forEach(function (k) { if (n - gesendet[k] > 3600000) delete gesendet[k]; });
    Object.keys(offen).forEach(function (k) { if (n - offen[k].w > 30 * 60000) delete offen[k]; });
    apPushFaellig_(termine, n, zuletzt, gesendet, offen).forEach(function (f) {
      var hat = (offen[f.ids[0]] && offen[f.ids[0]].ok || []).slice(), alle = true, neu = false;
      abos.forEach(function (a) {
        var h = apPushKennung_(a.e);
        if (tot.indexOf(a.e) >= 0 || hat.indexOf(h) >= 0) return;   // dieses Gerät hat sie schon
        var s = apPushSenden_(a, geheim ? Object.assign({}, f.nachricht, { titel: 'Erinnerung' }) : f.nachricht);
        status = status || apPushStatus_();
        if (s === 'weg') tot.push(a.e);
        else if (s === 'ok') { hat.push(h); neu = true; status.ok = n; }
        else { alle = false; status.fehler = n; }
      });
      if (neu) anzahl++;
      f.ids.forEach(function (id, i) {
        var versuche = (offen[id] ? offen[id].v : 0) + 1;
        if (alle || versuche >= AP_PUSH_VERSUCHE) { gesendet[id] = n; delete offen[id]; }   // fertig oder aufgeben, nie endlos
        else offen[id] = { w: f.wann[i], v: versuche, ok: hat };   // die nächsten Takte versuchen es wieder
      });
    });
    Object.keys(offen).slice(0, -20).forEach(function (k) { delete offen[k]; });   // eine Eigenschaft fasst 9 KB
    var naechste = null;   // erste Erinnerung nach diesem Takt
    termine.forEach(function (t) {
      (t.vorher || []).forEach(function (m) {
        var wann = new Date(t.start).getTime() - m * 60000;
        if (wann > n + AP_PUSH_TAKT_MIN * 60000 && (naechste === null || wann < naechste)) naechste = wann;
      });
    });
    var neu = { takt: n, ids: gesendet, offen: offen, stand: stand };
    if (naechste !== null) neu.naechste = naechste;
    p.setProperty('AP_PUSH_GESENDET', JSON.stringify(neu));
    if (status) p.setProperty('AP_PUSH_STATUS', JSON.stringify(status));
  } finally { lock.releaseLock(); }
  apPushEntfernen_(tot);
  return anzahl;
}
function apPushStatus_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('AP_PUSH_STATUS') || '{}') || {}; } catch (x) { return {}; }
}

// Welche Erinnerungen sind bis zum nächsten Takt dran? Lieber ein paar Minuten zu früh als zu spät.
// Nachholen: was seit dem letzten Takt liegen blieb oder noch nicht ankam (höchstens 30 Minuten).
function apPushFaellig_(termine, n, zuletzt, gesendet, offen) {
  var frueh = n - 30 * 60000, ab = Math.max(zuletzt || n, frueh) - 1, bis = n + AP_PUSH_TAKT_MIN * 60000, aus = [];
  termine.forEach(function (t) {
    var start = new Date(t.start).getTime(), ids = [], zeiten = [];
    (t.vorher || []).forEach(function (m) {
      var wann = start - m * 60000, id = apPushKennung_(t.id + '|' + start + '|' + m);
      if (wann <= bis && !gesendet[id] && (wann > ab || (offen[id] && wann >= frueh))) { ids.push(id); zeiten.push(wann); }
    });
    if (ids.length) aus.push({ ids: ids, wann: zeiten, nachricht: {   // mehrere Erinnerungen im selben Takt: nur eine Mitteilung
      titel: String(t.titel || 'Termin').slice(0, 120), text: t.wann, tag: 'ap-' + ids[0] } });
  });
  return aus;
}
function apPushKennung_(s) {
  return apB64_(apSha256_(apUtf8_(s))).slice(0, 12);
}

// ── Versand an ein Gerät: 'ok', 'weg' (abgemeldet) oder 'fehler' ──
function apPushSenden_(abo, nachricht) {
  try {
    var dienst = /^https:\/\/[^\/]+/.exec(abo.e)[0], s = apPushSchluessel_();
    var antwort = UrlFetchApp.fetch(abo.e, {
      method: 'post', contentType: 'application/octet-stream', muteHttpExceptions: true, followRedirects: false,
      headers: { 'Content-Encoding': 'aes128gcm', TTL: '3600', Urgency: 'high',
        Authorization: 'vapid t=' + apVapidToken_(dienst, s) + ', k=' + s.oeffentlich },
      payload: apSigniert_(apPushVerschluesseln_(apUtf8_(JSON.stringify(nachricht)), apB64Aus_(abo.p), apB64Aus_(abo.a)))
    });
    var c = antwort.getResponseCode();
    if (c >= 200 && c < 300) return 'ok';
    if (c === 404 || c === 410) return 'weg';
    console.warn('Push: Zustelldienst antwortet mit ' + c);
  } catch (x) { console.warn('Push ging nicht: ' + x); }
  return 'fehler';
}

// Schlüsselpaar dieses AP. Der private Teil bleibt in den Skripteigenschaften.
function apPushSchluessel_() {
  var p = PropertiesService.getScriptProperties(), roh = p.getProperty('AP_PUSH_SCHLUESSEL');
  if (roh) return JSON.parse(roh);
  return apPushMitSperre_(function () {
    roh = p.getProperty('AP_PUSH_SCHLUESSEL');
    if (roh) return JSON.parse(roh);
    var d = apZufallsZahl_(), s = { privat: apB64_(apZahlBytes_(d)), oeffentlich: apB64_(apPunktBytes_(apMal_(d, AP_EC.G))) };
    p.setProperty('AP_PUSH_SCHLUESSEL', JSON.stringify(s));
    return s;
  });
}

// Ausweis für den Zustelldienst (VAPID, RFC 8292), 12 Stunden gültig, 10 Stunden gemerkt
function apVapidToken_(dienst, s) {
  var c = CacheService.getScriptCache(), n = 'ap_vapid_' + apPushKennung_(dienst + s.oeffentlich), da = c.get(n);
  if (da) return da;
  var teil = function (o) { return apB64_(apUtf8_(JSON.stringify(o))); };
  var text = teil({ typ: 'JWT', alg: 'ES256' }) + '.' + teil({ aud: dienst, exp: Math.floor(Date.now() / 1000) + 43200, sub: AP_PUSH_ABSENDER });
  var token = text + '.' + apB64_(apEs256_(apUtf8_(text), apBytesZahl_(apB64Aus_(s.privat))));
  c.put(n, token, 21600);
  return token;
}

// ── Verschlüsselung (RFC 8291 + 8188, aes128gcm) ──
function apPushVerschluesseln_(text, empfaenger, auth, salzTest, privatTest) {   // die letzten zwei nur für den Prüfvektor
  var d = privatTest || apZufallsZahl_(), ich = apPunktBytes_(apMal_(d, AP_EC.G));
  var geheim = apZahlBytes_(apMal_(d, apPunktAus_(empfaenger))[0]);
  var salz = salzTest || apZufall_().slice(0, 16);
  var ikm = apHkdf_(auth, geheim, apUtf8_('WebPush: info\0').concat(empfaenger, ich), 32);
  var key = apHkdf_(salz, ikm, apUtf8_('Content-Encoding: aes128gcm\0'), 16);
  var nonce = apHkdf_(salz, ikm, apUtf8_('Content-Encoding: nonce\0'), 12);
  return salz.concat([0, 0, 16, 0, 65], ich, apAesGcm_(key, nonce, text.concat([2])));
}
function apHkdf_(salz, ikm, info, laenge) {   // bis 32 Byte reicht eine Runde
  return apHmac_(apHmac_(salz, ikm), info.concat([1])).slice(0, laenge);
}

// ── Byte-Helfer: intern 0–255, Google rechnet mit −128–127 ──
function apSigniert_(b) { return b.map(function (x) { return x > 127 ? x - 256 : x; }); }
function apUnsigniert_(b) { return Array.prototype.map.call(b, function (x) { return x & 255; }); }
function apUtf8_(s) { return apUnsigniert_(Utilities.newBlob(s).getBytes()); }
function apSha256_(b) { return apUnsigniert_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, apSigniert_(b))); }
function apHmac_(key, b) { return apUnsigniert_(Utilities.computeHmacSha256Signature(apSigniert_(b), apSigniert_(key))); }
function apB64_(b) { return Utilities.base64EncodeWebSafe(apSigniert_(b)).replace(/=+$/, ''); }
function apB64Aus_(s) {
  s = String(s || '').replace(/=+$/, ''); while (s.length % 4) s += '=';
  return apUnsigniert_(Utilities.base64DecodeWebSafe(s));
}
function apBytesZahl_(b) { return BigInt('0x' + b.map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join('')); }
function apZahlBytes_(z) {
  var h = z.toString(16), aus = []; while (h.length < 64) h = '0' + h;
  for (var i = 0; i < 64; i += 2) aus.push(parseInt(h.substr(i, 2), 16));
  return aus;
}
// Zufall: getUuid kommt aus Googles sicherem Zufallsgenerator (je 122 Bit), vier davon gehasht
function apZufall_() { return apSha256_(apUtf8_([1, 2, 3, 4].map(function () { return Utilities.getUuid(); }).join(''))); }
function apZufallsZahl_() { for (;;) { var z = apBytesZahl_(apZufall_()); if (z > AP_Z[0] && z < AP_EC.n) return z; } }

// Große Zahlen: Googles Editor lehnt die Schreibweise mit n am Ende ab, BigInt(…) geht
var AP_Z = { gcm: BigInt('0xe1') << BigInt(120) };
[0, 1, 2, 3, 4, 8, 127].forEach(function (z) { AP_Z[z] = BigInt(z); });

// ── Elliptische Kurve P-256 ──
var AP_EC = {
  p: BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
  n: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
  b: BigInt('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b'),
  G: [BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')]
};
function apMod_(a, m) { a %= m; return a < AP_Z[0] ? a + m : a; }
function apInvers_(a, m) {
  var x = apMod_(a, m), y = m, u = AP_Z[1], v = AP_Z[0];
  while (x > AP_Z[1]) { var q = y / x, r = y % x, w = v - q * u; y = x; x = r; v = u; u = w; }
  return apMod_(u, m);
}
// Punkt × Zahl in Jacobi-Koordinaten (nur eine Umkehrung am Ende, dadurch schnell genug)
function apMal_(k, P) {
  var p = AP_EC.p, R = null;
  for (var i = k.toString(2), j = 0; j < i.length; j++) {
    if (R) R = apDoppelt_(R, p);
    if (i[j] === '1') R = R ? apPlus_(R, P, p) : [P[0], P[1], AP_Z[1]];
  }
  var z = apInvers_(R[2], p), z2 = z * z % p;
  return [R[0] * z2 % p, R[1] * z2 % p * z % p];
}
function apDoppelt_(P, p) {
  var x = P[0], y = P[1], z = P[2], zz = z * z % p, yy = y * y % p, s = AP_Z[4] * x * yy % p;
  var m = apMod_(AP_Z[3] * (x - zz) * (x + zz), p), x3 = apMod_(m * m - AP_Z[2] * s, p);
  return [x3, apMod_(m * (s - x3) - AP_Z[8] * yy * yy, p), AP_Z[2] * y * z % p];
}
function apPlus_(P, Q, p) {   // Q mit z = 1
  var zz = P[2] * P[2] % p, h = apMod_(Q[0] * zz - P[0], p), r = apMod_(Q[1] * zz % p * P[2] - P[1], p);
  if (h === AP_Z[0]) { if (r === AP_Z[0]) return apDoppelt_(P, p); throw new Error('Punkt im Unendlichen'); }
  var hh = h * h % p, hhh = hh * h % p, v = P[0] * hh % p, x3 = apMod_(r * r - hhh - AP_Z[2] * v, p);
  return [x3, apMod_(r * (v - x3) - P[1] * hhh, p), P[2] * h % p];
}
function apPunktBytes_(P) { return [4].concat(apZahlBytes_(P[0]), apZahlBytes_(P[1])); }
function apPunktAus_(b) {   // prüft, dass der Punkt wirklich auf der Kurve liegt
  if (b.length !== 65 || b[0] !== 4) throw new Error('Schlüssel ungültig');
  var x = apBytesZahl_(b.slice(1, 33)), y = apBytesZahl_(b.slice(33)), p = AP_EC.p;
  if (x >= p || y >= p || apMod_(y * y - (x * x * x - AP_Z[3] * x + AP_EC.b), p) !== AP_Z[0]) throw new Error('Schlüssel ungültig');
  return [x, y];
}
function apEs256_(b, d) {
  var h = apSha256_(b), z = apBytesZahl_(h), n = AP_EC.n;
  for (;;) {
    var k = apBytesZahl_(apHmac_(apZahlBytes_(d), h.concat(apZufall_())));   // hängt an Schlüssel, Text und Zufall: nie zweimal gleich
    if (k === AP_Z[0] || k >= n) continue;
    var r = apMal_(k, AP_EC.G)[0] % n, s = apInvers_(k, n) * (z + r * d) % n;
    if (r && s) return apZahlBytes_(r).concat(apZahlBytes_(s));
  }
}

// ── AES-128-GCM ──
function apAesTabelle_() {
  if (apAesTabelle_.t) return apAesTabelle_.t;
  var t = [], p = 1, q = 1;
  do {
    p = (p ^ (p << 1) ^ (p & 128 ? 27 : 0)) & 255;
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9;
    t[p] = (q ^ (q << 1 | q >> 7) ^ (q << 2 | q >> 6) ^ (q << 3 | q >> 5) ^ (q << 4 | q >> 4)) & 255 ^ 99;
  } while (p !== 1);
  t[0] = 99;
  return apAesTabelle_.t = t;
}
function apAesSchluessel_(key) {
  var S = apAesTabelle_(), w = key.slice(), rc = 1;
  for (var i = 16; i < 176; i += 4) {
    var t = w.slice(i - 4, i);
    if (i % 16 === 0) { t = [S[t[1]] ^ rc, S[t[2]], S[t[3]], S[t[0]]]; rc = (rc << 1 ^ (rc & 128 ? 27 : 0)) & 255; }
    for (var j = 0; j < 4; j++) w.push(w[i - 16 + j] ^ t[j]);
  }
  return w;
}
function apAesBlock_(w, ein) {
  var S = apAesTabelle_(), x2 = function (a) { return (a << 1 ^ (a & 128 ? 27 : 0)) & 255; };
  var s = ein.map(function (v, i) { return v ^ w[i]; });
  for (var r = 1; r <= 10; r++) {
    var t = s.map(function (_, i) { return S[s[(i + 4 * (i % 4)) % 16]]; });   // SubBytes + ShiftRows
    if (r < 10) for (var c = 0; c < 16; c += 4) {
      var a = t.slice(c, c + 4), e = a[0] ^ a[1] ^ a[2] ^ a[3];
      for (var j = 0; j < 4; j++) t[c + j] = a[j] ^ e ^ x2(a[j] ^ a[(j + 1) % 4]);
    }
    s = t.map(function (v, i) { return v ^ w[r * 16 + i]; });
  }
  return s;
}
function apAesGcm_(key, nonce, text) {   // ohne Zusatzdaten; gibt Geheimtext + 16 Byte Prüfsumme zurück
  var w = apAesSchluessel_(key), null16 = []; for (var i = 0; i < 16; i++) null16.push(0);
  var H = apBytesZahl_(apAesBlock_(w, null16)), aus = [], y = AP_Z[0];
  var zaehler = function (n) { return nonce.concat([n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]); };
  var mal = function (a) {
    var z = AP_Z[0], v = H;
    for (var i = AP_Z[127]; i >= AP_Z[0]; i--) { if (a >> i & AP_Z[1]) z ^= v; v = v & AP_Z[1] ? v >> AP_Z[1] ^ (AP_Z.gcm) : v >> AP_Z[1]; }
    return z;
  };
  for (var o = 0; o < text.length; o += 16) {
    var ks = apAesBlock_(w, zaehler(2 + o / 16)), teil = text.slice(o, o + 16).map(function (v, j) { return v ^ ks[j]; });
    aus = aus.concat(teil);
    y = mal(y ^ apBytesZahl_(teil.concat(null16).slice(0, 16)));
  }
  y = mal(y ^ BigInt(text.length * 8));
  var h = apZahlBytes_(y).slice(16), e0 = apAesBlock_(w, zaehler(1));
  return aus.concat(h.map(function (v, j) { return v ^ e0[j]; }));
}

// Im Editor ausführbar: rechnet bekannte Prüfwerte nach. Sendet nichts, ändert nichts.
function pushPruefen() {
  var hex = function (b) { return b.map(function (v) { return (v + 256).toString(16).slice(1); }).join(''); };
  var null16 = []; for (var i = 0; i < 16; i++) null16.push(0);
  var kurve = hex(apZahlBytes_(apMal_(AP_Z[2], AP_EC.G)[0])) === '7cf27b188d034f7e8a52380304b51ac3c08969e277f21b35a60b48fc47669978';
  var aes = hex(apAesGcm_(null16, null16.slice(0, 12), null16)) === '0388dace60b6a392f328c2b971b2fe78ab6e47d42cec13bdf53a67b21257bddf';
  var start = Date.now(); apEs256_(apUtf8_('Test'), apZufallsZahl_());
  console.log((kurve ? '✅' : '❌') + ' Kurve  ' + (aes ? '✅' : '❌') + ' AES-GCM  Unterschrift in ' + (Date.now() - start) + ' ms');
  return kurve && aes;
}
