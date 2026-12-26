import { createServer } from 'node:http';
import { connectDatabase, prisma } from './config/prisma.js';
import { connectRateLimitStore, closeRateLimitStore } from './config/rate-limit-store.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
async function main() {
  await connectDatabase();
  await connectRateLimitStore();
  const { createApp } = await import('./app.js');
  const server = createServer(createApp());
  server.listen(env.PORT, env.HOST, () =>
    logger.info({ port: env.PORT }, 'Nexus CRM API listening'),
  );
  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Graceful shutdown');
    server.close(() => {
      void Promise.all([prisma.$disconnect(), closeRateLimitStore()]).finally(() =>
        process.exit(0),
      );
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
main().catch((error) => {
  logger.fatal({ error }, 'Server startup failed');
  process.exit(1);
});
