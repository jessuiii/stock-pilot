<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use OwenIt\Auditing\Auditable;
use OwenIt\Auditing\Contracts\Auditable as AuditableContract;

class Vendor extends Model implements AuditableContract
{
    use Auditable;
    use SoftDeletes;

    public const STATUSES = ['active', 'inactive', 'blacklisted'];

    protected $fillable = [
        'name', 'email', 'phone', 'address', 'tax_id', 'status',
    ];

    /** @return HasMany<PurchaseOrder, $this> */
    public function purchaseOrders(): HasMany
    {
        return $this->hasMany(PurchaseOrder::class);
    }

    public function isBlacklisted(): bool
    {
        return $this->status === 'blacklisted';
    }
}
