<?php

declare(strict_types=1);

namespace App\Actions\Inventory;

use App\Domain\Inventory\TransactionType;
use App\Events\LowStockDetected;
use App\Exceptions\InsufficientStockException;
use App\Models\InventoryTransaction;
use App\Models\Product;
use App\Models\StockLevel;
use App\Models\Warehouse;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * The ledger primitive — the one place stock ever changes.
 *
 * Appends a single immutable row to inventory_transactions and advances the
 * stock_levels projection, atomically and concurrency-safe:
 *
 *   1. insertOrIgnore guarantees the projection row exists (race-free).
 *   2. SELECT ... FOR UPDATE locks that row, serializing concurrent posts for
 *      the same product×warehouse so two callers can't both spend the last unit.
 *   3. Compute the new running balance; reject if an outbound move goes negative.
 *   4. Append the ledger row carrying that running balance.
 *   5. Update the projection in the same transaction.
 *
 * Callers pass a POSITIVE magnitude; TransactionType::sign() decides direction.
 * Safe to call inside an outer transaction (e.g. a transfer's two legs) — the
 * row lock then holds until the outermost commit.
 */
final class PostInventoryTransaction
{
    public function handle(
        Product $product,
        Warehouse $warehouse,
        TransactionType $type,
        int $magnitude,
        ?float $unitCost = null,
        ?string $sourceType = null,
        ?int $sourceId = null,
        ?string $transferGroupId = null,
        ?string $note = null,
        ?int $userId = null,
    ): InventoryTransaction {
        if ($magnitude <= 0) {
            throw new InvalidArgumentException('Movement magnitude must be a positive integer.');
        }

        $signedQty = $type->sign() * $magnitude;
        $userId ??= auth()->id();

        return DB::transaction(function () use (
            $product, $warehouse, $type, $signedQty, $magnitude,
            $unitCost, $sourceType, $sourceId, $transferGroupId, $note, $userId,
        ) {
            // 1. Ensure the projection row exists without a race (ON CONFLICT DO NOTHING).
            DB::table('stock_levels')->insertOrIgnore([
                'product_id' => $product->id,
                'warehouse_id' => $warehouse->id,
                'quantity' => 0,
                'updated_at' => now(),
            ]);

            // 2. Lock it — serializes concurrent posts for this product×warehouse.
            /** @var StockLevel $level */
            $level = StockLevel::query()
                ->where('product_id', $product->id)
                ->where('warehouse_id', $warehouse->id)
                ->lockForUpdate()
                ->first();

            // 3. New balance; never let an outbound move drive stock negative.
            $newBalance = $level->quantity + $signedQty;
            if ($newBalance < 0) {
                throw new InsufficientStockException(
                    $product->id,
                    $warehouse->id,
                    available: $level->quantity,
                    requested: $magnitude,
                );
            }

            // 4. Append the immutable ledger row with its running balance.
            $tx = InventoryTransaction::create([
                'product_id' => $product->id,
                'warehouse_id' => $warehouse->id,
                'type' => $type,
                'quantity' => $signedQty,
                'running_balance' => $newBalance,
                'unit_cost' => $unitCost,
                'source_type' => $sourceType,
                'source_id' => $sourceId,
                'transfer_group_id' => $transferGroupId,
                'note' => $note,
                'created_by' => $userId,
            ]);

            // 5. Advance the projection.
            $level->forceFill(['quantity' => $newBalance, 'updated_at' => now()])->save();

            // 6. If an outbound move left stock at/below the reorder threshold,
            //    raise a low-stock event — but only AFTER the transaction commits
            //    (afterCommit waits for the outermost commit, e.g. a transfer).
            if ($signedQty < 0 && $newBalance <= (int) $product->reorder_threshold) {
                DB::afterCommit(fn () => LowStockDetected::dispatch($product, $warehouse, $newBalance));
            }

            return $tx;
        });
    }
}
