import { z } from 'zod';
const email = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
const password = z
  .string()
  .min(12)
  .max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number')
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Password must fit within 72 UTF-8 bytes',
  );
export const registerSchema = z
  .object({
    organizationName: z.string().trim().min(2).max(100),
    name: z.string().trim().min(2).max(80),
    email,
    password,
  })
  .strict();
export const loginSchema = z.object({ email, password: z.string().min(1).max(128).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Invalid password length') }).strict();
export const emailSchema = z.object({ email }).strict();
export const tokenSchema = z.object({ token: z.string().min(32).max(200) }).strict();
export const resetPasswordSchema = z
  .object({ token: z.string().min(32).max(200), password })
  .strict();
