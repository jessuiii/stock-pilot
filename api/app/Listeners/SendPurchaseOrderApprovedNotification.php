<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\PurchaseOrderApproved;
use App\Models\User;
use App\Notifications\PurchaseOrderApprovedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

final class SendPurchaseOrderApprovedNotification implements ShouldQueue
{
    public function handle(PurchaseOrderApproved $event): void
    {
        $po = $event->purchaseOrder;

        // The creator (so they know it's approved) + warehouse staff (to receive).
        $recipients = User::query()
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereKey($po->created_by)->orWhereHas('roles', fn ($r) => $r->where('name', 'Warehouse Staff')))
            ->get();

        Notification::send($recipients, new PurchaseOrderApprovedNotification($po));
    }
}
