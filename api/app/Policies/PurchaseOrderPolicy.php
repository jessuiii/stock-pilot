<?php

declare(strict_types=1);

namespace App\Policies;

use App\Domain\Procurement\PurchaseOrderStatus;
use App\Models\PurchaseOrder;
use App\Models\User;

final class PurchaseOrderPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('purchase_orders:view');
    }

    public function view(User $user, PurchaseOrder $po): bool
    {
        return $user->can('purchase_orders:view');
    }

    public function create(User $user): bool
    {
        return $user->can('purchase_orders:create');
    }

    /** Only drafts are editable. */
    public function update(User $user, PurchaseOrder $po): bool
    {
        return $user->can('purchase_orders:create') && $po->status === PurchaseOrderStatus::Draft;
    }

    public function submit(User $user, PurchaseOrder $po): bool
    {
        return $user->can('purchase_orders:submit') && $po->status === PurchaseOrderStatus::Draft;
    }

    /**
     * Separation of duties: an approver needs the permission, the PO must be
     * submitted, and they may NOT approve a PO they created themselves.
     */
    public function approve(User $user, PurchaseOrder $po): bool
    {
        return $user->can('purchase_orders:approve')
            && $po->status === PurchaseOrderStatus::Submitted
            && $po->created_by !== $user->id
            && $user->canActOnWarehouse($po->warehouse_id);
    }

    public function receive(User $user, PurchaseOrder $po): bool
    {
        return $user->can('purchase_orders:receive')
            && $po->status === PurchaseOrderStatus::Approved
            && $user->canActOnWarehouse($po->warehouse_id);
    }

    public function close(User $user, PurchaseOrder $po): bool
    {
        return $user->can('purchase_orders:close') && $po->status === PurchaseOrderStatus::Received;
    }

    public function cancel(User $user, PurchaseOrder $po): bool
    {
        return $user->can('purchase_orders:cancel') && ! $po->status->isTerminal();
    }
}
