<?php

declare(strict_types=1);

namespace App\Exceptions;

use RuntimeException;

/**
 * Base class for expected, business-level failures that map to a stable
 * HTTP status + machine-readable error_code in the API envelope.
 *
 * Anything extending this is rendered by the central handler in bootstrap/app.php
 * — never leak a 500 for a known business rule.
 */
abstract class DomainException extends RuntimeException
{
    abstract public function errorCode(): string;

    abstract public function status(): int;
}
