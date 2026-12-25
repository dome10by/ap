// AP – Einkauf nach Regalen: erkennt an den Wörtern, wo etwas im Supermarkt liegt, und sortiert die Liste in dieser Reihenfolge.
// Rein auf dem Gerät, ändert nichts an den gespeicherten Einträgen. ap_regale = 'aus' schaltet zurück auf die Reihenfolge der Eingabe.
(function (wurzel) {
  'use strict';
  // Je Regal: Bild (symbole.js): Wörter dazu. „red_bull“ steht für zwei Wörter hintereinander
  var REGALE = [
    ['Obst & Gemüse', 'apfel:apfel äpfel obst granatapfel|birne:birne quitte|banane:banane|orange:orange mandarine clementine apfelsine grapefruit pampelmuse satsuma|zitrone:zitrone limette|traube:traube weintraube|erdbeere:erdbeere himbeere|beere:beere blaubeere heidelbeere brombeere johannisbeere stachelbeere cranberry physalis|kirsche:kirsche|pfirsich:pfirsich nektarine aprikose|pflaume:pflaume zwetschge zwetsche mirabelle feige dattel|melone:melone|ananas:ananas|mango:mango papaya litschi maracuja kaki|kiwi:kiwi|avocado:avocado|tomate:tomate|gurke:gurke zucchini|paprika:paprika|chili:chili peperoni jalapeno|karotte:möhre karotte gemüse suppengrün|kartoffel:kartoffel|zwiebel:zwiebel schalotte|knoblauch:knoblauch|salat:salat kohl wirsing kohlrabi fenchel rucola spinat mangold lauch porree chicorée radicchio pak_choi sauerkraut rotkraut blaukraut sprosse endivie|brokkoli:brokkoli blumenkohl|aubergine:aubergine|kuerbis:kürbis|mais:mais maiskolben|erbse:erbse zuckerschote|ruebe:radieschen rettich rübe rote_bete bete sellerie pastinake|spargel:spargel|pilz:pilz champignon pfifferling|ingwer:ingwer kurkuma|kraeuter:kräuter petersilie basilikum schnittlauch minze koriander dill rosmarin thymian salbei kresse'],
    ['Brot & Backwaren', 'brot:brot toast knäcke stulle|baguette:baguette ciabatta|broetchen:brötchen semmel schrippe weckle pita bagel|brezel:brezel breze laugenstange|croissant:croissant hörnchen|kuchen:kuchen torte gebäck stollen strudel hefezopf blätterteig pizzateig|berliner:berliner krapfen donut muffin|wrap:wrap tortilla'],
    ['Fleisch & Fisch', 'fleisch:fleisch hack hackfleisch gehacktes mett steak schnitzel kotelett gulasch geschnetzeltes filet roulade braten schwein kassler rippchen spareribs frikadelle bulette burger gyros döner|haehnchen:hähnchen hühnchen huhn pute brust keule ente gans nugget|wurst:wurst würste würstchen wiener cevapcici leberkäse leberkäs leberkas krakauer nürnberger|aufschnitt:salami schinken speck bacon aufschnitt|fisch:fisch lachs thunfisch forelle hering matjes makrele kabeljau dorsch zander sardine sushi|garnele:garnele shrimp krabbe scampi muschel'],
    ['Kühlregal', 'milch:milch|butter:butter margarine rama|kaese:käse raclette brie pecorino philadelphia mozzarella feta parmesan gouda emmentaler camembert halloumi ricotta mascarpone cheddar|becher:joghurt jogurt quark skyr sahne schmand crème creme_fraiche kefir rahm sauerrahm ayran topfen|ei:ei eier|pudding:pudding grießbrei|wuerfel:tofu hefe|schale:hummus aioli tzatziki zaziki guacamole kartoffelsalat nudelsalat krautsalat|nudel:gnocchi maultasche tortellini ravioli spätzle|kartoffel:kloß klöße knödel schupfnudel'],
    ['Vorrat', 'nudel:nudel spaghetti pasta penne fusilli lasagne makkaroni tagliatelle rigatoni farfalle ramen|reis:reis couscous bulgur quinoa hirse polenta|mehl:mehl backpulver vanillezucker stärke grieß natron semmelbrösel|streuer:zucker salz pfeffer gewürz curry zimt vanille oregano paprikapulver muskat kümmel majoran lorbeer safran süßstoff stevia maggi|oel:öl olivenöl essig balsamico|dose:dose linse kichererbse kidneybohne tomatenmark dosentomate passierte kokosmilch konserve olive kapern|erbse:bohne|sosse:ketchup mayo mayonnaise senf soße sauce pesto dressing remoulade tabasco|schuessel:brühe suppe müsli haferflocke cornflakes porridge granola|honig:honig sirup erdnussbutter|marmelade:marmelade konfitüre gelee apfelmus|schokolade:nutella kakao schokocreme adventskalender|schale:aufstrich|kaffee:kaffee espresso cappuccino kaffeepad kaffeebohne kaffeekapsel kaffeefilter filtertüte|tee:tee|kartoffel:kartoffelpüree'],
    ['Süßes & Snacks', 'schokolade:schokolade schoko schokoriegel riegel praline milka snickers twix kitkat toffifee schokonikolaus osterhase|bonbon:gummibärchen gummibär haribo bonbon süßigkeit süßkram kaugummi lakritz lolli lutscher marshmallow weingummi traubenzucker|keks:keks cracker waffel zwieback plätzchen lebkuchen spekulatius dominostein makrone oreo|chips:chips flips nachos pringles|popcorn:popcorn snack|nuss:nuss nüsse mandel cashew pistazie studentenfutter rosine sonnenblumenkern kürbiskern pinienkern|brezel:salzstange'],
    ['Tiefkühl', 'eis:eis eiscreme magnum ben_jerrys|pizza:pizza|pommes:pommes krokette wedges rösti reibekuchen|fisch:fischstäbchen|flocke:tiefkühl tk eiswürfel'],
    ['Getränke', 'wasser:wasser mineralwasser sprudel pfand leergut|saft:saft schorle smoothie|limo:cola fanta sprite pepsi limo limonade eistee spezi getränk drink tonic bionade mate|energy:energy energydrink red_bull|bier:bier radler pils|wein:wein|sekt:sekt champagner prosecco aperol campari likör schnaps gin wodka rum whisky ouzo|milch:hafermilch haferdrink sojamilch mandelmilch'],
    ['Drogerie & Haushalt', 'rolle:klopapier toilettenpapier küchenrolle küchenpapier zewa tempo tempos taschentuch taschentücher serviette feuchttuch feuchttücher tampon binde watte wattepad wattestäbchen|zahn:zahnpasta zahnbürste zahnseide zahncreme mundwasser|shampoo:shampoo duschgel creme deo spülung haargel spray haarspray lotion parfüm make_up haarfarbe haargummi nagellack lippenstift labello mascara|seife:seife desinfektionsmittel|rasierer:rasierer rasierklinge rasierschaum|waesche:waschmittel weichspüler waschpulver|spuelmittel:spülmittel spüli reiniger putzmittel entkalker tabs klarspüler wc_ente|schwamm:schwamm schwämme lappen putztuch geschirrtuch|muell:müllbeutel müllsack müllsäcke mülltüte|folie:alufolie folie backpapier gefrierbeutel butterbrotpapier|batterie:batterie akku|kerze:kerze teelicht feuerzeug streichholz streichhölzer kohle grillkohle anzünder|licht:glühbirne lampe|baby:windel windeln pampers schnuller babybrei milchpulver|pflaster:pflaster tablette medikament salbe kontaktlinse aspirin ibuprofen paracetamol nasenspray hustensaft vitamine magnesium kondom|blume:blume blumenerde blumenstrauß dünger|geschenk:geschenkpapier'],
    ['Tier', 'katze:katzenfutter katzenstreu|hund:hundefutter|pfote:futter leckerli streu'],
    ['Sonstiges', 'geschenk:geschenk']   // Bild ja, Regal nein
  ], WORT = {}, REST = REGALE.length - 1;
  REGALE.forEach(function (r, i) { r[1].split('|').forEach(function (g) { var t = g.split(':'); t[1].split(' ').forEach(function (w) { WORT[w.replace('_', ' ')] = { r: i, b: t[0] }; }); }); });
  var KURZ = /^(öl|eis|tee|reis|eier|ente|gans|mate|rama|rahm|mett|pils|brie|burger|windel)$/, DAVOR = /(ham|cheese|veggie|weihnachts|martins|baby|höschen|kräuter|früchte|pfefferminz|kamillen|grün|schwarz|vanille|schoko|erdbeer|wasser|milch|basmati|jasmin|vollkorn|risotto|sushi|bio|freiland|hühner|wachtel|oster|überraschungs)$/;
  // Das sind nie Waren: „ein Brot“ ist kein Ei, „Reise“ kein Reis, „Krawatte binden“ keine Binde
  var NIE = /^(eine?[nmrs]?|eise?n|binden|reisen?|weine|vereine?n?|scheine?n?|steine?n?|krawatten?|automate?n?|\S*schwindeln?|\S*beginn)$/;
  // Einzahl suchen: Bananen → Banane, Kartoffeln → Kartoffel, Tomaten → Tomate. tut: klein geschrieben mit -en, also eher ein Tunwort („Fleisch hacken“)
  function eintrag(s, tut) {
    if (WORT[s]) return WORT[s]; var l = [s.replace(/n$/, ''), s.replace(/(s|e|er)$/, ''), tut ? s : s.replace(/en$/, '')];
    for (var i = 0; i < 3; i++) if (WORT[l[i]] && !KURZ.test(l[i])) return WORT[l[i]];
  }
  // Bei zusammengesetzten Wörtern zählt das Ende: Apfelsaft ist Saft, Kartoffelchips sind Chips.
  function wort(w, tut) {
    if (NIE.test(w)) return null;
    for (var i = 0; i < w.length - 1; i++) {
      var s = w.slice(i);
      if (i && KURZ.test(s) && s !== 'öl' && !DAVOR.test(w.slice(0, i))) continue;   // Preis, Feier und Ähnliches nicht raten
      if (i && (s.length < 4 && !KURZ.test(s) || s === 'lauch' && /sch$/.test(w.slice(0, i)))) continue;   // ein Gartenschlauch ist kein Lauch
      var t = eintrag(s, tut); if (t && !(tut && i)) return t;
    }
    return null;
  }
  // Ist das eine Einkaufsliste? Der Name verrät es, sonst entscheidet, ob mindestens 6 von 10 Einträgen Produkte sind
  var KLINGT = /einkauf|einkaufen|supermarkt|wochenmarkt|drogerie|rezept|kochen|backen|grill|picknick|rewe|edeka|aldi|lidl|penny|netto|kaufland|rossmann/i;
  function produkte(titel, l) { return KLINGT.test(titel || '') || l.length > 2 && l.filter(function (x) { return regal(x.text).bild; }).length >= l.length * .6; }
  var gemerkt = {};
  function regal(text) {
    if (gemerkt[text]) return gemerkt[text];
    var o = String(text).replace(/[^a-zäöüßèéê]+/gi, ' ').trim().split(' '), w = o.map(function (x) { return x.toLowerCase(); }), t = null;
    for (var i = 0; i < w.length && !t; i++) t = WORT[w[i] + ' ' + w[i + 1]] || wort(w[i], i > 0 && /^[a-zäöüß]+en$/.test(o[i]));   // „Butter für den Kuchen“: das erste Wort zählt
    return gemerkt[text] = t ? { nr: t.r, name: REGALE[t.r][0], bild: t.b } : { nr: REST, name: 'Sonstiges', bild: null };
  }
  // Einzelne Sachen aus einem Satz: Getrennt wird an Komma und „und“, vor jeder neuen Menge („500g Hack 1 Becher Schmand“) und wo bekannte Waren ohne Komma hintereinander stehen („Brot Butter Eier“)
  var ZAHL = /^(?:\d[^%]*|eine?[nmrs]?|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwölf|halbe[nrs]?|anderthalb|paar)$/i,
    EINHEIT = /^(?:packung(?:en)?|päckchen|packerl|pack|pakete?|dosen?|flaschen?|tüten?|gläser|glas|becher|kilo|kg|pfund|liter|l|gramm|g|ml|cl|stück|bund|kisten?|kasten|kästen|rollen?|tuben?|tafeln?|beutel|säcke|sack|netze?|schalen?|scheiben?|sixpack|träger|kartons?|stangen?|köpfe|kopf|zehen?|x|mal|%|prozent)$/i;
  function posten(text) {
    var l = [], locker = text === text.toLowerCase() && text.split(/[\s,]+/).filter(function (x) { return regal(x).bild; }).length > 2;   // schnell getippt, ohne Kommas
    String(text).replace(/(^|[\s,])(tk|tiefkühl|mini|xxl|h)\s+(?=[a-zäöüß])/gi, '$1$2\u0003').replace(/(\d),(?=\d)/g, '$1\u0001').replace(/(\S+)\s+und\s+(?=\1(?:[\s,.]|$))/gi, '$1 \u0002 ').split(/\s*[,;\n]\s*|\s+(?:und|sowie|plus)\s+/i).forEach(function (t) {
      var w = t.trim().split(/\s+/), ding = w.map(function (x) { return !ZAHL.test(x) && !EINHEIT.test(x); }), da = w.map(function (x, i) { return ding[i] && !!regal(x).bild; }), n = [], hat = false;
      var hinten = ding[0] && !ding[w.length - 1], reihe = w.length > (locker ? 1 : 2) && da.filter(Boolean).length > 1 && !/(?:^|\s)(?:mit|für|zum|zur|ohne|von|vom|aus|im|in|auf|der|die|das|den|\u0002)\s/i.test(t), klein = t === t.toLowerCase();
      w.forEach(function (x, i) {
        var neu = false, folgt = w.slice(i + 1), nach = /(?:frei|arm|los|light|zero|natur|still|medium|mild|scharf|süß|rot|grün|weiß|bio|ge\S+t|ge\S+en|passiert)$/i.test(x);
        if (hat && hinten) neu = ding[i] && !ding[i - 1] && !/^(?:%|prozent)$/i.test(w[i - 1]);   // „Milch 2 Liter Brot 1“: die Menge steht dahinter
        else if (hat && !ding[i]) neu = ding.slice(i + 1).some(Boolean) && !/^(?:%|prozent)$/i.test(folgt[0]) && !/^(?:nr\.?|nummer|größe|typ|stufe|lsf|mit|für|von|aus|in|auf|zu|ohne|pro|je|am|vom|bis|zum|de[nm]|\u0002)$/i.test(w[i - 1]) && (!/^ein/i.test(x) || EINHEIT.test(folgt[0]) || !!regal(folgt.join(' ')).bild) && !EINHEIT.test(x) && !(ZAHL.test(w[i - 1]));
        else if (hat && reihe) neu = da[i] || !nach && (da[i + 1] || klein || /^[A-ZÄÖÜ]/.test(x));
        if (neu) { l.push(n.join(' ')); n = []; hat = false; }
        n.push(x); hat = hat || ding[i] && (!reihe || hinten || da[i] || neu && !da[i + 1]);
      });
      l.push(n.join(' '));
    });
    return l.map(function (t) { return t.replace(/\u0001/g, ',').replace(/\u0003/g, ' ').replace(/\u0002/g, '&').replace(/^(?:(?:noch|auch|bitte|mal|dann|außerdem|der|die|das|den|an?|nen|ne)\s+)+(?=\S)/i, '').replace(/\s+(?:bitte|noch|auch)$/i, ''); }).filter(function (t, i, a) { return /[a-zäöüß]{2}/i.test(t) && a.map(function (x) { return x.toLowerCase(); }).indexOf(t.toLowerCase()) === i; });
  }
  // ── Was fehlt? ── „Wir brauchen noch …“, „… ist alle“, „bring … mit“, „Rewe: …“. Die Zahl sagt, wie sicher das ein Einkauf ist. 2: immer, 1: wenn genug davon Waren sind, 0: brauchen kann man vieles
  // NOCH, LADEN und ZETTEL stehen im Muster für Füllwörter, Läden und „auf die Einkaufsliste“
  function wie(t) { return new RegExp(t.replace(/NOCH/g, '(?:(?:bitte|noch|auch|mal|dann|wieder|unbedingt|dringend|nur|doch|mir|uns|ich|wir|schnell|eben|bald|leider|schon|fast|jetzt|langsam) )*').replace(/LADEN/g, '(?:rewe|edeka|aldi|lidl|netto|penny|kaufland|norma|dm|rossmann|müller|obi|ikea|hornbach|bauhaus|toom|\\S*markt|drogerie|bäcker(?:ei)?|metzger(?:ei)?|apotheke)').replace(/ZETTEL/g, '(?:auf|in) (?:die|den|meine[nr]?|unsere[nr]?) einkaufs(?:liste|zettel)').replace(/ /g, '\\s+'), 'i'); }
  var BEDARF = ['0^(?:(?:für|bis) (?:(?:den|die|das) )?\\S+ |(?:heute|morgen|dafür|dazu|außerdem|dann|und|ich|wir|man) )*(?:bräuchten?|brauche?n?|benötige?n?) NOCH(.+)$', '0^(?:(?:mir|uns|es|hier) )?fehl(?:t|en) NOCH(.+)$', '0^(.+?) fehl(?:t|en)(?: (?:noch|uns|mir|auch))*$', '0^(\\S+(?: (?:und )?\\S+){0,5}) brauche?n? (?:ich|wir|man)(?: (?:auch|noch|wieder|dringend|unbedingt|mal))*$',
    '2^(.+?) (?:ist|sind) NOCH(?:alle|aufgebraucht)$', '1^(.+?) (?:ist|sind|wird|werden|geht|gehen) NOCH(?:leer|aus|alle|zu ende|zur neige|knapp)$', '2^(?:(?:ich|wir) habe?n? |es (?:ist|sind|gibt) )?NOCHkeine?[nr]? (.+?) mehr(?: (?:da|im haus|zu\\s*hause|im kühlschrank))?$', '2^(.+?) (?:habe?n?|ist|sind) NOCHkeine?[nrs]? mehr(?: da)?$',
    '2^NOCHbring NOCH(.+?)(?: (?:bitte|noch))* mit$', '2^NOCH(?:besorge?|kaufe?) NOCH(.+?)(?: (?:bitte|noch|ein))*$', '1^NOCHhole? NOCH(.+?)(?: (?:bitte|noch))*$', '2^NOCH(?:pack|tu|nimm|schreib|setz)e? NOCH(.+?)(?: (?:noch|auch|bitte))* (?:dazu|drauf|rauf|mit (?:auf|drauf|rauf))$', '2^(?:(?:setz|schreib|pack|tu|notier)e? )?NOCHZETTEL\\s*[:,-]? (?:(?:kommt|kommen|muss|müssen|gehört|gehören) )?NOCH(.+)$', '2^(?:(?:setz|schreib|pack|tu|notier)e? )?NOCH(.+?) (?:(?:muss|müssen|kommt|kommen|gehört|gehören) )?NOCHZETTEL$',
    '2^(?:(?:beim?|vom|zum|im|von) )?(?:LADEN|einkauf\\S*?|besorgungen|zutaten(?: für [^:]{1,40})?)\\s*(?::| -)\\s*(.+)$', '1^NOCH(?:(?:muss|müssen) )?NOCH(?:(?:zu[mr]?|beim?|vom|von|im|aus dem) (?:der )?)?(?:LADEN|einkaufe?n) NOCH(.+?)(?: (?:holen|kaufen|besorgen|mitnehmen|mitbringen))?$', '2^NOCH(?:(?:muss|müssen) )?NOCH(.+?) (?:(?:ein|nach)?kaufen|besorgen|(?:dazu|drauf)schreiben)$', '1^NOCH(?:(?:muss|müssen) )?NOCH(.+?) (?:holen|mitnehmen)$'
  ].map(function (b) { return [wie(b.slice(1)), +b.charAt(0)]; });
  function bedarf(s) { for (var i = 0, m; i < BEDARF.length; i++) if ((m = s.match(BEDARF[i][0]))) return { was: m[1], art: BEDARF[i][1] }; return null; }
  var KEINWARE = /(^|\s)(hilfe|zeit|urlaub|ruhe|pause|geld|lust|bock|kraft|geduld|platz|ahnung|hunger|durst|interesse|energie|nerven|akku|strom|\S*termine?|fragen?|ideen?|konto|account|\\S*passwort|internet|wlan|empfang|nicht|kein\S*|wir|ich|das|es|sie|er|du|dich|mich|dir|dass|ob|\S*liste|\S*zettel|mama|mutter|papa|vater|eltern|oma|opa|kinder|freund\S*|jemand\S*|euro|€)(\s|$)/i;
  if (typeof module !== 'undefined' && module.exports) { module.exports = { posten: posten, bedarf: bedarf, keine: KEINWARE, regal: regal, bilder: function () { return Object.keys(WORT).map(function (w) { return WORT[w].b; }); } }; return; }
  function an() { try { return localStorage.getItem('ap_regale') !== 'aus'; } catch (e) { return true; } }
  wurzel.apRegale = {
    produkte: produkte,
    regal: regal, posten: posten, bedarf: bedarf, keine: KEINWARE, an: an,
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
