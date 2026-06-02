<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Warehouse\StoreWarehouseRequest;
use App\Http\Requests\Warehouse\UpdateWarehouseRequest;
use App\Http\Resources\WarehouseResource;
use App\Models\Warehouse;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

final class WarehouseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Warehouse::class);

        $warehouses = QueryBuilder::for(Warehouse::class)
            ->allowedFilters(AllowedFilter::partial('name'), AllowedFilter::partial('location'))
            ->allowedSorts('name', 'location', 'capacity', 'created_at')
            ->defaultSort('name')
            ->with('manager')
            ->paginate(min($request->integer('per_page', 50), 200))
            ->appends($request->query());

        return ApiResponse::paginated($warehouses, fn (Warehouse $w) => new WarehouseResource($w));
    }

    public function store(StoreWarehouseRequest $request): JsonResponse
    {
        $this->authorize('create', Warehouse::class);

        $warehouse = Warehouse::create($request->validated());

        return ApiResponse::resource(new WarehouseResource($warehouse->load('manager')), 201);
    }

    public function show(Warehouse $warehouse): JsonResponse
    {
        $this->authorize('view', $warehouse);

        return ApiResponse::resource(new WarehouseResource($warehouse->load('manager')));
    }

    public function update(UpdateWarehouseRequest $request, Warehouse $warehouse): JsonResponse
    {
        $this->authorize('update', $warehouse);

        $warehouse->update($request->validated());

        return ApiResponse::resource(new WarehouseResource($warehouse->load('manager')));
    }

    public function destroy(Warehouse $warehouse): JsonResponse
    {
        $this->authorize('delete', $warehouse);

        $warehouse->delete();

        return ApiResponse::noContent();
    }
}
