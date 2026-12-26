# Deployment checklist

## Required services
- Node.js 22.22.2+ (22.x) or 24.15+ (24.x) runtime for Express API.
- Managed PostgreSQL with TLS/private networking and a least-privilege application user.
- Redis for shared rate-limit counters (required in production).
- Brevo or Resend transactional email account with a verified sending identity; authenticate your own sending domain for production.
- Static frontend hosting with HTTPS.

## Required production environment
- NODE_ENV=production
- DATABASE_URL (private TLS PostgreSQL)
- JWT_ACCESS_SECRET (32+ random chars from secret manager)
- REFRESH_TOKEN_ENCRYPTION_KEY (32+ random chars, independent from JWT secret)
- CLIENT_URL (exact HTTPS frontend origin)
- COOKIE_SECURE=true
- TRUST_PROXY set only to the exact ingress topology
- REDIS_URL
- METRICS_TOKEN (32+ random chars; scrape `/metrics` with `Authorization: Bearer ...`)
- EMAIL_PROVIDER=brevo with BREVO_API_KEY and BREVO_FROM_EMAIL, or EMAIL_PROVIDER=resend with RESEND_API_KEY and EMAIL_FROM (default)
- LOG_LEVEL=info

Keep credentials server-side. Select Brevo for HTTPS transactional delivery on hosts that block SMTP. Test the sender, delivery and verification/reset links before release. To return to Resend, select `EMAIL_PROVIDER=resend` with its valid configuration. There is no automatic provider retry or fallback to avoid duplicate messages.

Serve `client/dist` with a fallback to `index.html` for client routes and forward `/api/v1` to Express. Serve the UI and API on the same site for the Lax refresh cookie. Start the built API with `npm --workspace server start`.

## Release procedure
1. Run `npm ci` and `npm run typecheck`, `npm run build`, `npm test` in CI.
2. Apply `npm --workspace server run db:deploy` as a release job after backup.
3. Verify email verification, reset token one-time use, password reset session revocation and refresh concurrency in staging.
4. Verify cross-tenant insert/update rejection at PostgreSQL level and tenant isolation integration tests.
5. Verify `/health`, `/ready`, login, refresh, logout, CRUD and all role dashboards.
6. Confirm Redis-backed rate limits persist across multiple API instances.
7. Scrape authenticated `/metrics`; configure alerting on 5xx rate, latency, Redis/PostgreSQL readiness and email delivery. Verify logs, backups and a tested restore.
8. Complete independent security assessment before handling sensitive client production data.

Never expose the database or Redis publicly. Use TLS, private networking, secret management, backup retention and tested recovery.
