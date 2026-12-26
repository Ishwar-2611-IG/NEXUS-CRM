import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ACCESS_TOKEN_TTL_SECONDS } from '../constants.js';
export interface AccessClaims {
  sub: string;
  orgId: string;
  role: string;
  sessionVersion?: number;
}
export function signAccessToken(claims: AccessClaims) {
  return jwt.sign(claims, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}
export function verifyAccessToken(token: string) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  }) as AccessClaims;
}
export function createRefreshToken() {
  return crypto.randomBytes(64).toString('base64url');
}
export function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function encryptRefreshToken(token: string) {
  const key = crypto
    .createHash('sha256')
    .update(env.REFRESH_TOKEN_ENCRYPTION_KEY || env.JWT_ACCESS_SECRET)
    .digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return [
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}
export function decryptRefreshToken(value: string) {
  const [ivPart, tagPart, dataPart] = value.split('.');
  if (!ivPart || !tagPart || !dataPart) throw new Error('Invalid encrypted refresh token');
  const key = crypto
    .createHash('sha256')
    .update(env.REFRESH_TOKEN_ENCRYPTION_KEY || env.JWT_ACCESS_SECRET)
    .digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivPart, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataPart, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
