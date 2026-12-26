# Windows development setup (PowerShell + VS Code)

1. Install Node.js 22.22.2+ (22.x) or 24.15+ (24.x) and PostgreSQL 16+. During PostgreSQL setup, remember the database password.
2. Open PowerShell in the project root.
3. Install dependencies: `npm ci`.
4. Create the database using pgAdmin or `psql`: `CREATE DATABASE nexus_crm;`.
5. Copy the backend environment template: `Copy-Item server/.env.example server/.env`.
6. Edit `server/.env` and set `DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/nexus_crm?schema=public`.
7. Generate Prisma Client: `npm --workspace server run db:generate`.
8. Apply migrations: `npm --workspace server run db:deploy`. For future schema changes, use `npm --workspace server run db:migrate -- --name describe_change`.
9. Start frontend and backend: `npm run dev`.
10. Open `http://localhost:5173`, register your first organization, verify your email using the development link, and sign in.

For local-only development, `COOKIE_SECURE=false`. Never use this value in production. In production use HTTPS and `COOKIE_SECURE=true`.

If port 5000 is already in use, choose another `PORT` in `server/.env` and set `VITE_API_PROXY_TARGET` in `client/.env` to the same API address, such as `http://localhost:5001`.


## Start local infrastructure
From the project root run `docker compose up -d postgres redis`. Copy `server/.env.example` to `server/.env`, update the PostgreSQL credentials to match `docker-compose.yml`, and set `REDIS_URL=redis://localhost:6379`. For local email testing, leave `RESEND_API_KEY` empty: verification/reset links are written to the server development log only. Never use this development email mode in production.
