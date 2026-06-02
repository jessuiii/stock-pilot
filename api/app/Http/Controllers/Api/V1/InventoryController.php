<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Actions\Inventory\AdjustStock;
use App\Actions\Inventory\TransferStock;
use App\Domain\Inventory\TransactionType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Inventory\AdjustStockRequest;
use App\Http\Requests\Inventory\TransferStockRequest;
use App\Http\Resources\InventoryTransactionResource;
use App\Http\Resources\StockLevelResource;
use App\Models\Product;
use App\Models\StockLevel;
use App\Models\Warehouse;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class InventoryController extends Controller
{
    /**
     * GET /inventory/stock — current on-hand per product×warehouse (the read
     * model). Filters: warehouse_id, search (product name/sku), low_stock.
     */
    public function stock(Request $request): JsonResponse
    {
        $query = StockLevel::query()
            ->with(['product:id,sku,name,reorder_threshold', 'warehouse:id,name']);

        // Params follow the app-wide filter[...] convention (matches the SPA).
        $filters = (array) $request->input('filter', []);

        if ($warehouseId = (int) ($filters['warehouse_id'] ?? 0)) {
            $query->where('warehouse_id', $warehouseId);
        }

        if ($search = trim((string) ($filters['search'] ?? ''))) {
            $query->whereHas('product', fn ($p) => $p
                ->where('name', 'ilike', "%{$search}%")
                ->orWhere('sku', 'ilike', "%{$search}%"));
        }

        if (filter_var($filters['low_stock'] ?? false, FILTER_VALIDATE_BOOL)) {
            // Correlated: quantity at or below the product's reorder threshold.
            $query->whereExists(fn ($q) => $q
                ->selectRaw('1')->from('products')
                ->whereColumn('products.id', 'stock_levels.product_id')
                ->whereColumn('products.reorder_threshold', '>=', 'stock_levels.quantity'));
        }

        $sort = $request->string('sort')->toString();
        match ($sort) {
            'quantity' => $query->orderBy('quantity'),
            '-quantity' => $query->orderByDesc('quantity'),
            default => $query->orderByDesc('updated_at'),
        };

        $levels = $query->paginate(min($request->integer('per_page', 25), 100))->appends($request->query());

        return ApiResponse::paginated($levels, fn (StockLevel $l) => new StockLevelResource($l));
    }

    /**
     * GET /inventory/products/{product}/ledger — immutable movement history,
     * newest first, optionally scoped to a warehouse.
     */
    public function ledger(Request $request, Product $product): JsonResponse
    {
        $query = $product->inventoryTransactions()
            ->with(['warehouse:id,name', 'creator:id,name'])
            ->orderByDesc('id');

        if ($warehouseId = (int) $request->input('filter.warehouse_id', 0)) {
            $query->where('warehouse_id', $warehouseId);
        }

        $ledger = $query->paginate(min($request->integer('per_page', 30), 100))->appends($request->query());

        return ApiResponse::paginated($ledger, fn ($tx) => new InventoryTransactionResource($tx));
    }

    /**
     * POST /inventory/adjustments — a single manual movement.
     */
    public function adjust(AdjustStockRequest $request, AdjustStock $adjust): JsonResponse
    {
        $product = Product::findOrFail($request->integer('product_id'));
        $warehouse = Warehouse::findOrFail($request->integer('warehouse_id'));

        $this->ensureWarehouseScope($request, $warehouse->id);

        $tx = $adjust->handle(
            product: $product,
            warehouse: $warehouse,
            type: TransactionType::from($request->string('type')->toString()),
            quantity: $request->integer('quantity'),
            unitCost: $request->filled('unit_cost') ? (float) $request->input('unit_cost') : null,
            note: $request->string('note')->toString() ?: null,
            userId: $request->user()->id,
        );

        return ApiResponse::resource(
            new InventoryTransactionResource($tx->load('warehouse:id,name', 'creator:id,name')),
            201,
        );
    }

    /**
     * POST /inventory/transfers — atomic two-leg move between warehouses.
     */
    public function transfer(TransferStockRequest $request, TransferStock $transfer): JsonResponse
    {
        $product = Product::findOrFail($request->integer('product_id'));
        $from = Warehouse::findOrFail($request->integer('from_warehouse_id'));
        $to = Warehouse::findOrFail($request->integer('to_warehouse_id'));

        // Must be authorized on BOTH ends of the transfer.
        $this->ensureWarehouseScope($request, $from->id);
        $this->ensureWarehouseScope($request, $to->id);

        $legs = $transfer->handle(
            product: $product,
            from: $from,
            to: $to,
            quantity: $request->integer('quantity'),
            note: $request->string('note')->toString() ?: null,
            userId: $request->user()->id,
        );

        return ApiResponse::item([
            'out' => new InventoryTransactionResource($legs['out']),
            'in' => new InventoryTransactionResource($legs['in']),
        ], 201);
    }

    /**
     * RBAC + ABAC: a user must hold a global role or one scoped to this warehouse.
     */
    private function ensureWarehouseScope(Request $request, int $warehouseId): void
    {
        abort_unless(
            $request->user()->canActOnWarehouse($warehouseId),
            403,
            'You are not authorized to act on this warehouse.',
        );
    }
}
