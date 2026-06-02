<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The fast read model (CQRS projection): current quantity per product×warehouse.
 * Derived from — and rebuildable from — the inventory_transactions ledger. A
 * surrogate id keeps Eloquent ergonomic; (product_id, warehouse_id) is unique.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_levels', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->foreignId('warehouse_id')->constrained('warehouses')->cascadeOnDelete();
            $table->integer('quantity')->default(0);
            $table->timestampTz('updated_at')->nullable();

            $table->unique(['product_id', 'warehouse_id']);
            $table->index('warehouse_id');
        });

        DB::statement('ALTER TABLE stock_levels ENABLE ROW LEVEL SECURITY');
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_levels');
    }
};
