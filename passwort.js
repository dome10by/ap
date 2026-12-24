// AP – Passwort vergessen: Code aus der Mail und neues Passwort auf einer Seite. Lädt erst, wenn es gebraucht wird, siehe konto.js.
// Ob es zu einer Adresse ein Konto gibt, verrät der Server nicht. Deshalb sagt AP es auch nicht.
(function () {
  'use strict';
  // k: { netz, note, blick, geraet, fehlerText, fertig(anmeldung, mail), zurueck() }
  window.apPasswort = function (k) {
    function neu(tag, eigen, text) { var e = document.createElement(tag); if (text) e.textContent = text; for (var n in eigen) e[n] = eigen[n]; return e; }
    var adresse = '', zuletzt = { zeit: 0 }, offen = null;   // offen: Code war richtig, das Passwort aber noch nicht gespeichert
    var form = neu('form', { id: 'anNeuPw', className: 'an-teil', noValidate: true, hidden: true }), text = neu('p', { id: 'anNeuText' });
    var wer = neu('input', { type: 'email', autocomplete: 'username', hidden: true, tabIndex: -1 });   // damit der Passwort-Manager weiß, zu wem das neue Passwort gehört
    var code = neu('input', { id: 'anNeuCode', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 10, placeholder: '123456' });
    var pw = neu('input', { id: 'anNeuPasswort', type: 'password', autocomplete: 'new-password', maxLength: 200 }), feld = neu('div', { className: 'an-pw' }), zeigen = neu('button', { type: 'button' });
    var hinweis = neu('p', { id: 'anNeuHinweis' }), nochmal = neu('button', { type: 'button', className: 'an-link' }, 'Code nochmal schicken'), zurueck = neu('button', { type: 'button', className: 'an-link' }, 'Zurück');
    pw.setAttribute('aria-describedby', 'anNeuHinweis'); feld.append(pw, zeigen);
    form.append(neu('h2', null, 'Neues Passwort'), text, wer, neu('label', { htmlFor: 'anNeuCode' }, 'Code aus der Mail'), code, neu('label', { htmlFor: 'anNeuPasswort' }, 'Neues Passwort'), feld, hinweis,
      neu('button', { type: 'submit', className: 'an-hell' }, 'Speichern und anmelden'), nochmal, zurueck);
    document.getElementById('anCode').after(form);

    function sichtbar(an) { pw.type = an ? 'text' : 'password'; zeigen.textContent = an ? 'Verbergen' : 'Anzeigen'; zeigen.setAttribute('aria-label', an ? 'Passwort verbergen' : 'Passwort anzeigen'); }
    function laenge() { var n = pw.value.length; hinweis.textContent = !n ? 'Mindestens 10 Zeichen. Auf deinen anderen Geräten meldest du dich danach neu an.' : n < 10 ? 'Noch ' + (10 - n) + ' Zeichen.' : 'Lang genug.'; }
    function sperren(an) { form.querySelectorAll('button, input').forEach(function (x) { x.disabled = an; }); }
    function sage(t) { k.note.textContent = t; }
    function leeren() { offen = null; code.value = pw.value = ''; sichtbar(false); laenge(); }
    // Die Mail holt man in einer anderen App. Startet das iPhone AP danach neu, geht es auf dieser Seite weiter.
    function merken(m) { try { if (m) localStorage.setItem('ap_pw_neu', JSON.stringify({ mail: m, zeit: Date.now() })); else localStorage.removeItem('ap_pw_neu'); } catch (e) {} }

    zeigen.onclick = function () { sichtbar(pw.type === 'password'); }; pw.oninput = laenge;
    zurueck.onclick = function () { merken(''); leeren(); k.zurueck(); };
    nochmal.onclick = function () { nochmal.disabled = true; sage('Einen Moment …'); seite.schicken(adresse, true).then(function () { sage('Neuer Code ist unterwegs. Der alte gilt nicht mehr.'); }, function (e) { sage(k.fehlerText(e)); }).then(function () { nochmal.disabled = false; }); };
    form.onsubmit = function () {
      var c = code.value.replace(/\D/g, ''), p = pw.value;
      if (!offen && c.length < 6) { sage('Gib den ganzen Code aus der Mail ein.'); code.focus(); return false; }
      if (p.length < 10) { sage('Das Passwort braucht mindestens 10 Zeichen.'); pw.focus(); return false; }
      sichtbar(false); sperren(true); sage('Einen Moment …');
      (offen ? Promise.resolve(offen) : k.netz.passwortCode(adresse, c)).then(function (d) { offen = d; return k.netz.passwortNeu(d, p, k.geraet); })
        .then(function (r) { merken(''); leeren(); sperren(false); return k.fertig(r, adresse); })
        .catch(function (e) { if (e && e.vorbei) offen = null; sperren(false); sage(k.fehlerText(e)); });
      return false;
    };
    var seite = {
      // Zurück und gleich wieder hin: Der Code von eben gilt noch, der Server schickt in derselben Minute sowieso keinen zweiten
      schicken: function (mail, neuer) {
        if (!neuer && zuletzt.mail === mail && Date.now() - zuletzt.zeit < 60000) { merken(mail); return Promise.resolve(); }
        return k.netz.passwortMail(mail).then(function () { offen = null; zuletzt = { mail: mail, zeit: Date.now() }; merken(mail); });
      },
      zeigen: function (mail) {
        adresse = wer.value = mail; leeren(); k.blick(form);
        text.textContent = 'Wenn es zu ' + mail + ' ein Konto gibt, bekommst du gleich einen Code per Mail. Schau auch im Spam-Ordner nach.';
        code.focus();
      }
    };
    return seite;
  };
})();
