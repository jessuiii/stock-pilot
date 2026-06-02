# Phase 5 — Implementation Roadmap & Deployment

## 1. Delivery strategy: vertical slices, not horizontal layers
Build the product **one working feature at a time** (DB → API → UI → tests), so every
milestone is demoable and the riskiest pieces are proven early. Avoid building "all
migrations, then all controllers, then all screens" — that hides integration risk until
the end.

## 2. Roadmap (10 milestones)

### M0 — Foundations (repo, CI, skeletons)
- Monorepo or two repos (`api/`, `web/`). CI: lint + test on PR.
- Laravel 12 app, Sanctum (token mode), Supabase connection via **Supavisor pooler**.
- Angular 20 app, Material theme, shell layout, base interceptors.
- Standard response envelope + central exception handler. **Exit:** health check + one
  protected `GET /auth/me` works end to end through the deployed pipeline.

### M1 — Auth & RBAC (the load-bearing slice)
- Login/logout/refresh, forgot/reset/change password, throttling.
- spatie/laravel-permission + warehouse-scope column; roles & permissions seeded.
- Angular auth flow, guards, `*appHasPermission`, in-memory token + silent refresh.
- **Exit:** all five roles log in and see correctly gated nav. Deploy to staging.

### M2 — Catalog & lookups
- Products + categories: CRUD, partial-unique SKU/barcode, query DSL (filter/sort/page),
  image upload to Supabase Storage (signed URLs).
- Vendors + warehouses CRUD.
- Angular: `data-table`, product list/detail/form, the four data states.
- **Exit:** manage a real catalog with search/sort/pagination.

### M3 — Inventory ledger (the signature feature)
- `PostInventoryTransaction` (lock → append → project), adjustments, transfers.
- Immutability trigger; concurrency + invariant tests.
- Angular: stock matrix, ledger drawer with running balance, adjust/transfer dialogs.
- **Exit:** stock is always consistent under concurrent posts; ledger == projection.

### M4 — Procurement workflow
- PO state machine, items with cost snapshot, status history, separation-of-duties approve.
- Receiving posts stock via the M3 ledger service.
- Angular: PO list, PO builder (FormArray), status timeline, receive screen.
- **Exit:** full lifecycle draft → submit → approve → receive → close moves real stock.

### M5 — Events, queues, notifications
- Redis queue + worker; `LowStockDetected`, PO approved/received, vendor status events.
- In-app notification bell + optional email. **Exit:** low-stock alert fires on receipt
  that crosses no threshold, and on a sale that drops below it.

### M6 — Dashboard & analytics
- Aggregate endpoints + caching; Chart.js components themed to the palette.
- **Exit:** dashboard loads < 1s on seeded data; charts match endpoints.

### M7 — Audit logging
- owen-it/laravel-auditing on key models + explicit domain-event audits; viewer with diff.
- **Exit:** every critical action shows who/what/old/new.

### M8 — Hardening
- OpenAPI via Scramble, Swagger UI, generated TS client.
- Rate limits, security headers, CORS lock-down, error monitoring (Sentry), structured logs.
- Backups verified, restore tested. **Exit:** security review pass.

### M9 — Polish & demo data
- Seeders with realistic data, empty/loading/error states audited, responsive + a11y pass,
- README + architecture docs (these files), demo script for interviews.

## 3. Seed/demo data
A `DemoSeeder` that creates: 5 users (one per role, plus a warehouse-scoped manager),
~3 warehouses, ~12 categories, ~150 products, ~15 vendors, ~6 months of ledger history,
and ~40 POs across all states — so the dashboard and vendor performance look real on day one.

## 4. Environments
| Env | API | Web | DB |
|---|---|---|---|
| Local | `php artisan serve` / Sail | `ng serve` | Supabase local or a dev project |
| Staging | Render/Laravel Cloud (staging) | Vercel preview | Supabase staging project / branch |
| Prod | Laravel Cloud (preferred) | Vercel prod | Supabase prod project |

## 5. Deployment

### Backend — Laravel Cloud (preferred) or Render
- **Web** process + **separate queue worker** process + **scheduler** (`schedule:run`).
- Env: `DB_*` → Supavisor pooler host, port **6543**, `sslmode=require`;
  disable persistent prepared statements (transaction-mode pooling):
  `DB_*` with `PDO::ATTR_EMULATE_PREPARES=true` / `options` accordingly.
- `QUEUE_CONNECTION=redis`, `CACHE_STORE=redis`, `SESSION_DRIVER=redis` (or `array`/token).
- `php artisan migrate --force` on deploy; `config:cache`, `route:cache`, `event:cache`.
- Sanctum: set token expiry; `SANCTUM_STATEFUL_DOMAINS` left empty (token mode).
- **Render specifics:** `render.yaml` with a `web`, a `worker`, and a `cron` service;
  health check path `/api/v1/health`.

### Frontend — Vercel
- `ng build` → static output; SPA rewrite all routes to `index.html`.
- `environment.prod.ts` → `API_BASE_URL=https://api.…/api/v1`.
- Set proper CORS on the API for the Vercel domain; refresh cookie `SameSite=None; Secure;
  HttpOnly; Domain=api-domain`.
- Preview deploys per PR point at staging API.

### Database — Supabase
- Use **migrations** as the single source of truth (don't click-edit schema in the
  dashboard). Apply `pg_trgm` extension and the immutability trigger via migration.
- Private storage buckets only; access via signed URLs minted by the API.
- Daily automated backups; periodically test a restore. PITR on prod tier if available.

## 6. CI/CD
- **API:** PR → lint (Pint) + static analysis (PHPStan/Larastan) + Pest against a real
  Postgres service container → on merge to `main`, deploy to staging → manual promote to prod.
- **Web:** PR → ESLint + unit tests + build → Vercel preview; merge → prod.
- DB migrations run as a deploy step, gated; never auto-run destructive changes.

## 7. Observability & operations
- **Errors:** Sentry (API + Angular).
- **Logs:** structured JSON, request id propagated client→server for traceability.
- **Metrics:** queue depth, failed jobs (`failed_jobs` table + alert), slow queries,
  p95 latency on list endpoints and the dashboard.
- **Health:** `/health` checks DB + Redis; used by platform health probes.
- **Backups/DR:** documented RPO/RTO; restore drill in M8.

## 8. Security checklist
- Bearer tokens in memory (not localStorage); short access-token TTL + refresh.
- Authz enforced server-side on every route (Policies), never trusting the client.
- Strong password policy + breached-password check; auth rate limiting; lockout on abuse.
- CORS allow-list, security headers (HSTS, X-Content-Type-Options, CSP for the SPA).
- No secrets in the repo; platform secret stores only. Audit log is append-only.
- Soft deletes for business records; hard delete reserved for true PII erasure requests.

## 9. Scalability path (when you outgrow the simple version)
1. **Read load:** move dashboard aggregates to materialized views (scheduled refresh).
2. **Ledger size:** range-partition `inventory_transactions` by month; archive cold partitions.
3. **Search:** Laravel Scout + Meilisearch/Typesense when `pg_trgm` isn't enough.
4. **Throughput:** scale queue workers horizontally; separate queues by priority
   (notifications vs. reorder checks).
5. **Caching:** Redis cache for lookups and vendor performance; cache-tag invalidation on writes.
6. **DB connections:** the pooler is the ceiling — tune worker concurrency to stay under it.
7. **Reporting divergence:** only if reporting truly conflicts with OLTP, add a read replica
   or a downstream warehouse; don't start there.

## 10. Interview talking points (why this impresses)
- Event-sourced inventory with a rebuildable CQRS read model and proven concurrency safety.
- Explicit, type-safe state machine with separation-of-duties authorization.
- RBAC **+ ABAC scoping** — shows you understand real multi-warehouse org structures.
- Atomic, in-transaction audit vs. async notifications — correct durability reasoning.
- Deliberate Supabase pooler / prepared-statement handling — operational maturity.
- Contract-first API (OpenAPI → generated TS client) so the two halves can't drift.
