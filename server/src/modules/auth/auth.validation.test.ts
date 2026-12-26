import { expect, it } from 'vitest';
import { loginSchema } from './auth.validation.js';

it('rejects a login password exceeding bcrypt 72-byte limit', () => {
  expect(loginSchema.safeParse({ email: 'user@example.test', password: 'a'.repeat(73) }).success).toBe(false);
  expect(loginSchema.safeParse({ email: 'user@example.test', password: 'a'.repeat(72) }).success).toBe(true);
  expect(loginSchema.safeParse({ email: 'user@example.test', password: 'é'.repeat(37) }).success).toBe(false);
});