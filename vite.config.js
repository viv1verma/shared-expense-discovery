import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

// Local only: runs the same api/*.js handlers as production, and serves the plain pages in public/.
const local = {
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (/^\/api\/[a-z]+$/.test(path)) {
        let s = ''; for await (const c of req) s += c;
        try { req.body = s ? JSON.parse(s) : {}; } catch { req.body = {}; }
        res.status = (c) => ((res.statusCode = c), res);
        res.json = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
        try { return await (await import(new URL(`./api${path.slice(4)}.js`, import.meta.url).href)).default(req, res); } catch (e) { console.error(e); return res.status(404).json({ error: 'Not found' }); }
      }
      if (path !== '/' && existsSync(here(`./public${path.replace(/\/$/, '')}/index.html`))) req.url = `${path.replace(/\/$/, '')}/index.html`;
      next();
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), local],
  build: { rollupOptions: { input: { app: here('./index.html'), engine: here('./engine/index.html') } } },
  resolve: { alias: { '@': here('./src') } },
  server: { port: 4173, strictPort: true, host: '127.0.0.1' },
});
