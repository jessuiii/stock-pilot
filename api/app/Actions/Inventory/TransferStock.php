<?php

declare(strict_types=1);

namespace App\Actions\Inventory;

use App\Domain\Inventory\TransactionType;
use App\Exceptions\BusinessRuleException;
use App\Models\InventoryTransaction;
use App\Models\Product;
use App\Models\Warehouse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Moves stock between two warehouses as a single atomic operation: two ledger
 * rows (transfer_out at origin, transfer_in at destination) sharing one
 * transfer_group_id. If the origin lacks stock, the whole transfer rolls back —
 * a partial transfer can never exist.
 *
 * @phpstan-type TransferResult array{out: InventoryTransaction, in: InventoryTransaction}
 */
final class TransferStock
{
    public function __construct(private readonly PostInventoryTransaction $post) {}

    /**
     * @return array{out: InventoryTransaction, in: InventoryTransaction}
     */
    public function handle(
        Product $product,
        Warehouse $from,
        Warehouse $to,
        int $quantity,
        ?string $note = null,
        ?int $userId = null,
    ): array {
        if ($from->id === $to->id) {
            throw new BusinessRuleException(
                'Source and destination warehouses must differ.',
                'INVALID_TRANSFER',
                422,
            );
        }

        $group = (string) Str::uuid();

        return DB::transaction(function () use ($product, $from, $to, $quantity, $note, $userId, $group) {
            // Outbound first: if the origin is short, this throws and the
            // destination leg is never reached — the transaction rolls back.
            $out = $this->post->handle(
                product: $product,
                warehouse: $from,
                type: TransactionType::TransferOut,
                magnitude: $quantity,
                transferGroupId: $group,
                note: $note,
                userId: $userId,
            );

            $in = $this->post->handle(
                product: $product,
                warehouse: $to,
                type: TransactionType::TransferIn,
                magnitude: $quantity,
                transferGroupId: $group,
                note: $note,
                userId: $userId,
            );

            return ['out' => $out, 'in' => $in];
        });
    }
}
