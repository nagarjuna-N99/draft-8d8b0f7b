// Tiny local server: serves the app and hands the browser a short-lived Deepgram token.
// The real API key stays in .env and never reaches the page.  Run:  node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
try {
  for (const line of fs.readFileSync(path.join(DIR, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch (e) { /* no .env yet */ }

const KEY = process.env.DEEPGRAM_API_KEY || '';
const PORT = parseInt(process.env.PORT || '8765', 10);
const FILES = { '/': 'index.html', '/index.html': 'index.html', '/engine.js': 'engine.js', '/words.txt': 'words.txt',
  '/sw.js': 'sw.js', '/manifest.webmanifest': 'manifest.webmanifest', '/icon-192.png': 'icon-192.png', '/icon-512.png': 'icon-512.png' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  const send = (code, body, type) => { res.writeHead(code, { 'Content-Type': type || 'application/json', 'Cache-Control': 'no-store' }); res.end(body); };

  if (url === '/api/status') return send(200, JSON.stringify({ deepgram: !!KEY }));

  if (url === '/api/token' && req.method === 'POST') {
    if (!KEY) return send(503, JSON.stringify({ error: 'DEEPGRAM_API_KEY missing in .env' }));
    try {
      const r = await fetch('https://api.deepgram.com/v1/auth/grant', {
        method: 'POST',
        headers: { Authorization: 'Token ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl_seconds: 60 }),
      });
      const j = await r.json();
      if (!r.ok || !j.access_token) return send(502, JSON.stringify({ error: 'Deepgram refused the key', status: r.status }));
      return send(200, JSON.stringify({ token: j.access_token }));
    } catch (e) { return send(502, JSON.stringify({ error: 'Could not reach Deepgram' })); }
  }

  const f = FILES[url];
  if (!f) return send(404, 'Not found', 'text/plain');
  try { send(200, fs.readFileSync(path.join(DIR, f)), TYPES[path.extname(f)]); }
  catch (e) { send(500, 'Read error', 'text/plain'); }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Advocate Voice Draft: http://localhost:${PORT}`);
  console.log(KEY ? 'Deepgram key loaded.' : 'No DEEPGRAM_API_KEY in .env - the free browser engine will be used.');
});
