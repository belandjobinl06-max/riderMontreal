/**
 * Serveur web de production pour RIDER MONTRÉAL.
 * Sert l'export Expo (`dist/`) avec repli SPA vers index.html.
 * Écoute sur 0.0.0.0 et process.env.PORT (exigé par l'hébergement).
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createReadStream, promises: fsp } = fs;

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const ROOT = path.join(__dirname, 'dist');
const INDEX = path.join(ROOT, 'index.html');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
};

function contentType(filePath) {
  return MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function resolveInsideRoot(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const candidate = path.normalize(path.join(ROOT, decoded));
  if (!candidate.startsWith(ROOT)) return null;
  return candidate;
}

async function statOrNull(filePath) {
  try {
    return await fsp.stat(filePath);
  } catch {
    return null;
  }
}

function sendFile(res, filePath, statusCode = 200) {
  res.writeHead(statusCode, {
    'Content-Type': contentType(filePath),
    'Cache-Control': filePath === INDEX ? 'no-cache' : 'public, max-age=31536000, immutable',
  });
  createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Méthode non autorisée');
      return;
    }

    if (req.url === '/health' || req.url === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ status: 'ok', app: 'RIDER MONTRÉAL', uptime: process.uptime() }));
      return;
    }

    const requested = resolveInsideRoot(req.url || '/');
    if (!requested) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Requête invalide');
      return;
    }

    const stats = await statOrNull(requested);
    if (stats?.isFile()) {
      sendFile(res, requested);
      return;
    }

    // Dossier (ex. /assets) ou chemin inconnu → repli SPA vers index.html.
    const indexStats = await statOrNull(INDEX);
    if (!indexStats) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end("L'application n'a pas encore été compilée. Lance `npm run build`.");
      return;
    }
    sendFile(res, INDEX, 200);
  } catch (error) {
    console.error('Erreur serveur', error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end('Erreur serveur');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`RIDER MONTRÉAL en ligne sur http://${HOST}:${PORT}`);
});

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
