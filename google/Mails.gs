// ── Morgen-Übersicht ──────────────────────────────────────────────────────────
// Schickt jeden Morgen um 7 Uhr eine kurze Mail mit deinen Terminen von heute.
// Wird bei der Einrichtung automatisch eingeschaltet. Kostenlos, ohne KI.

function apMorgenEinrichten() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === "apMorgenMail")
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("apMorgenMail")
    .timeBased().everyDays(1).atHour(7).nearMinute(0)
    .inTimezone(Session.getScriptTimeZone())
    .create();
}

// Zeitauslöser (oder ▶ im Editor): Mail geht nur an dich, darum darf sie durch die Tür (Code.gs)
// Auch diese zwei sind von der Einrichtungsseite aus aufrufbar. Damit daraus keine Mailflut wird:
// höchstens eine Morgenmail pro 20 Stunden und eine Wochenmail pro 5 Tage (im Editor geht es immer).
function apMailDarf_(art, stunden) {
  if (apBesitzer_()) return true;
  var p = PropertiesService.getScriptProperties(), n = 'AP_LETZTE_' + art, letzte = Number(p.getProperty(n) || 0);
  if (Date.now() - letzte < stunden * 3600000) return false;
  p.setProperty(n, String(Date.now()));
  return true;
}
function apMorgenMail() { if (apMailDarf_('MORGENMAIL', 20)) apMitTuer_(apMorgenMailSenden_); }
function apMorgenMailSenden_() {
  const kal = CalendarApp.getDefaultCalendar();
  const jetzt = new Date();
  const heute = morgenTag_(jetzt, 0), morgen = morgenTag_(jetzt, 1);
  const evs = kal.getEvents(heute.von, heute.bis);
  const evsMorgen = kal.getEvents(morgen.von, morgen.bis).filter(e => !e.isAllDayEvent());
  const inhalt = morgenInhalt_(jetzt, evs, evsMorgen, apWetter_(1)[0] || null, apOffeneTodos_());
  apSende_(inhalt);
}

// Apps Script macht Emojis beim Senden zu "?" – darum im HTML als Zahlencode (&#...;), im Rest weglassen.
function apSende_(inhalt) {
  const ohneEmoji = s => s.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, "").replace(/[ \t]+$/gm, "").trim();
  const html = inhalt.html.replace(/[^\x00-\x7F]/gu, c => "&#" + c.codePointAt(0) + ";");
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: ohneEmoji(inhalt.betreff), body: ohneEmoji(inhalt.text), htmlBody: html, name: "AP" });
}

function morgenTag_(d, plus) {
  const von = new Date(d); von.setDate(von.getDate() + plus); von.setHours(0, 0, 0, 0);
  const bis = new Date(von); bis.setHours(23, 59, 59, 999);
  return { von, bis };
}

function morgenZufall_(liste) { return liste[Math.floor(Math.random() * liste.length)]; }

function morgenEsc_(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Baut Betreff, Text und HTML. Getrennt von apMorgenMail, damit man es testen kann.
function morgenInhalt_(jetzt, evs, evsMorgen, wetter, todos) {
  todos = todos || [];
  const WT = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const MON = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const datum = `${WT[jetzt.getDay()]}, ${jetzt.getDate()}. ${MON[jetzt.getMonth()]}`;
  const zeit = d => Utilities.formatDate(d, Session.getScriptTimeZone(), "HH:mm");

  const ganz = evs.filter(e => e.isAllDayEvent());
  const termine = evs.filter(e => !e.isAllDayEvent());
  const n = termine.length;

  const gruss = morgenZufall_([
    "Guten Morgen" + apKomma_() + "! ☀️", "Moin" + apLeer_() + "! 🌅", "Guten Morgen! ☕",
    "Hey" + apLeer_() + ", ein neuer Tag! ✨", "Guten Morgen, Sonnenschein! 🌞"
  ]);
  const einleitung = n === 0
    ? morgenZufall_(["Heute ist nichts eingetragen – genieß den freien Tag! 🌿",
                      "Dein Kalender ist heute leer. Zeit für dich! 😌",
                      "Heute keine Termine. Perfekt zum Durchatmen. 🍃"])
    : n === 1 ? "Heute steht ein Termin an:"
    : n <= 3 ? `Heute stehen ${n} Termine an:`
    : `Heute ist einiges los – ${n} Termine:`;
  const abschluss = morgenZufall_([
    "Du schaffst das! 💪", "Hab einen richtig guten Tag! 💛", "Ich pass auf, dass du nichts vergisst. 🦉",
    "Viel Erfolg heute! 🍀", "Mach das Beste draus! ✨", "Ich erinnere dich rechtzeitig. 🌙"
  ]);
  const ausblick = evsMorgen.length
    ? `Morgen geht’s um ${zeit(evsMorgen[0].getStartTime())} Uhr los mit „${evsMorgen[0].getTitle()}“.`
    : "Morgen ist noch nichts eingetragen.";

  const betreff = n === 0 ? `☀️ ${datum}: heute frei`
    : `☀️ ${datum}: ${n} ${n === 1 ? "Termin" : "Termine"}`;

  // Klartext (für Mail-Apps ohne HTML)
  const zeilen = [gruss, "", einleitung];
  termine.forEach(e => zeilen.push(`• ${zeit(e.getStartTime())} Uhr – ${e.getTitle()}`));
  if (ganz.length) zeilen.push("", "Ganztägig: " + ganz.map(e => e.getTitle()).join(", "));
  if (wetter) zeilen.splice(1, 0, `${wetter.text} in ${apOrtName_()}, ${wetter.min}–${wetter.max} °C. ${wetter.tipp}`);
  if (todos.length) zeilen.push("", "Noch offen:", ...todos.map(t => "☐ " + t));
  zeilen.push("", ausblick, "", abschluss, "", "Neuen Termin eintragen: https://dome10by.github.io/ap/");
  const text = zeilen.join("\n");

  // HTML: helle Karte, oben das AP-Banner (Bilder färbt Gmail im Dunkelmodus nicht um)
  const BANNER = "https://dome10by.github.io/ap/mail-banner.jpg";
  const zeileHtml = (e, i) => `<tr>
     <td style="padding:12px 0;${i ? "border-top:1px solid #eceff6;" : ""}width:78px;vertical-align:top">
       <span style="display:inline-block;background:#eef2ff;color:#2f5bd3;font-weight:700;font-size:14px;padding:5px 9px;border-radius:8px">${zeit(e.getStartTime())}</span></td>
     <td style="padding:12px 0;${i ? "border-top:1px solid #eceff6;" : ""}color:#0d1636;font-size:16px;line-height:1.4">${morgenEsc_(e.getTitle())}</td></tr>`;
  const html =
`<div style="background:#eef1f8;padding:24px 10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
 <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(13,22,54,.08)">
  <img src="${BANNER}" alt="AP – dein persönlicher Assistent" width="520" style="display:block;width:100%;height:auto;border:0">
  <div style="padding:26px 26px 30px">
   <div style="font-size:23px;font-weight:700;color:#0d1636">${morgenEsc_(gruss)}</div>
   <div style="font-size:14px;color:#7b86a8;margin-top:4px;letter-spacing:.3px">${morgenEsc_(datum)}</div>
   ${wetter ? apWetterHtml_(wetter) : ""}
   <div style="font-size:16px;color:#2b3555;margin-top:22px">${morgenEsc_(einleitung)}</div>
   ${n ? `<table role="presentation" style="width:100%;border-collapse:collapse;margin-top:8px">${termine.map(zeileHtml).join("")}</table>` : ""}
   ${ganz.length ? `<div style="margin-top:16px;background:#fff7e6;border:1px solid #f6dc9c;border-radius:12px;padding:10px 14px;font-size:15px;color:#7a5a12">📌 Ganztägig: <b>${ganz.map(e => morgenEsc_(e.getTitle())).join(", ")}</b></div>` : ""}
   ${todos.length ? apTodoHtml_(todos) : ""}
   <div style="margin-top:18px;background:#f5f7fc;border-radius:12px;padding:12px 14px;font-size:15px;color:#4a5577">🔭 ${morgenEsc_(ausblick)}</div>
   <div style="margin-top:20px;font-size:16px;color:#2b3555">${morgenEsc_(abschluss)}</div>
   <a href="https://dome10by.github.io/ap/" style="display:inline-block;margin-top:22px;background:#0d1636;color:#ffffff;text-decoration:none;padding:13px 22px;border-radius:12px;font-size:15px;font-weight:600">Termin eintragen <span style="color:#fac254">●</span></a>
  </div>
 </div>
 <div style="text-align:center;font-size:12px;color:#9aa3bf;margin-top:14px">AP · dein persönlicher Assistent</div>
</div>`;
  return { betreff, text, html };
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

function apWetterHtml_(w) {
  return `<div style="margin-top:18px;background:linear-gradient(135deg,#eaf1ff,#f6f8ff);border:1px solid #dbe4fb;border-radius:14px;padding:14px 16px">
     <table role="presentation" style="width:100%;border-collapse:collapse"><tr>
       <td style="width:52px;font-size:38px;line-height:1;vertical-align:middle">${w.icon}</td>
       <td style="vertical-align:middle">
         <div style="font-size:16px;font-weight:700;color:#0d1636">${morgenEsc_(w.text)} · ${w.min}–${w.max} °C</div>
         <div style="font-size:14px;color:#4a5577;margin-top:3px">${morgenEsc_(w.tipp)}${w.regen >= 20 ? ` <span style="color:#7b86a8">(Regen ${w.regen} %)</span>` : ""}</div>
       </td></tr></table>
     <div style="font-size:11px;color:#9aa3bf;margin-top:6px">${morgenEsc_(apOrtName_())}</div>
   </div>`;
}

// ── To-dos aus der AP-App ──────────────────────────────────────────────────────
function apOffeneTodos_() {
  try {
    return apListeLesen("todo").filter(e => !e.erledigt).map(e => e.text).slice(0, 10);
  } catch (e) {
    console.log("To-dos nicht verfügbar: " + e);
    return [];
  }
}

function apTodoHtml_(todos) {
  return `<div style="margin-top:18px;border:1px solid #e3e8f4;border-radius:14px;padding:12px 16px">
     <div style="font-size:13px;font-weight:700;color:#7b86a8;letter-spacing:.5px">✅ NOCH OFFEN</div>
     ${todos.map(t => `<div style="font-size:15px;color:#0d1636;padding:7px 0;border-top:1px solid #f0f2f8">☐&nbsp; ${morgenEsc_(t)}</div>`).join("")}
   </div>`;
}

// ── Wochenübersicht: jeden Sonntag um 18 Uhr ──────────────────────────────────
function apWocheEinrichten() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === "apWochenMail")
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("apWochenMail")
    .timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(18).nearMinute(0)
    .inTimezone(Session.getScriptTimeZone())
    .create();
}

function apWochenMail() { if (apMailDarf_('WOCHENMAIL', 120)) apMitTuer_(apWochenMailSenden_); }
function apWochenMailSenden_() {
  const kal = CalendarApp.getDefaultCalendar();
  const jetzt = new Date();
  // Die kommende Woche: nächster Montag bis Sonntag (sonntags = ab morgen)
  const bisMontag = ((8 - jetzt.getDay()) % 7) || 7;
  const tage = [];
  for (let i = 0; i < 7; i++) {
    const t = morgenTag_(jetzt, bisMontag + i);
    tage.push({ von: t.von, evs: kal.getEvents(t.von, t.bis) });
  }
  const wetter = apWetter_(16);   // reicht bis zum übernächsten Sonntag
  const wetterAm = d => wetter.find(w => w.datum === Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd")) || null;
  let rueck = null;   // Ziele.gs: was in den letzten 7 Tagen geschafft wurde (fehlt die Datei, kommt die Mail ohne)
  try { if (typeof apWochenRueckblick_ === "function") rueck = apWochenRueckblick_(jetzt); } catch (x) { console.warn("Rückblick: " + x); }
  apSende_(wochenInhalt_(tage, wetterAm, apOffeneTodos_(), rueck));
}

function wochenInhalt_(tage, wetterAm, todos, rueck) {
  const WT = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const MON = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const zeit = d => Utilities.formatDate(d, Session.getScriptTimeZone(), "HH:mm");
  const a = tage[0].von, z = tage[6].von;
  const spanne = a.getMonth() === z.getMonth()
    ? `${a.getDate()}.–${z.getDate()}. ${MON[z.getMonth()]}`
    : `${a.getDate()}. ${MON[a.getMonth()]} – ${z.getDate()}. ${MON[z.getMonth()]}`;
  const anzahl = tage.reduce((s, t) => s + t.evs.length, 0);
  const vollster = tage.reduce((b, t) => (t.evs.length > b.evs.length ? t : b), tage[0]);
  const freie = tage.filter(t => !t.evs.length).length;

  const betreff = `📅 Deine Woche: ${spanne} · ${anzahl} ${anzahl === 1 ? "Termin" : "Termine"}`;
  const einleitung = anzahl === 0
    ? "Die nächste Woche ist noch komplett frei. 🌿"
    : `${anzahl} ${anzahl === 1 ? "Termin" : "Termine"} stehen an` +
      (vollster.evs.length > 1 ? ` – am meisten los ist am ${WT[vollster.von.getDay()]}.` : ".") +
      (freie ? ` ${freie} ${freie === 1 ? "Tag ist" : "Tage sind"} frei.` : "");
  const gruss = morgenZufall_(["Schönen Sonntagabend" + apKomma_() + "! 🌙", "Hey" + apLeer_() + ", hier kommt deine Woche! ✨", "Guten Abend! Bereit für die neue Woche? 💪"]);

  const zeilen = [gruss, "", ...(rueck ? apRueckblickText_(rueck) : []), einleitung, ""];
  const html = [];
  tage.forEach(t => {
    const w = wetterAm(t.von);
    const kopf = `${WT[t.von.getDay()]}, ${t.von.getDate()}.${t.von.getMonth() + 1}.`;
    const ganz = t.evs.filter(e => e.isAllDayEvent()), mit = t.evs.filter(e => !e.isAllDayEvent());
    zeilen.push(kopf + (w ? `  ${w.icon} ${w.min}–${w.max} °C` : ""));
    ganz.forEach(e => zeilen.push("  📌 " + e.getTitle()));
    mit.forEach(e => zeilen.push(`  ${zeit(e.getStartTime())}  ${e.getTitle()}`));
    if (!t.evs.length) zeilen.push("  frei");
    zeilen.push("");

    const wochenende = t.von.getDay() === 0 || t.von.getDay() === 6;
    html.push(`<div style="margin-top:12px;border:1px solid #e3e8f4;border-radius:14px;overflow:hidden">
      <table role="presentation" style="width:100%;border-collapse:collapse;background:${wochenende ? "#f7f5ff" : "#f5f7fc"}"><tr>
        <td style="padding:9px 14px;font-size:14px;font-weight:700;color:#0d1636">${kopf}</td>
        <td style="padding:9px 14px;font-size:13px;color:#7b86a8;text-align:right">${w ? `${w.icon} ${w.min}–${w.max}°` : ""}</td></tr></table>
      <div style="padding:4px 14px 8px">
        ${ganz.map(e => `<div style="font-size:14px;color:#7a5a12;padding:6px 0">📌 ${morgenEsc_(e.getTitle())}</div>`).join("")}
        ${mit.map(e => `<div style="font-size:15px;color:#0d1636;padding:6px 0"><span style="display:inline-block;min-width:50px;color:#2f5bd3;font-weight:700">${zeit(e.getStartTime())}</span>${morgenEsc_(e.getTitle())}</div>`).join("")}
        ${t.evs.length ? "" : `<div style="font-size:14px;color:#9aa3bf;padding:6px 0">frei 🌿</div>`}
      </div></div>`);
  });
  if (todos.length) zeilen.push("Noch offen:", ...todos.map(t => "☐ " + t), "");
  zeilen.push("Neuen Termin eintragen: https://dome10by.github.io/ap/");

  const BANNER = "https://dome10by.github.io/ap/mail-banner.jpg";
  const htmlGanz =
`<div style="background:#eef1f8;padding:24px 10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
 <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(13,22,54,.08)">
  <img src="${BANNER}" alt="AP – dein persönlicher Assistent" width="520" style="display:block;width:100%;height:auto;border:0">
  <div style="padding:26px 26px 30px">
   <div style="font-size:23px;font-weight:700;color:#0d1636">${morgenEsc_(gruss)}</div>
   <div style="font-size:14px;color:#7b86a8;margin-top:4px;letter-spacing:.3px">Deine Woche · ${morgenEsc_(spanne)}</div>
   ${rueck ? apRueckblickHtml_(rueck) : ""}
   ${rueck ? `<div style="margin-top:24px;font-size:17px;font-weight:700;color:#0d1636">Nächste Woche</div>` : ""}
   <div style="font-size:16px;color:#2b3555;margin-top:${rueck ? 6 : 18}px">${morgenEsc_(einleitung)}</div>
   ${html.join("")}
   ${todos.length ? apTodoHtml_(todos) : ""}
   <a href="https://dome10by.github.io/ap/" style="display:inline-block;margin-top:22px;background:#0d1636;color:#ffffff;text-decoration:none;padding:13px 22px;border-radius:12px;font-size:15px;font-weight:600">Termin eintragen <span style="color:#fac254">●</span></a>
  </div>
 </div>
 <div style="text-align:center;font-size:12px;color:#9aa3bf;margin-top:14px">AP · dein persönlicher Assistent</div>
</div>`;
  return { betreff, text: zeilen.join("\n"), html: htmlGanz };
}
