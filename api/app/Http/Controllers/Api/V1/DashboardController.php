<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Read-optimized aggregates for the analytics dashboard. Each endpoint returns
 * a shape the Chart.js components render directly — all shaping happens here, in
 * SQL, not on the client. Cached briefly to keep OLTP load down.
 */
final class DashboardController extends Controller
{
    private const CACHE_TTL = 300; // 5 minutes

    public function summary(): JsonResponse
    {
        $data = cache()->remember('dash:summary', self::CACHE_TTL, function () {
            $inventoryValue = (float) DB::table('stock_levels')
                ->join('products', 'products.id', '=', 'stock_levels.product_id')
                ->sum(DB::raw('stock_levels.quantity * products.cost_price'));

            $lowStock = DB::table('stock_levels')
                ->join('products', 'products.id', '=', 'stock_levels.product_id')
                ->whereColumn('stock_levels.quantity', '<=', 'products.reorder_threshold')
                ->count();

            $openPos = DB::table('purchase_orders')
                ->whereIn('status', ['submitted', 'approved'])
                ->whereNull('deleted_at')
                ->count();

            $mtdPurchases = (float) DB::table('purchase_orders')
                ->whereIn('status', ['received', 'closed'])
                ->where('received_at', '>=', now()->startOfMonth())
                ->sum('subtotal');

            return compact('inventoryValue', 'lowStock', 'openPos', 'mtdPurchases');
        });

        return ApiResponse::item([
            'inventory_value' => round($data['inventoryValue'], 2),
            'low_stock_count' => $data['lowStock'],
            'open_purchase_orders' => $data['openPos'],
            'mtd_purchases' => round($data['mtdPurchases'], 2),
        ]);
    }

    /** Doughnut: inventory value by product category. */
    public function inventoryValueByCategory(): JsonResponse
    {
        $rows = cache()->remember('dash:inv-by-cat', self::CACHE_TTL, fn () => DB::table('stock_levels')
            ->join('products', 'products.id', '=', 'stock_levels.product_id')
            ->join('categories', 'categories.id', '=', 'products.category_id')
            ->groupBy('categories.name')
            ->selectRaw('categories.name as category, SUM(stock_levels.quantity * products.cost_price) as value')
            ->orderByDesc('value')
            ->get());

        return ApiResponse::item($rows->map(fn ($r) => [
            'category' => $r->category,
            'value' => round((float) $r->value, 2),
        ]));
    }

    /** Line: inbound vs outbound units per day over the window. */
    public function stockMovement(Request $request): JsonResponse
    {
        $days = min(max($request->integer('days', 30), 7), 90);

        $rows = cache()->remember("dash:movement:{$days}", self::CACHE_TTL, fn () => DB::table('inventory_transactions')
            ->where('created_at', '>=', now()->subDays($days)->startOfDay())
            ->groupBy(DB::raw('date(created_at)'))
            ->selectRaw('date(created_at) as day')
            ->selectRaw('SUM(CASE WHEN quantity > 0 THEN quantity ELSE 0 END) as inbound')
            ->selectRaw('SUM(CASE WHEN quantity < 0 THEN -quantity ELSE 0 END) as outbound')
            ->orderBy('day')
            ->get());

        return ApiResponse::item($rows->map(fn ($r) => [
            'date' => $r->day,
            'inbound' => (int) $r->inbound,
            'outbound' => (int) $r->outbound,
        ]));
    }

    /** Bar: total purchasing (received PO value) per month. */
    public function monthlyPurchases(Request $request): JsonResponse
    {
        $months = min(max($request->integer('months', 12), 3), 24);

        $rows = cache()->remember("dash:monthly:{$months}", self::CACHE_TTL, fn () => DB::table('purchase_orders')
            ->whereIn('status', ['received', 'closed'])
            ->whereNotNull('received_at')
            ->where('received_at', '>=', now()->subMonths($months)->startOfMonth())
            ->groupBy(DB::raw("to_char(received_at, 'YYYY-MM')"))
            ->selectRaw("to_char(received_at, 'YYYY-MM') as month, SUM(subtotal) as total")
            ->orderBy('month')
            ->get());

        return ApiResponse::item($rows->map(fn ($r) => [
            'month' => $r->month,
            'total' => round((float) $r->total, 2),
        ]));
    }

    /** Horizontal bar: vendors by on-time delivery rate. */
    public function vendorPerformance(): JsonResponse
    {
        $rows = cache()->remember('dash:vendor-perf', self::CACHE_TTL, fn () => DB::table('purchase_orders')
            ->join('vendors', 'vendors.id', '=', 'purchase_orders.vendor_id')
            ->whereIn('purchase_orders.status', ['received', 'closed'])
            ->whereNotNull('received_at')
            ->groupBy('vendors.name')
            ->selectRaw('vendors.name as vendor')
            ->selectRaw('COUNT(*) as orders')
            ->selectRaw('SUM(CASE WHEN expected_at IS NULL OR received_at::date <= expected_at THEN 1 ELSE 0 END) as on_time')
            ->orderByDesc('orders')
            ->limit(10)
            ->get());

        return ApiResponse::item($rows->map(fn ($r) => [
            'vendor' => $r->vendor,
            'orders' => (int) $r->orders,
            'on_time_rate' => $r->orders > 0 ? round($r->on_time / $r->orders, 3) : 0,
        ]));
    }

    /** Pie: number of active products per category. */
    public function categoryDistribution(): JsonResponse
    {
        $rows = cache()->remember('dash:cat-dist', self::CACHE_TTL, fn () => DB::table('products')
            ->join('categories', 'categories.id', '=', 'products.category_id')
            ->whereNull('products.deleted_at')
            ->groupBy('categories.name')
            ->selectRaw('categories.name as category, COUNT(*) as product_count')
            ->orderByDesc('product_count')
            ->get());

        return ApiResponse::item($rows->map(fn ($r) => [
            'category' => $r->category,
            'product_count' => (int) $r->product_count,
        ]));
    }
}
