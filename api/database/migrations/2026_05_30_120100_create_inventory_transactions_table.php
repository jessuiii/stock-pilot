<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The immutable inventory ledger — the system's source of truth. Append-only:
 * no updated_at, no soft delete. Each row carries the running_balance AFTER it,
 * so "stock as of" is an indexed lookup, never a full re-sum. A DB trigger blocks
 * UPDATE/DELETE so immutability holds even against direct SQL.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inventory_transactions', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->foreignId('product_id')->constrained('products')->restrictOnDelete();
            $table->foreignId('warehouse_id')->constrained('warehouses')->restrictOnDelete();
            $table->string('type');
            $table->integer('quantity');          // signed: +inbound / -outbound
            $table->integer('running_balance');   // balance AFTER this row
            $table->decimal('unit_cost', 14, 4)->nullable();
            $table->string('source_type')->nullable();   // polymorphic origin
            $table->unsignedBigInteger('source_id')->nullable();
            $table->uuid('transfer_group_id')->nullable(); // links the two legs of a transfer
            $table->string('note')->nullable();
            $table->foreignId('created_by')->constrained('users');
            $table->timestampTz('created_at')->useCurrent();
        });

        DB::statement("ALTER TABLE inventory_transactions ADD CONSTRAINT inv_tx_type_check
            CHECK (type IN ('purchase','sale','damaged','return','adjustment_in','adjustment_out','transfer_in','transfer_out'))");
        DB::statement('ALTER TABLE inventory_transactions ADD CONSTRAINT inv_tx_quantity_check CHECK (quantity <> 0)');

        DB::statement('CREATE INDEX inv_tx_product_wh_idx ON inventory_transactions (product_id, warehouse_id, id)');
        DB::statement('CREATE INDEX inv_tx_source_idx ON inventory_transactions (source_type, source_id)');
        DB::statement('CREATE INDEX inv_tx_created_idx ON inventory_transactions (created_at)');
        DB::statement('CREATE INDEX inv_tx_transfer_idx ON inventory_transactions (transfer_group_id)');

        // Hard immutability: reject any UPDATE or DELETE at the database level.
        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION inv_tx_forbid_mutation()
            RETURNS trigger AS $$
            BEGIN
                RAISE EXCEPTION 'inventory_transactions is append-only and cannot be modified or deleted';
            END;
            $$ LANGUAGE plpgsql;

            CREATE TRIGGER inv_tx_no_mutation
                BEFORE UPDATE OR DELETE ON inventory_transactions
                FOR EACH ROW EXECUTE FUNCTION inv_tx_forbid_mutation();
        SQL);

        DB::statement('ALTER TABLE inventory_transactions ENABLE ROW LEVEL SECURITY');
    }

    public function down(): void
    {
        DB::unprepared('DROP TRIGGER IF EXISTS inv_tx_no_mutation ON inventory_transactions');
        DB::unprepared('DROP FUNCTION IF EXISTS inv_tx_forbid_mutation()');
        Schema::dropIfExists('inventory_transactions');
    }
};
