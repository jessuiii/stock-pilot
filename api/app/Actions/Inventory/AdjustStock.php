<?php

declare(strict_types=1);

namespace App\Actions\Inventory;

use App\Domain\Inventory\TransactionType;
use App\Exceptions\BusinessRuleException;
use App\Models\InventoryTransaction;
use App\Models\Product;
use App\Models\Warehouse;

/**
 * Records a manual stock movement (purchase receipt, sale, write-off, return,
 * or a correcting adjustment) for a single product×warehouse.
 */
final class AdjustStock
{
    public function __construct(private readonly PostInventoryTransaction $post) {}

    public function handle(
        Product $product,
        Warehouse $warehouse,
        TransactionType $type,
        int $quantity,
        ?float $unitCost = null,
        ?string $note = null,
        ?int $userId = null,
    ): InventoryTransaction {
        if (in_array($type, [TransactionType::TransferIn, TransactionType::TransferOut], true)) {
            throw new BusinessRuleException(
                'Transfers must use the transfer endpoint.',
                'INVALID_ADJUSTMENT_TYPE',
                422,
            );
        }

        return $this->post->handle(
            product: $product,
            warehouse: $warehouse,
            type: $type,
            magnitude: $quantity,
            unitCost: $unitCost,
            note: $note,
            userId: $userId,
        );
    }
}
