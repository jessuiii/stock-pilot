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
        Schema::create('warehouses', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('name');
            $table->string('location')->nullable();
            $table->integer('capacity')->nullable();
            $table->foreignId('manager_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampsTz();
            $table->softDeletesTz();
        });

        DB::statement(
            'ALTER TABLE warehouses ADD CONSTRAINT warehouses_capacity_check
             CHECK (capacity IS NULL OR capacity >= 0)'
        );

        // Apply the FK deferred from M1: role assignments may be scoped to a warehouse.
        DB::statement(
            'ALTER TABLE model_has_roles
             ADD CONSTRAINT model_has_roles_warehouse_id_foreign
             FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE'
        );
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE model_has_roles DROP CONSTRAINT IF EXISTS model_has_roles_warehouse_id_foreign');
        Schema::dropIfExists('warehouses');
    }
};
