<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Vendor;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

final class VendorStatusChangedNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly Vendor $vendor,
        private readonly string $from,
        private readonly string $to,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type' => 'vendor_status',
            'title' => 'Vendor status changed',
            'message' => "{$this->vendor->name} changed from {$this->from} to {$this->to}.",
            'link' => '/vendors',
            'vendor_id' => $this->vendor->id,
        ];
    }
}
