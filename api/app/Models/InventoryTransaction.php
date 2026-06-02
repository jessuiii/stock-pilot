<?php

declare(strict_types=1);

namespace App\Models;

use App\Domain\Inventory\TransactionType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One immutable entry in the inventory ledger. Append-only: there is no
 * updated_at and the DB trigger rejects UPDATE/DELETE. Corrections are made by
 * posting a compensating entry, never by editing history.
 */
class InventoryTransaction extends Model
{
    public const UPDATED_AT = null; // append-only: created_at only

    protected $fillable = [
        'product_id', 'warehouse_id', 'type', 'quantity', 'running_balance',
        'unit_cost', 'source_type', 'source_id', 'transfer_group_id', 'note', 'created_by',
    ];

    protected function casts(): array
    {
        return [
            'type' => TransactionType::class,
            'quantity' => 'integer',
            'running_balance' => 'integer',
            'unit_cost' => 'decimal:4',
            'created_at' => 'immutable_datetime',
        ];
    }

    /** Guard against accidental updates in code (the DB trigger is the real backstop). */
    protected static function booted(): void
    {
        static::updating(fn () => throw new \RuntimeException('Inventory transactions are immutable.'));
        static::deleting(fn () => throw new \RuntimeException('Inventory transactions are immutable.'));
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /** @return BelongsTo<Warehouse, $this> */
    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class);
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
