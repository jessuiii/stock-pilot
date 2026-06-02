<?php

declare(strict_types=1);

namespace App\Http\Requests\Product;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProductRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'sku' => [
                'required', 'string', 'max:64',
                Rule::unique('products', 'sku')->whereNull('deleted_at'),
            ],
            'barcode' => [
                'nullable', 'string', 'max:64',
                Rule::unique('products', 'barcode')->whereNull('deleted_at'),
            ],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'cost_price' => ['required', 'numeric', 'min:0', 'decimal:0,4'],
            'selling_price' => ['required', 'numeric', 'min:0', 'decimal:0,4'],
            'reorder_threshold' => ['required', 'integer', 'min:0'],
            'is_active' => ['boolean'],
        ];
    }
}
