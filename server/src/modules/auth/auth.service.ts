import type { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { AppError } from '../../errors/AppError.js';
import {
  createRefreshToken,
  hashToken,
  signAccessToken,
  encryptRefreshToken,
  decryptRefreshToken,
} from '../../utils/tokens.js';
import { REFRESH_TOKEN_TTL_MS } from '../../constants.js';
import { sendAccountEmail } from './account-email.js';
import { logger } from '../../config/logger.js';
const COST = 12;
const MAX_SESSIONS = 5;
const REFRESH_GRACE_MS = 10_000;
const DUMMY_HASH = bcrypt.hashSync('dummy-user-password-never-valid', COST);
const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'workspace';
async function lockUser(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id"=${userId}::uuid FOR UPDATE`;
}
function issue(
  user: {
    id: string;
    orgId: string;
    role: string;
    name: string;
    email: string;
    sessionVersion: number;
  },
  refreshToken: string,
) {
  return {
    accessToken: signAccessToken({
      sub: user.id,
      orgId: user.orgId,
      role: user.role,
      sessionVersion: user.sessionVersion,
    }),
    refreshToken,
    user: { id: user.id, orgId: user.orgId, role: user.role, name: user.name, email: user.email },
  };
}
async function createAccountToken(
  userId: string,
  purpose: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET',
  ttlMs: number,
) {
  const raw = crypto.randomBytes(32).toString('base64url');
  await prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    await tx.accountToken.deleteMany({
      where: { userId, OR: [{ expiresAt: { lt: new Date() } }, { consumedAt: { not: null } }] },
    });
    await tx.accountToken.updateMany({
      where: { userId, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    await tx.accountToken.create({
      data: { userId, purpose, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + ttlMs) },
    });
  });
  return raw;
}
export async function register(input: {
  organizationName: string;
  name: string;
  email: string;
  password: string;
}) {
  const passwordHash = await bcrypt.hash(input.password, COST);
  const user = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        name: input.organizationName,
        slug: `${slugify(input.organizationName)}-${crypto.randomBytes(3).toString('hex')}`,
      },
    });
    return tx.user.create({
      data: { orgId: org.id, name: input.name, email: input.email, passwordHash, role: 'ADMIN' },
    });
  });
  const token = await createAccountToken(user.id, 'EMAIL_VERIFICATION', 24 * 60 * 60 * 1000);
  const url = new URL('/verify-email', env.CLIENT_URL);
  url.hash = new URLSearchParams({ token }).toString();
  try {
    await sendAccountEmail(
      user.email,
      'Verify your Nexus CRM email',
      'Verify your email',
      'Confirm your email address to activate your Nexus CRM account.',
      url.toString(),
      'Verify email',
    );
  } catch (error) {
    logger.error({ error, userId: user.id }, 'Verification email delivery failed');
  }
  return { message: 'Account created. Check your email to verify your address before signing in.' };
}
export async function verifyEmail(rawToken: string) {
  const token = await prisma.accountToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
    include: { user: true },
  });
  if (
    !token ||
    token.purpose !== 'EMAIL_VERIFICATION' ||
    token.consumedAt ||
    token.expiresAt <= new Date()
  )
    throw new AppError(400, 'INVALID_OR_EXPIRED_TOKEN', 'Verification link is invalid or expired');
  await prisma.$transaction(async (tx) => {
    await lockUser(tx, token.userId);
    const consumed = await tx.accountToken.updateMany({
      where: { id: token.id, consumedAt: null, expiresAt: { gt: new Date() } },
      data: { consumedAt: new Date() },
    });
    if (consumed.count !== 1)
      throw new AppError(
        400,
        'INVALID_OR_EXPIRED_TOKEN',
        'Verification link is invalid or expired',
      );
    await tx.user.update({ where: { id: token.userId }, data: { emailVerifiedAt: new Date() } });
  });
  return { message: 'Email verified. You can now sign in.' };
}
export async function resendVerification(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.emailVerifiedAt)
    return { message: 'If the account requires verification, an email will be sent.' };
  const token = await createAccountToken(user.id, 'EMAIL_VERIFICATION', 24 * 60 * 60 * 1000);
  const url = new URL('/verify-email', env.CLIENT_URL);
  url.hash = new URLSearchParams({ token }).toString();
  try {
    await sendAccountEmail(
      user.email,
      'Verify your Nexus CRM email',
      'Verify your email',
      'Confirm your email address to activate your account.',
      url.toString(),
      'Verify email',
    );
  } catch (error) {
    logger.error({ error, userId: user.id }, 'Verification email delivery failed');
  }
  return { message: 'If the account requires verification, an email will be sent.' };
}
export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.status !== 'ACTIVE')
    return { message: 'If an account exists for this address, a reset email will be sent.' };
  const token = await createAccountToken(user.id, 'PASSWORD_RESET', 30 * 60 * 1000);
  const url = new URL('/reset-password', env.CLIENT_URL);
  url.hash = new URLSearchParams({ token }).toString();
  try {
    await sendAccountEmail(
      user.email,
      'Reset your Nexus CRM password',
      'Reset your password',
      'Use this one-time link to choose a new password. The link expires in 30 minutes.',
      url.toString(),
      'Reset password',
    );
  } catch (error) {
    logger.error({ error, userId: user.id }, 'Password reset email delivery failed');
  }
  return { message: 'If an account exists for this address, a reset email will be sent.' };
}
export async function resetPassword(rawToken: string, password: string) {
  const token = await prisma.accountToken.findUnique({ where: { tokenHash: hashToken(rawToken) } });
  if (
    !token ||
    token.purpose !== 'PASSWORD_RESET' ||
    token.consumedAt ||
    token.expiresAt <= new Date()
  )
    throw new AppError(
      400,
      'INVALID_OR_EXPIRED_TOKEN',
      'Password reset link is invalid or expired',
    );
  const passwordHash = await bcrypt.hash(password, COST);
  await prisma.$transaction(async (tx) => {
    await lockUser(tx, token.userId);
    const consumed = await tx.accountToken.updateMany({
      where: { id: token.id, consumedAt: null, expiresAt: { gt: new Date() } },
      data: { consumedAt: new Date() },
    });
    if (consumed.count !== 1)
      throw new AppError(
        400,
        'INVALID_OR_EXPIRED_TOKEN',
        'Password reset link is invalid or expired',
      );
    await tx.user.update({
      where: { id: token.userId },
      data: {
        passwordHash,
        sessionVersion: { increment: 1 },
        failedLoginAttempts: 0,
        lockUntil: null,
      },
    });
    await tx.refreshSession.updateMany({
      where: { userId: token.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.accountToken.updateMany({
      where: { userId: token.userId, purpose: 'PASSWORD_RESET', consumedAt: null },
      data: { consumedAt: new Date() },
    });
  });
  return { message: 'Password updated. Sign in with your new password.' };
}
export async function login(input: { email: string; password: string }, userAgent?: string) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { organization: { select: { status: true } } },
  });
  if (!user) {
    await bcrypt.compare(input.password, DUMMY_HASH);
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  if (user.status !== 'ACTIVE' || user.organization.status !== 'ACTIVE')
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  if (user.lockUntil && user.lockUntil.getTime() > Date.now())
    throw new AppError(
      429,
      'ACCOUNT_TEMPORARILY_LOCKED',
      'Too many failed attempts. Try again later.',
    );
  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    await prisma.$transaction(async (tx) => {
      await lockUser(tx, user.id);
      const current = await tx.user.findUnique({ where: { id: user.id } });
      if (!current || current.passwordHash !== user.passwordHash || current.status !== 'ACTIVE') return;
      if (current.lockUntil && current.lockUntil > new Date()) return;
      const attempts = current.failedLoginAttempts + 1;
      await tx.user.update({
        where: { id: user.id },
        data: attempts >= 5
          ? { failedLoginAttempts: 0, lockUntil: new Date(Date.now() + 15 * 60 * 1000) }
          : { failedLoginAttempts: attempts },
      });
    });
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  if (!user.emailVerifiedAt)
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email before signing in');
  const refreshToken = createRefreshToken();
  const tokenHash = hashToken(refreshToken);
  const familyId = crypto.randomUUID();
  const safe = await prisma.$transaction(async (tx) => {
    await lockUser(tx, user.id);
    const current = await tx.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { organization: { select: { status: true } } },
    });
    if (
      current.passwordHash !== user.passwordHash ||
      current.status !== 'ACTIVE' ||
      current.organization.status !== 'ACTIVE'
    )
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Sign in again');
    if (current.lockUntil && current.lockUntil > new Date())
      throw new AppError(429, 'ACCOUNT_TEMPORARILY_LOCKED', 'Too many failed attempts. Try again later.');
    if (!current.emailVerifiedAt)
      throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email before signing in');
    await tx.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockUntil: null, lastLoginAt: new Date() },
    });
    const count = await tx.refreshSession.count({
      where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } },
    });
    if (count >= MAX_SESSIONS) {
      const oldest = await tx.refreshSession.findFirst({
        where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'asc' },
      });
      if (oldest)
        await tx.refreshSession.update({
          where: { id: oldest.id },
          data: { revokedAt: new Date() },
        });
    }
    await tx.refreshSession.create({
      data: {
        userId: user.id,
        tokenHash,
        familyId,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        userAgent: userAgent?.slice(0, 300),
      },
    });
    return tx.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { id: true, orgId: true, role: true, name: true, email: true, sessionVersion: true },
    });
  });
  return issue(safe, refreshToken);
}
export async function refresh(rawToken: string | undefined, userAgent?: string) {
  if (!rawToken) throw new AppError(401, 'UNAUTHENTICATED', 'Refresh session missing');
  const tokenHash = hashToken(rawToken);
  const current = await prisma.refreshSession.findUnique({
    where: { tokenHash },
    include: { user: { include: { organization: { select: { status: true } } } } },
  });
  if (!current) throw new AppError(401, 'UNAUTHENTICATED', 'Refresh session is invalid');
  if (current.user.status !== 'ACTIVE' || current.user.organization.status !== 'ACTIVE') {
    await prisma.refreshSession.updateMany({
      where: { familyId: current.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new AppError(401, 'UNAUTHENTICATED', 'Account is unavailable');
  }
  const nextToken = createRefreshToken();
  const nextHash = hashToken(nextToken);
  const result = await prisma.$transaction(async (tx) => {
    await lockUser(tx, current.userId);
    await tx.$queryRaw`SELECT "id" FROM "RefreshSession" WHERE "id"=${current.id}::uuid FOR UPDATE`;
    const locked = await tx.refreshSession.findUnique({ where: { id: current.id } });
    if (!locked) return { kind: 'invalid' as const };
    if (locked.revokedAt) {
      if (
        locked.graceUntil &&
        locked.graceUntil > new Date() &&
        locked.userAgent === (userAgent?.slice(0, 300) ?? null) &&
        locked.replacedByEncryptedToken
      ) {
        const replacement =
          locked.replacedByHash &&
          (await tx.refreshSession.findUnique({ where: { tokenHash: locked.replacedByHash } }));
        if (replacement && !replacement.revokedAt && replacement.expiresAt > new Date())
          return {
            kind: 'grace' as const,
            token: decryptRefreshToken(locked.replacedByEncryptedToken),
          };
        return { kind: 'invalid' as const };
      }
      await tx.refreshSession.updateMany({
        where: { familyId: locked.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return { kind: 'replay' as const };
    }
    if (locked.expiresAt <= new Date()) return { kind: 'expired' as const };
    const now = new Date();
    await tx.refreshSession.update({
      where: { id: locked.id },
      data: {
        revokedAt: now,
        replacedByHash: nextHash,
        replacedByEncryptedToken: encryptRefreshToken(nextToken),
        graceUntil: new Date(now.getTime() + REFRESH_GRACE_MS),
      },
    });
    await tx.refreshSession.create({
      data: {
        userId: current.userId,
        tokenHash: nextHash,
        familyId: current.familyId,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        userAgent: userAgent?.slice(0, 300),
      },
    });
    return { kind: 'rotated' as const, token: nextToken };
  });
  if (result.kind === 'replay') {
    throw new AppError(401, 'REFRESH_REUSE_DETECTED', 'Session expired. Please sign in again.');
  }
  if (result.kind === 'expired') {
    await prisma.refreshSession.update({
      where: { id: current.id },
      data: { revokedAt: new Date() },
    });
    throw new AppError(401, 'UNAUTHENTICATED', 'Refresh session expired');
  }
  if (result.kind === 'invalid')
    throw new AppError(401, 'UNAUTHENTICATED', 'Refresh session is invalid');
  return issue(
    {
      id: current.user.id,
      orgId: current.user.orgId,
      role: current.user.role,
      name: current.user.name,
      email: current.user.email,
      sessionVersion: current.user.sessionVersion,
    },
    result.token,
  );
}
export async function logout(rawToken?: string) {
  if (!rawToken) return;
  const session = await prisma.refreshSession.findUnique({
    where: { tokenHash: hashToken(rawToken) },
  });
  if (!session) return;
  await prisma.$transaction(async (tx) => {
    await lockUser(tx, session.userId);
    await tx.refreshSession.updateMany({
      where: { familyId: session.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });
}
