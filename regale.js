// AP – Einkauf nach Regalen: erkennt an den Wörtern, wo etwas im Supermarkt liegt, und sortiert die Liste in dieser Reihenfolge.
// Rein auf dem Gerät, ändert nichts an den gespeicherten Einträgen. ap_regale = 'aus' schaltet zurück auf die Reihenfolge der Eingabe.
(function (wurzel) {
  'use strict';
  var REGALE = [
    ['Obst & Gemüse', '🥕', 'apfel:🍎 äpfel:🍎 birne:🍐 banane:🍌 orange:🍊 mandarine:🍊 clementine:🍊 zitrone:🍋 limette:🍋 traube:🍇 weintraube:🍇 erdbeere:🍓 himbeere:🍓 blaubeere:🫐 heidelbeere:🫐 beere:🫐 kirsche:🍒 pfirsich:🍑 nektarine:🍑 pflaume:🍑 aprikose:🍑 melone:🍉 ananas:🍍 mango:🥭 kiwi:🥝 avocado:🥑 tomate:🍅 gurke:🥒 paprika:🫑 möhre:🥕 karotte:🥕 kartoffel:🥔 zwiebel:🧅 knoblauch:🧄 lauch:🥬 porree:🥬 salat:🥬 rucola:🥬 spinat:🥬 kohl:🥬 brokkoli:🥦 blumenkohl:🥦 zucchini:🥒 aubergine:🍆 kürbis:🎃 mais:🌽 champignon:🍄 pilz:🍄 spargel:🥬 sellerie:🥬 radieschen:🥬 ingwer:🫚 petersilie:🌿 basilikum:🌿 schnittlauch:🌿 kräuter:🌿 obst:🍎 gemüse:🥕'],
    ['Brot & Backwaren', '🥖', 'brot:🍞 brötchen:🥖 semmel:🥖 toast:🍞 baguette:🥖 brezel:🥨 laugenstange:🥨 croissant:🥐 kuchen:🍰 berliner:🍩 wrap:🌯 tortilla:🌯'],
    ['Fleisch & Fisch', '🥩', 'fleisch:🥩 hack:🥩 hackfleisch:🥩 steak:🥩 schnitzel:🥩 hähnchen:🍗 hühnchen:🍗 pute:🍗 brust:🍗 filet:🥩 keule:🍗 wurst:🌭 würstchen:🌭 salami:🥓 schinken:🥓 speck:🥓 bacon:🥓 aufschnitt:🥓 fisch:🐟 lachs:🐟 thunfisch:🐟 garnele:🦐'],
    ['Kühlregal', '🧀', 'milch:🥛 butter:🧈 margarine:🧈 käse:🧀 mozzarella:🧀 feta:🧀 parmesan:🧀 gouda:🧀 frischkäse:🧀 joghurt:🥛 jogurt:🥛 quark:🥛 skyr:🥛 sahne:🥛 schmand:🥛 crème:🥛 ei:🥚 eier:🥚 pudding:🍮 tofu:🧊 hefe:🧊 hummus:🧆'],
    ['Vorrat', '🥫', 'nudel:🍝 spaghetti:🍝 pasta:🍝 reis:🍚 mehl:🌾 zucker:🧂 salz:🧂 pfeffer:🧂 gewürz:🧂 öl:🫒 olivenöl:🫒 essig:🫒 linse:🥫 bohne:🥫 kichererbse:🥫 dose:🥫 tomatenmark:🥫 ketchup:🥫 mayo:🥫 mayonnaise:🥫 senf:🥫 soße:🥫 sauce:🥫 pesto:🥫 brühe:🥫 suppe:🥣 müsli:🥣 haferflocken:🥣 cornflakes:🥣 honig:🍯 marmelade:🍓 nutella:🍫 aufstrich:🍯 backpulver:🌾 vanillezucker:🌾 kaffee:☕ espresso:☕ tee:🍵 kakao:☕'],
    ['Süßes & Snacks', '🍫', 'schokolade:🍫 schoko:🍫 schokoriegel:🍫 gummibärchen:🍬 bonbon:🍬 süßigkeit:🍬 keks:🍪 chips:🥔 popcorn:🍿 nuss:🥜 nüsse:🥜 erdnuss:🥜 mandel:🥜 cracker:🍪 riegel:🍫 kaugummi:🍬 snack:🍿'],
    ['Tiefkühl', '🧊', 'eis:🍦 pizza:🍕 pommes:🍟 tiefkühl:🧊 tk:🧊 fischstäbchen:🐟 eiswürfel:🧊'],
    ['Getränke', '🥤', 'wasser:💧 mineralwasser:💧 sprudel:💧 saft:🧃 schorle:🧃 cola:🥤 fanta:🥤 sprite:🥤 limo:🥤 limonade:🥤 eistee:🥤 energy:⚡ bier:🍺 wein:🍷 sekt:🍾 hafermilch:🥛 getränk:🥤'],
    ['Drogerie & Haushalt', '🧴', 'klopapier:🧻 toilettenpapier:🧻 küchenrolle:🧻 küchenpapier:🧻 taschentuch:🧻 taschentücher:🧻 papier:🧻 zahnpasta:🪥 zahnbürste:🪥 shampoo:🧴 duschgel:🧴 seife:🧼 creme:🧴 deo:🧴 rasierer:🪒 waschmittel:🧺 weichspüler:🧺 spülmittel:🧽 schwamm:🧽 schwämme:🧽 tabs:🧽 reiniger:🧽 müllbeutel:🗑️ müllsack:🗑️ alufolie:📦 folie:📦 backpapier:📦 batterie:🔋 kerze:🕯️ windel:👶 pflaster:🩹 tampon:🧴 binde:🧴 watte:🧴'],
    ['Tier', '🐾', 'katzenfutter:🐱 hundefutter:🐶 futter:🐾 leckerli:🐾 katzenstreu:🐱 streu:🐾']
  ], WORT = {}, REST = REGALE.length;
  REGALE.forEach(function (r, i) { r[2].split(' ').forEach(function (p) { var t = p.split(':'); WORT[t[0]] = { r: i, z: t[1] || r[1] }; }); });
  // Bei zusammengesetzten Wörtern zählt das Ende: Apfelsaft ist Saft, Kartoffelchips sind Chips.
  function wort(w) {
    for (var i = 0; i < w.length - 1; i++) {
      var s = w.slice(i);
      if (i && s.length < 4 && !/^(öl|eis|tee)$/.test(s)) break;   // „Blumenei“ und Ähnliches nicht raten
      if (i && /^(tee|eis|reis)$/.test(s) && !/(kräuter|früchte|pfefferminz|kamillen|grün|schwarz|vanille|schoko|erdbeer|wasser|milch|basmati|jasmin|vollkorn|risotto|sushi)$/.test(w.slice(0, i))) continue;
      var t = WORT[s] || WORT[s.replace(/(en|n|s|e|er)$/, '')] || WORT[s.replace(/n?en$/, 'e')];
      if (t) return t;
    }
    return null;
  }
  var gemerkt = {};
  function regal(text) {
    if (gemerkt[text]) return gemerkt[text];
    var w = String(text).toLowerCase().replace(/[^a-zäöüßèéê]+/g, ' ').trim().split(' '), t = null;
    for (var i = 0; i < w.length && !t; i++) t = wort(w[i]);   // „Butter für den Kuchen“: das erste Wort zählt
    return gemerkt[text] = t ? { nr: t.r, name: REGALE[t.r][0], zeichen: t.z } : { nr: REST, name: 'Sonstiges', zeichen: '🛒' };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { regal: regal }; return; }
  function an() { try { return localStorage.getItem('ap_regale') !== 'aus'; } catch (e) { return true; } }
  wurzel.apRegale = {
    regal: regal, an: an,
    // Überschriften lohnen sich erst, wenn wirklich etwas zu ordnen ist
    ueberschriften: function (l) { var g = {}, n = 0; l.forEach(function (x) { if (!x.erledigt) { g[regal(x.text).nr] = 1; n++; } }); return an() && n >= 5 && Object.keys(g).length > 1; }
  };
  if (ZEILEN.einkauf) { delete ZEILEN.einkauf; zeichneListe('einkauf'); }   // index.html hat schon gezeichnet, bevor es Symbole gab
  var kopf = document.querySelector('#v-einkauf .listenkopf .rechtsknoepfe') || document.querySelector('#v-einkauf .listenkopf');
  if (kopf) {
    var b = document.createElement('button'); b.type = 'button'; b.id = 'regalKnopf'; b.setAttribute('aria-label', 'Nach Regal'); b.title = 'Nach Regal sortieren'; b.appendChild(ico('regal'));
    b.setAttribute('aria-pressed', String(an()));
    b.onclick = function () { try { localStorage.setItem('ap_regale', an() ? 'aus' : 'an'); } catch (e) {} b.setAttribute('aria-pressed', String(an())); haptik(); zeichneListe('einkauf'); };
    kopf.insertBefore(b, kopf.firstChild);
  }
})(typeof window !== 'undefined' ? window : this);
