<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Events\VendorStatusChanged;
use App\Http\Controllers\Controller;
use App\Http\Requests\Vendor\StoreVendorRequest;
use App\Http\Requests\Vendor\UpdateVendorRequest;
use App\Http\Resources\VendorResource;
use App\Models\Vendor;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

final class VendorController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Vendor::class);

        $vendors = QueryBuilder::for(Vendor::class)
            ->allowedFilters(
                AllowedFilter::partial('name'),
                AllowedFilter::exact('status'),
                AllowedFilter::callback('search', fn ($q, $value) => $q->where(
                    fn ($w) => $w->where('name', 'ilike', "%{$value}%")->orWhere('email', 'ilike', "%{$value}%")
                )),
            )
            ->allowedSorts('name', 'status', 'created_at')
            ->defaultSort('name')
            ->paginate(min($request->integer('per_page', 20), 100))
            ->appends($request->query());

        return ApiResponse::paginated($vendors, fn (Vendor $v) => new VendorResource($v));
    }

    public function store(StoreVendorRequest $request): JsonResponse
    {
        $this->authorize('create', Vendor::class);

        $vendor = Vendor::create($request->validated());

        return ApiResponse::resource(new VendorResource($vendor), 201);
    }

    public function show(Vendor $vendor): JsonResponse
    {
        $this->authorize('view', $vendor);

        return ApiResponse::resource(new VendorResource($vendor));
    }

    public function update(UpdateVendorRequest $request, Vendor $vendor): JsonResponse
    {
        $this->authorize('update', $vendor);

        $previousStatus = $vendor->status;
        $vendor->update($request->validated());

        if ($vendor->wasChanged('status')) {
            VendorStatusChanged::dispatch($vendor, $previousStatus, $vendor->status);
        }

        return ApiResponse::resource(new VendorResource($vendor));
    }

    public function destroy(Vendor $vendor): JsonResponse
    {
        $this->authorize('delete', $vendor);

        $vendor->delete();

        return ApiResponse::noContent();
    }
}
