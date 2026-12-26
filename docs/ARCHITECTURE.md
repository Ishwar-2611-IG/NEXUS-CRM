# Nexus CRM architecture

## Architecture style
Modular monolith: React SPA -> Express API -> application modules -> Prisma -> PostgreSQL.
AI scoring, LLM workflows, and queue workers are future separately deployable components, introduced
only when core business workflows and observability are stable.

## Trust boundaries
1. Browser data is untrusted; Zod validates request bodies.
2. Access JWT is verified with a fixed HS256 algorithm, issuer and audience.
3. Authorization checks roles on the API, never trusts UI visibility.
4. Every tenant-owned query includes authenticated `orgId`; request payloads cannot choose orgId.
5. Prisma relations and database constraints enforce referential integrity.
6. Sensitive fields are selected explicitly and secrets are redacted from logs.

## Session lifecycle
Access JWT: 15 minutes. Refresh token: 64 random bytes, SHA-256 hash stored in PostgreSQL, seven-day
expiry, HttpOnly/SameSite=Lax cookie, Secure in production. Rotation revokes old session and creates
replacement in a transaction. Concurrent refreshes can reuse the same live replacement for ten seconds. Reuse after the grace period revokes the family. Password reset increments the user’s session version and invalidates earlier access tokens. Browser stores access token
in memory only. Refresh endpoint requires X-Requested-With header and exact-origin CORS.

## API
Base `/api/v1`; JSON success `{success:true,data,meta?}`; error `{success:false,error:{code,message}}`.

## Tenant rule
For each tenant-owned resource, query using both resource identifier and `orgId` from the authenticated
request. Never expose unrestricted Prisma delegates to controllers. Add cross-tenant negative tests for
all new resource endpoints.
