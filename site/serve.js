'use strict';
// Local preview server for the RyZone Launcher website.
// Serves static files from site/ AND streams ../dist/RyZone-Launcher-2.5.0-win64.zip
// at /downloads/RyZone-Launcher-2.5.0-win64.zip so the download button works locally.

const http = require('http');
const fs = require('fs');
const path = require('path');

const SITE_DIR = __dirname;
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PORT = parseInt(process.env.PORT, 10) || 4173;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.zip': 'application/zip'
};

function safeJoin(base, rel) {
  const target = path.resolve(base, '.' + rel);
  if (!target.startsWith(path.resolve(base))) return null;
  return target;
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

  if (urlPath.startsWith('/downloads/')) {
    const fileName = path.basename(urlPath);
    const filePath = path.join(DIST_DIR, fileName);
    if (!fs.existsSync(filePath) || !fileName.endsWith('.zip')) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Release file not found: ' + fileName);
      return;
    }
    const stat = fs.statSync(filePath);
    res.writeHead(200, {
      'Content-Type': 'application/zip',
      'Content-Length': stat.size,
      'Content-Disposition': 'attachment; filename="' + fileName + '"',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  let filePath = safeJoin(SITE_DIR, urlPath === '/' ? '/index.html' : urlPath);
  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(SITE_DIR, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': (ext === '.html' || ext === '.css' || ext === '.js') ? 'no-cache' : 'public, max-age=3600'
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('[RyZone Site] Serving at http://127.0.0.1:' + PORT);
  console.log('[RyZone Site] Downloads mapped to ' + DIST_DIR);
});
