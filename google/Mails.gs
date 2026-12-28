// ── Zusammenfassungen: Morgenbriefing, Wochenübersicht, Gewohnheiten ─────────
// AP zeigt sie in der App. Als Mitteilung oder als Mail kommen sie nur, wenn du das in AP unter „Mitteilungen“ gewählt hast.
// Früher legte die Einrichtung zwei tägliche Auslöser von selbst an. Das ist keine Einwilligung: Ohne deine Wahl verschickt diese Datei nichts
// und räumt die alten Auslöser weg. Was AP sagt und wann es schweigt, steht in Briefing.gs und ist in App, Mail und Mitteilung dasselbe.
// Konto-Mails (deine Links, Warnung bei falschen Codes) haben damit nichts zu tun, sie stehen in Einrichten.gs und Code.gs. Kosten: 0 €.

// Gespeichert in der Skripteigenschaft AP_MELDEN. weg: 'ap' nur in der App, 'push' Mitteilung, 'mail' E-Mail. Immer nur einer, damit nichts doppelt kommt
var AP_MELDEN_VOR = { morgen: { weg: 'ap', um: 7 }, woche: { weg: 'ap', um: 18 }, gewohnheit: { weg: 'ap', um: 19 } };
var AP_MELDEN_UHR = { morgen: [4, 11], woche: [15, 21], gewohnheit: [12, 22] };
var AP_MELDEN_AUSLOESER = { morgen: 'apMorgenMail', woche: 'apWochenMail' };

function apLiesJson_(name, sonst) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(name) || 'null') || sonst; } catch (x) { return sonst; } }
function apMeldenSauber_(roh) {
  var m = { geheim: !!(roh && roh.geheim) };
  Object.keys(AP_MELDEN_VOR).forEach(function (art) {
    var v = AP_MELDEN_VOR[art], x = roh && roh[art] || {}, u = AP_MELDEN_UHR[art], um = Math.floor(Number(x.um));
    m[art] = { weg: x.weg === 'push' || x.weg === 'mail' && AP_MELDEN_AUSLOESER[art] ? x.weg : 'ap', um: um >= u[0] && um <= u[1] ? um : v.um };
  });
  if (roh && roh.frueher && roh.frueher.length) m.frueher = roh.frueher.filter(function (a) { return !!AP_MELDEN_AUSLOESER[a]; });   // diese Mails kamen bisher von selbst. Die App fragt einmal nach
  return m;
}
function apMeldenDa_() { return apLiesJson_('AP_MELDEN', null); }
function apMeldenSpeichern_(m) { PropertiesService.getScriptProperties().setProperty('AP_MELDEN', JSON.stringify(m)); return m; }

// Deine Wahl. Gibt es noch keine, wird hier einmal umgestellt: alte Auslöser weg, gemerkt, welche es gab. Nur unter der Sperre aufrufen
function apMeldenHolen_() {
  var da = apMeldenDa_(); if (da) return apMeldenSauber_(da);
  var alt = Object.keys(AP_MELDEN_AUSLOESER).filter(function (art) { return apAusloeser_(art).length > 0; }), m = apMeldenSauber_({ frueher: alt });
  apMeldenSpeichern_(m); apMeldenRichten_(m); return m;
}
function apAusloeser_(art) { return ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === AP_MELDEN_AUSLOESER[art]; }); }

// Auslöser passend zur Wahl: höchstens einer je Mail, zur gewählten Stunde. Beliebig oft aufrufbar, ändert nur, was nicht stimmt
function apMeldenRichten_(m) {
  var p = PropertiesService.getScriptProperties(), soll = apLiesJson_('AP_MELDEN_TAKT', {}), tz = Session.getScriptTimeZone();
  Object.keys(AP_MELDEN_AUSLOESER).forEach(function (art) {
    var da = apAusloeser_(art), an = m[art].weg === 'mail'; if (an && da.length === 1 && soll[art] === m[art].um) return;
    da.forEach(function (t) { ScriptApp.deleteTrigger(t); }); delete soll[art]; if (!an) return;
    var t = ScriptApp.newTrigger(AP_MELDEN_AUSLOESER[art]).timeBased(); t = art === 'woche' ? t.onWeekDay(ScriptApp.WeekDay.SUNDAY) : t.everyDays(1);
    t.atHour(m[art].um).nearMinute(0).inTimezone(tz).create(); soll[art] = m[art].um;
  });
  if (Object.keys(soll).length) p.setProperty('AP_MELDEN_TAKT', JSON.stringify(soll)); else p.deleteProperty('AP_MELDEN_TAKT');
}

// ── Schnittstelle für die App (aus doPost, der Code ist dort schon geprüft) ──
// melden: Wahl lesen. melden_setzen { neu: { morgen: { weg, um }, geheim }, geklaert }: Wahl ändern. melden_gesehen { art }: steht gerade in AP auf dem Schirm. melden_probe { art }: eine Mail zum Ansehen
function apMelden_(d) {
  apTuer_();
  return apMeldenGesperrt_(function () {
    var m = apMeldenHolen_(), g = apLiesJson_('AP_GEMELDET', {}), neu = d.neu || {};
    if (d.aktion === 'melden_gesehen') { if (AP_MELDEN_VOR[d.art]) { g[d.art] = g[d.art] || {}; g[d.art].gesehen = ApBriefing.tt(new Date()); apGemeldetSpeichern_(g); } return { ok: true }; }
    if (d.aktion === 'melden_probe') {
      if (!AP_MELDEN_AUSLOESER[d.art]) return { ok: false, text: 'Dafür gibt es keine Mail.' };
      var c = CacheService.getScriptCache(); if (c.get('ap_probe_mail')) return { ok: false, text: 'Die letzte Probe ist gerade erst raus. Versuch es in einer Minute nochmal.' };
      c.put('ap_probe_mail', '1', 60); var j = new Date(); apMeldenMailen_(d.art, apMeldenBericht_(d.art, j), m, j); return { ok: true };
    }
    if (d.aktion === 'melden_setzen') {
      var alt = JSON.stringify(m), w = JSON.parse(alt); Object.keys(AP_MELDEN_VOR).forEach(function (art) { if (neu[art]) w[art] = Object.assign({}, m[art], neu[art]); });
      if (neu.geheim !== undefined) w.geheim = !!neu.geheim; if (d.geklaert) delete w.frueher; w = apMeldenSauber_(w);
      Object.keys(AP_MELDEN_VOR).forEach(function (art) { var j = new Date(); if (w[art].weg === 'push' && (m[art].weg !== 'push' || m[art].um !== w[art].um) && j.getHours() >= w[art].um) { g[art] = g[art] || {}; g[art].fertig = ApBriefing.tt(j); apGemeldetSpeichern_(g); } });   // heute erst nach der Uhrzeit eingeschaltet: ab dem nächsten Mal
      apMeldenRichten_(w); apMeldenSpeichern_(w); m = w;   // erst die Auslöser: Klappt das nicht, bleibt die alte Wahl stehen und die App sagt es
    }
    var r = { ok: true, v: AP_VERSION, melden: { morgen: m.morgen, woche: m.woche, gewohnheit: m.gewohnheit, geheim: m.geheim }, geraete: typeof apPushAbos_ === 'function' ? apPushAbos_().length : -1 };
    if (m.frueher && m.frueher.length) r.frueher = m.frueher; if (g.fehler) r.fehler = g.fehler; return r;
  });
}
function apMeldenGesperrt_(fn) { var lock = LockService.getScriptLock(); lock.waitLock(10000); try { return fn(); } finally { lock.releaseLock(); } }
function apGemeldetSpeichern_(g) { PropertiesService.getScriptProperties().setProperty('AP_GEMELDET', JSON.stringify(g)); }   // nur Tage und Prüfsummen, keine Inhalte

// ── Was wäre zu sagen? ── Gelesen wird eine Woche mehr als erzählt, daran erkennt AP, was Routine ist. Bei einer Störung im Kalender bleibt termine null. Dann sagt AP nichts, statt einen leeren Tag zu behaupten
function apMeldenDaten_(von, bis) {
  var o = { termine: null, aufgaben: null };
  try { o.termine = apMitWiederholung(function () { return apTermineLesen(von, bis); }).map(function (t) { return { id: t.id, titel: t.titel || 'Ohne Titel', start: new Date(t.start), ende: new Date(t.ende), ganz: t.ganz, nurErinnern: ApBriefing.nurErinnern(t) }; }); } catch (x) { console.warn('Zusammenfassung: Kalender nicht lesbar'); }
  try { o.aufgaben = apListeLesen('todo'); } catch (x) { console.warn('Zusammenfassung: To-dos nicht lesbar'); }
  return o;
}
function apMeldenBericht_(art, jetzt) {
  var B = ApBriefing, h = B.tag0(jetzt), r;
  if (art === 'gewohnheit') return apGewohnheitBericht_(jetzt);
  if (art === 'morgen') { r = B.tag(Object.assign({ jetzt: jetzt }, apMeldenDaten_(h, B.plus(h, 8))), 'heute'); r.key = 'morgen:' + r.tag; return r; }
  var von = B.plus(h, ((8 - h.getDay()) % 7) || 7), o = apMeldenDaten_(von, B.plus(von, 14)); r = B.woche(Object.assign({ jetzt: jetzt, von: von }, o)); r.key = 'woche:' + r.von; r.unklar = o.termine === null || o.aufgaben === null; return r;   // sonntags ist das ab morgen
}
function apGewohnheitBericht_(jetzt) {
  var t = ApBriefing.tt(jetzt), l = []; try { l = apZieleRoh_().ziele.filter(function (z) { return !z.weg && apZielFaellig_(z, jetzt) && (z.erledigt || []).indexOf(t) < 0; }); } catch (x) { return { key: 'gewohnheit:' + t, gewicht: 0, unklar: true }; }
  return { key: 'gewohnheit:' + t, gewicht: l.length ? 1 : 0, abdruck: '', mitteilung: ApBriefing.gewohnheiten(l.map(function (z) { return z.name; })) };
}
// Die eine Entscheidung (Briefing.gs). frueh: Googles Auslöser kommen bis zu 15 Minuten vor der vollen Stunde
function apMeldenDarf_(art, m, b, g, jetzt, frueh, stunden) {
  var x = g[art] || {}, um = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate(), m[art].um, -frueh), n = { key: b.key, gewicht: b.gewicht, abdruck: b.abdruck, unklar: b.unklar, um: um, bis: new Date(um.getTime() + stunden * 3600000) }, gesendet = {}; if (x.key) gesendet[x.key] = 1;
  if (art === 'woche' && jetzt.getDay() !== 0) return { ja: false, grund: 'ist noch nicht so weit' };
  return ApBriefing.darf(n, { jetzt: jetzt, an: true, gesendet: gesendet, letzter: x.abdruck || null, gesehen: x.gesehen === ApBriefing.tt(jetzt) });
}

// ── Mail ── die zwei Zeitauslöser. Auch von der Einrichtungsseite aufrufbar: gibt nichts zurück, geht nur an dich, und zweimal am Tag kommt nichts
function apMorgenMail() { apMeldenLauf_('morgen', new Date()); }
function apWochenMail() { apMeldenLauf_('woche', new Date()); }
function apMeldenLauf_(art, jetzt) {
  return apMitTuer_(function () {
    var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return 'ein anderer Lauf ist dran';
    try {
      var m = apMeldenHolen_(); if (m[art].weg !== 'mail') { apMeldenRichten_(m); return 'ist ausgeschaltet'; }   // auch ein übrig gebliebener Auslöser verschickt nichts
      var g = apLiesJson_('AP_GEMELDET', {}), b = apMeldenBericht_(art, jetzt), e = apMeldenDarf_(art, m, b, g, jetzt, 20, 5); if (!e.ja) return e.grund;
      var alt = g[art]; g[art] = { key: b.key, abdruck: b.abdruck, am: jetzt.getTime() }; delete g.fehler; apGemeldetSpeichern_(g);   // erst merken, dann senden: Bricht Google mittendrin ab, fehlt eine Mail. Doppelt kommt sie nie
      try { apMeldenMailen_(art, b, m, jetzt); } catch (x) {
        try { Utilities.sleep(1500); apMeldenMailen_(art, b, m, jetzt); } catch (y) { if (alt) g[art] = alt; else delete g[art]; g.fehler = { art: art, am: jetzt.getTime() }; apGemeldetSpeichern_(g); console.warn('Zusammenfassung: Mail ging nicht raus'); return 'die Mail ging nicht raus'; }
      }
      return 'gesendet';
    } finally { lock.releaseLock(); }
  });
}
function apMeldenMailen_(art, b, m, jetzt) { apSende_(art === 'woche' ? wochenInhalt_(b, jetzt, m.geheim, apRueckblickSicher_(jetzt)) : morgenInhalt_(b, jetzt, m.geheim, apWetter_(1)[0] || null)); }
function apRueckblickSicher_(jetzt) { try { return typeof apWochenRueckblick_ === 'function' ? apWochenRueckblick_(jetzt) : null; } catch (x) { console.warn('Rückblick ging nicht'); return null; } }   // Ziele.gs

// ▶ Im Editor: schaltet die Mail ein, wie die Wahl „E-Mail“ in der App. Von der Einrichtungsseite aus passiert nichts
function apMorgenEinrichten() { apMailWaehlen_('morgen'); }
function apWocheEinrichten() { apMailWaehlen_('woche'); }
function apMailWaehlen_(art) { if (!apBesitzer_()) throw new Error('Nur im Editor des Besitzers.'); apMeldenGesperrt_(function () { var m = apMeldenHolen_(); m[art].weg = 'mail'; delete m.frueher; apMeldenRichten_(m); apMeldenSpeichern_(m); }); }

// ── Mitteilung ── läuft im Minutentakt von Push.gs mit, unter dessen Sperre. Gibt Geräte zurück, die es nicht mehr gibt
function apMeldenPush_(jetzt, abos) {
  var roh = apMeldenDa_(), tot = [], m, g = null, neu = false; if (!roh) return tot; m = apMeldenSauber_(roh);
  Object.keys(AP_MELDEN_VOR).forEach(function (art) {
    if (m[art].weg !== 'push' || jetzt.getHours() < m[art].um || jetzt.getHours() >= m[art].um + 2 || art === 'woche' && jetzt.getDay() !== 0) return;
    g = g || apLiesJson_('AP_GEMELDET', {}); var x = g[art] = g[art] || {}, t = ApBriefing.tt(jetzt); if (x.fertig === t || x.warte > jetzt.getTime()) return;
    var b = apMeldenBericht_(art, jetzt), e = x.laeuft === t ? { ja: x.gesehen !== t && b.gewicht > 0 } : apMeldenDarf_(art, m, b, g, jetzt, 0, 2); neu = true;   // laeuft: bei einem Gerät hat es noch nicht geklappt. Auch dann wird mit dem Stand von jetzt nochmal geprüft
    if (!e.ja) { if (b.unklar) x.warte = jetzt.getTime() + 600000; else { x.fertig = t; delete x.laeuft; delete x.hat; } return; }   // fehlen Daten: in zehn Minuten nochmal
    if (x.laeuft !== t) { x.laeuft = t; x.hat = []; x.v = 0; } x.key = b.key; x.abdruck = b.abdruck; x.am = jetzt.getTime(); x.v++;
    var n = Object.assign(m.geheim ? { titel: art === 'woche' ? 'Deine Woche ist bereit' : art === 'morgen' ? 'Dein Tag ist bereit' : 'Heute ist noch etwas offen', text: 'Tippe hier zum Ansehen.' } : b.mitteilung, { tag: 'ap-' + art, ziel: art === 'morgen' ? 'tag' : art === 'woche' ? 'woche' : 'ziele' }), alle = true;
    abos.forEach(function (a) { var h = apPushKennung_(a.e); if (x.hat.indexOf(h) >= 0) return; var s = apPushSenden_(a, n); if (s === 'weg') tot.push(a.e); else if (s === 'ok') x.hat.push(h); else alle = false; });
    if (alle || x.v >= 5) { x.fertig = t; delete x.laeuft; delete x.hat; delete x.v; }
  });
  if (neu) apGemeldetSpeichern_(g); return tot;
}

// ── So sieht die Mail aus ────────────────────────────────────────────────────
// Ruhig, schmal, ohne Banner: ein Gruß, das Wichtigste, die Tageslinie wie in der App, ein Knopf. Alles steht auch ohne Bilder da.
// Betreff und Vorschau nennen nur Zahlen, nie Namen: Sie stehen auf dem Sperrbildschirm. Und in keiner dieser Mails steckt ein Link mit deinem Code.
var AP_MAIL_ORT = 'https://dome10by.github.io/ap/';
var AP_MAIL_SCHRIFT = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

// Apps Script macht Sonderzeichen in Mails gern zu „?“. Darum im HTML als Zahlencode, im Text ohne Emojis
function apSende_(inhalt) {
  const ohneEmoji = s => s.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, "").replace(/[ \t]+$/gm, "").trim();
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: ohneEmoji(inhalt.betreff), body: ohneEmoji(inhalt.text), htmlBody: apNurAscii_(inhalt.html), name: "AP" });
}
function apNurAscii_(html) { return html.replace(/[^\x00-\x7F]/gu, c => "&#" + c.codePointAt(0) + ";"); }
function morgenEsc_(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function apOhneEmoji_(s) { return String(s || "").replace(/\s*[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]+/gu, "").trim(); }

// Der Rahmen für jede Mail von AP. o: { titel, vorschau, rechts, gruss, teile: [HTML], knopf: [Text, Adresse], fuss: HTML }
function apMailRahmen_(o) {
  const luft = "&#8199;&#65279;&#847; ".repeat(40);   // sonst ziehen Mailprogramme die ersten Termine in die Vorschau
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${morgenEsc_(o.titel)}</title><style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
a{text-decoration:none}
@media (max-width:480px){.ap-p{padding:22px 20px 32px!important}}
@media (prefers-color-scheme:dark){.ap-g{background:#021829!important}.ap-t{color:#ebf3f7!important}.ap-l{color:#9fb5c1!important}.ap-h{border-color:#1d3343!important}.ap-s{background:#1d3343!important}.ap-b{background:#2dbed7!important}.ap-k{background:#ebf3f7!important}.ap-kt{color:#032133!important}}
</style></head><body class="ap-g" style="margin:0;padding:0;background:#ffffff;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all">${morgenEsc_(o.vorschau)}${luft}</div>
<table role="presentation" class="ap-g" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff"><tr><td class="ap-p" align="center" style="padding:32px 24px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;${AP_MAIL_SCHRIFT}text-align:left">
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="32" style="width:32px"><img src="${AP_MAIL_ORT}icon-180.png" width="32" height="32" alt="AP" style="display:block;width:32px;height:32px;border:0;border-radius:8px;background:#0084a8;color:#ffffff;font-size:13px;font-weight:700;line-height:32px;text-align:center"></td>
<td class="ap-l" align="right" style="${AP_MAIL_SCHRIFT}font-size:14px;line-height:20px;color:#41596a">${o.rechts}</td></tr></table></td></tr>
<tr><td class="ap-t" style="${AP_MAIL_SCHRIFT}padding-top:28px;font-size:26px;line-height:32px;font-weight:700;letter-spacing:-.3px;color:#032133">${morgenEsc_(o.gruss)}</td></tr>
${o.teile.filter(Boolean).map(t => `<tr><td>${t}</td></tr>`).join("\n")}
<tr><td style="padding-top:28px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="ap-k" bgcolor="#032133" style="background:#032133;border-radius:24px"><a class="ap-kt" href="${o.knopf[1]}" style="${AP_MAIL_SCHRIFT}display:inline-block;padding:13px 24px;font-size:16px;line-height:22px;font-weight:600;color:#ffffff">${morgenEsc_(o.knopf[0])}</a></td></tr></table></td></tr>
<tr><td class="ap-l" style="${AP_MAIL_SCHRIFT}padding-top:32px;font-size:13px;line-height:19px;color:#41596a">${o.fuss}</td></tr>
</table></td></tr></table></body></html>`;
}
function apAbsatz_(text, gross) { return text ? `<div class="ap-t" style="${AP_MAIL_SCHRIFT}padding-top:${gross ? 12 : 10}px;font-size:${gross ? 18 : 16}px;line-height:${gross ? 27 : 24}px;color:#032133">${morgenEsc_(text)}</div>` : ""; }
function apLeise_(text, oben) { return text ? `<div class="ap-l" style="${AP_MAIL_SCHRIFT}padding-top:${oben || 16}px;font-size:15px;line-height:22px;color:#41596a">${morgenEsc_(text)}</div>` : ""; }
function apFuss_(wort) { return `Diese Mail hast du in AP eingeschaltet. Sie kommt nur, wenn ${wort}.<br><a class="ap-l" href="${AP_MAIL_ORT}#einst=mitteilungen" style="color:#41596a;text-decoration:underline">Zeit ändern oder abschalten</a>`; }

// Die Tageslinie aus AP als schmale Tabelle: hell ist der Tag von 6 bis 24 Uhr, farbig, was fest steht
function apMailLinie_(zeit, hoch) {
  const von = 6 * 60, bis = 24 * 60, st = [], min = d => d.getHours() * 60 + d.getMinutes(); let z = von;
  zeit.forEach(t => { const a = Math.max(z, Math.min(bis, min(t.start))), e = Math.min(bis, Math.max(a + 25, ApBriefing.tt(t.ende) === ApBriefing.tt(t.start) ? min(t.ende) : bis)); if (e <= z || a >= bis) return; if (a > z) st.push([a - z, false]); st.push([e - a, true]); z = e; });
  if (!st.length) return ""; if (z < bis) st.push([bis - z, false]);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" aria-hidden="true"><tr>${st.map(s => `<td class="${s[1] ? "ap-b" : "ap-s"}" width="${(s[0] / (bis - von) * 100).toFixed(1)}%" height="${hoch}" style="height:${hoch}px;font-size:0;line-height:0;background:${s[1] ? "#0084a8" : "#dbe7ed"};border-radius:${hoch / 2}px">&nbsp;</td>`).join("")}</tr></table>`;
}
function apMailZeile_(links, rechts, erste) { return `<tr><td class="ap-t ap-h" valign="top" style="${AP_MAIL_SCHRIFT}width:92px;padding:11px 12px 11px 0;font-size:16px;line-height:23px;font-weight:600;white-space:nowrap;color:#032133;${erste ? "" : "border-top:1px solid #dfe8ed"}">${links}</td><td class="ap-t ap-h" valign="top" style="${AP_MAIL_SCHRIFT}padding:11px 0;font-size:16px;line-height:23px;color:#032133;word-break:break-word;${erste ? "" : "border-top:1px solid #dfe8ed"}">${rechts}</td></tr>`; }
function apMailTabelle_(zeilen, oben) { return zeilen.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:${oben}px">${zeilen.join("")}</table>` : ""; }
function apWetterSatz_(w) { return w ? `${apOhneEmoji_(w.text)}, ${w.min}° bis ${w.max}°` : ""; }

// Baut Betreff, Text und HTML aus dem Bericht (Briefing.gs). Getrennt vom Versand, damit man es prüfen kann
function morgenInhalt_(r, jetzt, geheim, wetter) {
  const B = ApBriefing, tag = B.wochentag(jetzt), datum = B.datum(jetzt), n = r.zeit.length, fristen = r.fristen, zahl = [n ? B.anzahl(n, "ein Termin", "Termine") : "", fristen ? B.anzahl(fristen, "eine Frist", "Fristen") : ""].filter(Boolean);
  const gruss = "Guten Morgen" + apKomma_() + ".", betreff = `Dein ${tag}` + (zahl.length ? ": " + zahl.join(", ") : ""), vorschau = r.stoss ? "An einer Stelle wird es heute knapp." : "Das Wichtigste für heute, auf einen Blick.";
  const wichtig = geheim ? [] : r.zeilen.slice(0, r.gruende.length).map(z => z[1]), rest = geheim ? [] : r.zeilen.slice(r.gruende.length).map(z => z[1]);
  const stand = r.unklar ? r.satz : (n ? "Heute " + (n === 1 ? "steht ein Termin" : "stehen " + B.anzahl(n, "", "Termine")) + " an." : r.vorbei ? "Die Termine für heute sind durch." : "Heute steht kein Termin im Kalender.") + (geheim ? (fristen ? " Dazu " + (fristen === 1 ? "kommt eine Frist." : "kommen " + B.anzahl(fristen, "", "Fristen") + ".") : "") : r.ganz.length ? " Ganztägig: " + r.ganz.map(B.zit).join(", ") + "." : "");
  const zeit = geheim ? [] : r.zeit, zeigt = zeit.slice(0, 7), mehr = zeit.length - zeigt.length, warm = [apWetterSatz_(wetter), wetter ? apOhneEmoji_(wetter.tipp) : ""].filter(Boolean).join(". ");
  const text = [gruss, datum, "", ...wichtig, stand, "", ...zeigt.map(t => `${B.uhr(t.start)}  ${t.titel}`), mehr > 0 ? `und ${B.anzahl(mehr, "ein weiterer", "weitere")}` : "", zeigt.length ? "" : null, ...rest, warm ? warm : "", "", "Tag in AP ansehen: " + AP_MAIL_ORT + "#tag", "", "Diese Mail hast du in AP eingeschaltet. Sie kommt nur, wenn mehr ansteht als deine Routine.", "Zeit ändern oder abschalten: " + AP_MAIL_ORT + "#einst=mitteilungen"].filter(z => z !== null).join("\n").replace(/\n{3,}/g, "\n\n");
  const html = apMailRahmen_({ titel: betreff, vorschau, rechts: morgenEsc_(datum) + (wetter ? "<br>" + morgenEsc_(apWetterSatz_(wetter)) : ""), gruss, knopf: ["Tag in AP ansehen", AP_MAIL_ORT + "#tag"], fuss: apFuss_("mehr ansteht als deine Routine"),
    teile: [...wichtig.map(t => apAbsatz_(t, true)), apAbsatz_(stand, !wichtig.length), zeit.length ? `<div style="padding-top:22px">${apMailLinie_(zeit, 6)}</div>` : "", apMailTabelle_(zeigt.map((t, i) => apMailZeile_(morgenEsc_(B.uhr(t.start)), morgenEsc_(t.titel), !i)), 8), mehr > 0 ? apLeise_("und " + B.anzahl(mehr, "ein weiterer", "weitere"), 4) : "", apLeise_(rest.join(" ")), wetter && wetter.tipp && !geheim ? apLeise_(apOhneEmoji_(wetter.tipp), rest.length ? 6 : 16) : ""] });
  return { betreff, text, html };
}

function wochenInhalt_(r, jetzt, geheim, rueck) {
  const B = ApBriefing, a = B.lies(r.von), z = B.lies(r.bis), spanne = B.spanne(a, z), kurzTag = d => B.wochentag(d).slice(0, 2) + " " + d.getDate() + "." + (d.getMonth() + 1) + ".", zahl = [r.n ? B.anzahl(r.n, "ein Termin", "Termine") : "", r.fristen.length ? B.anzahl(r.fristen.length, "eine Frist", "Fristen") : ""].filter(Boolean);
  const betreff = "Nächste Woche" + (zahl.length ? ": " + zahl.join(", ") : ""), gruss = "Deine nächste Woche", vorschau = r.eng.length || r.stelle ? "An einer Stelle wird es eng." : "Was ansteht und wo noch Platz ist.";
  const satz = geheim ? "Nächste Woche" + (r.n ? " hast du " + B.anzahl(r.n, "ein Termin", "Termine", "den") : " steht noch kein Termin im Kalender") + (r.fristen.length ? " und " + B.anzahl(r.fristen.length, "eine Frist", "Fristen") : "") + "." : r.text;
  const tage = geheim ? [] : r.tage.filter(t => !t.leer), leer = r.leer.length === 7 || geheim || r.unklar ? "" : r.leer.length ? B.leereTage(r) + ": nichts im Kalender." : "", zurueck = rueck && !geheim ? apRueckblickSatz_(rueck) : "";
  const inhalt = t => t.ganz.concat(t.zeit.slice(0, 5).map(x => B.uhr(x.start) + "  " + x.titel), t.zeit.length > 5 ? ["und " + B.anzahl(t.zeit.length - 5, "ein weiterer", "weitere")] : [], t.da ? [B.gross(B.anzahl(t.da, "ein To-do", "To-dos"))] : []);
  const text = [gruss, spanne, "", satz, "", ...tage.flatMap(t => [B.datum(t.d, a), ...inhalt(t).map(x => "  " + x), ""]), leer, "", zurueck, "", "Woche in AP planen: " + AP_MAIL_ORT + "#woche", "", "Diese Mail hast du in AP eingeschaltet. Sie kommt nur, wenn die Woche mehr bringt als deine Routine.", "Zeit ändern oder abschalten: " + AP_MAIL_ORT + "#einst=mitteilungen"].join("\n").replace(/\n{3,}/g, "\n\n");
  const html = apMailRahmen_({ titel: betreff, vorschau, rechts: morgenEsc_(spanne), gruss, knopf: ["Woche in AP planen", AP_MAIL_ORT + "#woche"], fuss: apFuss_("die Woche mehr bringt als deine Routine"),
    teile: [apAbsatz_(satz, true), apMailTabelle_(tage.map((t, i) => apMailZeile_(morgenEsc_(kurzTag(t.d)), inhalt(t).map(x => `<div>${morgenEsc_(x)}</div>`).join("") + (t.zeit.length ? `<div style="padding:7px 0 2px">${apMailLinie_(t.zeit, 4)}</div>` : ""), !i)), 18), apLeise_(leer), apLeise_(zurueck, 22)] });
  return { betreff, text, html };
}
// Was in der vergangenen Woche geschafft wurde, in einem Satz. Nur Geschafftes, keine Quote und kein „nur“
function apRueckblickSatz_(r) {
  const B = ApBriefing, l = []; if (r.abgehakt) l.push(B.anzahl(r.abgehakt, "eine Sache", "Sachen") + " abgehakt"); if (r.fokusMin >= 10) l.push(B.dauerWort(Math.round(r.fokusMin / 5) * 5) + " konzentriert gearbeitet");
  const z = r.ziele.filter(x => x.ist > 0).slice(0, 2).map(x => `${B.zit(x.name)} ${x.ist === 1 ? "einmal" : B.anzahl(x.ist, "", "Mal").replace("zwei Mal", "zweimal").replace("drei Mal", "dreimal")} geschafft`);
  const alle = l.concat(z); return alle.length ? "Diese Woche hast du " + B.reihe(alle) + "." : "";
}

// ── Wetter (Open-Meteo: kostenlos, ohne Anmeldung) ────────────────────────────

// Liefert für die nächsten `tage` Tage je { datum, icon, text, min, max, regen, tipp }.
// Bei einer Störung: leere Liste – die Mail geht trotzdem raus.
function apWetter_(tage) {
  try {
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + apOrt_().lat + "&longitude=" + apOrt_().lon +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
      "&timezone=Europe%2FBerlin&forecast_days=" + tage;
    const d = JSON.parse(UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText()).daily;
    return d.time.map((t, i) => {
      const art = apWetterArt_(d.weather_code[i]);
      const min = Math.round(d.temperature_2m_min[i]), max = Math.round(d.temperature_2m_max[i]);
      const regen = d.precipitation_probability_max[i] || 0;
      return { datum: t, icon: art.icon, text: art.text, min, max, regen, tipp: apWetterTipp_(art, max, regen) };
    });
  } catch (e) {
    console.log("Wetter nicht verfügbar: " + e);
    return [];
  }
}

// WMO-Wettercodes → Bild + Wort
function apWetterArt_(c) {
  if (c === 0) return { icon: "☀️", text: "Sonnig", art: "sonne" };
  if (c <= 2) return { icon: "🌤️", text: "Heiter", art: "sonne" };
  if (c === 3) return { icon: "☁️", text: "Bewölkt", art: "wolken" };
  if (c === 45 || c === 48) return { icon: "🌫️", text: "Nebel", art: "nebel" };
  if (c >= 51 && c <= 57) return { icon: "🌦️", text: "Nieselregen", art: "regen" };
  if (c >= 61 && c <= 67) return { icon: "🌧️", text: "Regen", art: "regen" };
  if (c >= 71 && c <= 77) return { icon: "❄️", text: "Schnee", art: "schnee" };
  if (c >= 80 && c <= 82) return { icon: "🌦️", text: "Schauer", art: "regen" };
  if (c === 85 || c === 86) return { icon: "🌨️", text: "Schneeschauer", art: "schnee" };
  if (c >= 95) return { icon: "⛈️", text: "Gewitter", art: "gewitter" };
  return { icon: "🌡️", text: "Wechselhaft", art: "wolken" };
}

function apWetterTipp_(art, max, regen) {
  if (art.art === "gewitter") return "Heute lieber drinnen bleiben, wenn's geht. ⚡";
  if (art.art === "schnee") return "Vorsicht, kann glatt werden – Handschuhe nicht vergessen! 🧤";
  if (regen >= 50) return "Nimm einen Schirm mit! ☂️";
  if (max <= 3) return "Richtig kalt – zieh dich warm an! 🧣";
  if (max <= 10) return "Eine Jacke ist heute eine gute Idee. 🧥";
  if (max >= 27) return "Heiß heute – viel trinken und Sonnencreme! 🧴";
  if (art.art === "sonne") return "Schönes Wetter – genieß es draußen! 😎";
  return "Ganz okay draußen. 👍";
}
