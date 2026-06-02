<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Domain\Procurement\PurchaseOrderStatus;
use App\Models\PurchaseOrder;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin PurchaseOrder */
final class PurchaseOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var PurchaseOrderStatus $status */
        $status = $this->status;

        return [
            'id' => $this->id,
            'po_number' => $this->po_number,
            'status' => $status->value,
            'status_meta' => [
                'label' => $status->label(),
                'color' => $status->color(),
                'can' => $this->allowedActions($request->user(), $status),
            ],
            'vendor' => $this->whenLoaded('vendor', fn () => $this->vendor?->only('id', 'name', 'status')),
            'warehouse' => $this->whenLoaded('warehouse', fn () => $this->warehouse?->only('id', 'name')),
            'subtotal' => $this->subtotal,
            'expected_at' => $this->expected_at?->toDateString(),
            'received_at' => $this->received_at?->toIso8601String(),
            'notes' => $this->notes,
            'items' => PurchaseOrderItemResource::collection($this->whenLoaded('items')),
            'items_count' => $this->whenCounted('items'),
            'timeline' => $this->whenLoaded('statusHistory', fn () => $this->statusHistory->map(fn ($h) => [
                'from' => $h->from_status,
                'to' => $h->to_status,
                'by' => $h->changedBy?->name,
                'note' => $h->note,
                'at' => $h->created_at?->toIso8601String(),
            ])->values()),
            'created_by' => $this->whenLoaded('creator', fn () => $this->creator?->only('id', 'name')),
            'approved_by' => $this->whenLoaded('approver', fn () => $this->approver?->only('id', 'name')),
            'approved_at' => $this->approved_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }

    /**
     * Actions valid *right now* for this user = state-machine validity ∩ permission.
     * Computed explicitly (not via the policy) so the UI never offers an illegal
     * move, and so separation of duties is reflected even for Super Admin.
     *
     * @return array<int, string>
     */
    private function allowedActions(?User $user, PurchaseOrderStatus $status): array
    {
        if (! $user) {
            return [];
        }

        $can = [];

        if ($status === PurchaseOrderStatus::Draft && $user->can('purchase_orders:create')) {
            $can[] = 'edit';
        }
        if ($status === PurchaseOrderStatus::Draft && $user->can('purchase_orders:submit')) {
            $can[] = 'submit';
        }
        if ($status === PurchaseOrderStatus::Submitted
            && $user->can('purchase_orders:approve')
            && $this->created_by !== $user->id) {
            $can[] = 'approve';
        }
        if ($status === PurchaseOrderStatus::Approved && $user->can('purchase_orders:receive')) {
            $can[] = 'receive';
        }
        if ($status === PurchaseOrderStatus::Received && $user->can('purchase_orders:close')) {
            $can[] = 'close';
        }
        if (! $status->isTerminal() && $user->can('purchase_orders:cancel')) {
            $can[] = 'cancel';
        }

        return $can;
    }
}
