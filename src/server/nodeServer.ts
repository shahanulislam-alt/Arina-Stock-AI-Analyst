/**
 * Node-only server bootstrap (local dev with Vite middleware, or production on a Node host).
 * Not used by the Cloudflare Worker: that entry is src/worker.ts.
 */
import http from 'http';
import fs from 'fs';
import path from 'path';
import express from 'express';
import { app, getPort } from './app.js';

const rootDir = process.cwd();
const port = getPort();

export async function startServer() {
  const server = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: '0.0.0.0',
        port: 3000,
        strictPort: true,
        hmr: {
          server,
          clientPort: 443,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        return next();
      }
      try {
        const template = fs.readFileSync(path.resolve(rootDir, 'index.html'), 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e: unknown) {
        if (e instanceof Error) {
          vite.ssrFixStacktrace(e);
        }
        next(e);
      }
    });
  } else {
    const distPath = path.resolve(rootDir, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
    }
    app.get('*', (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) return next();
      const indexHtmlPath = path.resolve(distPath, 'index.html');
      if (fs.existsSync(indexHtmlPath)) {
        res.sendFile(indexHtmlPath);
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  server.listen(port, '0.0.0.0', () => {
    console.log(`\n  VITE v8.3.0 ready\n  ➜  Local:   http://0.0.0.0:${port}/\n`);
    console.log(`DSE Smart Analyst AI Server listening on port ${port}`);
  });

  return server;
}

export default startServer;
