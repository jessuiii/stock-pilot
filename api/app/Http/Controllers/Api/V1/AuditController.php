<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuditLogResource;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use OwenIt\Auditing\Models\Audit;

/**
 * Read-only audit trail. Every create/update/delete on an audited model
 * (Product, Vendor, Warehouse, PurchaseOrder, User) is captured automatically by
 * owen-it/laravel-auditing; this exposes it with who/what/when + old→new diffs.
 */
final class AuditController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = (array) $request->input('filter', []);

        $query = Audit::query()
            ->with('user:id,name')
            ->latest('id');

        if ($event = $filters['event'] ?? null) {
            $query->where('event', $event);
        }
        if ($type = $filters['auditable_type'] ?? null) {
            $query->where('auditable_type', 'App\\Models\\'.$type);
        }
        if ($userId = $filters['user_id'] ?? null) {
            $query->where('user_id', $userId);
        }
        if ($from = $filters['from'] ?? null) {
            $query->where('created_at', '>=', $from);
        }
        if ($to = $filters['to'] ?? null) {
            $query->where('created_at', '<=', $to.' 23:59:59');
        }

        $audits = $query->paginate(min($request->integer('per_page', 25), 100))->appends($request->query());

        return ApiResponse::paginated($audits, fn (Audit $a) => new AuditLogResource($a));
    }

    /** Distinct auditable types + events, to populate the filter dropdowns. */
    public function filters(): JsonResponse
    {
        return ApiResponse::item([
            'types' => Audit::query()->distinct()->pluck('auditable_type')
                ->map(fn ($t) => class_basename((string) $t))->unique()->values(),
            'events' => Audit::query()->distinct()->orderBy('event')->pluck('event')->values(),
        ]);
    }
}
