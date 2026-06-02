<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Adds the RBAC + ABAC bridge: a role assignment may be scoped to a single
     * warehouse. NULL = global (acts on every warehouse). The FK to warehouses
     * is added in M2 once that table exists.
     */
    public function up(): void
    {
        Schema::table('model_has_roles', function (Blueprint $table): void {
            $table->unsignedBigInteger('warehouse_id')->nullable()->after('role_id');
            $table->index('warehouse_id');
        });
    }

    public function down(): void
    {
        Schema::table('model_has_roles', function (Blueprint $table): void {
            $table->dropIndex(['warehouse_id']);
            $table->dropColumn('warehouse_id');
        });
    }
};
