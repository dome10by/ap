// AP – Freunde einladen (Einstellungen). Lädt nur für das freigeschaltete Konto, siehe konto.js.
// Einladen heißt: Die Adresse darf bei Supabase ein Konto anlegen. AP verschickt selbst nichts, die Nachricht teilt man selbst.
(function () {
  'use strict';
  window.apFreunde = function (netz) {
    function neu(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
    function knopf(text, klasse, fn) { var b = neu('button', klasse, text); b.type = 'button'; b.onclick = fn; return b; }
    function fehlerText(e) { return e && e.oft ? 'Das ging zu schnell hintereinander. Warte eine Minute.' : e && e.netz ? 'Dafür brauchst du Internet. Versuch es gleich nochmal.' : e && e.abgemeldet ? 'Dieses Gerät ist abgemeldet. Melde dich neu an.' : 'Das hat nicht geklappt. Versuch es bitte nochmal.'; }
    function nachricht(mail) {
      return 'Hey, ich hab dich zu AP eingeladen. Das ist ein Assistent für Termine, Listen und alles, woran du denken willst.\n\nSo richtest du es ein:\n' + new URL('anleitung.html', location.href).href.split('#')[0] + '\n\nTippe beim Anmelden auf „Mit E-Mail weiter“ und nimm diese Adresse: ' + mail;
    }
    var alles = neu('div', 'freunde'), form = neu('form', 'fr-form'), feld = neu('input'), los = neu('button', 'knopf', 'Einladen'), note = neu('p', 'fr-note'), karte = neu('div', 'gastbox fr-karte'), liste = neu('div', 'gastbox geraete fr-liste'), name = neu('label', null, 'E-Mail-Adresse');
    alles.appendChild(neu('p', 'hinweisleise', 'Nur eingeladene Adressen können ein AP-Konto erstellen. Einladen kann nur dein Konto.'));
    feld.id = 'frMail'; feld.type = 'email'; feld.autocomplete = 'off'; feld.autocapitalize = 'off'; feld.spellcheck = false; feld.maxLength = 200; feld.placeholder = 'name@beispiel.de'; name.htmlFor = 'frMail'; los.type = 'submit'; form.noValidate = true;
    form.append(name, feld, los); note.setAttribute('role', 'status'); karte.hidden = true;
    alles.append(form, note, karte, neu('h3', 'gruppe', 'Eingeladen'), liste, neu('p', 'hinweisleise', 'Zurücknehmen heißt: Mit dieser Adresse lässt sich kein neues Konto mehr erstellen. Wer schon eins hat, behält es und kann AP weiter benutzen.'));

    function karteZeigen(mail, text) {
      karte.textContent = ''; karte.hidden = false; var n = nachricht(mail), reihe = neu('div', 'modi sicherheit');
      karte.append(neu('b', null, text), neu('p', 'fr-text', n));
      if (navigator.share) reihe.appendChild(knopf('Nachricht teilen', null, function () { navigator.share({ text: n }).catch(function () {}); }));
      reihe.appendChild(knopf('Kopieren', null, function () { (navigator.clipboard ? navigator.clipboard.writeText(n) : Promise.reject()).then(function () { toast('Kopiert. Jetzt einfach einfügen.'); }, function () { toast('Kopieren geht hier leider nicht.'); }); }));
      var g = neu('p', 'klein', 'Soll sich die Person mit Google anmelden, trag sie zusätzlich in der '), a = neu('a', null, 'Google Cloud'); a.href = 'https://console.cloud.google.com/auth/audience'; a.target = '_blank'; a.rel = 'noopener'; g.append(a, ' als Testnutzer ein. Mit E-Mail und Passwort ist das nicht nötig.');
      karte.append(reihe, g);
    }
    function malen() {
      if (!liste.firstChild) liste.textContent = 'Einen Moment …';
      return netz.einladungen().then(function (l) {
        liste.textContent = l.length ? '' : 'Noch niemand eingeladen.';
        l.forEach(function (x) {
          var z = neu('div', 'geraet'), t = neu('div'), d = new Date(x.seit), r = neu('div', 'fr-knoepfe'); t.append(neu('b', null, x.mail), neu('span', null, x.dabei ? 'Hat schon ein Konto' : 'Eingeladen am ' + d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear()));
          if (!x.dabei) { var s = knopf('', null, function () { karteZeigen(x.mail, 'Nachricht für ' + x.mail); karte.scrollIntoView({ block: 'nearest' }); }); s.appendChild(ico('teilen')); s.setAttribute('aria-label', 'Nachricht für ' + x.mail); r.appendChild(s); }
          var weg = knopf('Zurücknehmen', null, function () {
            if (!confirm('Einladung für ' + x.mail + ' zurücknehmen?\n\n' + (x.dabei ? 'Diese Person hat schon ein Konto. Das Konto und die Daten bleiben, und sie kann AP weiter benutzen. Nur ein neues Konto geht mit dieser Adresse nicht mehr.' : 'Mit dieser Adresse lässt sich dann kein Konto mehr erstellen. Du kannst sie jederzeit neu einladen.'))) return;
            weg.disabled = true; netz.einladungWeg(x.mail).then(function () { karte.hidden = true; note.textContent = 'Einladung für ' + x.mail + ' ist zurückgenommen.'; return malen(); }, function (e) { weg.disabled = false; note.textContent = fehlerText(e); toast(note.textContent); });
          }); weg.setAttribute('aria-label', 'Einladung für ' + x.mail + ' zurücknehmen'); r.appendChild(weg);
          z.append(t, r); liste.appendChild(z);
        });
      }).catch(function (e) { liste.textContent = fehlerText(e); });
    }
    form.onsubmit = function () {
      var m = feld.value.trim().toLowerCase();
      if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>".]{2,}$/.test(m)) { note.textContent = 'Schau nochmal auf die E-Mail-Adresse.'; feld.focus(); return false; }
      los.disabled = true; note.textContent = 'Einen Moment …'; karte.hidden = true;
      netz.einladen(m).then(function (wie) { los.disabled = false; feld.value = ''; feld.blur(); note.textContent = ''; karteZeigen(m, wie === 'schon' ? m + ' war schon eingeladen' : m + ' ist eingeladen'); return malen(); }, function (e) { los.disabled = false; note.textContent = fehlerText(e); });
      return false;
    };
    apEinstSeite('freunde', alles); malen();
    document.querySelector('[data-seite-auf="freunde"]').addEventListener('click', malen);
  };
})();
