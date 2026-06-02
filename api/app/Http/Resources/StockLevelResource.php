<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\StockLevel;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin StockLevel */
final class StockLevelResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $threshold = $this->product?->reorder_threshold;

        return [
            'product_id' => $this->product_id,
            'warehouse_id' => $this->warehouse_id,
            'quantity' => $this->quantity,
            'is_low' => $threshold !== null && $this->quantity <= $threshold,
            'product' => $this->whenLoaded('product', fn () => $this->product?->only('id', 'sku', 'name', 'reorder_threshold')),
            'warehouse' => $this->whenLoaded('warehouse', fn () => $this->warehouse?->only('id', 'name')),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
