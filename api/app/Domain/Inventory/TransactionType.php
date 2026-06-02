<?php

declare(strict_types=1);

namespace App\Domain\Inventory;

/**
 * The kinds of movement that can hit the ledger. `sign()` is the single source
 * of truth for whether a type adds to or removes from stock, so callers pass a
 * positive magnitude and the type decides direction.
 */
enum TransactionType: string
{
    case Purchase = 'purchase';
    case Sale = 'sale';
    case Damaged = 'damaged';
    case Return = 'return';
    case AdjustmentIn = 'adjustment_in';
    case AdjustmentOut = 'adjustment_out';
    case TransferIn = 'transfer_in';
    case TransferOut = 'transfer_out';

    /** +1 for inbound movements, -1 for outbound. */
    public function sign(): int
    {
        return match ($this) {
            self::Purchase, self::Return, self::AdjustmentIn, self::TransferIn => 1,
            self::Sale, self::Damaged, self::AdjustmentOut, self::TransferOut => -1,
        };
    }

    public function isInbound(): bool
    {
        return $this->sign() === 1;
    }

    public function label(): string
    {
        return match ($this) {
            self::Purchase => 'Purchase',
            self::Sale => 'Sale',
            self::Damaged => 'Damaged / Write-off',
            self::Return => 'Return',
            self::AdjustmentIn => 'Adjustment (in)',
            self::AdjustmentOut => 'Adjustment (out)',
            self::TransferIn => 'Transfer in',
            self::TransferOut => 'Transfer out',
        };
    }

    /** Types a user may select for a manual stock adjustment (not transfers). */
    public static function adjustmentTypes(): array
    {
        return [
            self::Purchase, self::Sale, self::Damaged, self::Return,
            self::AdjustmentIn, self::AdjustmentOut,
        ];
    }
}
