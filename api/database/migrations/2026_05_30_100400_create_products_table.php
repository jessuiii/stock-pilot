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
        Schema::create('products', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('sku');
            $table->string('barcode')->nullable();
            $table->string('name');
            $table->text('description')->nullable();
            $table->foreignId('category_id')->constrained('categories')->restrictOnDelete();
            $table->decimal('cost_price', 14, 4)->default(0);
            $table->decimal('selling_price', 14, 4)->default(0);
            $table->integer('reorder_threshold')->default(0);
            $table->string('image_path')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestampsTz();
            $table->softDeletesTz();
        });

        DB::statement('ALTER TABLE products ADD CONSTRAINT products_cost_price_check CHECK (cost_price >= 0)');
        DB::statement('ALTER TABLE products ADD CONSTRAINT products_selling_price_check CHECK (selling_price >= 0)');
        DB::statement('ALTER TABLE products ADD CONSTRAINT products_reorder_threshold_check CHECK (reorder_threshold >= 0)');

        // Partial-unique SKU/barcode so soft-deleted products free their codes.
        DB::statement('CREATE UNIQUE INDEX products_sku_unique ON products (sku) WHERE deleted_at IS NULL');
        DB::statement('CREATE UNIQUE INDEX products_barcode_unique ON products (barcode) WHERE deleted_at IS NULL AND barcode IS NOT NULL');

        // Trigram index for fast ILIKE/substring name search.
        DB::statement('CREATE INDEX products_name_trgm ON products USING gin (name gin_trgm_ops)');
        DB::statement('CREATE INDEX products_category_idx ON products (category_id) WHERE deleted_at IS NULL');
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
