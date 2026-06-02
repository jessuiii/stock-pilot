<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\PurchaseOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

final class PurchaseOrderReceivedNotification extends Notification
{
    use Queueable;

    public function __construct(private readonly PurchaseOrder $po) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type' => 'po_received',
            'title' => 'Purchase order received',
            'message' => "{$this->po->po_number} has been fully received into stock.",
            'link' => "/procurement/{$this->po->id}",
            'purchase_order_id' => $this->po->id,
        ];
    }
}
