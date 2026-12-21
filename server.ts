import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  UPLOADS_DIR,
  checkDatabaseHealth,
  closeDatabase,
  createCategory,
  createPrompt,
  deleteCategory,
  deletePrompt,
  exportLibrary,
  forkSharedPrompt,
  getPromptById,
  getSharedPromptBySlug,
  importLibrary,
  incrementPromptCopy,
  listCategories,
  listPrompts,
  listTags,
  saveUploadedImage,
  saveUploadedImageBuffer,
  togglePromptShare,
  updateCategory,
  updatePrompt,
} from './server/db.ts';
import type { SortOption } from './src/types/prompt.ts';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.use('/api/uploads', express.raw({ type: ['image/*', 'video/*'], limit: '512mb' }));
  app.use(express.json({ limit: '256mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/health', (_req, res) => {
    try {
      const dbOk = checkDatabaseHealth();
      if (!dbOk) {
        res.status(503).json({ status: 'error' });
        return;
      }
      res.json({ status: 'ok', uptime: Math.floor(process.uptime()) });
    } catch {
      res.status(503).json({ status: 'error' });
    }
  });

  // Categories
  app.get('/api/categories', (_req, res) => {
    try {
      res.json({ categories: listCategories() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load categories.' });
    }
  });

  app.post('/api/categories', (req, res) => {
    try {
      const { name, description } = req.body ?? {};
      if (typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }
      const category = createCategory(name, typeof description === 'string' ? description : '');
      res.status(201).json({ category });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create category.' });
    }
  });

  app.patch('/api/categories/:id', (req, res) => {
    try {
      const { name, description } = req.body ?? {};
      if (typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }
      const updated = updateCategory(req.params.id, name, typeof description === 'string' ? description : '');
      if (!updated) {
        res.status(404).json({ error: 'Category not found.' });
        return;
      }
      res.json({ category: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update category.' });
    }
  });

  app.delete('/api/categories/:id', (req, res) => {
    try {
      const reassignTo = typeof req.query.reassignTo === 'string' ? req.query.reassignTo : undefined;
      const result = deleteCategory(req.params.id, reassignTo);
      if (!result.deleted) {
        res.status(400).json({ error: result.reason ?? 'Could not delete category.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete category.' });
    }
  });

  // Tags
  app.get('/api/tags', (_req, res) => {
    try {
      res.json({ tags: listTags() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load tags.' });
    }
  });

  // Prompts
  app.get('/api/prompts', (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const tag = typeof req.query.tag === 'string' ? req.query.tag : undefined;
      const favorite = req.query.favorite === '1' || req.query.favorite === 'true';
      const shared = req.query.shared === '1' || req.query.shared === 'true';
      const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'updated';
      const sort: SortOption = rawSort === 'copies' || rawSort === 'title' ? rawSort : 'updated';

      const prompts = listPrompts({ q, category, tag, favorite, shared, sort });
      res.json({ prompts });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load prompts.' });
    }
  });

  app.get('/api/prompts/:id', (req, res) => {
    const prompt = getPromptById(req.params.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found.' });
      return;
    }
    res.json({ prompt });
  });

  app.post('/api/prompts', (req, res) => {
    try {
      const body = req.body ?? {};
      if (typeof body.title !== 'string' || typeof body.content !== 'string' || typeof body.categoryId !== 'string') {
        res.status(400).json({ error: 'Title, content, and category are required.' });
        return;
      }
      const prompt = createPrompt({
        title: body.title,
        description: typeof body.description === 'string' ? body.description : '',
        content: body.content,
        systemPrompt: typeof body.systemPrompt === 'string' ? body.systemPrompt : '',
        imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : '',
        categoryId: body.categoryId,
        targetModel: typeof body.targetModel === 'string' ? body.targetModel : 'Any Model',
        tags: Array.isArray(body.tags) ? body.tags.filter((t: unknown): t is string => typeof t === 'string') : [],
        isFavorite: Boolean(body.isFavorite),
        isShared: Boolean(body.isShared),
      });
      res.status(201).json({ prompt });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create prompt.' });
    }
  });

  app.patch('/api/prompts/:id', (req, res) => {
    try {
      const body = req.body ?? {};
      const updated = updatePrompt(req.params.id, {
        title: typeof body.title === 'string' ? body.title : undefined,
        description: typeof body.description === 'string' ? body.description : undefined,
        content: typeof body.content === 'string' ? body.content : undefined,
        systemPrompt: typeof body.systemPrompt === 'string' ? body.systemPrompt : undefined,
        imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : undefined,
        categoryId: typeof body.categoryId === 'string' ? body.categoryId : undefined,
        targetModel: typeof body.targetModel === 'string' ? body.targetModel : undefined,
        tags: Array.isArray(body.tags)
          ? body.tags.filter((t: unknown): t is string => typeof t === 'string')
          : undefined,
        isFavorite: typeof body.isFavorite === 'boolean' ? body.isFavorite : undefined,
        isShared: typeof body.isShared === 'boolean' ? body.isShared : undefined,
      });
      if (!updated) {
        res.status(404).json({ error: 'Prompt not found.' });
        return;
      }
      res.json({ prompt: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update prompt.' });
    }
  });

  app.delete('/api/prompts/:id', (req, res) => {
    const deleted = deletePrompt(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Prompt not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/prompts/:id/copy', (req, res) => {
    const updated = incrementPromptCopy(req.params.id);
    if (!updated) {
      res.status(404).json({ error: 'Prompt not found.' });
      return;
    }
    res.json({ prompt: updated });
  });

  app.post('/api/prompts/:id/share', (req, res) => {
    const enable = typeof req.body?.isShared === 'boolean' ? req.body.isShared : undefined;
    const updated = togglePromptShare(req.params.id, enable);
    if (!updated) {
      res.status(404).json({ error: 'Prompt not found.' });
      return;
    }
    res.json({ prompt: updated });
  });

  // Shared prompt lookup & fork
  app.get('/api/share/:slug', (req, res) => {
    const prompt = getSharedPromptBySlug(req.params.slug);
    if (!prompt) {
      res.status(404).json({ error: 'Shared prompt not found or sharing has been disabled.' });
      return;
    }
    res.json({ prompt });
  });

  app.post('/api/share/:slug/fork', (req, res) => {
    const forked = forkSharedPrompt(req.params.slug);
    if (!forked) {
      res.status(404).json({ error: 'Shared prompt not found or sharing has been disabled.' });
      return;
    }
    res.status(201).json({ prompt: forked });
  });

  // Export & Import JSON
  app.get('/api/export', (_req, res) => {
    res.json(exportLibrary());
  });

  app.post('/api/import', (req, res) => {
    try {
      const result = importLibrary(req.body ?? {});
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid import payload.' });
    }
  });

  // Image upload (supports direct binary image/* or base64 JSON payload)
  app.post('/api/uploads', (req, res) => {
    try {
      if (Buffer.isBuffer(req.body)) {
        const contentType = req.headers['content-type'] ?? '';
        const url = saveUploadedImageBuffer(req.body, contentType);
        res.status(201).json({ url });
        return;
      }
      const { dataUrl } = req.body ?? {};
      if (typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Image data is required.' });
        return;
      }
      const url = saveUploadedImage(dataUrl);
      res.status(201).json({ url });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to upload image.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`PromptHub server listening on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    httpServer.close(() => {
      closeDatabase();
      process.exit(0);
    });
    setTimeout(() => {
      closeDatabase();
      process.exit(0);
    }, 5000).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer();
