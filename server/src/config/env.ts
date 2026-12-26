import 'dotenv/config';
import { z } from 'zod';
const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    HOST: z.string().min(1).default(process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'),
    DATABASE_URL: z.string().min(1),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_ISSUER: z.string().default('nexus-crm-api'),
    JWT_AUDIENCE: z.string().default('nexus-crm-client'),
    CLIENT_URL: z
      .string()
      .url()
      .refine((value) => {
        try {
          return new URL(value).origin === value;
        } catch {
          return false;
        }
      }, 'Use the exact origin without a path or trailing slash'),
    COOKIE_SECURE: z
      .string()
      .default('false')
      .transform((v) => v === 'true'),
    TRUST_PROXY: z.string().default('false'),
    LOG_LEVEL: z.string().default('info'),
    REDIS_URL: z.preprocess((value) => value === '' ? undefined : value, z.string().url().optional()),
    EMAIL_PROVIDER: z.enum(['resend', 'brevo']).default('resend'),
    BREVO_API_KEY: z.preprocess((value) => value === '' ? undefined : value, z.string().min(1).optional()),
    BREVO_FROM_EMAIL: z.preprocess((value) => value === '' ? undefined : value, z.string().email().optional()),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().email().optional(),
    REFRESH_TOKEN_ENCRYPTION_KEY: z.string().min(32).optional(),
    METRICS_TOKEN: z.string().min(32).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.NODE_ENV === 'production') {
      const keys = ['JWT_ACCESS_SECRET', 'REFRESH_TOKEN_ENCRYPTION_KEY', 'METRICS_TOKEN'] as const;
      for (const key of keys) {
        if (
          v[key]?.startsWith('replace-with-') ||
          keys.some((other) => other !== key && v[key] && v[key] === v[other])
        ) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: 'Use an independent production secret',
          });
        }
      }
      if (!v.CLIENT_URL.startsWith('https://'))
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CLIENT_URL'],
          message: 'CLIENT_URL must use HTTPS in production',
        });
      if (!v.REDIS_URL)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['REDIS_URL'],
          message: 'REDIS_URL is required in production for shared rate limiting',
        });
      if (v.EMAIL_PROVIDER === 'brevo' && !v.BREVO_API_KEY)
        ctx.addIssue({ code: 'custom', path: ['BREVO_API_KEY'], message: 'BREVO_API_KEY is required for Brevo' });
      if (v.EMAIL_PROVIDER === 'brevo' && !v.BREVO_FROM_EMAIL)
        ctx.addIssue({ code: 'custom', path: ['BREVO_FROM_EMAIL'], message: 'BREVO_FROM_EMAIL is required for Brevo' });
      if (v.EMAIL_PROVIDER === 'resend' && !v.RESEND_API_KEY)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['RESEND_API_KEY'],
          message: 'RESEND_API_KEY is required in production',
        });
      if (v.EMAIL_PROVIDER === 'resend' && !v.EMAIL_FROM)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['EMAIL_FROM'],
          message: 'EMAIL_FROM is required in production',
        });
      if (!v.REFRESH_TOKEN_ENCRYPTION_KEY)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['REFRESH_TOKEN_ENCRYPTION_KEY'],
          message: 'REFRESH_TOKEN_ENCRYPTION_KEY is required in production',
        });
      if (!v.METRICS_TOKEN)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['METRICS_TOKEN'],
          message: 'METRICS_TOKEN is required in production',
        });
      if (!v.COOKIE_SECURE)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['COOKIE_SECURE'],
          message: 'COOKIE_SECURE must be true in production',
        });
    }
  });
const parsed = schema.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
export const env = parsed.data;
