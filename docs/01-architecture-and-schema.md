# Phase 1 — System Architecture, ERD & PostgreSQL Schema

## 1. Architectural decisions (and the pushback behind them)

These are the seven decisions that diverge from a naive reading of the spec.
Each one is a deliberate trade-off, documented so it survives interview scrutiny.

### 1.1 Inventory: ledger + read model (not `SUM()` on every read)
- **Source of truth:** `inventory_transactions`, append-only, immutable.
- **Read model:** `stock_levels` (one row per product×warehouse), a derived
  projection updated in the *same DB transaction* as the ledger insert.
- **Running balance:** each ledger row stores `running_balance` (balance after the
  row) so historical "stock as of date" is a single indexed lookup, not a scan.
- **Concurrency:** posting locks the `stock_levels` row (`SELECT ... FOR UPDATE`)
  to prevent overselling under parallel requests.
- **Rebuildable:** `stock_levels` can be dropped and recomputed from the ledger;
  the ledger is never derived from anything.
- **Trade-off:** write path does slightly more work (lock + two writes) in exchange
  for O(1) reads and correctness. Correct call for an inventory system that reads
  far more than it writes.

### 1.2 Auth: Sanctum **token (Bearer) mode**
- Frontend (Vercel) and API (Render/Laravel Cloud) are cross-site; cookie/CSRF SPA
  mode is painful across domains. Bearer tokens in the `Authorization` header sidestep
  it entirely.
- Token held **in memory** in Angular (not localStorage) to limit XSS blast radius;
  a short-lived access token + a refresh endpoint pattern.
- **Trade-off:** tokens in memory are lost on full reload (mitigated by a silent
  re-auth on bootstrap). Cookie mode is more XSS-resistant but needs a shared parent
  domain — documented as an upgrade path, not the default.

### 1.3 RBAC + warehouse scoping
- Permission layer = standard RBAC via `spatie/laravel-permission`.
- Resource access adds an optional `warehouse_id` **scope** on the role assignment.
- Policies evaluate `hasPermission AND (scopeIsGlobal OR scopeMatchesResource)`.
- **Trade-off:** more complex than pure RBAC, but pure RBAC breaks the first time a
  customer has two warehouses and a manager who owns only one.

### 1.4 Money as `NUMERIC`, prices snapshotted
- No floats. `NUMERIC(14,4)` for unit prices, `NUMERIC(16,4)` for line/order totals.
- PO items snapshot `unit_cost` at order time; never join historical orders to the
  live product price.

### 1.5 Soft deletes + partial unique indexes
- `UNIQUE(sku) WHERE deleted_at IS NULL` so deleting a product frees its SKU and a
  normal unique constraint doesn't count tombstones.

### 1.6 PO workflow as a state machine
- `spatie/laravel-model-states`; illegal transitions throw; each transition emits a
  domain event consumed by audit + notifications.

### 1.7 Audit synchronous, notifications asynchronous
- Audit rows written in the same DB transaction as the change (atomic, never lost).
- Email/broadcast notifications dispatched to Redis queue (don't block the request,
  and a failed email never rolls back a business action).

## 2. High-level architecture

```
Angular 20 SPA (Vercel)
  standalone components · signals + RxJS · Material · Chart.js
  interceptors: auth (Bearer) · error → toast · loading · 401-refresh
        │  HTTPS REST/JSON, Authorization: Bearer <token>
        ▼
Laravel 12 API (Laravel Cloud / Render)
  Route → FormRequest (validate) → Policy (authorize + scope)
        → Action/Service (business logic, owns DB transaction)
        → Model → API Resource (response shape)
  Domain events → queued listeners → Notifications
  PO state machine · sync Audit · Ledger posting service
        │ PDO via Supavisor pooler :6543      │ Redis        │ Storage SDK
        ▼                                      ▼              ▼
  Supabase Postgres (OLTP + ledger)      Redis (queue/cache)  Supabase Storage
```

### Request lifecycle (write example: receive a PO)
1. `POST /purchase-orders/{id}/receive` hits `PurchaseOrderController@receive`.
2. `ReceivePurchaseOrderRequest` validates payload (received quantities ≤ ordered).
3. `PurchaseOrderPolicy@receive` checks `receive_purchase_orders` + warehouse scope.
4. `ReceivePurchaseOrderAction` opens a DB transaction:
   - transitions PO state `approved → received` (throws if illegal),
   - for each item, calls `InventoryLedgerService::post()` (lock → insert ledger row
     with running balance → upsert `stock_levels`),
   - writes `purchase_order_status_history` + audit rows,
   - commits.
5. Emits `PurchaseOrderReceived` → queued listener checks reorder thresholds & notifies.
6. Returns `PurchaseOrderResource` in the standard envelope.

## 3. ERD (relationships)

```
users ──< model_has_roles(+warehouse_id scope) >── roles ──< role_has_permissions >── permissions
categories ──< products
vendors    ──< purchase_orders
warehouses ──< purchase_orders         (deliver-to)
warehouses ──< stock_levels >── products            (current qty; PK product+warehouse)
products   ──< inventory_transactions >── warehouses (immutable ledger)
purchase_orders ──< purchase_order_items >── products
purchase_orders ──< purchase_order_status_history
inventory_transactions .source_type/.source_id → polymorphic origin (PO item, sale, adjustment)
audit_logs .auditable_type/.auditable_id        → polymorphic target
notifications (Laravel standard, notifiable = users)
```

Key cardinalities:
- product ↔ warehouse is M:N, materialized as `stock_levels` (current) and as a
  stream in `inventory_transactions` (history).
- A **transfer** between warehouses = two ledger rows (`transfer_out`/`transfer_in`)
  sharing a `transfer_group_id` UUID.
- PO → items is 1:M; each item snapshots `unit_cost`.

## 4. PostgreSQL schema (DDL)

Requires extensions: `pg_trgm` (search), `pgcrypto`/`uuid` (UUIDs).

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- USERS ---------------------------------------------------------------
CREATE TABLE users (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name              TEXT NOT NULL,
    email             TEXT NOT NULL,
    password          TEXT NOT NULL,
    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at     TIMESTAMPTZ,
    email_verified_at TIMESTAMPTZ,
    remember_token    TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at        TIMESTAMPTZ
);
CREATE UNIQUE INDEX users_email_unique ON users (lower(email)) WHERE deleted_at IS NULL;

-- roles / permissions / pivots: spatie/laravel-permission migrations,
-- with the pivot extended to carry an optional scope:
--   ALTER TABLE model_has_roles ADD COLUMN warehouse_id BIGINT NULL REFERENCES warehouses(id);

-- CATEGORIES ----------------------------------------------------------
CREATE TABLE categories (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       TEXT NOT NULL,
    parent_id  BIGINT REFERENCES categories(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX categories_name_unique ON categories (lower(name)) WHERE deleted_at IS NULL;

-- PRODUCTS ------------------------------------------------------------
CREATE TABLE products (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku               TEXT NOT NULL,
    barcode           TEXT,
    name              TEXT NOT NULL,
    description       TEXT,
    category_id       BIGINT NOT NULL REFERENCES categories(id),
    cost_price        NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
    selling_price     NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
    reorder_threshold INTEGER NOT NULL DEFAULT 0 CHECK (reorder_threshold >= 0),
    image_path        TEXT,
    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at        TIMESTAMPTZ
);
CREATE UNIQUE INDEX products_sku_unique     ON products (sku)     WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX products_barcode_unique ON products (barcode) WHERE deleted_at IS NULL AND barcode IS NOT NULL;
CREATE INDEX products_category_idx ON products (category_id) WHERE deleted_at IS NULL;
CREATE INDEX products_name_trgm    ON products USING gin (name gin_trgm_ops);

-- VENDORS -------------------------------------------------------------
CREATE TABLE vendors (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       TEXT NOT NULL,
    email      TEXT,
    phone      TEXT,
    address    TEXT,
    tax_id     TEXT,
    status     TEXT NOT NULL DEFAULT 'active'
                 CHECK (status IN ('active','inactive','blacklisted')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX vendors_email_unique ON vendors (lower(email))
    WHERE deleted_at IS NULL AND email IS NOT NULL;

-- WAREHOUSES ----------------------------------------------------------
CREATE TABLE warehouses (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       TEXT NOT NULL,
    location   TEXT,
    capacity   INTEGER CHECK (capacity IS NULL OR capacity >= 0),
    manager_id BIGINT REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

-- INVENTORY LEDGER (append-only, immutable) ---------------------------
CREATE TABLE inventory_transactions (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id        BIGINT NOT NULL REFERENCES products(id),
    warehouse_id      BIGINT NOT NULL REFERENCES warehouses(id),
    type              TEXT NOT NULL CHECK (type IN
                        ('purchase','sale','damaged','return','adjustment','transfer_in','transfer_out')),
    quantity          INTEGER NOT NULL CHECK (quantity <> 0),  -- signed
    running_balance   INTEGER NOT NULL,
    unit_cost         NUMERIC(14,4),
    source_type       TEXT,
    source_id         BIGINT,
    transfer_group_id UUID,
    note              TEXT,
    created_by        BIGINT NOT NULL REFERENCES users(id),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX inv_tx_product_wh_idx ON inventory_transactions (product_id, warehouse_id, id);
CREATE INDEX inv_tx_source_idx     ON inventory_transactions (source_type, source_id);
CREATE INDEX inv_tx_created_idx    ON inventory_transactions (created_at);

-- Optional hard guarantee of immutability:
CREATE OR REPLACE FUNCTION forbid_mutation() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'inventory_transactions is append-only'; END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER inv_tx_no_update BEFORE UPDATE OR DELETE ON inventory_transactions
    FOR EACH ROW EXECUTE FUNCTION forbid_mutation();

-- STOCK LEVELS (read model / projection) ------------------------------
CREATE TABLE stock_levels (
    product_id   BIGINT NOT NULL REFERENCES products(id),
    warehouse_id BIGINT NOT NULL REFERENCES warehouses(id),
    quantity     INTEGER NOT NULL DEFAULT 0,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (product_id, warehouse_id)
);

-- PURCHASE ORDERS -----------------------------------------------------
CREATE TABLE purchase_orders (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    po_number    TEXT NOT NULL,
    vendor_id    BIGINT NOT NULL REFERENCES vendors(id),
    warehouse_id BIGINT NOT NULL REFERENCES warehouses(id),
    status       TEXT NOT NULL DEFAULT 'draft'
                   CHECK (status IN ('draft','submitted','approved','received','closed','cancelled')),
    expected_at  DATE,
    received_at  TIMESTAMPTZ,
    subtotal     NUMERIC(16,4) NOT NULL DEFAULT 0,
    notes        TEXT,
    created_by   BIGINT NOT NULL REFERENCES users(id),
    approved_by  BIGINT REFERENCES users(id),
    approved_at  TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at   TIMESTAMPTZ
);
CREATE UNIQUE INDEX po_number_unique ON purchase_orders (po_number) WHERE deleted_at IS NULL;
CREATE INDEX po_status_idx ON purchase_orders (status) WHERE deleted_at IS NULL;

CREATE TABLE purchase_order_items (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    purchase_order_id BIGINT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    product_id        BIGINT NOT NULL REFERENCES products(id),
    quantity_ordered  INTEGER NOT NULL CHECK (quantity_ordered > 0),
    quantity_received INTEGER NOT NULL DEFAULT 0 CHECK (quantity_received >= 0),
    unit_cost         NUMERIC(14,4) NOT NULL CHECK (unit_cost >= 0),
    line_total        NUMERIC(16,4) GENERATED ALWAYS AS (quantity_ordered * unit_cost) STORED,
    CHECK (quantity_received <= quantity_ordered)
);
CREATE INDEX poi_po_idx ON purchase_order_items (purchase_order_id);

CREATE TABLE purchase_order_status_history (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    purchase_order_id BIGINT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    from_status       TEXT,
    to_status         TEXT NOT NULL,
    changed_by        BIGINT NOT NULL REFERENCES users(id),
    note              TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- AUDIT LOG (generic, polymorphic) ------------------------------------
CREATE TABLE audit_logs (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT REFERENCES users(id),
    event          TEXT NOT NULL,
    auditable_type TEXT NOT NULL,
    auditable_id   BIGINT NOT NULL,
    old_values     JSONB,
    new_values     JSONB,
    ip_address     INET,
    user_agent     TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_auditable_idx ON audit_logs (auditable_type, auditable_id);
CREATE INDEX audit_user_idx      ON audit_logs (user_id, created_at);

-- notifications: Laravel's standard migration (uuid PK, type, notifiable_type/id,
--   data jsonb, read_at, timestamps).
-- personal_access_tokens: Sanctum's standard migration.
```

## 5. Scalability notes
- **Hot table** is `inventory_transactions`. Composite index `(product_id, warehouse_id, id)`
  serves both "latest balance" and "history for product". Partition by `created_at`
  (range, monthly) once it crosses tens of millions of rows.
- **Analytics** should not hammer OLTP. Start with indexed aggregate queries; promote
  to **materialized views** (refreshed on a schedule) when dashboards get heavy; only
  reach for a separate warehouse if reporting truly diverges from operational load.
- **Connection limits:** always use the Supavisor pooler; Laravel's worker + web dynos
  each hold connections, and Postgres `max_connections` is the real ceiling.
- **Search:** `pg_trgm` is fine to ~hundreds of thousands of products; beyond that, or
  for typo-tolerance, move product search to Meilisearch/Typesense via Laravel Scout.
