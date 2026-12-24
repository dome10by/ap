// AP – Einkauf nach Regalen: erkennt an den Wörtern, wo etwas im Supermarkt liegt, und sortiert die Liste in dieser Reihenfolge.
// Rein auf dem Gerät, ändert nichts an den gespeicherten Einträgen. ap_regale = 'aus' schaltet zurück auf die Reihenfolge der Eingabe.
(function (wurzel) {
  'use strict';
  // Je Regal: Bild (symbole.js): Wörter dazu. „red_bull“ steht für zwei Wörter hintereinander
  var REGALE = [
    ['Obst & Gemüse', 'apfel:apfel äpfel obst granatapfel|birne:birne quitte|banane:banane|orange:orange mandarine clementine apfelsine grapefruit pampelmuse|zitrone:zitrone limette|traube:traube weintraube|erdbeere:erdbeere himbeere|beere:beere blaubeere heidelbeere brombeere johannisbeere|kirsche:kirsche|pfirsich:pfirsich nektarine aprikose|pflaume:pflaume zwetschge feige dattel|melone:melone|ananas:ananas|mango:mango papaya|kiwi:kiwi|avocado:avocado|tomate:tomate|gurke:gurke zucchini|paprika:paprika|chili:chili peperoni jalapeno|karotte:möhre karotte gemüse suppengrün|kartoffel:kartoffel|zwiebel:zwiebel schalotte|knoblauch:knoblauch|salat:salat kohl wirsing kohlrabi fenchel rucola spinat mangold lauch porree chicorée radicchio pak_choi|brokkoli:brokkoli blumenkohl|aubergine:aubergine|kuerbis:kürbis|mais:mais maiskolben|erbse:erbse zuckerschote|ruebe:radieschen rettich rübe rote_bete bete sellerie pastinake|spargel:spargel|pilz:pilz champignon pfifferling|ingwer:ingwer kurkuma|kraeuter:kräuter petersilie basilikum schnittlauch minze koriander dill rosmarin thymian salbei kresse'],
    ['Brot & Backwaren', 'brot:brot toast knäcke|baguette:baguette ciabatta|broetchen:brötchen semmel schrippe weckle pita bagel|brezel:brezel breze laugenstange|croissant:croissant hörnchen|kuchen:kuchen torte gebäck|berliner:berliner krapfen donut muffin|wrap:wrap tortilla'],
    ['Fleisch & Fisch', 'fleisch:fleisch hack hackfleisch steak schnitzel kotelett gulasch filet roulade braten schwein|haehnchen:hähnchen hühnchen huhn pute brust keule|wurst:wurst würste würstchen wiener cevapcici|aufschnitt:salami schinken speck bacon aufschnitt|fisch:fisch lachs thunfisch forelle hering makrele kabeljau|garnele:garnele shrimp krabbe scampi'],
    ['Kühlregal', 'milch:milch|butter:butter margarine|kaese:käse mozzarella feta parmesan gouda emmentaler camembert halloumi ricotta mascarpone cheddar|becher:joghurt jogurt quark skyr sahne schmand crème creme_fraiche kefir|ei:ei eier|pudding:pudding|wuerfel:tofu hefe|schale:hummus aioli tzatziki guacamole kartoffelsalat nudelsalat krautsalat|nudel:gnocchi maultasche tortellini ravioli spätzle'],
    ['Vorrat', 'nudel:nudel spaghetti pasta penne fusilli lasagne makkaroni tagliatelle|reis:reis couscous bulgur quinoa hirse|mehl:mehl backpulver vanillezucker stärke grieß natron|streuer:zucker salz pfeffer gewürz curry zimt vanille oregano paprikapulver muskat kümmel|oel:öl olivenöl essig balsamico|dose:dose linse kichererbse kidneybohne tomatenmark dosentomate passierte kokosmilch konserve|erbse:bohne|sosse:ketchup mayo mayonnaise senf soße sauce pesto dressing|schuessel:brühe suppe müsli haferflocke cornflakes porridge|honig:honig sirup erdnussbutter|marmelade:marmelade konfitüre gelee apfelmus|schokolade:nutella kakao schokocreme|schale:aufstrich|kaffee:kaffee espresso cappuccino kaffeepad kaffeebohne kaffeekapsel kaffeefilter|tee:tee|kartoffel:kartoffelpüree'],
    ['Süßes & Snacks', 'schokolade:schokolade schoko schokoriegel riegel praline|bonbon:gummibärchen bonbon süßigkeit kaugummi lakritz|keks:keks cracker waffel zwieback plätzchen lebkuchen|chips:chips flips nachos|popcorn:popcorn snack|nuss:nuss nüsse mandel cashew pistazie studentenfutter rosine|brezel:salzstange'],
    ['Tiefkühl', 'eis:eis eiscreme|pizza:pizza|pommes:pommes krokette|fisch:fischstäbchen|flocke:tiefkühl tk eiswürfel'],
    ['Getränke', 'wasser:wasser mineralwasser sprudel pfand leergut|saft:saft schorle smoothie|limo:cola fanta sprite limo limonade eistee spezi getränk drink|energy:energy energydrink red_bull|bier:bier radler|wein:wein|sekt:sekt prosecco aperol likör gin wodka rum whisky|milch:hafermilch haferdrink sojamilch mandelmilch'],
    ['Drogerie & Haushalt', 'rolle:klopapier toilettenpapier küchenrolle küchenpapier taschentuch taschentücher serviette feuchttuch feuchttücher tampon binde watte wattepad wattestäbchen|zahn:zahnpasta zahnbürste zahnseide zahncreme|shampoo:shampoo duschgel creme deo spülung haargel spray haarspray lotion parfüm make_up|seife:seife|rasierer:rasierer rasierklinge rasierschaum|waesche:waschmittel weichspüler waschpulver|spuelmittel:spülmittel reiniger putzmittel entkalker tabs|schwamm:schwamm schwämme lappen|muell:müllbeutel müllsack müllsäcke mülltüte|folie:alufolie folie backpapier gefrierbeutel|batterie:batterie|kerze:kerze teelicht feuerzeug streichholz streichhölzer kohle grillkohle anzünder|licht:glühbirne lampe|baby:windel|pflaster:pflaster tablette medikament salbe|blume:blume blumenerde|geschenk:geschenkpapier'],
    ['Tier', 'katze:katzenfutter katzenstreu|hund:hundefutter|pfote:futter leckerli streu'],
    ['Sonstiges', 'geschenk:geschenk']   // Bild ja, Regal nein
  ], WORT = {}, REST = REGALE.length - 1;
  REGALE.forEach(function (r, i) { r[1].split('|').forEach(function (g) { var t = g.split(':'); t[1].split(' ').forEach(function (w) { WORT[w.replace('_', ' ')] = { r: i, b: t[0] }; }); }); });
  var KURZ = /^(öl|eis|tee|reis|eier)$/, DAVOR = /(kräuter|früchte|pfefferminz|kamillen|grün|schwarz|vanille|schoko|erdbeer|wasser|milch|basmati|jasmin|vollkorn|risotto|sushi|bio|freiland|hühner|wachtel|oster|überraschungs)$/;
  // Einzahl suchen: Bananen → Banane, Kartoffeln → Kartoffel, Tomaten → Tomate
  function eintrag(s) { return WORT[s] || WORT[s.replace(/n$/, '')] || WORT[s.replace(/(en|s|e|er)$/, '')]; }
  // Bei zusammengesetzten Wörtern zählt das Ende: Apfelsaft ist Saft, Kartoffelchips sind Chips.
  function wort(w) {
    for (var i = 0; i < w.length - 1; i++) {
      var s = w.slice(i);
      if (i && KURZ.test(s) && s !== 'öl' && !DAVOR.test(w.slice(0, i))) continue;   // Preis, Feier und Ähnliches nicht raten
      if (i && s.length < 4 && !KURZ.test(s)) continue;
      var t = eintrag(s); if (t) return t;
    }
    return null;
  }
  // Ist das eine Einkaufsliste? Der Name verrät es, sonst entscheidet, ob mindestens 6 von 10 Einträgen Produkte sind
  var KLINGT = /einkauf|einkaufen|supermarkt|wochenmarkt|drogerie|rezept|kochen|backen|grill|picknick|rewe|edeka|aldi|lidl|penny|netto|kaufland|rossmann/i;
  function produkte(titel, l) { return KLINGT.test(titel || '') || l.length > 2 && l.filter(function (x) { return regal(x.text).bild; }).length >= l.length * .6; }
  var gemerkt = {};
  function regal(text) {
    if (gemerkt[text]) return gemerkt[text];
    var w = String(text).toLowerCase().replace(/[^a-zäöüßèéê]+/g, ' ').trim().split(' '), t = null;
    for (var i = 0; i < w.length && !t; i++) t = WORT[w[i] + ' ' + w[i + 1]] || wort(w[i]);   // „Butter für den Kuchen“: das erste Wort zählt
    return gemerkt[text] = t ? { nr: t.r, name: REGALE[t.r][0], bild: t.b } : { nr: REST, name: 'Sonstiges', bild: null };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { regal: regal, bilder: function () { return Object.keys(WORT).map(function (w) { return WORT[w].b; }); } }; return; }
  function an() { try { return localStorage.getItem('ap_regale') !== 'aus'; } catch (e) { return true; } }
  wurzel.apRegale = {
    produkte: produkte,
    regal: regal, an: an,
    // Überschriften lohnen sich erst, wenn wirklich etwas zu ordnen ist
    ueberschriften: function (l) { var g = {}, n = 0; l.forEach(function (x) { if (!x.erledigt) { g[regal(x.text).nr] = 1; n++; } }); return an() && n >= 5 && Object.keys(g).length > 1; }
  };
  // Beim Tippen zeigt AP rechts im Feld, was es erkannt hat: je Sache ein Bild, höchstens vier
  var form = document.querySelector('form[data-liste="einkauf"]'), feld = form && form.querySelector('input'), reihe = document.createElement('span'), stand = [];
  wurzel.apRegale.proben = function () { return stand.map(function (p) { return { nr: p.nr, r: p.e.getBoundingClientRect() }; }); };
  if (feld && wurzel.apSymbole) {
    reihe.className = 'proben'; reihe.setAttribute('aria-hidden', 'true'); form.insertBefore(reihe, feld.nextSibling);
    feld.addEventListener('input', function () {
      var teile = feld.value.trim().length > 1 ? listenTeile(feld.value) : [], ab = Math.max(0, teile.length - 4), neu = [];
      teile.slice(ab).forEach(function (t, i) {
        var art = apSymbole.name(t) || '=' + apSymbole.buchstabe(t), alt = stand.filter(function (p) { return p.nr === ab + i && p.art === art; })[0];
        if (alt) { neu.push(alt); return; }
        var e = document.createElement('i'); e.className = 'fassung klein'; e.appendChild(apSymbole.bild(t)); neu.push({ nr: ab + i, art: art, e: e });
        apBew.spiel(e, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.12)', offset: .6 }, { opacity: 1, transform: 'none' }], 260);
      });
      stand = neu; reihe.replaceChildren.apply(reihe, neu.map(function (p) { return p.e; }));
    });
  }
  if (ZEILEN.einkauf) zeichneListe('einkauf');   // index.html hat schon gezeichnet, bevor es Symbole gab
  var kopf = document.querySelector('#v-einkauf .listenkopf .rechtsknoepfe') || document.querySelector('#v-einkauf .listenkopf');
  if (kopf) {
    var b = document.createElement('button'); b.type = 'button'; b.id = 'regalKnopf'; b.setAttribute('aria-label', 'Nach Regal'); b.title = 'Nach Regal sortieren'; b.appendChild(ico('regal'));
    b.setAttribute('aria-pressed', String(an()));
    b.onclick = function () { try { localStorage.setItem('ap_regale', an() ? 'aus' : 'an'); } catch (e) {} b.setAttribute('aria-pressed', String(an())); haptik(); zeichneListe('einkauf'); };
    kopf.insertBefore(b, kopf.firstChild);
  }
})(typeof window !== 'undefined' ? window : this);
