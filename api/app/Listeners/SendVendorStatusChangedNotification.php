<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\VendorStatusChanged;
use App\Models\User;
use App\Notifications\VendorStatusChangedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

final class SendVendorStatusChangedNotification implements ShouldQueue
{
    public function handle(VendorStatusChanged $event): void
    {
        $recipients = User::query()
            ->where('is_active', true)
            ->role(['Procurement Officer', 'Super Admin'])
            ->get();

        Notification::send($recipients, new VendorStatusChangedNotification(
            $event->vendor,
            $event->from,
            $event->to,
        ));
    }
}
