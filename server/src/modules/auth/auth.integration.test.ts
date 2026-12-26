import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { prisma } from '../../config/prisma.js';
import { createApp } from '../../app.js';
import { hashToken } from '../../utils/tokens.js';
import { login as serviceLogin } from './auth.service.js';
const enabled = process.env.RUN_DB_TESTS === '1';
describe.skipIf(!enabled)(
  'authentication lifecycle and refresh concurrency (PostgreSQL integration)',
  () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const email = `auth-${suffix}@example.test`;
    let orgId: string | undefined;
    afterAll(async () => {
      if (orgId) await prisma.organization.delete({ where: { id: orgId } });
      await prisma.$disconnect();
    });
    it('requires email verification and supports idempotent concurrent refresh rotation', async () => {
      const registration = await request(createApp())
        .post('/api/v1/auth/register')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          organizationName: `Auth ${suffix}`,
          name: 'Integration Admin',
          email,
          password: 'StrongTestPassword123',
        });
      expect(registration.status).toBe(202);
      const user = await prisma.user.findUniqueOrThrow({ where: { email } });
      orgId = user.orgId;
      expect(user.emailVerifiedAt).toBeNull();
      const unverified = await request(createApp())
        .post('/api/v1/auth/login')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ email, password: 'StrongTestPassword123' });
      expect(unverified.status).toBe(403);
      const verifyToken = 'known-verification-token-' + suffix;
      await prisma.accountToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(verifyToken),
          purpose: 'EMAIL_VERIFICATION',
          expiresAt: new Date(Date.now() + 60000),
        },
      });
      const verified = await request(createApp())
        .post('/api/v1/auth/verify-email')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ token: verifyToken });
      expect(verified.status).toBe(200);
      const verificationReplay = await request(createApp())
        .post('/api/v1/auth/verify-email')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ token: verifyToken });
      expect(verificationReplay.status).toBe(400);
      const login = await request(createApp())
        .post('/api/v1/auth/login')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ email, password: 'StrongTestPassword123' });
      expect(login.status).toBe(200);
      const cookie = String(login.headers['set-cookie'][0]).split(';')[0];
      const [one, two] = await Promise.all([
        request(createApp())
          .post('/api/v1/auth/refresh')
          .set('Origin', 'http://localhost:5173')
          .set('X-Requested-With', 'XMLHttpRequest')
          .set('Cookie', cookie),
        request(createApp())
          .post('/api/v1/auth/refresh')
          .set('Origin', 'http://localhost:5173')
          .set('X-Requested-With', 'XMLHttpRequest')
          .set('Cookie', cookie),
      ]);
      expect(one.status).toBe(200);
      expect(two.status).toBe(200);
      expect(String(one.headers['set-cookie'][0]).split(';')[0]).toBe(
        String(two.headers['set-cookie'][0]).split(';')[0],
      );
      const originalRawToken = cookie.split('=')[1];
      await prisma.refreshSession.update({
        where: { tokenHash: hashToken(originalRawToken) },
        data: { graceUntil: new Date(Date.now() - 1000) },
      });
      const replay = await request(createApp())
        .post('/api/v1/auth/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('Cookie', cookie);
      expect(replay.status).toBe(401);
      expect(replay.body.error.code).toBe('REFRESH_REUSE_DETECTED');
      const resetToken = 'known-password-reset-token-' + suffix;
      await prisma.accountToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(resetToken),
          purpose: 'PASSWORD_RESET',
          expiresAt: new Date(Date.now() + 60000),
        },
      });
      const reset = await request(createApp())
        .post('/api/v1/auth/reset-password')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ token: resetToken, password: 'AnotherStrongPassword456' });
      expect(reset.status).toBe(200);
      const resetReplay = await request(createApp())
        .post('/api/v1/auth/reset-password')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ token: resetToken, password: 'AnotherStrongPassword456' });
      expect(resetReplay.status).toBe(400);
      expect(
        await prisma.refreshSession.count({ where: { userId: user.id, revokedAt: null } }),
      ).toBe(0);
      await request(createApp())
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer ' + login.body.data.accessToken)
        .expect(401);
      const oldPassword = await request(createApp())
        .post('/api/v1/auth/login')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ email, password: 'StrongTestPassword123' });
      expect(oldPassword.status).toBe(401);
      const newPassword = await request(createApp())
        .post('/api/v1/auth/login')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ email, password: 'AnotherStrongPassword456' });
      expect(newPassword.status).toBe(200);
      // Concurrent invalid passwords must atomically enforce lockout.
      const badAttempts = await Promise.allSettled(Array.from({ length: 5 }, () =>
        serviceLogin({ email, password: 'IncorrectPassword123' })
      ));
      expect(badAttempts.every((attempt) => attempt.status === 'rejected')).toBe(true);
      const locked = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(locked.failedLoginAttempts).toBe(0);
      expect(locked.lockUntil!.getTime()).toBeGreaterThan(Date.now());
      await expect(serviceLogin({ email, password: 'AnotherStrongPassword456' }))
        .rejects.toMatchObject({ code: 'ACCOUNT_TEMPORARILY_LOCKED' });
    }, 20000);
  },
);
