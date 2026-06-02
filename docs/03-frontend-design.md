# Phase 3 — Angular 20 Frontend Design

## 1. Principles
- **Standalone components** (no NgModules) + **lazy-loaded routes** per feature.
- **Signals for state**, RxJS for streams/HTTP. Avoid a heavyweight store (NgRx) — it's
  overkill here; use lightweight signal-based services with a clear store pattern.
- **Smart/dumb split:** route-level "page" components orchestrate; presentational
  components are pure inputs/outputs and reusable.
- **Typed everything:** API contracts mirrored as TypeScript interfaces in `core/models`.
- **Looks intentional, not generated:** a custom Material 3 theme, a real layout shell,
  consistent spacing scale, density, empty/loading/error states for every data view.

## 2. Folder structure

```
src/app/
├── core/                          # singletons, app-wide, imported once
│   ├── auth/
│   │   ├── auth.service.ts        # login/logout/refresh, current user signal
│   │   ├── auth.store.ts          # signal state: user, token (in-memory), status
│   │   ├── token.service.ts       # in-memory access token + silent refresh
│   │   └── guards/{auth.guard.ts, role.guard.ts, permission.guard.ts}
│   ├── http/
│   │   ├── auth.interceptor.ts        # attach Bearer
│   │   ├── error.interceptor.ts       # map envelope → toast / field errors
│   │   ├── refresh.interceptor.ts     # 401 → refresh once → replay
│   │   └── loading.interceptor.ts     # global progress bar
│   ├── api/
│   │   └── api.config.ts          # base url, version, per-resource clients
│   ├── models/                    # ProductDto, PurchaseOrderDto, Paginated<T>, ...
│   └── services/{notification.service.ts, toast.service.ts}
├── shared/                        # reusable, stateless, imported where needed
│   ├── components/
│   │   ├── data-table/            # generic sortable/paginated table wrapper
│   │   ├── page-header/  empty-state/  confirm-dialog/  stat-card/
│   │   ├── status-chip/  money/  search-field/  file-upload/
│   ├── directives/{has-permission.directive.ts}   # *appHasPermission="'edit_products'"
│   ├── pipes/{money.pipe.ts, relative-time.pipe.ts}
│   └── validators/{matchPassword, decimal}
├── layouts/
│   ├── shell/                     # sidenav + topbar + content outlet
│   └── auth-layout/               # centered card for login/reset
├── features/
│   ├── auth/        (login, forgot, reset, change-password)
│   ├── dashboard/   (overview + charts)
│   ├── products/    (list, detail, form)
│   ├── inventory/   (stock by warehouse, ledger viewer, adjust, transfer)
│   ├── vendors/     (list, detail w/ performance, form)
│   ├── warehouses/  (list, form, utilization)
│   ├── procurement/ (PO list, PO detail+timeline, PO builder, receive)
│   ├── users/       (users, roles, scopes)
│   └── audit/       (audit log viewer)
├── app.routes.ts                  # top-level lazy routes + guards
└── app.config.ts                  # providers: http, interceptors, material, charts
```

## 3. Routing & guards

```ts
// app.routes.ts (abridged)
export const routes: Routes = [
  { path: 'auth', loadChildren: () => import('./features/auth/auth.routes') },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard.page') },
      { path: 'products',  loadChildren: () => import('./features/products/products.routes'),
        canMatch: [permissionGuard('products:view')] },
      { path: 'procurement', loadChildren: () => import('./features/procurement/procurement.routes'),
        canMatch: [permissionGuard('purchase_orders:view')] },
      // ...
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '**', loadComponent: () => import('./shared/components/not-found/not-found.page') },
];
```

- `authGuard` — redirects to `/auth/login` when no valid session, preserving `returnUrl`.
- `permissionGuard('x')` — factory returning a `CanMatchFn`; hides routes the user can't
  use **and** the `*appHasPermission` directive hides the buttons. Server still enforces.

## 4. Auth & token handling (Bearer mode)
- Access token lives **in memory** in `TokenService` (a signal), never localStorage.
- A long-lived refresh token in an **httpOnly cookie** scoped to the API domain (set by
  Laravel on login) powers silent refresh; on app bootstrap, call `/auth/refresh` once to
  rehydrate the session after a reload.
- `refresh.interceptor` catches a single 401, calls refresh, replays the request, and
  shares the in-flight refresh across concurrent 401s (one refresh, many waiters).
- `error.interceptor` translates the standard error envelope: 422 → push field errors
  back to the originating reactive form; others → toast with `error_code`-based copy.

## 5. State management pattern (signal stores)
No NgRx. Each feature has a small store service:

```ts
@Injectable()
export class ProductsStore {
  private readonly _items   = signal<ProductDto[]>([]);
  private readonly _loading = signal(false);
  private readonly _query   = signal<ProductQuery>(defaultQuery);
  private readonly _meta    = signal<Pagination | null>(null);

  readonly items   = this._items.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly isEmpty = computed(() => !this._loading() && this._items().length === 0);

  constructor(private api: ProductsApi) {}

  load(): void {
    this._loading.set(true);
    this.api.list(this._query()).subscribe({
      next: res => { this._items.set(res.data); this._meta.set(res.meta.pagination); },
      complete: () => this._loading.set(false),
    });
  }
  setFilter(patch: Partial<ProductQuery>) { this._query.update(q => ({ ...q, ...patch, page: 1 })); this.load(); }
}
```
- Cross-cutting state (current user, unread notifications, global filters) lives in
  `core` singletons; feature state stays provided at the route so it's torn down on leave.

## 6. Reactive Forms (typed)
```ts
this.form = this.fb.group({
  vendorId:    this.fb.control<number | null>(null, Validators.required),
  warehouseId: this.fb.control<number | null>(null, Validators.required),
  expectedAt:  this.fb.control<Date | null>(null),
  items: this.fb.array<FormGroup<POItemForm>>([], Validators.minLength(1)),
});
```
- The **PO builder** uses a `FormArray` of line items with a live computed subtotal
  signal, add/remove rows, async SKU lookup, and server-side 422 errors mapped onto
  individual controls. This is the showcase form for interviews.
- Shared validators: `matchPassword`, `decimal(maxScale)`, `positiveInt`.

## 7. Key screens

| Feature | Page | Notable UI |
|---|---|---|
| Auth | Login / Forgot / Reset / Change password | Centered card layout, inline validation, password strength meter |
| Dashboard | Overview | Stat cards (inventory value, low-stock count, MTD purchases) + 4 charts |
| Products | List | `data-table` with server filter/sort/paginate, debounced search, low-stock badge |
| Products | Form | Reactive form, image upload to Supabase (signed URL), category select |
| Inventory | Stock matrix | Product × warehouse quantities; click → **ledger drawer** showing the running balance |
| Inventory | Adjust / Transfer | Guarded dialogs; transfer shows both legs |
| Vendors | Detail | Performance panel: on-time %, defect rate, avg lead time, PO history |
| Procurement | PO detail | **Status timeline** (draft→…→closed) from `status_history`, action buttons gated by state + permission |
| Procurement | PO builder | FormArray line items, live totals |
| Procurement | Receive | Per-line received-qty entry, ≤ ordered validation |
| Users | Roles/scopes | Assign role + optional warehouse scope |
| Audit | Log viewer | Filter by user/entity/date; old→new JSON diff view |

## 8. Charts (Chart.js)
Wrap Chart.js in a thin `<app-chart [config]>` component (no NgModule wrapper lib needed):
- **Inventory value** — doughnut by category.
- **Stock movement trends** — line, last 30 days, in vs out.
- **Monthly purchases** — bar, last 12 months.
- **Vendor performance** — horizontal bar (on-time %).
- **Category distribution** — pie.
Charts consume `/dashboard/*` endpoints; data shaping happens server-side so the client
just renders. Theme the charts to match the Material palette (shared color tokens).

## 9. Making it look professional (anti-"AI slop" checklist)
- **Custom Material 3 theme** via `mat.define-theme` — a real brand palette (deep indigo
  primary, teal accent, warn red), not the default purple. Light + dark.
- **Layout shell**: persistent left sidenav with grouped nav + icons, sticky topbar with
  global search, notification bell (badge from `notification.service`), user menu.
- **Consistent system**: an 8px spacing scale, one type scale, Material **density -1** for
  data-dense tables, rounded-2xl cards with subtle elevation, generous whitespace.
- **Every data view has four states**: loading (skeletons, not just a spinner), empty
  (illustrated `empty-state` with a call to action), error (retry), and content.
- **Status as color-coded chips** (PO states, vendor status, stock health) using a shared
  `status-chip` with a single source-of-truth color map.
- **Micro-interactions**: optimistic UI on quick actions, toasts for outcomes, confirm
  dialogs for destructive ops, inline form validation with helpful messages.
- **Responsive**: sidenav collapses to a drawer on mobile; tables become stacked cards.
- **Accessibility**: labels, focus order, aria on custom controls, sufficient contrast.

## 10. Performance & quality
- Lazy routes + `@defer` blocks for charts/below-the-fold panels.
- `OnPush` everywhere (signals make this natural).
- `trackBy`/`@for` track expressions on all lists.
- HTTP caching of slow-changing lookups (categories, warehouses) in a signal cache.
- Strict TypeScript, ESLint + Prettier, Storybook for the `shared/components` library.
- Tests: Vitest/Jasmine unit tests for stores/validators; Playwright e2e for the auth
  flow, the PO builder, and a full PO lifecycle (draft → approve → receive → stock moves).
