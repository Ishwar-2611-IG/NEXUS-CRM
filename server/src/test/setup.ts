process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@127.0.0.1:5432/nexus_test';
process.env.JWT_ACCESS_SECRET ??= 'test-secret-with-more-than-thirty-two-characters';
process.env.JWT_ISSUER ??= 'nexus-crm-api';
process.env.JWT_AUDIENCE ??= 'nexus-crm-client';
process.env.CLIENT_URL ??= 'http://localhost:5173';
process.env.COOKIE_SECURE ??= 'false';
process.env.TRUST_PROXY ??= 'false';

process.env.REFRESH_TOKEN_ENCRYPTION_KEY ??= 'test-refresh-encryption-secret-at-least-32';
process.env.METRICS_TOKEN ??= 'test-metrics-secret-at-least-thirty-two-characters';


process.env.LOG_LEVEL ??= 'silent';

