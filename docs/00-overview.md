# StockPilot — Inventory & Procurement Management Platform

> Enterprise-grade inventory and procurement system. Angular 20 SPA + Laravel 12 REST API + Supabase Postgres/Storage.

## What this is

A production-oriented platform for small/medium businesses to manage products,
vendors, warehouses, an **immutable inventory ledger**, and a **purchase-order
approval workflow**, with RBAC, audit logging, analytics, and notifications.

It is deliberately **not** a CRUD app. The defining engineering decisions are:

1. **Inventory as an append-only ledger** (event-sourcing-lite) with a rebuildable
   `stock_levels` read model (CQRS-lite), concurrency-safe posting via row locks.
2. **Purchase orders as an explicit state machine** with per-transition authorization.
3. **RBAC + warehouse scoping** (permission layer is RBAC; resource access is scoped).
4. **Synchronous, atomic audit logging**; asynchronous (queued) notifications.

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Angular 20 (standalone, signals + RxJS), Angular Material, Reactive Forms, Chart.js |
| Backend | Laravel 12, PHP 8.4, REST, Sanctum (**token/Bearer mode**) |
| AuthZ | spatie/laravel-permission + custom warehouse scope, Laravel Policies |
| Workflow | spatie/laravel-model-states (PO state machine) |
| Audit | owen-it/laravel-auditing (sync, in-transaction) |
| Database | Supabase Postgres (via Supavisor pooler, port 6543) |
| Queue/Cache | Redis (Laravel Cloud add-on / Render Redis) |
| Storage | Supabase Storage (private buckets, signed URLs) |
| Docs | OpenAPI 3.1 / Swagger UI |
| Deploy | Frontend → Vercel · Backend → Laravel Cloud (preferred) or Render · DB → Supabase |

## Document index

- [01 — Architecture, ERD & PostgreSQL schema](01-architecture-and-schema.md) (Phase 1)
- [02 — Laravel backend design](02-backend-design.md) (Phase 2)
- [03 — Angular frontend design](03-frontend-design.md) (Phase 3)
- [04 — API specification & contracts](04-api-spec.md) (Phase 4)
- [05 — Implementation roadmap & deployment](05-roadmap-and-deployment.md) (Phase 5)

## Roles (RBAC)

| Role | Summary |
|---|---|
| Super Admin | Everything, all warehouses |
| Inventory Manager | Products, stock adjustments, transfers (scoped to assigned warehouses) |
| Procurement Officer | Create/submit POs, manage vendors |
| Warehouse Staff | Receive POs, record stock movements (scoped) |
| Viewer | Read-only |

Approval of purchase orders (`approve_purchase_orders`) is intentionally **not**
granted to the officer who creates them — separation of duties.
