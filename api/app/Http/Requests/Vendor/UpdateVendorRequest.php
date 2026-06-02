<?php

declare(strict_types=1);

namespace App\Http\Requests\Vendor;

// Rules (incl. unique-ignore on the bound vendor) are identical for create/update.
class UpdateVendorRequest extends StoreVendorRequest {}
