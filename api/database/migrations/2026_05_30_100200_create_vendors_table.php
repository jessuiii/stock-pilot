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
        Schema::create('vendors', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('name');
            $table->string('email')->nullable();
            $table->string('phone')->nullable();
            $table->text('address')->nullable();
            $table->string('tax_id')->nullable();
            $table->string('status')->default('active');
            $table->timestampsTz();
            $table->softDeletesTz();

            $table->index('status');
        });

        DB::statement(
            "ALTER TABLE vendors ADD CONSTRAINT vendors_status_check
             CHECK (status IN ('active','inactive','blacklisted'))"
        );

        DB::statement(
            'CREATE UNIQUE INDEX vendors_email_unique ON vendors (lower(email))
             WHERE deleted_at IS NULL AND email IS NOT NULL'
        );
    }

    public function down(): void
    {
        Schema::dropIfExists('vendors');
    }
};
