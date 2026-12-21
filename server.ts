import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createHttpServer } from 'node:http';
import { createMembersRepository } from './server/db.ts';
import { AvailabilityEventHub } from './server/events.ts';
import { parseAvailabilityPayload, parseMemberId } from './server/validation.ts';

const PORT = Number.parseInt(process.env.PORT ?? '3000', 10);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  // Minimal security headers suitable for iframe embedding in AI Studio
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const repo = createMembersRepository();
  const eventHub = new AvailabilityEventHub();

  // Real-time Server-Sent Events endpoint
  app.get('/events', (req, res) => {
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    const members = repo.listMembers();
    const clientId = eventHub.addClient(res, members);

    req.on('close', () => {
      eventHub.removeClient(clientId);
    });
  });

  // Return all team members from SQLite database
  app.get('/members', (_req, res) => {
    try {
      const members = repo.listMembers();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(members);
    } catch (err) {
      console.error('Failed to list members:', err);
      res.status(500).json({ error: 'Unable to load team members from the database.' });
    }
  });

  // Update a member's availability and broadcast immediately via SSE
  app.patch('/members/:id', (req, res) => {
    const idCheck = parseMemberId(req.params.id);
    if (!idCheck.ok) {
      res.status(400).json({ error: idCheck.error });
      return;
    }

    const bodyCheck = parseAvailabilityPayload(req.body);
    if (!bodyCheck.ok) {
      res.status(400).json({ error: bodyCheck.error });
      return;
    }

    try {
      const updated = repo.updateAvailability(idCheck.value, bodyCheck.value.available);
      if (!updated) {
        res.status(404).json({ error: `Team member #${idCheck.value} was not found.` });
        return;
      }

      const { availableCount, totalCount } = repo.countSummary();
      eventHub.broadcastMemberUpdated(updated, availableCount, totalCount);

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(updated);
    } catch (err) {
      console.error(`Failed to update member ${idCheck.value}:`, err);
      res.status(500).json({ error: 'Failed to save availability change to the database.' });
    }
  });

  // Lightweight health check
  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true, connectedClients: eventHub.getClientCount() });
  });

  // Gracefully reject malformed JSON payloads
  app.use(
    (
      err: Error & { status?: number; type?: string },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err?.type === 'entity.parse.failed') {
        res.status(400).json({ error: 'Invalid JSON payload.' });
        return;
      }
      next(err);
    }
  );

  if (IS_PRODUCTION) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
        return;
      }
      res.status(404).send('Build output not found. Run npm run build first.');
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = createHttpServer(app);
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadence server listening on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    eventHub.close();
    httpServer.close(() => {
      repo.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
