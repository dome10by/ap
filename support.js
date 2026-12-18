// Nur lokale Entwürfe. Der Nutzer sendet selbst in seiner Mail-App.
(function () {
  'use strict';
  var sheet = $('blattSupport'), form = $('supportForm');
  var address = $('supportAdresse').textContent.trim();
  var subject = $('supportBetreff'), message = $('supportText');
  var status = $('supportStatus'), manual = $('supportManuell');
  function clearNotice() {
    status.textContent = '';
    manual.hidden = true;
    manual.value = '';
  }
  $('supportKnopf').onclick = function () {
    clearNotice();
    [subject, message].forEach(function (field) {
      field.removeAttribute('aria-invalid');
      $(field.getAttribute('aria-describedby')).hidden = true;
    });
    blattAuf(sheet);
    sheet.scrollTop = 0;
  };
  $('supportZu').onclick = blattZu;
  function validate(field) {
    var missing = !field.value.trim();
    field.setAttribute('aria-invalid', String(missing));
    $(field.getAttribute('aria-describedby')).hidden = !missing;
    return !missing;
  }
  form.oninput = function (e) {
    clearNotice();
    if (e.target.getAttribute('aria-invalid') === 'true') validate(e.target);
  };
  function draft() {
    clearNotice();
    var invalid = [subject, message].filter(function (field) { return !validate(field); });
    if (invalid.length) { invalid[0].focus(); return; }
    return {
      title: '[AP · ' + $('supportArt').value + '] ' + subject.value.trim(),
      body: message.value.trim().replace(/\r?\n/g, '\r\n')
    };
  }
  function copy(text, success) {
    clearNotice();
    kopieren(text).then(function () { status.textContent = success; }, function () {
      status.textContent = 'Bitte markierten Text manuell kopieren.';
      manual.value = text;
      manual.hidden = false;
      manual.focus();
      manual.select();
    });
  }
  $('adresseKopieren').onclick = function () { copy(address, 'Adresse kopiert.'); };
  $('supportKopie').onclick = function () {
    var data = draft();
    if (data) copy(data.title + '\r\n\r\n' + data.body, 'Betreff und Nachricht kopiert.');
  };
  form.onsubmit = function (event) {
    event.preventDefault();
    var data = draft();
    if (!data) return;
    status.textContent = 'Keine Mail-App geöffnet? Kopiere Adresse und Text.';
    var link = document.createElement('a');
    link.href = 'mailto:' + address + '?subject=' + encodeURIComponent(data.title) + '&body=' + encodeURIComponent(data.body);
    link.click();
  };
})();
