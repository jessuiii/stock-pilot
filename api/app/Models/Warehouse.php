<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use OwenIt\Auditing\Auditable;
use OwenIt\Auditing\Contracts\Auditable as AuditableContract;

class Warehouse extends Model implements AuditableContract
{
    use Auditable;
    use SoftDeletes;

    protected $fillable = ['name', 'location', 'capacity', 'manager_id'];

    protected function casts(): array
    {
        return [
            'capacity' => 'integer',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function manager(): BelongsTo
    {
        return $this->belongsTo(User::class, 'manager_id');
    }

    /** @return HasMany<StockLevel, $this> */
    public function stockLevels(): HasMany
    {
        return $this->hasMany(StockLevel::class);
    }

    /** Units stored vs capacity (0–1+), or null when capacity is unset. */
    public function utilization(): ?float
    {
        if ($this->capacity === null || $this->capacity === 0) {
            return null;
        }

        return round((int) $this->stockLevels()->sum('quantity') / $this->capacity, 4);
    }
}
