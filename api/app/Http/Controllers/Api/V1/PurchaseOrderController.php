<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Actions\Procurement\CreatePurchaseOrder;
use App\Actions\Procurement\ReceivePurchaseOrder;
use App\Actions\Procurement\TransitionPurchaseOrder;
use App\Domain\Procurement\PurchaseOrderStatus;
use App\Events\PurchaseOrderApproved;
use App\Exceptions\BusinessRuleException;
use App\Http\Controllers\Controller;
use App\Http\Requests\PurchaseOrder\ReceivePurchaseOrderRequest;
use App\Http\Requests\PurchaseOrder\StorePurchaseOrderRequest;
use App\Http\Resources\PurchaseOrderResource;
use App\Models\PurchaseOrder;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

final class PurchaseOrderController extends Controller
{
    public function __construct(private readonly TransitionPurchaseOrder $transition) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', PurchaseOrder::class);

        $orders = QueryBuilder::for(PurchaseOrder::class)
            ->allowedFilters(
                AllowedFilter::exact('status'),
                AllowedFilter::exact('vendor_id'),
                AllowedFilter::partial('po_number'),
            )
            ->allowedSorts('po_number', 'status', 'subtotal', 'expected_at', 'created_at')
            ->defaultSort('-created_at')
            ->with(['vendor:id,name', 'warehouse:id,name'])
            ->withCount('items')
            ->paginate(min($request->integer('per_page', 20), 100))
            ->appends($request->query());

        return ApiResponse::paginated($orders, fn (PurchaseOrder $po) => new PurchaseOrderResource($po));
    }

    public function store(StorePurchaseOrderRequest $request, CreatePurchaseOrder $create): JsonResponse
    {
        $this->authorize('create', PurchaseOrder::class);

        $po = $create->handle($request->validated(), $request->user()->id);

        return ApiResponse::resource(new PurchaseOrderResource($this->full($po)), 201);
    }

    public function show(PurchaseOrder $purchaseOrder): JsonResponse
    {
        $this->authorize('view', $purchaseOrder);

        return ApiResponse::resource(new PurchaseOrderResource($this->full($purchaseOrder)));
    }

    public function update(StorePurchaseOrderRequest $request, PurchaseOrder $purchaseOrder): JsonResponse
    {
        $this->authorize('update', $purchaseOrder); // drafts only

        // Belt-and-braces: the policy's draft check is bypassed for Super Admin by
        // Gate::before, so re-assert it here at the action layer. Editing a non-draft
        // PO rewrites its line items and would orphan ledger rows that reference them.
        if ($purchaseOrder->status !== PurchaseOrderStatus::Draft) {
            throw new BusinessRuleException(
                'Only a draft purchase order can be edited.',
                'PO_NOT_EDITABLE',
                409,
            );
        }

        DB::transaction(function () use ($request, $purchaseOrder): void {
            $purchaseOrder->update($request->only('vendor_id', 'warehouse_id', 'expected_at', 'notes'));
            $purchaseOrder->items()->delete();
            foreach ($request->validated()['items'] as $item) {
                $purchaseOrder->items()->create([
                    'product_id' => $item['product_id'],
                    'quantity_ordered' => $item['quantity'],
                    'unit_cost' => $item['unit_cost'],
                ]);
            }
            $purchaseOrder->recalculateSubtotal();
            $purchaseOrder->save();
        });

        return ApiResponse::resource(new PurchaseOrderResource($this->full($purchaseOrder)));
    }

    public function submit(Request $request, PurchaseOrder $purchaseOrder): JsonResponse
    {
        $this->authorize('submit', $purchaseOrder);

        $this->transition->handle($purchaseOrder, PurchaseOrderStatus::Submitted, $request->user()->id, $this->note($request));

        return ApiResponse::resource(new PurchaseOrderResource($this->full($purchaseOrder)));
    }

    public function approve(Request $request, PurchaseOrder $purchaseOrder): JsonResponse
    {
        $this->authorize('approve', $purchaseOrder);

        $this->transition->handle(
            $purchaseOrder,
            PurchaseOrderStatus::Approved,
            $request->user()->id,
            $this->note($request),
            ['approved_by' => $request->user()->id, 'approved_at' => now()],
        );

        PurchaseOrderApproved::dispatch($purchaseOrder->refresh());

        return ApiResponse::resource(new PurchaseOrderResource($this->full($purchaseOrder)));
    }

    public function receive(ReceivePurchaseOrderRequest $request, PurchaseOrder $purchaseOrder, ReceivePurchaseOrder $receive): JsonResponse
    {
        $this->authorize('receive', $purchaseOrder);

        $receive->handle(
            $purchaseOrder,
            $request->validated()['items'],
            $request->user()->id,
            $this->note($request),
        );

        return ApiResponse::resource(new PurchaseOrderResource($this->full($purchaseOrder)));
    }

    public function close(Request $request, PurchaseOrder $purchaseOrder): JsonResponse
    {
        $this->authorize('close', $purchaseOrder);

        $this->transition->handle($purchaseOrder, PurchaseOrderStatus::Closed, $request->user()->id, $this->note($request));

        return ApiResponse::resource(new PurchaseOrderResource($this->full($purchaseOrder)));
    }

    public function cancel(Request $request, PurchaseOrder $purchaseOrder): JsonResponse
    {
        $this->authorize('cancel', $purchaseOrder);

        $this->transition->handle($purchaseOrder, PurchaseOrderStatus::Cancelled, $request->user()->id, $this->note($request));

        return ApiResponse::resource(new PurchaseOrderResource($this->full($purchaseOrder)));
    }

    private function full(PurchaseOrder $po): PurchaseOrder
    {
        return $po->fresh([
            'items.product:id,sku,name',
            'vendor:id,name,status',
            'warehouse:id,name',
            'statusHistory.changedBy:id,name',
            'creator:id,name',
            'approver:id,name',
        ]);
    }

    private function note(Request $request): ?string
    {
        return $request->filled('note') ? (string) $request->string('note') : null;
    }
}
