# Phase 2 — Laravel 12 Backend Design

## 1. Guiding principles
- **Thin controllers, fat actions.** Controllers do HTTP; business logic lives in
  single-purpose `Action` classes that own their DB transaction.
- **Authorization is not validation.** FormRequests validate *shape*; Policies decide
  *who may*. Both run before any Action.
- **Every response goes through an API Resource** and the standard envelope.
- **Domain events** decouple side effects (notifications, audit hooks) from the action.

## 2. Folder structure

```
app/
├── Actions/                      # business operations, one class one job
│   ├── Inventory/
│   │   ├── PostInventoryTransaction.php   # the ledger primitive (lock+insert+project)
│   │   ├── AdjustStock.php
│   │   └── TransferStock.php
│   ├── Procurement/
│   │   ├── CreatePurchaseOrder.php
│   │   ├── SubmitPurchaseOrder.php
│   │   ├── ApprovePurchaseOrder.php
│   │   ├── ReceivePurchaseOrder.php
│   │   └── ClosePurchaseOrder.php
│   ├── Products/ ...
│   └── Vendors/ ...
├── Domain/
│   ├── Inventory/
│   │   ├── InventoryLedgerService.php     # façade over PostInventoryTransaction
│   │   └── TransactionType.php            # enum
│   └── Procurement/
│       └── States/                        # PO state machine
│           ├── PurchaseOrderState.php     # abstract
│           ├── Draft.php  Submitted.php  Approved.php  Received.php  Closed.php  Cancelled.php
├── Events/
│   ├── PurchaseOrderApproved.php
│   ├── PurchaseOrderReceived.php
│   ├── LowStockDetected.php
│   └── VendorStatusChanged.php
├── Listeners/
│   ├── SendPurchaseOrderApprovedNotification.php   # implements ShouldQueue
│   ├── CheckReorderThresholds.php                  # ShouldQueue
│   └── NotifyVendorStatusChange.php                # ShouldQueue
├── Notifications/
│   ├── LowStockAlert.php
│   ├── PurchaseOrderApprovedNotification.php
│   ├── PurchaseOrderReceivedNotification.php
│   └── VendorStatusChangedNotification.php
├── Http/
│   ├── Controllers/Api/V1/
│   │   ├── Auth/{LoginController, PasswordController, SessionController}.php
│   │   ├── ProductController.php  VendorController.php  WarehouseController.php
│   │   ├── InventoryController.php  StockTransferController.php
│   │   ├── PurchaseOrderController.php
│   │   ├── DashboardController.php  AuditLogController.php  UserController.php
│   ├── Requests/                  # FormRequests, grouped per resource
│   │   ├── Product/{StoreProductRequest, UpdateProductRequest, IndexProductRequest}.php
│   │   ├── PurchaseOrder/{StorePurchaseOrderRequest, ReceivePurchaseOrderRequest, ...}.php
│   │   └── ...
│   ├── Resources/                 # API Resources (output contracts)
│   │   ├── ProductResource.php  ProductCollection.php
│   │   ├── PurchaseOrderResource.php  InventoryTransactionResource.php
│   │   └── ...
│   └── Middleware/
│       ├── EnsureUserIsActive.php
│       └── SetAuditContext.php    # stash user/ip/ua for the audit logger
├── Models/
│   ├── User.php  Role.php (spatie)  Product.php  Category.php  Vendor.php
│   ├── Warehouse.php  InventoryTransaction.php  StockLevel.php
│   ├── PurchaseOrder.php  PurchaseOrderItem.php  PurchaseOrderStatusHistory.php
│   └── AuditLog.php
├── Policies/
│   ├── ProductPolicy.php  VendorPolicy.php  WarehousePolicy.php
│   ├── PurchaseOrderPolicy.php  InventoryPolicy.php  UserPolicy.php
├── Support/
│   ├── ApiResponse.php            # standard envelope builder
│   └── Concerns/ScopesToWarehouse.php
└── Exceptions/
    ├── Handler.php                # centralized → standard error envelope
    ├── BusinessRuleException.php
    └── InsufficientStockException.php
```

## 3. The ledger primitive (heart of the system)

```php
// app/Actions/Inventory/PostInventoryTransaction.php
final class PostInventoryTransaction
{
    /**
     * Append one immutable ledger row and update the stock_levels projection,
     * atomically and concurrency-safe. Returns the created transaction.
     *
     * @throws InsufficientStockException when an outbound move would go negative
     */
    public function handle(
        Product $product,
        Warehouse $warehouse,
        TransactionType $type,
        int $signedQty,                 // +inbound / -outbound
        ?float $unitCost = null,
        ?string $sourceType = null,
        ?int $sourceId = null,
        ?string $transferGroupId = null,
        ?string $note = null,
    ): InventoryTransaction {
        return DB::transaction(function () use (...) {
            // 1. Lock the projection row (or create it) — serializes concurrent posts.
            $level = StockLevel::query()
                ->where('product_id', $product->id)
                ->where('warehouse_id', $warehouse->id)
                ->lockForUpdate()
                ->first()
                ?? StockLevel::create([... 'quantity' => 0]);

            $newBalance = $level->quantity + $signedQty;
            if ($newBalance < 0) {
                throw new InsufficientStockException($product, $warehouse, $level->quantity, $signedQty);
            }

            // 2. Append immutable ledger row carrying the running balance.
            $tx = InventoryTransaction::create([
                'product_id'   => $product->id,
                'warehouse_id' => $warehouse->id,
                'type'         => $type->value,
                'quantity'     => $signedQty,
                'running_balance' => $newBalance,
                'unit_cost'    => $unitCost,
                'source_type'  => $sourceType,
                'source_id'    => $sourceId,
                'transfer_group_id' => $transferGroupId,
                'note'         => $note,
                'created_by'   => auth()->id(),
            ]);

            // 3. Advance the projection.
            $level->update(['quantity' => $newBalance]);

            return $tx;
        });
    }
}
```

`TransferStock` calls this twice (out + in) inside one outer transaction with a
shared `transfer_group_id`, so a partial transfer can never exist.

## 4. PO state machine

```php
// Domain/Procurement/States/PurchaseOrderState.php
abstract class PurchaseOrderState extends State
{
    abstract public function label(): string;
    abstract public function color(): string;     // drives the UI chip

    public static function config(): StateConfig
    {
        return parent::config()
            ->default(Draft::class)
            ->allowTransition(Draft::class,     Submitted::class)
            ->allowTransition(Submitted::class, Approved::class)
            ->allowTransition(Submitted::class, Draft::class)      // send back for edits
            ->allowTransition(Approved::class,  Received::class)
            ->allowTransition(Received::class,  Closed::class)
            ->allowTransition([Draft::class, Submitted::class, Approved::class], Cancelled::class);
    }
}
```

Transitions are invoked only inside Actions, which are gated by Policies. Example:

```php
// app/Actions/Procurement/ApprovePurchaseOrder.php
final class ApprovePurchaseOrder
{
    public function handle(PurchaseOrder $po, User $approver, ?string $note): PurchaseOrder
    {
        return DB::transaction(function () use ($po, $approver, $note) {
            $from = $po->status;                       // 'submitted'
            $po->state->transitionTo(Approved::class); // throws if illegal
            $po->forceFill(['approved_by' => $approver->id, 'approved_at' => now()])->save();

            $po->statusHistory()->create([
                'from_status' => $from, 'to_status' => 'approved',
                'changed_by'  => $approver->id, 'note' => $note,
            ]);
            // audit row written by owen-it/laravel-auditing observer (same transaction)
            event(new PurchaseOrderApproved($po));     // queued listener → notification
            return $po->refresh();
        });
    }
}
```

**Receiving** moves stock: `ReceivePurchaseOrder` iterates items, calls
`InventoryLedgerService::post(type: purchase, ...)` with `source_type=PurchaseOrderItem`,
bumps `quantity_received`, and transitions to `Received`.

## 5. Authorization: Policies + warehouse scope

```php
// app/Policies/PurchaseOrderPolicy.php
final class PurchaseOrderPolicy
{
    public function approve(User $user, PurchaseOrder $po): bool
    {
        return $user->hasPermissionTo('approve_purchase_orders')
            && $user->canActOnWarehouse($po->warehouse_id)   // global scope or matching
            && $po->created_by !== $user->id;                // separation of duties
    }

    public function receive(User $user, PurchaseOrder $po): bool
    {
        return $user->hasPermissionTo('receive_purchase_orders')
            && $user->canActOnWarehouse($po->warehouse_id);
    }
}
```

`canActOnWarehouse()` on the User model: true if any of the user's role assignments
is global (`warehouse_id IS NULL`) or matches the resource's warehouse.

### Permission catalogue (seeded)
```
products:      view, create, edit, delete
vendors:       view, manage            (manage_vendors)
warehouses:    view, manage
inventory:     view, adjust, transfer
purchase_orders: view, create, submit, approve, receive, close, cancel
users:         view, manage
audit:         view
```
Roles → permissions mapping is in a `RolePermissionSeeder`.

## 6. Validation (FormRequests)

```php
// app/Http/Requests/PurchaseOrder/StorePurchaseOrderRequest.php
public function rules(): array
{
    return [
        'vendor_id'    => ['required','integer','exists:vendors,id'],
        'warehouse_id' => ['required','integer','exists:warehouses,id'],
        'expected_at'  => ['nullable','date','after_or_equal:today'],
        'notes'        => ['nullable','string','max:2000'],
        'items'                 => ['required','array','min:1'],
        'items.*.product_id'    => ['required','integer','distinct','exists:products,id'],
        'items.*.quantity'      => ['required','integer','min:1'],
        'items.*.unit_cost'     => ['required','numeric','min:0','decimal:0,4'],
    ];
}
public function authorize(): bool
{
    return $this->user()->can('create', PurchaseOrder::class);
}
```

`IndexProductRequest` validates the query DSL (filter/sort/page) so list endpoints
can't be abused with arbitrary sort columns.

## 7. Standard response envelope & exception handling

```php
// Success — app/Support/ApiResponse.php
{
  "data": { ... } | [ ... ],
  "meta": { "pagination": { "page":1,"per_page":20,"total":134,"last_page":7 } }  // when paginated
}

// Error — produced centrally in Exceptions/Handler.php
{
  "message": "The given data was invalid.",
  "errors":  { "items.0.quantity": ["The quantity must be at least 1."] },  // 422 only
  "error_code": "VALIDATION_ERROR"
}
```

Handler maps: `ValidationException`→422, `AuthenticationException`→401,
`AuthorizationException`→403, `ModelNotFoundException`→404,
`InsufficientStockException`/`BusinessRuleException`→409 with a stable `error_code`,
everything else→500 (message hidden in production, logged with a trace id).

## 8. Filtering / sorting / pagination
Use **`spatie/laravel-query-builder`** so list endpoints get a safe, declarative DSL:

```php
QueryBuilder::for(Product::class)
    ->allowedFilters(['name','sku','category_id','is_active',
        AllowedFilter::scope('low_stock'), AllowedFilter::scope('search')])
    ->allowedSorts(['name','sku','cost_price','created_at'])
    ->defaultSort('-created_at')
    ->paginate($request->integer('per_page', 20))
    ->appends($request->query());
```
`?filter[search]=widget&filter[low_stock]=1&sort=-cost_price&page=2&per_page=50`.
Whitelisting prevents sort-column injection and N+1 surprises.

## 9. Events, queues, notifications
- `php artisan queue:work` runs as a separate worker process (Render worker / Laravel
  Cloud worker). Driver: **Redis**.
- Listeners that send mail/broadcast implement `ShouldQueue` so the HTTP request returns
  immediately. Audit is **not** queued.
- `CheckReorderThresholds` runs after any outbound movement / PO receipt: for each
  affected product×warehouse, if `quantity <= reorder_threshold`, fire `LowStockDetected`
  → `LowStockAlert` notification to Inventory Managers of that warehouse (DB + mail).
- Notifications stored in the `notifications` table (in-app bell) and optionally mailed.

## 10. Audit logging
- `owen-it/laravel-auditing` on `Product`, `Vendor`, `Warehouse`, `PurchaseOrder`,
  `User` — auto-captures `old_values`/`new_values` on create/update/delete.
- Custom events (e.g. PO `approved`, `received`) logged explicitly with a domain event
  name so the audit trail reads in business terms, not just "updated".
- `SetAuditContext` middleware attaches `user_id`, `ip_address`, `user_agent`.
- Writes happen inside the same transaction as the change → atomic, never lost.

## 11. Models — key relationships & casts (abridged)
```php
class PurchaseOrder extends Model {
    use SoftDeletes, HasStates, Auditable;
    protected $casts = [
        'status'      => PurchaseOrderState::class,
        'subtotal'    => 'decimal:4',
        'approved_at' => 'immutable_datetime',
    ];
    public function items(): HasMany;          // PurchaseOrderItem
    public function vendor(): BelongsTo;
    public function warehouse(): BelongsTo;
    public function statusHistory(): HasMany;  // ordered by created_at
}

class InventoryTransaction extends Model {
    public $timestamps = false;                // append-only, created_at only
    protected $casts = ['quantity'=>'int','running_balance'=>'int','unit_cost'=>'decimal:4'];
    // no update()/delete() — guarded by DB trigger + a saving() guard
}
```

## 12. Testing strategy (backend)
- **Feature tests** per endpoint (happy path + authz + validation) using Pest.
- **Ledger invariant tests:** concurrency (parallel posts can't oversell), running
  balance correctness, transfer atomicity, projection == ledger sum (property test).
- **State machine tests:** every illegal transition throws; separation-of-duties on approve.
- Run against a real Postgres (Testcontainers / a Supabase test branch), not SQLite —
  the schema uses Postgres-specific features (partial indexes, JSONB, generated columns).
