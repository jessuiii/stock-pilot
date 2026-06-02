<?php

declare(strict_types=1);

namespace App\Actions\Procurement;

use App\Actions\Inventory\PostInventoryTransaction;
use App\Domain\Inventory\TransactionType;
use App\Domain\Procurement\PurchaseOrderStatus;
use App\Events\PurchaseOrderReceived;
use App\Exceptions\BusinessRuleException;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use Illuminate\Support\Facades\DB;

/**
 * Receives a (possibly partial) delivery against an approved PO. Each received
 * line posts stock into the ledger via PostInventoryTransaction (source = the PO
 * item, so the movement is traceable to its origin). When every line is fully
 * received the PO transitions Approved → Received; otherwise it stays Approved so
 * the remainder can be received later. All-or-nothing per receipt.
 */
final class ReceivePurchaseOrder
{
    public function __construct(
        private readonly TransitionPurchaseOrder $transition,
        private readonly PostInventoryTransaction $post,
    ) {}

    /**
     * @param  array<int, array{purchase_order_item_id:int, quantity_received:int}>  $receipts
     */
    public function handle(PurchaseOrder $po, array $receipts, int $userId, ?string $note = null): PurchaseOrder
    {
        if ($po->status !== PurchaseOrderStatus::Approved) {
            throw new BusinessRuleException(
                'Only an approved purchase order can be received.',
                'PO_NOT_RECEIVABLE',
                409,
            );
        }

        return DB::transaction(function () use ($po, $receipts, $userId, $note) {
            foreach ($receipts as $receipt) {
                $qty = (int) $receipt['quantity_received'];
                if ($qty <= 0) {
                    continue;
                }

                /** @var PurchaseOrderItem $item */
                $item = $po->items()->whereKey($receipt['purchase_order_item_id'])->firstOrFail();

                if ($qty > $item->quantityOutstanding()) {
                    throw new BusinessRuleException(
                        "Cannot receive {$qty} of item #{$item->id}; only {$item->quantityOutstanding()} outstanding.",
                        'OVER_RECEIPT',
                        422,
                    );
                }

                $this->post->handle(
                    product: $item->product,
                    warehouse: $po->warehouse,
                    type: TransactionType::Purchase,
                    magnitude: $qty,
                    unitCost: (float) $item->unit_cost,
                    sourceType: PurchaseOrderItem::class,
                    sourceId: $item->id,
                    note: "Received against {$po->po_number}",
                    userId: $userId,
                );

                $item->increment('quantity_received', $qty);
            }

            $po->load('items');
            $fullyReceived = $po->items->every(fn (PurchaseOrderItem $i) => $i->quantityOutstanding() === 0);

            if ($fullyReceived) {
                $po = $this->transition->handle(
                    $po,
                    PurchaseOrderStatus::Received,
                    $userId,
                    $note ?? 'All lines received.',
                    ['received_at' => now()],
                );

                PurchaseOrderReceived::dispatch($po);

                return $po;
            }

            return $po->refresh();
        });
    }
}
