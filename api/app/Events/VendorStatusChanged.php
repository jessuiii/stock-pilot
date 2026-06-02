<?php

declare(strict_types=1);

namespace App\Events;

use App\Models\Vendor;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class VendorStatusChanged
{
    use Dispatchable;
    use SerializesModels;

    public function __construct(
        public readonly Vendor $vendor,
        public readonly string $from,
        public readonly string $to,
    ) {}
}
