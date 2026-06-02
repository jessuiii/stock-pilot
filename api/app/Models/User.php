<?php

declare(strict_types=1);

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use OwenIt\Auditing\Auditable;
use OwenIt\Auditing\Contracts\Auditable as AuditableContract;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable implements AuditableContract
{
    /** @use HasFactory<UserFactory> */
    use Auditable;
    use HasApiTokens;
    use HasFactory;
    use HasRoles;
    use Notifiable;
    use SoftDeletes;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'is_active',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Fields we never want captured in the audit trail.
     *
     * @var array<int, string>
     */
    protected array $auditExclude = [
        'password',
        'remember_token',
        'last_login_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
        ];
    }

    /**
     * The warehouse scope of this user's role assignment(s) from the pivot.
     * (spatie's roles() doesn't expose the extra pivot column, so read it
     * directly.) NULL in the set means a global, unscoped assignment.
     *
     * @return \Illuminate\Support\Collection<int, int|null>
     */
    public function roleWarehouseScopes(): \Illuminate\Support\Collection
    {
        return \Illuminate\Support\Facades\DB::table('model_has_roles')
            ->where('model_type', $this->getMorphClass())
            ->where('model_id', $this->getKey())
            ->pluck('warehouse_id');
    }

    /**
     * Warehouses this user is scoped to via role assignments. A user with at
     * least one global (warehouse_id = null) assignment can act on any warehouse.
     *
     * @return BelongsToMany<Warehouse, $this>
     */
    public function scopedWarehouses(): BelongsToMany
    {
        return $this->belongsToMany(Warehouse::class, 'model_has_roles', 'model_id', 'warehouse_id')
            ->whereNotNull('warehouse_id')
            ->distinct();
    }

    /**
     * True if the user may act on the given warehouse: either they hold a global
     * (unscoped) role, or one of their scoped roles matches the warehouse.
     *
     * This is the RBAC + ABAC bridge used throughout the Policies.
     */
    public function canActOnWarehouse(int $warehouseId): bool
    {
        $assignments = $this->roles()
            ->get()
            ->pluck('pivot.warehouse_id');

        // A null in the pivot means a global assignment → can act anywhere.
        if ($assignments->contains(null)) {
            return true;
        }

        return $assignments->contains($warehouseId);
    }
}
