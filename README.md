# Nexus CRM

Multi-tenant CRM SaaS foundation built with React, TypeScript, Node.js, Express, PostgreSQL and Prisma.

## Requirements
- Node.js 22.22.2+ (22.x) or 24.15+ (24.x) and npm 10+
- Docker Desktop for local PostgreSQL and Redis, or managed equivalents
- Brevo or Resend transactional email account; use a verified, authenticated sender domain for production

## Local setup (Windows / macOS / Linux)

1. Start PostgreSQL and Redis from the project root:
   ```bash
   docker compose up -d postgres redis
   ```
2. Install dependencies and copy environment files:
   ```bash
   npm ci
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```
   On Windows PowerShell use `Copy-Item server/.env.example server/.env` and `Copy-Item client/.env.example client/.env`.
3. Check `server/.env`. The example values match the included local Docker Compose services. Change the JWT and refresh-encryption secrets before using real accounts.
4. Generate Prisma Client and apply migrations:
   ```bash
   npm --workspace server run db:generate
   npm --workspace server run db:deploy
   ```
5. Start the application:
   ```bash
   npm run dev
   ```

Frontend: http://localhost:5173 · API: http://localhost:5000/api/v1 · Liveness: http://localhost:5000/health · Readiness: http://localhost:5000/ready

Register the first organization in the UI. Its creator becomes ADMIN. In local development, if `EMAIL_PROVIDER=resend` and `RESEND_API_KEY` is empty, verification and password-reset links are written to the server log. Do not use this email mode in production.

## Useful commands
```bash
npm run typecheck
npm run build
npm test
npm --workspace server run db:studio
```
For service integration tests, set `DATABASE_URL` to a disposable migrated PostgreSQL database, `REDIS_URL` to a test Redis instance, and both `RUN_DB_TESTS=1` and `RUN_REDIS_TESTS=1`. Then run `npm test`. For the browser workflow, run `npm run build`, `npx playwright install chromium`, and `npm run test:e2e` with the same test database. The browser suite starts its own local API and preview server. Set `E2E_API_PORT` and `E2E_WEB_PORT` if their defaults are occupied.

## Security and production
See `docs/SECURITY.md`, `docs/DEPLOYMENT.md` and `docs/VALIDATION_STATUS.md`. Production requires HTTPS, secure cookies, private TLS PostgreSQL, Redis-backed shared rate limits, a configured transactional email sender, secrets management, authenticated metrics scraping, backups and tested restore procedures. An independent security assessment is a release gate. No application can honestly guarantee zero vulnerabilities.

## Scope
The project includes multi-tenant CRM records, role-aware dashboards, authentication/session controls, email verification and password recovery. Account lifecycle emails use the configured Brevo or Resend HTTPS API. CRM marketing/outbound email campaigns, AI lead scoring, AI assistant, workflow automation, billing and real-time notifications are not implemented and remain future modules.

## Current release status
See [the validation report](docs/VALIDATION_STATUS.md) for the release findings, test environment and results. The [deployment checklist](docs/DEPLOYMENT.md) covers the remaining checks on your hosting infrastructure.
