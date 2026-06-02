<?php

declare(strict_types=1);

namespace App\Http\Requests\PurchaseOrder;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReceivePurchaseOrderRequest extends FormRequest
{
    public function rules(): array
    {
        $poId = $this->route('purchase_order')?->id;

        return [
            'items' => ['required', 'array', 'min:1'],
            'items.*.purchase_order_item_id' => [
                'required', 'integer', 'distinct',
                Rule::exists('purchase_order_items', 'id')->where('purchase_order_id', $poId),
            ],
            'items.*.quantity_received' => ['required', 'integer', 'min:0'],
            'note' => ['nullable', 'string', 'max:255'],
        ];
    }
}
