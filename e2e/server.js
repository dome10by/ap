// Kleiner Webserver nur für die Tests: liefert die App-Dateien aus dem Repo aus.
// Start: node e2e/server.js  →  http://localhost:4173
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const WURZEL = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 4173;
const TYPEN = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8'
};
const VERBOTEN = /(^|\/)(\.git|node_modules|ANLEITUNG\.md|test-results|playwright-report)(\/|$)/;

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const datei = path.join(WURZEL, path.normalize(p));
  if (!datei.startsWith(WURZEL) || VERBOTEN.test(p)) { res.writeHead(403); res.end(); return; }
  fs.readFile(datei, (fehler, inhalt) => {
    if (fehler) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Nicht gefunden'); return; }
    res.writeHead(200, { 'Content-Type': TYPEN[path.extname(datei)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(inhalt);
  });
}).listen(PORT, () => console.log('AP-Testserver: http://localhost:' + PORT));
