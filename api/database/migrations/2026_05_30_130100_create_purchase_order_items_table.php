<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('purchase_order_items', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->foreignId('purchase_order_id')->constrained('purchase_orders')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained('products')->restrictOnDelete();
            $table->integer('quantity_ordered');
            $table->integer('quantity_received')->default(0);
            $table->decimal('unit_cost', 14, 4);  // snapshot at order time
            $table->index('purchase_order_id');
        });

        // line_total is derived — the DB guarantees the invariant.
        DB::statement('ALTER TABLE purchase_order_items
            ADD COLUMN line_total NUMERIC(16,4) GENERATED ALWAYS AS (quantity_ordered * unit_cost) STORED');

        DB::statement('ALTER TABLE purchase_order_items ADD CONSTRAINT poi_qty_ordered_check CHECK (quantity_ordered > 0)');
        DB::statement('ALTER TABLE purchase_order_items ADD CONSTRAINT poi_qty_received_check CHECK (quantity_received >= 0 AND quantity_received <= quantity_ordered)');
        DB::statement('ALTER TABLE purchase_order_items ADD CONSTRAINT poi_unit_cost_check CHECK (unit_cost >= 0)');

        DB::statement('ALTER TABLE purchase_order_items ENABLE ROW LEVEL SECURITY');
    }

    public function down(): void
    {
        Schema::dropIfExists('purchase_order_items');
    }
};
