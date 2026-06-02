<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;
use OwenIt\Auditing\Auditable;
use OwenIt\Auditing\Contracts\Auditable as AuditableContract;

class Product extends Model implements AuditableContract
{
    use Auditable;
    use SoftDeletes;

    protected $fillable = [
        'sku', 'barcode', 'name', 'description', 'category_id',
        'cost_price', 'selling_price', 'reorder_threshold', 'image_path', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'cost_price' => 'decimal:4',
            'selling_price' => 'decimal:4',
            'reorder_threshold' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    /** @return BelongsTo<Category, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /** @return HasMany<StockLevel, $this> */
    public function stockLevels(): HasMany
    {
        return $this->hasMany(StockLevel::class);
    }

    /** @return HasMany<InventoryTransaction, $this> */
    public function inventoryTransactions(): HasMany
    {
        return $this->hasMany(InventoryTransaction::class);
    }

    /** Total on-hand across all warehouses (from the projection). */
    public function totalStock(): int
    {
        return (int) $this->stockLevels()->sum('quantity');
    }

    /**
     * A short-lived signed URL for the product image, or null if none / storage
     * isn't configured. Never expose the bucket publicly.
     */
    public function imageUrl(): ?string
    {
        if (! $this->image_path) {
            return null;
        }

        try {
            return Storage::disk('supabase')->temporaryUrl($this->image_path, now()->addMinutes(30));
        } catch (\Throwable) {
            return null;
        }
    }

    /** Case-insensitive trigram search across SKU / name / barcode. */
    public function scopeSearch(Builder $query, string $term): Builder
    {
        $like = '%'.$term.'%';

        return $query->where(function (Builder $q) use ($like): void {
            $q->where('name', 'ilike', $like)
                ->orWhere('sku', 'ilike', $like)
                ->orWhere('barcode', 'ilike', $like);
        });
    }

    /** Products at or below their reorder threshold are not yet meaningful until
     *  stock exists (M3); this scope is wired then. */
}
