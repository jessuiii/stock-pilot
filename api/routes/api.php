<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\Auth\LoginController;
use App\Http\Controllers\Api\V1\Auth\PasswordController;
use App\Http\Controllers\Api\V1\AuditController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\UserController;
use App\Http\Controllers\Api\V1\InventoryController;
use App\Http\Controllers\Api\V1\LookupController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\PurchaseOrderController;
use App\Http\Controllers\Api\V1\VendorController;
use App\Http\Controllers\Api\V1\WarehouseController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API v1 routes
|--------------------------------------------------------------------------
| Mounted under /api/v1 (see bootstrap/app.php). Auth is Sanctum token mode:
| access tokens carry the 'access' ability, refresh tokens carry 'refresh'.
*/

// Public --------------------------------------------------------------------
Route::get('/health', HealthController::class)->name('health');

Route::prefix('auth')->group(function (): void {
    Route::post('/login', [LoginController::class, 'login'])
        ->middleware('throttle:auth')->name('auth.login');

    Route::post('/forgot-password', [PasswordController::class, 'forgot'])
        ->middleware('throttle:auth')->name('auth.forgot');

    Route::post('/reset-password', [PasswordController::class, 'reset'])
        ->middleware('throttle:auth')->name('auth.reset');

    // Refresh authenticates via the httpOnly cookie, not a Bearer token.
    Route::post('/refresh', [LoginController::class, 'refresh'])
        ->middleware('throttle:auth')->name('auth.refresh');
});

// Authenticated (access-ability tokens only) --------------------------------
Route::middleware(['auth:sanctum', 'ability:access', 'active', 'audit.context'])
    ->group(function (): void {
        Route::prefix('auth')->group(function (): void {
            Route::get('/me', [LoginController::class, 'me'])->name('auth.me');
            Route::post('/logout', [LoginController::class, 'logout'])->name('auth.logout');
            Route::put('/password', [PasswordController::class, 'change'])->name('auth.password.change');
        });

        // --- M2: Catalog & lookups ---------------------------------------
        Route::apiResource('products', ProductController::class);
        Route::apiResource('categories', CategoryController::class);
        Route::apiResource('vendors', VendorController::class);
        Route::apiResource('warehouses', WarehouseController::class);

        Route::get('lookups/users', [LookupController::class, 'users'])->name('lookups.users');
        Route::get('lookups/roles', [LookupController::class, 'roles'])->name('lookups.roles');

        // --- M3: Inventory ledger ----------------------------------------
        // Guard is passed explicitly: the API authenticates via the sanctum guard.
        Route::middleware('permission:inventory:view,sanctum')->group(function (): void {
            Route::get('inventory/stock', [InventoryController::class, 'stock'])->name('inventory.stock');
            Route::get('inventory/products/{product}/ledger', [InventoryController::class, 'ledger'])->name('inventory.ledger');
        });
        Route::post('inventory/adjustments', [InventoryController::class, 'adjust'])
            ->middleware('permission:inventory:adjust,sanctum')->name('inventory.adjust');
        Route::post('inventory/transfers', [InventoryController::class, 'transfer'])
            ->middleware('permission:inventory:transfer,sanctum')->name('inventory.transfer');

        // --- M4: Procurement (PO workflow) -------------------------------
        Route::apiResource('purchase-orders', PurchaseOrderController::class)
            ->parameters(['purchase-orders' => 'purchase_order']);
        Route::prefix('purchase-orders/{purchase_order}')->group(function (): void {
            Route::post('submit', [PurchaseOrderController::class, 'submit'])->name('po.submit');
            Route::post('approve', [PurchaseOrderController::class, 'approve'])->name('po.approve');
            Route::post('receive', [PurchaseOrderController::class, 'receive'])->name('po.receive');
            Route::post('close', [PurchaseOrderController::class, 'close'])->name('po.close');
            Route::post('cancel', [PurchaseOrderController::class, 'cancel'])->name('po.cancel');
        });

        // --- M5: Notifications -------------------------------------------
        Route::prefix('notifications')->group(function (): void {
            Route::get('/', [NotificationController::class, 'index'])->name('notifications.index');
            Route::get('unread-count', [NotificationController::class, 'unreadCount'])->name('notifications.unread');
            Route::post('read-all', [NotificationController::class, 'markAllRead'])->name('notifications.read-all');
            Route::post('{id}/read', [NotificationController::class, 'markRead'])->name('notifications.read');
        });

        // --- M6: Dashboard analytics -------------------------------------
        Route::prefix('dashboard')->group(function (): void {
            Route::get('summary', [DashboardController::class, 'summary'])->name('dashboard.summary');
            Route::get('inventory-value-by-category', [DashboardController::class, 'inventoryValueByCategory']);
            Route::get('stock-movement', [DashboardController::class, 'stockMovement']);
            Route::get('monthly-purchases', [DashboardController::class, 'monthlyPurchases']);
            Route::get('vendor-performance', [DashboardController::class, 'vendorPerformance']);
            Route::get('category-distribution', [DashboardController::class, 'categoryDistribution']);
        });

        // --- M7: Users & roles, audit log --------------------------------
        Route::apiResource('users', UserController::class);
        Route::get('audit-logs', [AuditController::class, 'index'])
            ->middleware('permission:audit:view,sanctum')->name('audit.index');
        Route::get('audit-logs/filters', [AuditController::class, 'filters'])
            ->middleware('permission:audit:view,sanctum')->name('audit.filters');
    });
