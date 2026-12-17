import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { seedIfEmpty } from './db.js';
import { createSqliteStore } from './sqliteStore.js';
import { handleApiRequest } from './apiHandler.js';

seedIfEmpty();

const PORT = Number(process.env.PORT || 3001);
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const store = createSqliteStore();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = parsedUrl.pathname;

  if (pathname.startsWith('/api/') || req.method === 'OPTIONS') {
    const isHttps =
      req.headers['x-forwarded-proto'] === 'https' ||
      Boolean(req.socket && 'encrypted' in req.socket && req.socket.encrypted);

    const result = await handleApiRequest(
      {
        method: req.method,
        pathname,
        searchParams: parsedUrl.searchParams,
        cookieHeader: req.headers.cookie || '',
        isHttps,
        body: () => readBody(req),
      },
      store
    );

    if (result) {
      res.writeHead(result.status, result.headers);
      return res.end(result.body);
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: 'Not found' }));
  }

  // --- STATIC DIST SERVE ---
  if (fs.existsSync(DIST_DIR)) {
    let filePath = path.join(DIST_DIR, pathname === '/' ? 'index.html' : pathname);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(filePath);
    const isHtml = ext === '.html';
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': isHtml ? 'no-store, no-cache, must-revalidate' : 'public, max-age=31536000, immutable',
    });
    return fs.createReadStream(filePath).pipe(res);
  }

  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  console.log(`LIFE OS // RETRO-77 API listening on http://localhost:${PORT}`);
});
