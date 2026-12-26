import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { createRateLimitStore, rateLimitStoreReady } from './config/rate-limit-store.js';
import { prisma } from './config/prisma.js';
import { metricsMiddleware, renderMetrics } from './config/metrics.js';
import { pinoHttp } from 'pino-http';
import { timingSafeEqual } from 'node:crypto';
import { authRouter } from './modules/auth/auth.routes.js';
import { crmRouter } from './modules/crm/crm.routes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (env.TRUST_PROXY !== 'false')
    app.set('trust proxy', env.TRUST_PROXY === 'true' ? 1 : env.TRUST_PROXY);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    }),
  );
  app.use('/api/v1', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger }));
  app.use(metricsMiddleware);
  app.get('/metrics', (req, res) => {
    const supplied = req.get('authorization') ?? '';
    const expected = env.METRICS_TOKEN ? `Bearer ${env.METRICS_TOKEN}` : '';
    const a = Buffer.from(supplied);
    const b = Buffer.from(expected);
    const valid = Boolean(expected) && a.length === b.length && timingSafeEqual(a, b);
    if (!valid) {
      res.status(404).end();
      return;
    }
    res.type('text/plain; version=0.0.4').send(renderMetrics());
  });
  app.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));
  app.get('/ready', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      if (!(await rateLimitStoreReady())) throw new Error('Rate-limit store unavailable');
      res.json({ success: true, data: { status: 'ready' } });
    } catch {
      res.status(503).json({ success: false, data: { status: 'not_ready' } });
    }
  });
  app.use(
    '/api/v1',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      store: createRateLimitStore('global'),
      message: {
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again later.' },
      },
    }),
  );
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', crmRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
