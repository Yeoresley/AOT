const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(process.env.AOT_FRONTEND_DIR || path.join(__dirname, '..', 'frontend'));
const port = Number(process.env.AOT_FRONTEND_PORT || 5173);
const mime = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

function safePath(urlPath) {
  const requested = decodeURIComponent(new URL(urlPath, 'http://127.0.0.1').pathname);
  const candidate = path.resolve(root, `.${requested}`);
  const relative = path.relative(root, candidate);
  return relative.startsWith('..') || path.isAbsolute(relative) ? null : candidate;
}

const server = http.createServer((request, response) => {
  if (request.url?.startsWith('/api/')) {
    response.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ message: 'Use el puerto del backend para la API.' }));
    return;
  }
  const candidate = safePath(request.url || '/');
  if (!candidate) { response.writeHead(403); response.end('Forbidden'); return; }
  const requestedFile = fs.existsSync(candidate) && fs.statSync(candidate).isFile() ? candidate : path.join(root, 'index.html');
  if (!fs.existsSync(requestedFile)) { response.writeHead(404); response.end('Not found'); return; }
  response.writeHead(200, { 'content-type': mime[path.extname(requestedFile).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' });
  fs.createReadStream(requestedFile).pipe(response);
});

server.listen(port, '127.0.0.1', () => console.log(`Rapitrans OT frontend: http://127.0.0.1:${port}`));
