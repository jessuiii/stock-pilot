<?php

declare(strict_types=1);

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\App;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Single source of truth for the RBAC catalogue. Idempotent — safe to re-run.
 * Super Admin is intentionally NOT listed here; it's granted everything via a
 * Gate::before rule (see AppServiceProvider), so new permissions never need to
 * be back-filled onto it.
 */
class RolePermissionSeeder extends Seeder
{
    /** All granular permissions, grouped for readability. */
    public const PERMISSIONS = [
        'products' => ['view', 'create', 'edit', 'delete'],
        'vendors' => ['view', 'manage'],
        'warehouses' => ['view', 'manage'],
        'inventory' => ['view', 'adjust', 'transfer'],
        'purchase_orders' => ['view', 'create', 'submit', 'approve', 'receive', 'close', 'cancel'],
        'users' => ['view', 'manage'],
        'audit' => ['view'],
    ];

    /** Role → permission grants. 'Super Admin' is handled by Gate::before. */
    public const ROLES = [
        'Super Admin' => [],
        'Inventory Manager' => [
            'products:view', 'products:create', 'products:edit', 'products:delete',
            'inventory:view', 'inventory:adjust', 'inventory:transfer',
            'warehouses:view', 'vendors:view',
            'purchase_orders:view', 'purchase_orders:approve', 'purchase_orders:close',
            'audit:view',
        ],
        'Procurement Officer' => [
            'products:view', 'warehouses:view', 'inventory:view',
            'vendors:view', 'vendors:manage',
            'purchase_orders:view', 'purchase_orders:create',
            'purchase_orders:submit', 'purchase_orders:cancel',
        ],
        'Warehouse Staff' => [
            'products:view', 'warehouses:view',
            'inventory:view', 'inventory:adjust', 'inventory:transfer',
            'purchase_orders:view', 'purchase_orders:receive',
        ],
        'Viewer' => [
            'products:view', 'vendors:view', 'warehouses:view',
            'inventory:view', 'purchase_orders:view',
        ],
    ];

    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $guard = 'web';

        foreach (self::PERMISSIONS as $group => $actions) {
            foreach ($actions as $action) {
                Permission::findOrCreate("{$group}:{$action}", $guard);
            }
        }

        foreach (self::ROLES as $roleName => $permissions) {
            $role = Role::findOrCreate($roleName, $guard);
            // syncPermissions keeps the role exactly aligned with the catalogue.
            $role->syncPermissions($permissions);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        if (App::environment('local')) {
            $this->call(DemoUserSeeder::class);
        }
    }
}
