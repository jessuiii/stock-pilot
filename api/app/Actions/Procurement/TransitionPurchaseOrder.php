<?php

declare(strict_types=1);

namespace App\Actions\Procurement;

use App\Domain\Procurement\PurchaseOrderStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\PurchaseOrder;
use Illuminate\Support\Facades\DB;

/**
 * The single gate for every PO status change. Validates the move against the
 * state machine, records an immutable status-history entry, and applies any
 * extra column changes — all atomically. Illegal transitions throw.
 */
final class TransitionPurchaseOrder
{
    /**
     * @param  array<string, mixed>  $extra  additional PO columns to set (e.g. approved_by)
     */
    public function handle(
        PurchaseOrder $po,
        PurchaseOrderStatus $to,
        int $userId,
        ?string $note = null,
        array $extra = [],
    ): PurchaseOrder {
        $from = $po->status;

        if (! $from->canTransitionTo($to)) {
            throw BusinessRuleException::illegalTransition($from->value, $to->value);
        }

        return DB::transaction(function () use ($po, $from, $to, $userId, $note, $extra) {
            $po->forceFill(['status' => $to, ...$extra])->save();

            $po->statusHistory()->create([
                'from_status' => $from->value,
                'to_status' => $to->value,
                'changed_by' => $userId,
                'note' => $note,
            ]);

            return $po->refresh();
        });
    }
}
