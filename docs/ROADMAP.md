# Product roadmap and delivery status

## Completed foundation in this release candidate
- React + Vite + TypeScript client and Express + TypeScript API.
- PostgreSQL + Prisma data model and tenant-scoped CRM services.
- Leads, contacts, companies, deals and tasks with search, pagination and activity records.
- Access-token authentication, refresh-token rotation, account verification and password recovery.
- Role-based CRM access, PostgreSQL tenant-integrity triggers and role-scoped dashboards.
- Redis-backed production rate limiting, operational health/readiness endpoints and authenticated request metrics.
- Local build, database migrations, integration suites and release checks are recorded in `VALIDATION_STATUS.md`. Hosted CI is configured in `.github/workflows/ci.yml`.

## Next product capabilities
- Team invitation and organization/user administration.
- Record detail pages, import/export, pipeline Kanban and configurable sales workflows.
- AI lead scoring with explainability, CRM-grounded customer summaries and evaluation datasets.
- Workflow automation, event/outbox processing and real-time notifications.
- Subscription plans, metering, billing and organization settings.

## Release and operations gates
- Execute all CI checks against PostgreSQL and Redis; complete end-to-end and load testing.
- Configure production email domain, secrets management, monitoring/alerting, backups and restore drills.
- Complete dependency/container scanning, SAST/DAST and an independent penetration test.
- Complete privacy, data retention/export/deletion, audit retention, incident response and disaster recovery reviews.

Product roadmap items are not represented as implemented. See `VALIDATION_STATUS.md` and `SECURITY.md` before client deployment.
