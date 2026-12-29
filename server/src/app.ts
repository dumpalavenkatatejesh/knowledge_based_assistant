import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { config } from './config.js';
import { AppError } from './errors.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/error.js';
import { askRouter } from './routes/ask.js';
import { authRouter } from './routes/auth.js';
import { dashboardRouter } from './routes/dashboard.js';
import { documentsRouter } from './routes/documents.js';
import { historyRouter } from './routes/history.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // hosting platforms sit behind one reverse proxy
  app.use(helmet());
  if (config.CORS_ORIGIN) {
    // Browsers send origins without a trailing slash, which is easy to paste by mistake.
    const origins = config.CORS_ORIGIN.split(',').map((o) => o.trim().replace(/\/+$/, ''));
    app.use(cors({ origin: origins }));
  }
  app.use(express.json({ limit: '100kb' }));

  const api = Router();
  api.get('/health', (_req, res) => {
    const up = mongoose.connection.readyState === 1;
    res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'degraded' });
  });
  api.use(authRouter());
  api.use('/documents', requireAuth, documentsRouter());
  api.use('/ask', requireAuth, askRouter());
  api.use('/history', requireAuth, historyRouter());
  api.use('/dashboard', requireAuth, dashboardRouter());
  api.use(() => {
    throw new AppError(404, 'NOT_FOUND', 'No such endpoint');
  });
  app.use('/api', api);

  // In production the same process serves the built React app.
  const clientDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (existsSync(clientDir)) {
    app.use(express.static(clientDir));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(clientDir, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
