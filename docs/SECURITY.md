# Security controls and release gate

## Implemented in this release candidate
- bcrypt password hashing (cost 12), generic invalid-credential responses, account lockout and email verification before sign-in.
- Single-use, hashed email-verification and password-reset tokens (delivered in URL fragments so tokens are not sent in HTTP request paths); reset tokens expire after 30 minutes and reset invalidates previous access tokens and revokes active refresh sessions.
- Short-lived JWT access tokens with pinned HS256 algorithm, issuer and audience.
- Opaque refresh tokens stored as SHA-256 hashes; row-locked rotation, 10-second encrypted idempotency grace for concurrent tabs with matching User-Agent, and family revocation outside the grace window.
- HttpOnly refresh cookie, exact CORS origin, same-origin custom-header check, Helmet, body limits, Zod strict validation, centralized errors and redacted logging.
- PostgreSQL trigger-based tenant integrity for record ownership, assignees, company/contact links, task relationships and activity actors/entities.
- Organization-scoped service queries and sales-representative ownership restrictions.
- Redis-backed shared rate limits are mandatory in production; local in-memory fallback is development/test only. Authenticated Prometheus-format request/error/duration metrics and database/Redis readiness checks are exposed for monitoring.
- Dashboard daily activity uses a 30-day database aggregation; representative activity is scoped to that representative.

## Required production configuration
Set NODE_ENV=production, DATABASE_URL to private TLS PostgreSQL, JWT_ACCESS_SECRET and REFRESH_TOKEN_ENCRYPTION_KEY from a secret manager, CLIENT_URL, COOKIE_SECURE=true, TRUST_PROXY to the exact ingress topology, REDIS_URL, EMAIL_PROVIDER and its matching server-side sender/API credentials (see deployment checklist), METRICS_TOKEN and LOG_LEVEL. Never commit secrets.

## Release gate (must be completed by the deploying organization)
- Run migrations and full build/tests against an isolated PostgreSQL database and Redis instance.
- Validate email deliverability, domain authentication (SPF/DKIM/DMARC), link origin and token expiry in staging.
- Configure database backups and prove restoration; monitor database, Redis, API latency/errors, queue/email failures and rate-limit behavior.
- Run dependency/container scanning, SAST/DAST, load testing and an independent penetration test.
- Review privacy, data retention/export/deletion, audit-log retention, incident response and disaster recovery.

No software can honestly be guaranteed to have zero vulnerabilities. This repository is a hardened release candidate, not a security certification. An independent security assessment remains outstanding until a qualified external assessor completes it.

## Authorization matrix
- ADMIN and MANAGER: organization-wide CRM record read/write; archive permitted.
- SALES_REP: only assigned/owned leads, contacts, companies, deals and tasks; cannot reassign or archive records.
- Every service query is scoped by orgId; PostgreSQL triggers reject cross-organization relationship writes even when a future code path omits a service check.
