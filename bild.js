// AP – Text aus einem Bild lesen. Alles passiert auf dem Gerät: Das Bild wird nirgendwohin geschickt, nicht gespeichert und nach dem Lesen vergessen.
// Das Leseprogramm (tesseract.js, Ordner texterkennung/) wird erst geladen, wenn du wirklich ein Bild nimmst, und bleibt danach für „ohne Netz“ liegen (sw.js).
// apBild.lies(datei, melde) → { fertig: Promise<{ text, schwach: [[von, bis]] }>, stopp() }. schwach: Stellen, bei denen das Leseprogramm selbst unsicher war
(function () {
  'use strict';
  var ORT = 'texterkennung/', UNSICHER = 72, KRUEMEL = /^[^\wäöüÄÖÜß€%&*•+–-]+$/,   // Reste von Rahmen und Sprechblasen, kein Text
     ZEIT = 9e4, geladen = null;
  function fehler(art) { var e = new Error(art); e.art = art; return e; }
  // Erst die großen Dateien holen: So gibt es einen echten Fortschritt, und ohne Netz eine klare Antwort. Das Leseprogramm selbst würde dabei stumm hängen bleiben
  function programm(melde) {
    var ganz = 0, gross = ['tesseract-core-simd-lstm.wasm', 'deu.traineddata.gz', 'tesseract-core-simd-lstm.js', 'worker.min.js'];
    return Promise.all(gross.map(function (d) { return fetch(ORT + d).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function () { melde(++ganz / gross.length); }); })).then(skript, function () { throw fehler('laden'); });
  }
  function skript() {
    if (window.Tesseract) return Promise.resolve();
    return geladen = geladen || new Promise(function (ok, nein) { var s = document.createElement('script'); s.src = ORT + 'tesseract.min.js'; s.onload = function () { ok(); }; s.onerror = function () { geladen = null; s.remove(); nein(fehler('laden')); }; document.head.append(s); });
  }
  function oeffnen(datei) {
    return new Promise(function (ok, nein) { var u = URL.createObjectURL(datei), b = new Image(); b.onload = function () { URL.revokeObjectURL(u); ok(b); }; b.onerror = function () { URL.revokeObjectURL(u); nein(fehler('bild')); }; b.src = u; });
  }
  // Grau, dunkel auf hell und in passender Größe. Jede Sprechblase wird für sich auf weißen Grund gebracht, sonst sieht das Leseprogramm dort nur eine Fläche
  function vorbereiten(b) {
    var w = b.naturalWidth, h = b.naturalHeight; if (!w || !h) throw fehler('bild'); var m = Math.min(w < 900 ? 2 : w < 1300 ? 1.4 : 1, Math.sqrt(7e6 / (w * h)));
    var c = document.createElement('canvas'); c.width = Math.round(w * m); c.height = Math.round(h * m); var x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height);
    var bild = x.getImageData(0, 0, c.width, c.height), p = bild.data, n = c.width * c.height, g = new Uint8ClampedArray(n), i, B = c.width, H = c.height; for (i = 0; i < n; i++) g[i] = (p[i * 4] * 77 + p[i * 4 + 1] * 151 + p[i * 4 + 2] * 28) >> 8;
    var K = 4, kw = Math.ceil(B / K), kh = Math.ceil(H / K), nk = kw * kh, wert = new Int16Array(nk), feld = new Int32Array(nk), schlange = new Int32Array(nk), kx, ky, k, a, e, q, y;   // wert: Grauwert einfarbiger Kästchen, sonst -1
    for (ky = 0; ky < kh; ky++) for (kx = 0; kx < kw; kx++) { var lo = 255, hi = 0; for (y = ky * K; y < Math.min(H, ky * K + K); y++) for (q = kx * K; q < Math.min(B, kx * K + K); q++) { a = g[y * B + q]; if (a < lo) lo = a; if (a > hi) hi = a; } wert[ky * kw + kx] = hi - lo > 10 ? -1 : (lo + hi) >> 1; }
    // Große zusammenhängende Flächen sind Hintergrund (Papier, Sprechblase, Karte). Kleine sind Buchstaben, auch dicke in einer Überschrift
    var nr = 0, GROSS = 450; for (var st = 0; st < nk; st++) {
      if (wert[st] < 0 || feld[st]) continue; nr++; a = 0; e = 0; schlange[e++] = st; feld[st] = nr;
      while (a < e) { k = schlange[a++]; kx = k % kw; [kx > 0 ? k - 1 : -1, kx < kw - 1 ? k + 1 : -1, k - kw, k + kw].forEach(function (m) { if (m >= 0 && m < nk && !feld[m] && wert[m] >= 0 && Math.abs(wert[m] - wert[k]) <= 5) { feld[m] = nr; schlange[e++] = m; } }); }
      if (e < GROSS) for (a = 0; a < e; a++) feld[schlange[a]] = -1;
    }
    // Alles andere bekommt den Hintergrund, der am nächsten liegt
    a = 0; e = 0; for (k = 0; k < nk; k++) if (feld[k] > 0) schlange[e++] = k; if (!e) return c;
    while (a < e) { k = schlange[a++]; kx = k % kw; [kx > 0 ? k - 1 : -1, kx < kw - 1 ? k + 1 : -1, k - kw, k + kw].forEach(function (m) { if (m >= 0 && m < nk && feld[m] <= 0) { feld[m] = feld[k]; wert[m] = wert[k]; schlange[e++] = m; } }); }
    // Wo zwei Flächen aneinanderstoßen, ist auch jeder Zwischenton Hintergrund. Sonst wird aus dem Rand einer Sprechblase eine Klammer
    var unten = new Uint8Array(nk), oben = new Uint8Array(nk); for (ky = 0; ky < kh; ky++) for (kx = 0; kx < kw; kx++) { k = ky * kw + kx; lo = hi = wert[k]; var rand = false; for (y = Math.max(0, ky - 1); y <= Math.min(kh - 1, ky + 1); y++) for (q = Math.max(0, kx - 1); q <= Math.min(kw - 1, kx + 1); q++) { m = y * kw + q; if (feld[m] !== feld[k]) rand = true; if (wert[m] < lo) lo = wert[m]; if (wert[m] > hi) hi = wert[m]; } unten[k] = rand ? lo : 255; oben[k] = rand ? hi : 0; }
    for (y = 0; y < H; y++) for (q = 0; q < B; q++) { var o = y * B + q, v = g[o]; k = (y / K | 0) * kw + (q / K | 0); a = Math.abs(v - wert[k]); if (a < 16 || v >= unten[k] - 8 && v <= oben[k] + 8) a = 0; a = 255 - Math.min(255, a * 1.6); p[o * 4] = p[o * 4 + 1] = p[o * 4 + 2] = a; p[o * 4 + 3] = 255; }
    x.putImageData(bild, 0, 0); return c;
  }
  function zusammen(d) {
    var text = '', schwach = [], klar = 0; (d.blocks || []).forEach(function (b) { b.paragraphs.forEach(function (a) { a.lines.forEach(function (l) {
      var erste = true; l.words.forEach(function (w) { var t = String(w.text || '').trim(); if (!t || KRUEMEL.test(t)) return; t = t.replace(/^[“”‘’|(\[{]+(?=[^)\]}]*$)/, '').replace(/^([^(\[{]*)[|)\]}]+$/, '$1') || t; if (!erste) text += ' '; erste = false; if (w.confidence < UNSICHER) schwach.push([text.length, text.length + t.length]); else if (/[a-zäöüß\d]{2}/i.test(t)) klar++; text += t; }); if (!erste) text += '\n';
    }); }); }); return { text: text, schwach: schwach, klar: klar };
  }
  function lies(datei, melde) {
    var leser = null, aus = false, uhr, ab; melde = melde || function () {};
    function stopp() { aus = true; clearTimeout(uhr); if (leser) leser.terminate(); leser = null; if (ab) ab(fehler('stopp')); }
    var weg = new Promise(function (ok, nein) { ab = nein; }); weg.catch(function () {});
    var arbeit = oeffnen(datei).then(vorbereiten).then(function (c) {
      melde('laden', 0); return programm(function (n) { if (!aus) melde('laden', n); }).then(function () {
        if (aus) throw fehler('stopp'); return new Promise(function (ok, nein) { Tesseract.createWorker('deu', 1, { workerPath: ORT + 'worker.min.js', corePath: ORT + 'tesseract-core-simd-lstm.js', langPath: ORT, workerBlobURL: false, cacheMethod: 'none', gzip: true, errorHandler: nein, logger: function (m) { if (!aus && m.status === 'recognizing text') melde('lesen', m.progress); } }).then(ok, nein); }).catch(function () { throw fehler('laden'); });
      }).then(function (l) { if (aus) { l.terminate(); throw fehler('stopp'); } leser = l; melde('lesen', 0); if (aus) throw fehler('stopp'); return l.setParameters(Object.assign({ tessedit_pageseg_mode: '6', user_defined_dpi: '200' }, apBild.versuch || {})); }).then(function () { return new Promise(function (ok, nein) { c.toBlob(function (x) { if (x) x.arrayBuffer().then(ok, nein); else nein(fehler('bild')); }, 'image/png'); }); })
        // fertige Bytes statt der Leinwand: Sonst bereitet das Leseprogramm sie erst selbst auf, und wer in dem Moment abbricht, bekommt einen Fehler
        .then(function (x) { if (aus) throw fehler('stopp'); return leser.recognize(new Uint8Array(x), {}, { text: false, blocks: true }); }).then(function (r) { c.width = c.height = 0; return zusammen(r.data); });
    });
    uhr = setTimeout(function () { if (ab) ab(fehler('zeit')); }, ZEIT); var fertig = Promise.race([arbeit, weg]);
    function auf() { clearTimeout(uhr); aus = true; if (leser) leser.terminate(); leser = null; } fertig.then(auf, auf); arbeit.catch(function () {}); return { fertig: fertig, stopp: stopp };
  }
  window.apBild = { lies: lies, vorbereiten: vorbereiten, oeffnen: oeffnen };
})();
