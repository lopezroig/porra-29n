// Servidor local que imita Vercel: node dev/server.js  -> http://localhost:3000
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/__env') { for (const [k, v] of url.searchParams) process.env[k] = v; return res.end('ok'); }
  if (url.pathname.startsWith('/api/')) {
    const name = url.pathname.slice(5).replace(/[^a-z]/g, '');
    const mod = await import(path.join(root, 'api', name + '.js'));
    let body = '';
    for await (const c of req) body += c;
    try { req.body = body ? JSON.parse(body) : {}; } catch { req.body = {}; }
    res.status = c => { res.statusCode = c; return res; };
    res.send = b => res.end(b);
    return mod.default(req, res);
  }
  const f = path.join(root, url.pathname === '/' ? 'index.html' : url.pathname);
  if (f.startsWith(root) && fs.existsSync(f) && fs.statSync(f).isFile()) { res.end(fs.readFileSync(f)); return; }
  res.statusCode = 404; res.end('404');
}).listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
