# CRM release validation

## Findings and changes

| Area | Weak point | Change |
| --- | --- | --- |
| Core CRM | The shared controllers read a resource parameter that none of the routes populated. | Bound the resource for all five entities. Added API tests that create, list, fetch, edit and archive each entity and verify the activity trail. |
| Shared-browser privacy | The query cache survived sign-out, and requests started under one account could retry under another. | Scoped queries to the signed-in identity, cleared the cache on identity changes and restricted retries to the session that started the request. |
| Session lifecycle | Password resets left issued access tokens usable. Refresh, reset and sign-out could make conflicting decisions about a session. | Added a database-backed session version, serialized credential changes and rotation per user, and checked replacement-session validity during the refresh grace period. |
| Record editing | The UI stopped after 50 results and interpreted UTC timestamps as local time during editing. Clearing optional dates or relationships could silently retain their previous value. | Added pagination, deterministic ordering, local date editing, explicit clearing and partial updates containing changed fields. |
| Reporting | The dashboard added different currencies and displayed the sum as rupees. Calendar labels could shift a day in time zones east of UTC. | Returned currency-specific totals and formatted the organization’s calendar dates in UTC. |
| Operations | CI installed floating dependencies, and the global rate limiter could return plain text. Development services listened on every network interface. | CI uses a locked install, checks production dependencies and runs PostgreSQL, Redis and browser tests. Bound local infrastructure to loopback, standardized API errors, and added Redis reconnection after a production interruption. |
| Credentials | Sample secrets passed production startup validation and response cookie headers lacked explicit log redaction. | Rejected reused and sample production keys, redacted response cookies, and applied no-store headers to API responses. |

## Local verification on December 17, 2026

The clean install used Node.js 24.21.0 and npm 11.19.0 on Windows. The initial npm audit reported 18 findings. The final clean install reported zero known advisories, including development dependencies. Prisma 7.10.1 uses the PostgreSQL driver adapter. Its configuration package pins an affected Effect version, so the root package overrides that dependency to the patched 3.22.6 release. Revisit the override when upgrading Prisma.

PostgreSQL 16 and Redis 7 ran in disposable Docker containers with local ports. All three migrations applied to an empty database. TypeScript checking, Prisma schema validation, API compilation and the Vite production build passed. The API suite covered authentication, tenant boundaries, representative ownership, currency reporting and the shared Redis counter.

| Check | Observed result |
| --- | --- |
| Clean install and dependency scan | `npm ci` succeeded with zero advisories. |
| Database | All three migrations applied on PostgreSQL 16. Prisma's schema diff found no difference between the migrated database and the model. |
| Build | Prisma validation, workspace typechecks and both production builds passed. |
| API | 24 tests passed with database and Redis tests enabled. |
| Client | 3 tests passed, including cache clearing on account changes and activity-chart dates. |
| Browser | Both Chrome workflows passed, at 1280 × 900 and 390 × 844. They registered a workspace, verified the account, signed in, created a lead, reloaded the session, edited and archived the lead, and signed out. |
| Production configuration | The compiled API started on loopback with production mode, PostgreSQL, Redis and fixture secrets. Readiness and authenticated metrics returned successfully. |

## Production acceptance

Verify the real sender domain and email delivery, ingress and cookie settings, alerts, backup restoration, expected load and the independent security review in the intended environment. The browser test uses a test verification token. Hosted CI and a live customer deployment require separate evidence.

## 26 December 2026 re-audit
See [NEXUS_PRODUCTION_REVIEW_2026-12-26.md](NEXUS_PRODUCTION_REVIEW_2026-12-26.md) for the latest verified code changes and results. Fresh migrations and schema parity, 40 automated tests, 2 browser flows, production-mode API smoke and full npm audit (zero known vulnerabilities) passed. Hosted deployment, real email, recovery and production load/security gates remain outstanding.