<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\InventoryTransaction;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin InventoryTransaction */
final class InventoryTransactionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'type_label' => $this->type->label(),
            'direction' => $this->type->isInbound() ? 'in' : 'out',
            'quantity' => $this->quantity,
            'running_balance' => $this->running_balance,
            'unit_cost' => $this->unit_cost,
            'note' => $this->note,
            'source' => $this->source_type ? ['type' => class_basename($this->source_type), 'id' => $this->source_id] : null,
            'transfer_group_id' => $this->transfer_group_id,
            'product' => $this->whenLoaded('product', fn () => $this->product?->only('id', 'sku', 'name')),
            'warehouse' => $this->whenLoaded('warehouse', fn () => $this->warehouse?->only('id', 'name')),
            'created_by' => $this->whenLoaded('creator', fn () => $this->creator?->only('id', 'name')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
