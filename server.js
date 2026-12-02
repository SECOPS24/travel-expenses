'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'",
};

function send(res, status, type, body) {
  res.writeHead(status, { 'Content-Type': type, ...SECURITY_HEADERS });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return send(res, 405, 'text/plain; charset=utf-8', 'Method not allowed');
  }

  let pathname;
  try {
    pathname = new URL(req.url, 'http://localhost').pathname;
  } catch {
    return send(res, 400, 'text/plain; charset=utf-8', 'Bad request');
  }

  if (pathname === '/health') {
    return send(res, 200, 'application/json', '{"status":"ok"}');
  }

  // Only serve files directly inside public/ from an allowlist of names.
  const name = pathname === '/' ? 'index.html' : pathname.slice(1);
  const ext = path.extname(name);
  if (!/^[A-Za-z0-9._-]+$/.test(name) || !TYPES[ext]) {
    return send(res, 404, 'text/plain; charset=utf-8', 'Not found');
  }

  fs.readFile(path.join(PUBLIC_DIR, name), (err, data) => {
    if (err) return send(res, 404, 'text/plain; charset=utf-8', 'Not found');
    send(res, 200, TYPES[ext], data);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Travel Expenses listening on ${PORT}`);
});
