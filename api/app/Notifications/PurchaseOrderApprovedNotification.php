<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\PurchaseOrder;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

final class PurchaseOrderApprovedNotification extends Notification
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
            'type' => 'po_approved',
            'title' => 'Purchase order approved',
            'message' => "{$this->po->po_number} was approved and is ready to receive.",
            'link' => "/procurement/{$this->po->id}",
            'purchase_order_id' => $this->po->id,
        ];
    }
}
