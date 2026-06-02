<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\LowStockDetected;
use App\Models\User;
use App\Notifications\LowStockAlert;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

/**
 * Notifies inventory managers (and admins) when a product drops to/below its
 * reorder threshold. Queued so it never slows the stock-posting request.
 */
final class SendLowStockAlert implements ShouldQueue
{
    public function handle(LowStockDetected $event): void
    {
        $recipients = User::query()
            ->where('is_active', true)
            ->role(['Inventory Manager', 'Super Admin'])
            ->get();

        Notification::send($recipients, new LowStockAlert(
            $event->product,
            $event->warehouse,
            $event->quantity,
        ));
    }
}
