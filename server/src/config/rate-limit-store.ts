import { createClient } from 'redis';
import { RedisStore } from 'rate-limit-redis';
import { env } from './env.js';
import { logger } from './logger.js';
let connectedOnce = false;
const client =
  env.NODE_ENV === 'test'
    ? null
    : env.REDIS_URL
      ? createClient({
          url: env.REDIS_URL,
          disableOfflineQueue: true,
          socket: {
            connectTimeout: 3000,
            reconnectStrategy: (attempt) =>
              env.NODE_ENV === 'production' && connectedOnce
                ? Math.min(200 * 2 ** Math.min(attempt, 5), 5000)
                : false,
          },
        })
      : null;
let redisAvailable = false;
let connecting = false;
if (client) {
  client.on('error', (error) => {
    if (!connecting) logger.error({ error }, 'Redis rate-limit store error');
  });
}
export async function connectRateLimitStore() {
  if (!client) return;
  connecting = true;
  try {
    if (!client.isOpen) await client.connect();
    redisAvailable = client.isReady;
    connectedOnce = redisAvailable;
  } catch (error) {
    if (env.NODE_ENV === 'production') throw error;
    if (client.isOpen) await client.disconnect();
    logger.warn({ error }, 'Redis unavailable; using in-memory rate limiting for this process');
  } finally {
    connecting = false;
  }
}
export function createRateLimitStore(prefix: string) {
  if (!client || !redisAvailable) {
    if (env.NODE_ENV === 'production')
      throw new Error('Redis is required for production rate limiting');
    return undefined;
  }
  return new RedisStore({
    sendCommand: (...args: string[]) => client.sendCommand(args),
    prefix: `nexus:${prefix}:`,
  });
}
export async function rateLimitStoreReady() {
  if (!client || !redisAvailable) return env.NODE_ENV !== 'production';
  return client.isReady;
}
export async function closeRateLimitStore() {
  if (client?.isOpen) await client.quit();
}
