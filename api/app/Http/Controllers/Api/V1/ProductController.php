<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Product\StoreProductRequest;
use App\Http\Requests\Product\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

final class ProductController extends Controller
{
    /**
     * GET /products — filter[search|category_id|is_active], sort, paginate.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Product::class);

        $products = QueryBuilder::for(Product::class)
            ->allowedFilters(
                AllowedFilter::scope('search'),
                AllowedFilter::exact('category_id'),
                AllowedFilter::exact('is_active'),
            )
            ->allowedSorts('name', 'sku', 'cost_price', 'selling_price', 'reorder_threshold', 'created_at')
            ->defaultSort('-created_at')
            ->with('category')
            ->paginate(min($request->integer('per_page', 20), 100))
            ->appends($request->query());

        return ApiResponse::paginated($products, fn (Product $p) => new ProductResource($p));
    }

    public function store(StoreProductRequest $request): JsonResponse
    {
        $this->authorize('create', Product::class);

        $product = Product::create($request->validated());

        return ApiResponse::resource(new ProductResource($product->load('category')), 201);
    }

    public function show(Product $product): JsonResponse
    {
        $this->authorize('view', $product);

        return ApiResponse::resource(new ProductResource($product->load('category')));
    }

    public function update(UpdateProductRequest $request, Product $product): JsonResponse
    {
        $this->authorize('update', $product);

        $product->update($request->validated());

        return ApiResponse::resource(new ProductResource($product->load('category')));
    }

    public function destroy(Product $product): JsonResponse
    {
        $this->authorize('delete', $product);

        $product->delete();

        return ApiResponse::noContent();
    }
}
