<?php

declare(strict_types=1);

namespace App\Domain\Procurement;

/**
 * The purchase-order state machine. The transition graph is defined in one place
 * (`allowedTransitions`), so illegal moves are rejected consistently and the UI
 * can be driven from `can()` rather than hard-coding the workflow.
 *
 *   draft → submitted → approved → received → closed
 *     └──────────┴───────────┴─→ cancelled
 */
enum PurchaseOrderStatus: string
{
    case Draft = 'draft';
    case Submitted = 'submitted';
    case Approved = 'approved';
    case Received = 'received';
    case Closed = 'closed';
    case Cancelled = 'cancelled';

    /**
     * @return array<int, self>
     */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::Draft => [self::Submitted, self::Cancelled],
            self::Submitted => [self::Approved, self::Draft, self::Cancelled],
            self::Approved => [self::Received, self::Cancelled],
            self::Received => [self::Closed],
            self::Closed, self::Cancelled => [],
        };
    }

    public function canTransitionTo(self $target): bool
    {
        return in_array($target, $this->allowedTransitions(), true);
    }

    public function isTerminal(): bool
    {
        return $this->allowedTransitions() === [];
    }

    public function label(): string
    {
        return ucfirst($this->value);
    }

    /** Drives the status chip colour in the UI. */
    public function color(): string
    {
        return match ($this) {
            self::Draft => 'neutral',
            self::Submitted => 'info',
            self::Approved => 'primary',
            self::Received => 'success',
            self::Closed => 'neutral',
            self::Cancelled => 'danger',
        };
    }
}
