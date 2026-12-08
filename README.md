# The Process — trading journal

A modern trading journal ("THE PROCESS") built on Next.js (App Router,
TypeScript) with a dedicated Node.js/Express backend and Supabase for
authentication and persistence. The marketing pages from the original
single-file site are preserved as the public site.

## Architecture

```
┌─────────────────┐     /api/* (proxied)     ┌─────────────────┐
│   Frontend      │ ──────────────────────▶ │   Backend       │
│  (Next.js 16)   │ ◀────────────────────── │  (Express + TS) │
└─────────────────┘   JSON {ok, data}       └────────┬────────┘
                                                     │
                              Supabase Auth (JWT)    │  Supabase Postgres
                                                     ▼  (service role)
```

- **Frontend** (`Frontend/`): Next.js 16 App Router, React 19, TypeScript 7.
  Marketing pages use the original CSS; the authenticated app uses a dark-mode
  design system in `styles/app.css`. All browser data calls go through
  `/api/*` which Next rewrites to the backend.
- **Backend** (`Backend/`): Express 5 + TypeScript. Owns the Supabase
  *service-role* client, verifies the caller's Supabase access token (JWT),
  scopes every query to the authenticated user, and serves REST endpoints for
  trades, journal, goals, profile, and analytics. Runs DB migrations.
- **Database**: Supabase (Postgres). RLS policies isolate rows by `auth.uid()`.
  The backend bypasses RLS via the service role and enforces ownership by the
  verified JWT `sub`. Migrations live in `Backend/migrations/`.

## Stack

| Area | Technology |
| --- | --- |
| Frontend rendering | React Server Components on Next.js (App Router, TypeScript) |
| Fonts | `next/font` Inter, self-hosted, `display: swap` |
| Marketing design | Original CSS in [Frontend/app/globals.css](Frontend/app/globals.css) |
| App design system | Scoped tokens/components in [Frontend/styles/app.css](Frontend/styles/app.css) |
| Auth (frontend) | Supabase Auth via `@supabase/ssr` |
| API server | Node.js + Express 5 + TypeScript |
| Database | Supabase Postgres (RLS, see [Backend/migrations](Backend/migrations)) |
| Tests | Vitest (domain logic in `Backend/src/domain` and `Frontend/lib/domain`) |

## Commands

Run everything from the repo root or from each workspace:

```bash
# Frontend
cd Frontend
npm install
npm run dev          # dev server (proxies /api to BACKEND_URL)
npm run build        # production build (type-checks)
npm start            # serve the production build
npm run typecheck
npm test             # unit tests for trade domain logic

# Backend
cd Backend
npm install
cp .env.example .env # fill in SUPABASE_URL, SERVICE_ROLE_KEY, JWT_SECRET, DATABASE_URL
npm run migrate      # apply SQL migrations to the database
npm run dev          # tsx watch on :4000
npm run build        # tsc → dist/
npm start            # node dist/index.js
npm run typecheck
npm test             # unit + integration + authorization tests
```

## Production deployment

1. **Build** both workspaces: `cd Frontend && npm ci && npm run build`, then
   `cd ../Backend && npm ci && npm run build`. `npm run build` in the frontend
   fetches the Inter font at build time, so the build machine needs outbound
   HTTPS to `fonts.googleapis.com` (or self-host the font with
   `next/font/local`).
2. **Configure** the backend environment (`.env`): `PORT`, `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `DATABASE_URL` (only for
   migrations) and `CORS_ORIGIN` (defaults to `http://localhost:3000` in
   development and to **no cross-origin access** when `NODE_ENV=production`).
   The frontend should keep `BACKEND_URL` pointed at the API origin.
3. **Migrate** before starting the API: `cd Backend && npm run migrate`. The
   runner is forward-only, records applied files in `public.schema_migrations`
   and wraps each file in a transaction.
4. **Run** `node Backend/dist/index.js` under a process manager. The server
   handles `SIGTERM`/`SIGINT` gracefully (stops accepting connections, exits
   within a 10 s watchdog) and bounds header/request time.
5. **Probe** with `GET /health` (liveness) and `GET /ready` (readiness). Point
   the platform's readiness check at `/ready` and its liveness check at
   `/health`.
6. **HTTPS** terminates at the platform/proxy. The API trusts one proxy hop
   (`trust proxy = 1`) and the frontend sends HSTS in production.

### Rollback

- Application: redeploy the previous frontend/backend release (keep the prior
  build artifact); no database change is required for application rollback.
- Database: migrations are forward-only by design. If a release includes a
  destructive schema change, take a Supabase backup/snapshot first and restore
  it — do not edit an applied migration file.
- Health/verification after a rollback: `GET /health`, `GET /ready`, then a
  single authorized `GET /api/me`.

### Backup and recovery

- Enable Supabase automated backups (Project Settings → Database) and take a
  manual snapshot before running migrations that alter existing columns.
- Recovery: restore the snapshot in Supabase, then redeploy the backend
  release that matches the restored schema.

## Continuous integration

`.github/workflows/ci.yml` runs on every push/PR:

- frontend: `npm ci`, typecheck, tests, production build, `npm audit --audit-level=high`
- backend: `npm ci`, typecheck, tests, `tsc` build, `npm audit --audit-level=high`

## Testing notes

- `Backend/src/app.test.ts` covers routing/auth/validation and the public
  probes; `Backend/src/routes/authorization.test.ts` proves user A cannot read,
  update, delete or link to user B's records using an in-memory query builder
  fake; `Backend/src/lib/db-error.test.ts` proves raw database errors never
  reach clients.
- `Frontend/lib/api/client.test.ts` proves failed requests never yield a
  payload and that a 401 emits a single session-recovery event.
- Tests require no database or network access.

## Environment variables

### Frontend (`.env.local`)
```
NEXT_PUBLIC_SUPABASE_URL=          # Supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=     # Supabase anon key
BACKEND_URL=http://localhost:4000  # API server (used by Next rewrites)
```

### Backend (`.env`)
```
PORT=4000
SUPABASE_URL=                      # same as NEXT_PUBLIC_SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY=         # Project Settings → API → service_role
SUPABASE_JWT_SECRET=               # Project Settings → API → JWT Secret
DATABASE_URL=                      # Supabase → Database → Connection string (for migrations)
CORS_ORIGIN=*                      # allowed browser origins (default: all)
```

## Supabase setup

1. Copy the frontend and backend `.env.example` files to `.env.local`/`.env`
   and fill in the values from **Project Settings → API** in the Supabase dashboard.
2. Run the migrations from the backend:
   ```bash
   cd Backend && npm run migrate
   ```
   This applies `Backend/migrations/0001_init.sql` which creates `profiles`,
   `trades`, `journal_entries`, and `goals` tables with RLS policies that
   pin every row to `auth.uid()`.
3. The `handle_new_user` trigger keeps `profiles.full_name` in sync with
   `auth.users.raw_user_meta_data.full_name`.
4. Health probes:
   - `GET /health` — liveness only (no database access), safe for load balancers.
   - `GET /api/health` — the same liveness probe through the frontend proxy.
   - `GET /ready` — readiness; checks Supabase connectivity (cached for 10 s) and
     returns `503` with `data.database` = `not_configured` | `unreachable` until
     the data store is reachable.

## Route structure

```
Frontend/app/
  layout.tsx            # <html>/<head>, fonts, global CSS
  (marketing)/          # public marketing pages (/, about, services, blog, contact)
  (auth)/               # sign-in / sign-up (no dashboard chrome, no footer)
  (app)/                # authenticated shell: dashboard, trades, journal, analytics, goals, settings
Frontend/components/
  AuthShell.tsx         # two-column auth layout
  AppShell.tsx          # authenticated sidebar + topbar shell
  ui.tsx                # shared primitives (Field, StatCard, PageHeader, …)
Frontend/lib/
  api/client.ts         # typed fetch wrapper with Bearer token injection
  auth.ts               # centralized client auth service (signIn, signUp, signOut)
  validation.ts         # client-side validation schemas
  domain/trades.ts      # preview P&L + formatters (client-side only)
  data/                 # backend HTTP data access (per-user isolation)
Backend/src/
  domain/trades.ts      # authoritative P&L + analytics (tested, shared with API)
  routes/*.routes.ts    # REST endpoints: /api/trades, /api/journal, /api/goals, /api/profile, /api/analytics/summary, /api/me, /health
  middleware/auth.ts    # verifies Supabase JWT, attaches req.userId
  db/supabase.ts        # memoised service-role client
  db/migrate.ts         # forward-only migration runner
```

## API endpoints (all `/api/*` prefixed, require `Authorization: Bearer <access_token>`)

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health`, `/api/health` | Liveness probe (public, no database access) |
| GET | `/ready` | Readiness probe incl. cached Supabase check (503 when not ready) |
| GET | `/me` | Identity from verified token |
| GET/POST | `/trades` | List / create trades |
| GET/PATCH/DELETE | `/trades/:id` | Read / update / delete one trade |
| GET/POST | `/journal` | List / create journal entries |
| PATCH/DELETE | `/journal/:id` | Update / delete journal entry |
| GET/POST | `/goals` | List / create goals |
| PATCH/DELETE | `/goals/:id` | Update / delete goal |
| GET/PATCH | `/profile` | Read / upsert user preferences |
| GET | `/analytics/summary?period=...` | Aggregated stats, monthly series, groups, buy vs sell, recent trades |

All write endpoints recompute P&L and result server-side from the economic
inputs; client-supplied `pnl`/`result` are ignored. Journal entries may only
reference a trade owned by the caller (checked server-side).

All responses use the `{ ok, data }` / `{ ok, error }` envelope. Database
errors are mapped to safe messages and appropriate 4xx statuses; raw driver
messages are logged server-side and never returned to clients.

### Rate limiting and headers

- The API applies a global limit of **300 requests / minute / IP** (HTTP 429
  with the standard `RateLimit` headers).
- `helmet` sets security response headers on every API response.
- The frontend sets `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy` and `Permissions-Policy` for every route, plus HSTS and a
  Content-Security-Policy in production builds (`Frontend/next.config.ts`).

## Development notes

- The frontend `TradeJournalModal` shows a live P&L preview using the local
  `computeTradePnl` (major units, cents internally). The authoritative value
  is computed by the backend on save.
- Run `npm run test` in both workspaces to execute the domain logic tests.
- The middleware at `Frontend/middleware.ts` handles session refresh and
  route protection; it passes `/api/*` through to the backend proxy.# leo3
