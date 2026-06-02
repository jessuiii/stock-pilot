<?php

declare(strict_types=1);

namespace Tests\Feature\Inventory;

use App\Actions\Inventory\AdjustStock;
use App\Actions\Inventory\PostInventoryTransaction;
use App\Actions\Inventory\TransferStock;
use App\Domain\Inventory\TransactionType;
use App\Exceptions\InsufficientStockException;
use App\Models\Category;
use App\Models\InventoryTransaction;
use App\Models\Product;
use App\Models\StockLevel;
use App\Models\User;
use App\Models\Warehouse;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

/**
 * Invariants of the inventory ledger — the system's signature feature.
 *
 * Runs against a real Postgres connection (the schema uses partial indexes,
 * triggers and check constraints SQLite can't model). DatabaseTransactions wraps
 * each test in a transaction that is rolled back, so nothing is persisted and the
 * schema is never touched.
 */
final class InventoryLedgerTest extends TestCase
{
    /**
     * phpunit.xml defaults to sqlite :memory:, which can't model this schema.
     * Point at the real Postgres connection and wrap each test in a transaction
     * that is rolled back in tearDown — nothing persists, schema is untouched.
     */
    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'pgsql',
            'database.connections.pgsql.database' => 'postgres',
        ]);
        DB::purge('pgsql');
        DB::connection('pgsql')->beginTransaction();
    }

    protected function tearDown(): void
    {
        DB::connection('pgsql')->rollBack();
        parent::tearDown();
    }

    private function fixture(): array
    {
        $user = User::query()->firstOrFail();
        $category = Category::query()->firstOrCreate(['name' => 'TEST_CAT_'.uniqid()]);
        $product = Product::create([
            'sku' => 'TEST_'.uniqid(),
            'name' => 'Test Widget',
            'category_id' => $category->id,
            'cost_price' => 10,
            'selling_price' => 15,
            'reorder_threshold' => 20,
        ]);
        $a = Warehouse::create(['name' => 'TEST_A_'.uniqid()]);
        $b = Warehouse::create(['name' => 'TEST_B_'.uniqid()]);

        return [$user->id, $product, $a, $b];
    }

    public function test_inbound_and_outbound_movements_track_running_balance(): void
    {
        [$uid, $product, $a] = $this->fixture();
        $post = app(PostInventoryTransaction::class);

        $this->assertSame(100, $post->handle($product, $a, TransactionType::Purchase, 100, null, null, null, null, null, $uid)->running_balance);
        $this->assertSame(70, $post->handle($product, $a, TransactionType::Sale, 30, null, null, null, null, null, $uid)->running_balance);
        $this->assertSame(65, $post->handle($product, $a, TransactionType::Damaged, 5, null, null, null, null, null, $uid)->running_balance);
    }

    public function test_projection_always_equals_the_ledger_sum(): void
    {
        [$uid, $product, $a] = $this->fixture();
        $post = app(PostInventoryTransaction::class);

        $post->handle($product, $a, TransactionType::Purchase, 100, null, null, null, null, null, $uid);
        $post->handle($product, $a, TransactionType::Return, 10, null, null, null, null, null, $uid);
        $post->handle($product, $a, TransactionType::Sale, 25, null, null, null, null, null, $uid);

        $projection = StockLevel::where('product_id', $product->id)->where('warehouse_id', $a->id)->value('quantity');
        $ledgerSum = (int) InventoryTransaction::where('product_id', $product->id)->where('warehouse_id', $a->id)->sum('quantity');

        $this->assertSame(85, $projection);
        $this->assertSame($projection, $ledgerSum);
    }

    public function test_outbound_movement_cannot_oversell(): void
    {
        [$uid, $product, $a] = $this->fixture();
        $post = app(PostInventoryTransaction::class);
        $post->handle($product, $a, TransactionType::Purchase, 50, null, null, null, null, null, $uid);

        $this->expectException(InsufficientStockException::class);
        $post->handle($product, $a, TransactionType::Sale, 51, null, null, null, null, null, $uid);
    }

    public function test_oversell_attempt_leaves_balance_unchanged(): void
    {
        [$uid, $product, $a] = $this->fixture();
        $post = app(PostInventoryTransaction::class);
        $post->handle($product, $a, TransactionType::Purchase, 50, null, null, null, null, null, $uid);

        try {
            $post->handle($product, $a, TransactionType::Sale, 51, null, null, null, null, null, $uid);
        } catch (InsufficientStockException) {
            // expected
        }

        $this->assertSame(50, StockLevel::where('product_id', $product->id)->where('warehouse_id', $a->id)->value('quantity'));
        $this->assertSame(1, InventoryTransaction::where('product_id', $product->id)->where('warehouse_id', $a->id)->count());
    }

    public function test_transfer_creates_two_legs_with_a_shared_group(): void
    {
        [$uid, $product, $a, $b] = $this->fixture();
        app(PostInventoryTransaction::class)->handle($product, $a, TransactionType::Purchase, 100, null, null, null, null, null, $uid);

        $legs = app(TransferStock::class)->handle($product, $a, $b, 40, null, $uid);

        $this->assertSame(60, $legs['out']->running_balance);
        $this->assertSame(40, $legs['in']->running_balance);
        $this->assertSame($legs['out']->transfer_group_id, $legs['in']->transfer_group_id);
        $this->assertNotNull($legs['out']->transfer_group_id);
    }

    public function test_transfer_is_atomic_when_origin_is_short(): void
    {
        [$uid, $product, $a, $b] = $this->fixture();
        app(PostInventoryTransaction::class)->handle($product, $a, TransactionType::Purchase, 30, null, null, null, null, null, $uid);

        try {
            app(TransferStock::class)->handle($product, $a, $b, 9999, null, $uid);
            $this->fail('Transfer should have thrown InsufficientStockException.');
        } catch (InsufficientStockException) {
            // expected — both legs must roll back
        }

        $this->assertSame(30, StockLevel::where('product_id', $product->id)->where('warehouse_id', $a->id)->value('quantity'));
        $this->assertNull(StockLevel::where('product_id', $product->id)->where('warehouse_id', $b->id)->value('quantity'));
    }

    public function test_ledger_rows_are_immutable_via_model_guard(): void
    {
        [$uid, $product, $a] = $this->fixture();
        $tx = app(PostInventoryTransaction::class)->handle($product, $a, TransactionType::Purchase, 10, null, null, null, null, null, $uid);

        $this->expectException(RuntimeException::class);
        $tx->update(['quantity' => 999]);
    }

    public function test_ledger_rows_are_immutable_via_db_trigger(): void
    {
        [$uid, $product, $a] = $this->fixture();
        $tx = app(PostInventoryTransaction::class)->handle($product, $a, TransactionType::Purchase, 10, null, null, null, null, null, $uid);

        $this->expectException(\Illuminate\Database\QueryException::class);
        DB::table('inventory_transactions')->where('id', $tx->id)->update(['quantity' => 999]);
    }
}
