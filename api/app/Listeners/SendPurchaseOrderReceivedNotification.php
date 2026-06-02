<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\PurchaseOrderReceived;
use App\Models\User;
use App\Notifications\PurchaseOrderReceivedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

final class SendPurchaseOrderReceivedNotification implements ShouldQueue
{
    public function handle(PurchaseOrderReceived $event): void
    {
        $po = $event->purchaseOrder;

        $recipients = User::query()
            ->where('is_active', true)
            ->whereKey(array_filter([$po->created_by, $po->approved_by]))
            ->get();

        Notification::send($recipients, new PurchaseOrderReceivedNotification($po));
    }
}
