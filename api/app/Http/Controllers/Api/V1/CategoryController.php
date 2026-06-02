<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Category\StoreCategoryRequest;
use App\Http\Requests\Category\UpdateCategoryRequest;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

final class CategoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Category::class);

        $categories = QueryBuilder::for(Category::class)
            ->allowedFilters(AllowedFilter::partial('name'), AllowedFilter::exact('parent_id'))
            ->allowedSorts('name', 'created_at')
            ->defaultSort('name')
            ->withCount('products')
            ->with('parent')
            ->paginate(min($request->integer('per_page', 50), 200))
            ->appends($request->query());

        return ApiResponse::paginated($categories, fn (Category $c) => new CategoryResource($c));
    }

    public function store(StoreCategoryRequest $request): JsonResponse
    {
        $this->authorize('create', Category::class);

        $category = Category::create($request->validated());

        return ApiResponse::resource(new CategoryResource($category), 201);
    }

    public function show(Category $category): JsonResponse
    {
        $this->authorize('view', $category);

        return ApiResponse::resource(new CategoryResource($category->loadCount('products')->load('parent')));
    }

    public function update(UpdateCategoryRequest $request, Category $category): JsonResponse
    {
        $this->authorize('update', $category);

        $category->update($request->validated());

        return ApiResponse::resource(new CategoryResource($category));
    }

    public function destroy(Category $category): JsonResponse
    {
        $this->authorize('delete', $category);

        // Block deletion while products still reference it (data integrity).
        if ($category->products()->exists()) {
            return ApiResponse::error(
                'Cannot delete a category that still has products.',
                'CATEGORY_NOT_EMPTY',
                409,
            );
        }

        $category->delete();

        return ApiResponse::noContent();
    }
}
