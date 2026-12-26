# API reference (v1)

Base URL: `/api/v1`. Protected endpoints require `Authorization: Bearer <access-token>`. Success responses use `{ success: true, data, meta? }`; errors use `{ success: false, error: { code, message } }`.

## Authentication and account lifecycle
All browser POST endpoints below require the exact configured `Origin` and `X-Requested-With: XMLHttpRequest` header.

- `POST /auth/register` – `{ organizationName, name, email, password }`; creates an organization and first ADMIN, then sends an email verification link. Returns `202`; it does not create a signed-in session.
- `POST /auth/verify-email` – `{ token }`; consumes a single-use verification token.
- `POST /auth/resend-verification` – `{ email }`; sends another verification link when appropriate. Response is intentionally generic.
- `POST /auth/login` – `{ email, password }`; requires a verified email, sets an HttpOnly refresh cookie and returns an access token + user.
- `POST /auth/forgot-password` – `{ email }`; sends a password-reset link when appropriate. Response is intentionally generic to reduce account enumeration.
- `POST /auth/reset-password` – `{ token, password }`; consumes a one-time token, updates the password and invalidates existing access tokens and revokes all active refresh sessions.
- `POST /auth/refresh` – rotates the refresh cookie. Concurrent refresh requests within the short grace window receive the same rotated token.
- `POST /auth/logout` – revokes the current refresh session.
- `GET /auth/me` – current authenticated user.

Password policy for new passwords and resets: at least 12 characters, up to 72 UTF-8 bytes, and must include letters and numbers. Existing passwords remain valid for login.

## CRM resources
For each of `leads`, `contacts`, `companies`, `deals`, `tasks`:
- `GET /<resource>?page=1&limit=20&search=...` – tenant-scoped, paginated list.
- `GET /<resource>/:id` – retrieve one record within the current tenant and ownership scope.
- `POST /<resource>` – create a validated record.
- `PATCH /<resource>/:id` – update an allowlisted set of fields.
- `DELETE /<resource>/:id` – soft archive (ADMIN or MANAGER only).

ADMIN and MANAGER access organization records. SALES_REP access is limited to records assigned to or owned by that representative. PostgreSQL triggers independently reject cross-organization relationship writes.

## Dashboard and operations
- `GET /dashboard` – role-scoped counts, open deal pipeline by stage, latest activities and a 30-day daily activity series grouped in the organization's timezone. The response includes `scope`, `openAmounts` keyed by currency, and `pipeline[stage].amounts` keyed by currency. The scalar `totalPipelineValue` and stage `amount` are null if the corresponding total spans multiple currencies.
- `GET /health` – liveness endpoint.
- `GET /ready` – PostgreSQL and Redis readiness check.
- `GET /metrics` – Prometheus-format HTTP request/error/duration metrics; requires `Authorization: Bearer <METRICS_TOKEN>`.

## Resource payloads
Lead: `firstName`, `lastName`, optional `email`, `phone`, `companyName`, `source`, `status`, `estimatedValue`, `notes`, `assignedToId` (ADMIN/MANAGER only).
Contact: `firstName`, `lastName`, optional `email`, `phone`, `title`, `companyId`.
Company: `name`, optional `website`, `industry`, `size`.
Deal: `title`, `amount`, optional `currency`, `stage`, `probability`, `expectedCloseDate`, `companyId`, `contactId`.
Task: `title`, optional `description`, `status`, `priority`, `dueAt`, `assigneeId`, `relatedType`, `relatedId`.

Enum values are uppercase API values (e.g. `NEW`, `QUALIFIED`, `PROPOSAL`, `IN_PROGRESS`).
