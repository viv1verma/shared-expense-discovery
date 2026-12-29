// Local server: static files from public/, functions from api/. Same handlers as production.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const root = new URL('..', import.meta.url).pathname.replaceAll('%20', ' '), port = process.env.PORT || 4173;
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.startsWith('/api/') && /^\/api\/[a-z]+$/.test(path)) {
    let s = ''; for await (const c of req) s += c;
    try { req.body = s ? JSON.parse(s) : {}; } catch { req.body = {}; }
    res.status = (c) => ((res.statusCode = c), res); res.json = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
    try { return await (await import(`../api${path.slice(4)}.js`)).default(req, res); } catch (e) { console.error(e); return res.status(404).json({ error: 'Not found' }); }
  }
  let f = join(root, 'public', normalize(path)); if (!extname(f)) f = join(f, 'index.html');
  try { const b = await readFile(f); res.setHeader('content-type', (type[extname(f)] || 'application/octet-stream') + '; charset=utf-8'); res.end(b); } catch { res.statusCode = 404; res.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
