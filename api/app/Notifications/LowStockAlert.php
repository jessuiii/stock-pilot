<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Product;
use App\Models\Warehouse;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

final class LowStockAlert extends Notification
{
    use Queueable;

    public function __construct(
        private readonly Product $product,
        private readonly Warehouse $warehouse,
        private readonly int $quantity,
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type' => 'low_stock',
            'title' => 'Low stock alert',
            'message' => "{$this->product->name} ({$this->product->sku}) is low at {$this->warehouse->name}: {$this->quantity} on hand (reorder at {$this->product->reorder_threshold}).",
            'link' => '/inventory',
            'product_id' => $this->product->id,
            'warehouse_id' => $this->warehouse->id,
            'quantity' => $this->quantity,
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Low stock: {$this->product->name}")
            ->line("{$this->product->name} ({$this->product->sku}) is running low at {$this->warehouse->name}.")
            ->line("On hand: {$this->quantity} · Reorder threshold: {$this->product->reorder_threshold}")
            ->action('Review inventory', url('/inventory'));
    }
}
