// Liest die Farben der Themen aus index.html (CSS-Variablen), damit das Widget genau dieselben nutzt.
const fs = require('fs'), path = require('path');
module.exports = function farbenAusApp() {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const regeln = {};
  const re = /:root((?:\[data-thema="(\w+)"\])?)((?:\[data-hell\])?)\s*\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(html))) {
    const schl = (m[2] || 'mitternacht') + (m[3] ? '|hell' : '|dunkel');
    const v = regeln[schl] = Object.assign(regeln[schl] || {}, {});
    m[4].replace(/--([\w-]+):\s*([^;]+);/g, (_, n, w) => { v[n] = w.trim(); });
  }
  const basisD = regeln['mitternacht|dunkel'], basisH = Object.assign({}, basisD, regeln['mitternacht|hell']);
  const themen = ['mitternacht', 'sonne', 'lila', 'oled', 'ozean', 'rose', 'kaffee', 'graphit', 'aurora', 'rubin', 'gold'], aus = {};
  const N = ['kopf', 'kopfglanz', 'bg', 'karte', 'text', 'leise', 'akzent'];
  for (const t of themen) {
    const d = Object.assign({}, basisD, regeln[t + '|dunkel']);
    const h = Object.assign({}, basisH, regeln[t + '|dunkel'], regeln['mitternacht|hell'], regeln[t + '|hell']);
    // Hell ohne eigenen Akzent: wie in der App bleibt der Akzent des Themas
    if (!(regeln[t + '|hell'] || {}).akzent && t !== 'mitternacht') h.akzent = d.akzent;
    aus[t] = { d: N.map(n => d[n]), h: N.map(n => h[n]) };
  }
  return aus;
};
if (require.main === module) console.log(JSON.stringify(module.exports()));
