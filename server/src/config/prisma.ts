import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { env } from './env.js';
import { logger } from './logger.js';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaPg(
      { connectionString: env.DATABASE_URL },
      {
        schema: new URL(env.DATABASE_URL).searchParams.get('schema') ?? 'public',
      },
    ),
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
if (env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export async function connectDatabase() {
  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`;
  logger.info('PostgreSQL connected through Prisma');
}
