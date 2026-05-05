import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';

// Server memory map for portfolios
const portfolios = new Map();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route
  app.post('/api/portfolio', (req, res) => {
    try {
      const { id, html } = req.body;
      portfolios.set(id, html);
      res.json({ success: true, url: `/portfolio/${id}` });
    } catch (error) {
      console.error('[RouteError]:', error);
      res.status(500).json({ success: false, error: error instanceof Error ? error.message : 'Internal server error', code: 500 });
    }
  });

  app.get('/portfolio/:id', (req, res) => {
    try {
      const html = portfolios.get(req.params.id);
      if (html) {
        res.setHeader('Content-Type', 'text/html');
        res.send(html);
      } else {
        res.status(404).send('<h1>Portfolio not found or expired.</h1>');
      }
    } catch (error) {
      console.error('[RouteError]:', error);
      res.status(500).json({ success: false, error: error instanceof Error ? error.message : 'Internal server error', code: 500 });
    }
  });

  // Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    // Note: express v5 uses *all for catch all, but let's stick to * since it's just standard
    app.use(express.static('dist'));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve('dist/index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

startServer();
