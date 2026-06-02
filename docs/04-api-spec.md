# Phase 4 — API Specification & Contracts

## 1. Conventions
- Base path: `/api/v1`. Versioned in the URL so v2 can ship without breaking clients.
- Auth: `Authorization: Bearer <access_token>` on every protected route.
- Content type: `application/json`. Dates: ISO-8601 UTC (`2026-05-30T14:20:00Z`).
- Money: strings in JSON to avoid float drift (e.g. `"cost_price": "12.5000"`).
- Pagination/filter/sort query DSL (spatie/query-builder):
  `?filter[field]=value&sort=-created_at&page=2&per_page=50`.

### Standard envelopes
```jsonc
// Success (single)              // Success (paginated)
{ "data": { ... } }             { "data": [ ... ],
                                  "meta": { "pagination": {
                                    "page":2,"per_page":50,"total":134,"last_page":3 } } }

// Error
{ "message": "...",
  "errors": { "field": ["..."] },   // 422 only
  "error_code": "VALIDATION_ERROR" }
```

### Status / error-code map
| HTTP | error_code | When |
|---|---|---|
| 401 | `UNAUTHENTICATED` | missing/expired token |
| 403 | `FORBIDDEN` | policy/scope denied |
| 404 | `NOT_FOUND` | model missing or soft-deleted |
| 409 | `INSUFFICIENT_STOCK` | outbound move would go negative |
| 409 | `ILLEGAL_STATE_TRANSITION` | PO transition not allowed |
| 422 | `VALIDATION_ERROR` | FormRequest failed |
| 429 | `RATE_LIMITED` | throttle exceeded |
| 500 | `SERVER_ERROR` | unexpected (message hidden in prod) |

## 2. Auth endpoints

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/auth/login` | `{email, password, device_name}` | `{data:{user, token, abilities}}` + sets refresh cookie |
| POST | `/auth/refresh` | – (refresh cookie) | `{data:{token}}` |
| POST | `/auth/logout` | – | `204` (revokes current token) |
| POST | `/auth/forgot-password` | `{email}` | `202` (always, to avoid user enumeration) |
| POST | `/auth/reset-password` | `{token, email, password, password_confirmation}` | `200` |
| PUT  | `/auth/password` | `{current_password, password, password_confirmation}` | `200` (revokes other tokens) |
| GET  | `/auth/me` | – | `{data:{user, roles, permissions}}` |

**Validation highlights**
- `login`: `email` required/email; `password` required; throttle 5/min per email+IP.
- `reset-password`: `password` → `Password::min(12)->mixedCase()->numbers()->symbols()->uncompromised()`.
- `change password`: `current_password` rule confirms the existing password server-side.
- Forgot/reset never reveal whether an email exists.

## 3. Products

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/products` | `products:view` | filter/sort/paginate; `filter[search]`, `filter[low_stock]` |
| POST | `/products` | `products:create` | |
| GET | `/products/{id}` | `products:view` | includes `stock_levels` summary |
| PUT | `/products/{id}` | `products:edit` | |
| DELETE | `/products/{id}` | `products:delete` | soft delete |
| POST | `/products/{id}/image` | `products:edit` | returns Supabase signed upload URL |

**StoreProduct request / response**
```jsonc
// request
{ "sku":"WGT-001","barcode":"0123456789012","name":"Widget",
  "description":"...","category_id":3,
  "cost_price":"12.5000","selling_price":"19.9900",
  "reorder_threshold":25,"is_active":true }

// 201 response
{ "data":{ "id":42,"sku":"WGT-001","name":"Widget","category":{"id":3,"name":"Hardware"},
  "cost_price":"12.5000","selling_price":"19.9900","reorder_threshold":25,
  "is_active":true,"total_stock":0,"created_at":"2026-05-30T14:20:00Z" } }
```
Rules: `sku` required, ≤64, `unique:products,sku` (ignores soft-deleted via partial index);
`category_id` exists; prices `numeric|min:0|decimal:0,4`; `reorder_threshold` `integer|min:0`.

## 4. Vendors

| Method | Path | Permission |
|---|---|---|
| GET/POST | `/vendors` | view / manage_vendors |
| GET/PUT/DELETE | `/vendors/{id}` | view / manage_vendors |
| PATCH | `/vendors/{id}/status` | manage_vendors (emits `VendorStatusChanged`) |
| GET | `/vendors/{id}/performance` | view |

**Performance response** (computed, cached 1h)
```jsonc
{ "data":{ "vendor_id":7,"orders_total":58,"on_time_rate":0.91,
  "avg_lead_time_days":4.2,"defect_rate":0.03,"spend_ytd":"184320.0000",
  "last_order_at":"2026-05-21T00:00:00Z" } }
```
`status` ∈ `active|inactive|blacklisted`; changing to `blacklisted` blocks new POs.

## 5. Warehouses

| Method | Path | Permission |
|---|---|---|
| GET/POST | `/warehouses` | view / warehouses:manage |
| GET/PUT/DELETE | `/warehouses/{id}` | view / manage |
| GET | `/warehouses/{id}/utilization` | view (sum of stock vs capacity) |

## 6. Inventory (ledger)

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/inventory/stock` | inventory:view | matrix product×warehouse; filterable |
| GET | `/inventory/products/{id}/ledger` | inventory:view | immutable history w/ running_balance, paginated |
| POST | `/inventory/adjustments` | inventory:adjust | manual +/- with reason |
| POST | `/inventory/transfers` | inventory:transfer | atomic two-leg transfer |

**Adjustment request**
```jsonc
{ "product_id":42,"warehouse_id":1,"type":"damaged","quantity":5,"note":"water damage" }
// server stores signed quantity (-5 for damaged/sale, +5 for return/adjustment-in)
```
Rules: `type` ∈ enum; `quantity` `integer|min:1`; outbound types that would drive balance
< 0 → `409 INSUFFICIENT_STOCK`.

**Transfer request**
```jsonc
{ "product_id":42,"from_warehouse_id":1,"to_warehouse_id":2,"quantity":30,"note":"rebalance" }
// → two ledger rows (transfer_out @ wh1, transfer_in @ wh2) sharing transfer_group_id
```

**Ledger response (paginated)**
```jsonc
{ "data":[
  {"id":9001,"type":"purchase","quantity":100,"running_balance":100,
   "unit_cost":"12.5000","source":{"type":"purchase_order","id":17},
   "created_by":{"id":3,"name":"A. Officer"},"created_at":"2026-05-10T09:00:00Z"},
  {"id":9002,"type":"sale","quantity":-10,"running_balance":90,"source":null,
   "created_at":"2026-05-12T11:30:00Z"} ],
  "meta":{"pagination":{...}} }
```

## 7. Purchase orders (state machine)

| Method | Path | Permission | Transition |
|---|---|---|---|
| GET | `/purchase-orders` | purchase_orders:view | – |
| POST | `/purchase-orders` | purchase_orders:create | creates `draft` |
| GET | `/purchase-orders/{id}` | purchase_orders:view | includes items + status timeline |
| PUT | `/purchase-orders/{id}` | purchase_orders:create | only while `draft` |
| POST | `/purchase-orders/{id}/submit` | purchase_orders:submit | draft → submitted |
| POST | `/purchase-orders/{id}/approve` | approve_purchase_orders | submitted → approved (not own PO) |
| POST | `/purchase-orders/{id}/receive` | receive_purchase_orders | approved → received, posts stock |
| POST | `/purchase-orders/{id}/close` | purchase_orders:close | received → closed |
| POST | `/purchase-orders/{id}/cancel` | purchase_orders:cancel | * → cancelled |

**Create PO request**
```jsonc
{ "vendor_id":7,"warehouse_id":1,"expected_at":"2026-06-15","notes":"Q2 restock",
  "items":[
    {"product_id":42,"quantity":100,"unit_cost":"12.5000"},
    {"product_id":51,"quantity":40,"unit_cost":"8.0000"}] }
```
Rules: `items` required, min 1; `items.*.product_id` exists+`distinct`; `quantity` min 1;
`unit_cost` numeric min 0; vendor must not be `blacklisted`; `expected_at` ≥ today.

**Receive request**
```jsonc
{ "items":[ {"purchase_order_item_id":880,"quantity_received":100},
            {"purchase_order_item_id":881,"quantity_received":38} ] }
// each quantity_received ≤ (quantity_ordered − already received); partials allowed
```

**PO response (with timeline)**
```jsonc
{ "data":{ "id":17,"po_number":"PO-2026-0017","status":"approved",
  "status_meta":{"label":"Approved","color":"primary","can":["receive","cancel"]},
  "vendor":{"id":7,"name":"Acme Supply"},"warehouse":{"id":1,"name":"Main DC"},
  "subtotal":"1570.0000","expected_at":"2026-06-15",
  "items":[{"id":880,"product":{"id":42,"sku":"WGT-001"},"quantity_ordered":100,
            "quantity_received":0,"unit_cost":"12.5000","line_total":"1250.0000"}],
  "timeline":[
    {"from":null,"to":"draft","by":"A. Officer","at":"2026-05-28T08:00:00Z"},
    {"from":"draft","to":"submitted","by":"A. Officer","at":"2026-05-28T08:05:00Z"},
    {"from":"submitted","to":"approved","by":"B. Manager","at":"2026-05-29T10:00:00Z"}],
  "approved_by":{"id":9,"name":"B. Manager"},"approved_at":"2026-05-29T10:00:00Z" } }
```
`status_meta.can` tells the frontend exactly which action buttons to show (derived from
state machine ∩ user permissions) — UI never hard-codes the workflow.

## 8. Dashboard (read-optimized aggregates)

| Path | Returns |
|---|---|
| `GET /dashboard/summary` | `{inventory_value, low_stock_count, mtd_purchases, open_pos}` |
| `GET /dashboard/inventory-value-by-category` | `[{category, value}]` (doughnut) |
| `GET /dashboard/stock-movement?days=30` | `[{date, inbound, outbound}]` (line) |
| `GET /dashboard/monthly-purchases?months=12` | `[{month, total}]` (bar) |
| `GET /dashboard/vendor-performance` | `[{vendor, on_time_rate}]` (bar) |
| `GET /dashboard/category-distribution` | `[{category, product_count}]` (pie) |

Inventory value = `Σ stock_levels.quantity × products.cost_price`. These endpoints back
the charts; data shaping is server-side. Cache 5–15 min; promote to materialized views
when load grows.

## 9. Notifications & audit

| Path | Permission |
|---|---|
| `GET /notifications?filter[read]=false` | authenticated |
| `POST /notifications/{id}/read` | authenticated |
| `POST /notifications/read-all` | authenticated |
| `GET /audit-logs` | audit:view (filter by user, auditable_type, date range) |

**Audit log entry**
```jsonc
{ "id":5521,"event":"updated","auditable_type":"Product","auditable_id":42,
  "user":{"id":3,"name":"A. Officer"},
  "old_values":{"cost_price":"12.0000"},"new_values":{"cost_price":"12.5000"},
  "ip_address":"203.0.113.5","created_at":"2026-05-30T14:20:00Z" }
```

## 10. OpenAPI / Swagger
- Generate the spec from PHP attributes with **`dedoc/scramble`** (zero-annotation, reads
  FormRequests + Resources) or `zircote/swagger-php` if you prefer explicit annotations.
- Serve Swagger UI at `/docs/api`; publish `openapi.json` as the contract the Angular
  client types are generated from (`openapi-typescript`) so frontend DTOs never drift.
- Rate limiting: `throttle:api` (60/min default), tighter on auth (`throttle:auth` 5/min).
