# Database design

PostgreSQL is the system of record and Prisma is the application ORM. Every CRM entity carries an `orgId`; service-layer queries always scope by the authenticated user's organization. SALES_REP queries are additionally scoped to record ownership/assignment.

The `20261115010000_security_hardening` migration adds PostgreSQL triggers that reject cross-organization assignees, owners, company/contact relationships, task links and activity references. Tenant ownership (`orgId`) is immutable for users and CRM records through normal row updates. These triggers protect writes even if a future application code path omits an organization check.

`AccountToken` stores only SHA-256 hashes of single-use email-verification and password-reset tokens. `RefreshSession` stores only refresh-token hashes, plus a short-lived encrypted replacement token solely for concurrent refresh idempotency.

Apply migrations with `npm --workspace server run db:deploy`. Do not edit an already-applied migration; create a new timestamped migration for future schema changes. Use a separate disposable PostgreSQL database for integration tests.

The December session migration initializes `User.sessionVersion` at zero. Password resets increment it in the same transaction as refresh-session revocation. The API checks the current version on authenticated requests.
