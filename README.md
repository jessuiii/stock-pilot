# StockPilot — Inventory & Procurement Management Platform

Enterprise-grade inventory and procurement system: an **immutable inventory ledger**,
a **purchase-order approval workflow**, RBAC with warehouse scoping, audit logging,
analytics, and notifications.

| | Stack |
|---|---|
| **Frontend** (`web/`) | Angular 20 · Angular Material (M3) · RxJS + Signals · Reactive Forms · Chart.js |
| **Backend** (`api/`) | Laravel 12 · PHP 8.4 · REST · Sanctum (token mode) · Policies · Form Requests · Queues · Events · Notifications |
| **Database** | Supabase Postgres (Supavisor pooler) |
| **Storage** | Supabase Storage (private buckets, signed URLs) |
| **Deploy** | Web → Vercel · API → Laravel Cloud / Render · DB → Supabase |

The full architecture, ERD, schema, API contracts and roadmap live in [`docs/`](docs/).
Start with [docs/00-overview.md](docs/00-overview.md).

## Monorepo layout

```
php-project/
├── api/      Laravel 12 REST API
├── web/      Angular 20 SPA
└── docs/     Architecture & design blueprint (Phases 1–5)
```

## Prerequisites

- PHP 8.4 + Composer 2
- Node 20+ + npm
- A Supabase project (Postgres + Storage), or a local Postgres 15+
- Redis (for queues/cache) — optional locally

> **Why not SQLite locally?** The schema uses Postgres-specific features (jsonb,
> partial unique indexes, generated columns, an append-only ledger trigger), so a
> real Postgres is required. See [docs/01-architecture-and-schema.md](docs/01-architecture-and-schema.md).

## Backend — `api/`

```bash
cd api
cp .env.example .env
php artisan key:generate
# Edit .env: set DB_* to your Supabase pooler connection (port 6543).
php artisan migrate          # once the DB is reachable
php artisan serve            # http://localhost:8000
# Separately, when queues are in play:
php artisan queue:work
```

Health check: `GET http://localhost:8000/api/v1/health`
API docs (Swagger UI): `http://localhost:8000/docs/api`

## Frontend — `web/`

```bash
cd web
npm install
npm start                    # http://localhost:4200  (proxies to the API base URL)
```

The API base URL is configured in `web/src/environments/environment.ts`
(`environment.prod.ts` for production builds on Vercel).

## Current status

Built so far (**M0 — foundations**):
- Laravel 12 app with Sanctum, spatie/permission, model-states, query-builder,
  auditing, Scramble (OpenAPI); standard response envelope; centralized exception
  handler; health endpoint; CORS; Supabase pooler + storage configuration.
- Angular 20 app with a branded Material 3 theme, app shell (sidenav + topbar),
  HTTP interceptors (auth/loading/error), in-memory token store, signal services,
  dashboard with live API status, lazy routing, 404.

Roadmap and milestones: [docs/05-roadmap-and-deployment.md](docs/05-roadmap-and-deployment.md).
Next up: **M1 — Auth & RBAC**.
