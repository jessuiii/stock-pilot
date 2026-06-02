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
        Schema::create('purchase_orders', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('po_number')->nullable();
            $table->foreignId('vendor_id')->constrained('vendors')->restrictOnDelete();
            $table->foreignId('warehouse_id')->constrained('warehouses')->restrictOnDelete();
            $table->string('status')->default('draft');
            $table->date('expected_at')->nullable();
            $table->timestampTz('received_at')->nullable();
            $table->decimal('subtotal', 16, 4)->default(0);
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->constrained('users');
            $table->foreignId('approved_by')->nullable()->constrained('users');
            $table->timestampTz('approved_at')->nullable();
            $table->timestampsTz();
            $table->softDeletesTz();

            $table->index('status');
            $table->index('vendor_id');
        });

        DB::statement("ALTER TABLE purchase_orders ADD CONSTRAINT po_status_check
            CHECK (status IN ('draft','submitted','approved','received','closed','cancelled'))");
        DB::statement('CREATE UNIQUE INDEX po_number_unique ON purchase_orders (po_number) WHERE deleted_at IS NULL AND po_number IS NOT NULL');
        DB::statement('ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY');
    }

    public function down(): void
    {
        Schema::dropIfExists('purchase_orders');
    }
};
