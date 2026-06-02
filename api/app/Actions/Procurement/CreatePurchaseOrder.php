<?php

declare(strict_types=1);

namespace App\Actions\Procurement;

use App\Domain\Procurement\PurchaseOrderStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\PurchaseOrder;
use App\Models\Vendor;
use Illuminate\Support\Facades\DB;

final class CreatePurchaseOrder
{
    /**
     * @param  array{vendor_id:int, warehouse_id:int, expected_at?:string|null, notes?:string|null, items:array<int, array{product_id:int, quantity:int, unit_cost:float|string}>}  $data
     */
    public function handle(array $data, int $userId): PurchaseOrder
    {
        $vendor = Vendor::findOrFail($data['vendor_id']);

        if ($vendor->isBlacklisted()) {
            throw new BusinessRuleException(
                'This vendor is blacklisted and cannot receive new purchase orders.',
                'VENDOR_BLACKLISTED',
                422,
            );
        }

        return DB::transaction(function () use ($data, $userId) {
            $po = PurchaseOrder::create([
                'vendor_id' => $data['vendor_id'],
                'warehouse_id' => $data['warehouse_id'],
                'status' => PurchaseOrderStatus::Draft,
                'expected_at' => $data['expected_at'] ?? null,
                'notes' => $data['notes'] ?? null,
                'created_by' => $userId,
                'subtotal' => 0,
            ]);

            // Human-friendly number now that we have the id.
            $po->po_number = sprintf('PO-%s-%04d', now()->format('Y'), $po->id);

            foreach ($data['items'] as $item) {
                $po->items()->create([
                    'product_id' => $item['product_id'],
                    'quantity_ordered' => $item['quantity'],
                    'unit_cost' => $item['unit_cost'],   // snapshot at order time
                ]);
            }

            $po->recalculateSubtotal();
            $po->save();

            $po->statusHistory()->create([
                'from_status' => null,
                'to_status' => PurchaseOrderStatus::Draft->value,
                'changed_by' => $userId,
            ]);

            return $po->load('items.product:id,sku,name', 'vendor:id,name', 'warehouse:id,name');
        });
    }
}
