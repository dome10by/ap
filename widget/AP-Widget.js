// AP-Widget für den Home-Bildschirm (App „Scriptable“, kostenlos im App Store).
// Zeigt deine nächsten Termine, Einkauf und To-dos – in den Farben, die du in AP gewählt hast.
// Wechselst du in AP das Design, zieht das Widget beim nächsten Aktualisieren nach (iOS: etwa alle 15 Minuten).
// Einrichten: in AP auf 🎨 → „Home-Widget“ → „Skript kopieren“, in Scriptable ＋ → einfügen → „AP“ nennen.
// Optional als Widget-Parameter: „hell“ oder „dunkel“ erzwingt das Aussehen.

const AP_ADRESSE = '__AP_ADRESSE__';   // deine AP-Web-App (script.google.com/…/exec)
const AP_CODE = '__AP_CODE__';         // dein Geheimcode – bleibt nur auf deinem iPhone
const AP_APP = '__AP_APP__';           // Tippen aufs Widget öffnet AP

// Farben der Themen – genau wie in AP (index.html). [kopf, kopfglanz, bg, karte, text, leise, akzent]
const FARBEN = {"mitternacht":{"d":["#0d1636","#23398f","#0d1636","#172452","#eef2ff","#9aa8d8","#3b6cf0"],"h":["#0d1636","#23398f","#f2f4fa","#ffffff","#0d1636","#66729a","#3b6cf0"]},"sonne":{"d":["#2a0f24","#a8366a","#1f0f1c","#2e1629","#fff1ec","#d4a5b2","#ff7a4d"],"h":["#2a0f24","#a8366a","#fdf3ef","#ffffff","#2a0f24","#8c6272","#c9461c"]},"lila":{"d":["#170d30","#5a2fb0","#160e2c","#221743","#f2eeff","#ae9fdb","#9b6bff"],"h":["#170d30","#5a2fb0","#f5f2fc","#ffffff","#170d30","#74679a","#7a45f0"]},"oled":{"d":["#000000","#1c1c22","#000000","#0f0f12","#f4f4f6","#8e8e96","#0a84ff"],"h":["#111114","#1c1c22","#f4f4f6","#ffffff","#111114","#6c6c76","#0068d9"]},"ozean":{"d":["#061c24","#0f6475","#071b22","#0e2c36","#e8fbff","#93c2cc","#22c3d6"],"h":["#061c24","#0f6475","#eef8fa","#ffffff","#061c24","#557d88","#0b7889"]},"rose":{"d":["#2a1020","#9c3a6e","#241019","#341827","#fff0f6","#d9a4bd","#ff6fae"],"h":["#2a1020","#9c3a6e","#fdf2f6","#ffffff","#2a1020","#8e6077","#d63d84"]},"kaffee":{"d":["#1e140d","#6e4a2c","#1c140e","#2a1f17","#fbf3ea","#c4ad96","#e0a05a"],"h":["#1e140d","#6e4a2c","#faf5ef","#ffffff","#1e140d","#806a56","#a8652a"]},"graphit":{"d":["#16181c","#3a3f48","#17191d","#22252b","#f1f3f6","#a1a7b1","#8fa3bf"],"h":["#16181c","#3a3f48","#f3f4f6","#ffffff","#16181c","#686e78","#4f6380"]},"aurora":{"d":["#061a1c","#137a63","#07191b","#0d282a","#ecfffa","#97c9bd","#2fe0a8"],"h":["#061a1c","#137a63","#eefaf7","#ffffff","#061a1c","#54807a","#0c7a5c"]},"rubin":{"d":["#23070b","#8e1f2f","#1c080b","#2c0f14","#fff0f1","#d6a0a6","#ff4d5e"],"h":["#23070b","#8e1f2f","#fdf1f2","#ffffff","#23070b","#8c5b61","#c01f33"]},"gold":{"d":["#17130a","#7a5f16","#15120a","#221d10","#fbf6e8","#c4b58c","#e8bd4a"],"h":["#17130a","#7a5f16","#faf7ee","#ffffff","#17130a","#7a6c46","#86660c"]}};

const fm = FileManager.local();
const SPEICHER = fm.joinPath(fm.documentsDirectory(), 'ap-widget.json');

async function laden() {
  try {
    const r = new Request(AP_ADRESSE);
    r.method = 'POST';
    r.headers = { 'Content-Type': 'text/plain;charset=utf-8' };
    r.body = JSON.stringify({ aktion: 'widget', k: AP_CODE });
    r.timeoutInterval = 20;
    const d = await r.loadJSON();
    if (d && d.typ === 'widget') { fm.writeString(SPEICHER, JSON.stringify(d)); return { d, alt: false }; }
    if (d && d.text) return { fehler: d.text === 'Kein Zugriff.' ? 'Code stimmt nicht mehr – Widget in AP neu einrichten.' : 'Dein AP-Google-Teil braucht das Update für das Widget.' };
  } catch (e) {}
  if (fm.fileExists(SPEICHER)) { try { return { d: JSON.parse(fm.readString(SPEICHER)), alt: true }; } catch (e) {} }
  return { fehler: 'Gerade offline – ich versuche es gleich nochmal.' };
}

function farbe(hex) { return new Color(hex); }
function palette(design, zwang) {
  const p = FARBEN[design && design.thema] || FARBEN.mitternacht;
  const modus = zwang || (design && design.modus) || 'auto';
  const eigen = design && /^#[0-9a-f]{6}$/i.test(design.akzent || '') ? design.akzent : '';
  const teil = (i) => {
    const d = farbe(eigen && i === 6 ? eigen : p.d[i]), h = farbe(eigen && i === 6 ? eigen : p.h[i]);
    return modus === 'hell' ? h : modus === 'dunkel' ? d : Color.dynamic(h, d);
  };
  const gradient = new LinearGradient();
  // Dunkel: wie der Kopf in AP (Glanz oben links → Kopf). Hell: Karte → Hintergrund.
  const g1 = modus === 'hell' ? farbe(p.h[3]) : modus === 'dunkel' ? farbe(p.d[1]) : Color.dynamic(farbe(p.h[3]), farbe(p.d[1]));
  const g2 = modus === 'hell' ? farbe(p.h[2]) : modus === 'dunkel' ? farbe(p.d[0]) : Color.dynamic(farbe(p.h[2]), farbe(p.d[0]));
  gradient.colors = [g1, g2];
  gradient.locations = [0, 0.75];
  gradient.startPoint = new Point(0, 0);
  gradient.endPoint = new Point(1, 1);
  return { gradient, karte: teil(3), text: teil(4), leise: teil(5), akzent: teil(6) };
}

const df = new DateFormatter(); df.locale = 'de_DE';
function uhr(d) { df.dateFormat = 'HH:mm'; return df.string(d); }
function tagName(d) {
  const h = new Date(); h.setHours(0, 0, 0, 0);
  const t = new Date(d); t.setHours(0, 0, 0, 0);
  const n = Math.round((t - h) / 86400000);
  if (n <= 0) return 'Heute'; if (n === 1) return 'Morgen';
  df.dateFormat = 'EEEE'; return df.string(d);
}
function wann(t) {
  const s = new Date(t.start), jetzt = new Date();
  if (t.ganz) return tagName(s) === 'Heute' ? 'Ganztägig' : tagName(s);
  if (s <= jetzt) return 'Jetzt';
  return (tagName(s) === 'Heute' ? '' : tagName(s).slice(0, 2) + ' ') + uhr(s);
}

function text(stack, t, font, color, zeilen) {
  const x = stack.addText(t); x.font = font; x.textColor = color; x.lineLimit = zeilen || 1; x.minimumScaleFactor = 0.75; return x;
}
function kopf(w, f, groesse, d) {
  const z = w.addStack(); z.layoutHorizontally(); z.centerAlignContent();
  const b = z.addStack(); b.backgroundColor = f.akzent; b.cornerRadius = 6; b.setPadding(2, 6, 2, 6);
  text(b, 'AP', Font.heavyRoundedSystemFont(11), Color.white());
  z.addSpacer(6);
  df.dateFormat = groesse === 'small' ? 'EE d.M.' : groesse === 'medium' ? 'EE, d. MMMM' : 'EEEE, d. MMMM';
  text(z, df.string(new Date()), Font.semiboldRoundedSystemFont(12), f.leise);
  z.addSpacer();
  if (groesse !== 'small' && d) chips(z, f, d);   // Einkauf + To-dos rechts oben, damit 3 Termine Platz haben
}
function zeile(w, f, t, gross) {
  const z = w.addStack(); z.layoutHorizontally(); z.centerAlignContent();
  const strich = z.addStack(); strich.size = new Size(3, gross ? 30 : 22); strich.backgroundColor = f.akzent; strich.cornerRadius = 2;
  z.addSpacer(7);
  const sp = z.addStack(); sp.layoutVertically();
  text(sp, t.titel || 'Termin', Font.semiboldRoundedSystemFont(gross ? 15 : 13), f.text);
  text(sp, wann(t), Font.mediumRoundedSystemFont(11), f.akzent);
  z.addSpacer();
}
function chips(z, f, d) {
  const chip = (sym, n) => {
    const c = z.addStack(); c.backgroundColor = f.karte; c.cornerRadius = 9; c.setPadding(3, 7, 3, 8); c.centerAlignContent();
    const i = c.addImage(SFSymbol.named(sym).image); i.imageSize = new Size(11, 11); i.tintColor = f.akzent;
    c.addSpacer(4); text(c, String(n), Font.semiboldRoundedSystemFont(11), f.text);
  };
  chip('cart', d.einkauf ? d.einkauf.anzahl : 0);
  z.addSpacer(5);
  chip('checkmark.circle', d.todo ? d.todo.anzahl : 0);
}

async function bauen() {
  const fam = config.widgetFamily || 'medium';
  const zwang = /^(hell|dunkel)$/i.test(args.widgetParameter || '') ? args.widgetParameter.toLowerCase() : '';
  const r = await laden();
  const d = r.d || {};
  const f = palette(d.design, zwang);
  const w = new ListWidget();
  w.url = AP_APP;
  w.refreshAfterDate = new Date(Date.now() + 15 * 60000);
  const termine = (d.termine || []).filter((t) => new Date(t.ende) > new Date());

  // Sperrbildschirm: schlicht, iOS färbt selbst
  if (fam === 'accessoryRectangular' || fam === 'accessoryInline' || fam === 'accessoryCircular') {
    const t = termine[0];
    if (fam === 'accessoryCircular') { w.addSpacer(); const x = w.addText(String(termine.length)); x.font = Font.boldRoundedSystemFont(22); x.centerAlignText(); w.addSpacer(); return w; }
    const x = w.addText(t ? wann(t) + ' · ' + t.titel : 'Heute frei ✨'); x.font = Font.semiboldRoundedSystemFont(13); x.lineLimit = 2;
    if (fam === 'accessoryRectangular' && termine.length > 1) { const y = w.addText('+' + (termine.length - 1) + ' weitere'); y.font = Font.systemFont(11); }
    return w;
  }

  w.backgroundGradient = f.gradient;
  w.setPadding(14, 14, 12, 14);
  kopf(w, f, fam, r.d);
  w.addSpacer(fam === 'small' ? 8 : 10);

  if (r.fehler && !r.d) {
    text(w, r.fehler, Font.mediumRoundedSystemFont(12), f.text, 4);
    w.addSpacer();
    return w;
  }
  const max = fam === 'small' ? 2 : fam === 'large' || fam === 'extraLarge' ? 6 : 3;
  if (!termine.length) {
    text(w, 'Nichts mehr geplant ✨', Font.boldRoundedSystemFont(fam === 'small' ? 15 : 17), f.text, 2);
    text(w, 'Genieß den freien Tag.', Font.mediumRoundedSystemFont(12), f.leise);
  } else {
    termine.slice(0, max).forEach((t, i) => { if (i) w.addSpacer(fam === 'small' ? 6 : 7); zeile(w, f, t, fam === 'small' && i === 0); });
    if (termine.length > max && fam !== 'small') { w.addSpacer(4); text(w, '+' + (termine.length - max) + ' weitere', Font.mediumRoundedSystemFont(11), f.leise); }
  }
  if (fam === 'large' || fam === 'extraLarge') {
    w.addSpacer(12);
    const e = (d.einkauf && d.einkauf.erste) || [];
    if (e.length) { text(w, 'Einkauf', Font.boldRoundedSystemFont(12), f.leise); e.forEach((x) => text(w, '• ' + x, Font.mediumRoundedSystemFont(13), f.text)); }
  }
  w.addSpacer();
  if (r.alt) { w.addSpacer(2); text(w, 'offline · letzter Stand', Font.mediumRoundedSystemFont(9), f.leise); }
  return w;
}

const widget = await bauen();
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
