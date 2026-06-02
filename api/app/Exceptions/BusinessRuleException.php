<?php

declare(strict_types=1);

namespace App\Exceptions;

/**
 * Generic 409 for a violated business invariant (illegal state transition,
 * blacklisted vendor, etc.). Carries a caller-supplied error_code.
 */
class BusinessRuleException extends DomainException
{
    public function __construct(
        string $message,
        private readonly string $errorCode = 'BUSINESS_RULE_VIOLATION',
        private readonly int $status = 409,
    ) {
        parent::__construct($message);
    }

    public static function illegalTransition(string $from, string $to): self
    {
        return new self(
            "Cannot transition purchase order from [{$from}] to [{$to}].",
            'ILLEGAL_STATE_TRANSITION',
        );
    }

    public function errorCode(): string
    {
        return $this->errorCode;
    }

    public function status(): int
    {
        return $this->status;
    }
}
