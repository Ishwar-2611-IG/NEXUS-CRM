import { afterEach, describe, expect, it, vi } from 'vitest';

describe('rate-limit store', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('uses the in-memory limiter in tests even when Redis is configured', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('REDIS_URL', 'redis://127.0.0.1:6379');
    vi.resetModules();

    const { createRateLimitStore } = await import('./rate-limit-store.js');

    expect(createRateLimitStore('test')).toBeUndefined();
  });

  it.skipIf(process.env.RUN_REDIS_TESTS !== '1')(
    'shares counters across Redis store instances',
    async () => {
      vi.stubEnv('NODE_ENV', 'development');
      vi.stubEnv('REDIS_URL', process.env.REDIS_URL || 'redis://127.0.0.1:6379');
      vi.resetModules();
      const { connectRateLimitStore, createRateLimitStore, closeRateLimitStore } =
        await import('./rate-limit-store.js');
      await connectRateLimitStore();
      try {
        const prefix = 'test-' + crypto.randomUUID();
        const first = createRateLimitStore(prefix);
        const second = createRateLimitStore(prefix);
        expect(first).toBeDefined();
        first!.init({ windowMs: 60000 } as Parameters<NonNullable<typeof first>['init']>[0]);
        second!.init({ windowMs: 60000 } as Parameters<NonNullable<typeof second>['init']>[0]);
        expect((await first!.increment('shared')).totalHits).toBe(1);
        expect((await second!.increment('shared')).totalHits).toBe(2);
        await first!.resetKey('shared');
      } finally {
        await closeRateLimitStore();
      }
    },
  );

  it('falls back to in-memory rate limiting when local Redis is unavailable', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('REDIS_URL', 'redis://127.0.0.1:1');
    vi.resetModules();

    const { connectRateLimitStore, createRateLimitStore, rateLimitStoreReady } =
      await import('./rate-limit-store.js');

    await expect(connectRateLimitStore()).resolves.toBeUndefined();
    expect(createRateLimitStore('test')).toBeUndefined();
    await expect(rateLimitStoreReady()).resolves.toBe(true);
  });
});
