<?php

declare(strict_types=1);

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

final class ChangePasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'current_password' => [
                'required',
                'string',
                // Verify against the authenticated user directly (Sanctum guard
                // safe — the built-in current_password rule targets the web guard).
                function (string $attribute, mixed $value, callable $fail): void {
                    if (! Hash::check((string) $value, (string) $this->user()->password)) {
                        $fail('The current password is incorrect.');
                    }
                },
            ],
            'password' => [
                'required',
                'confirmed',
                'different:current_password',
                ResetPasswordRequest::passwordRules(),
            ],
        ];
    }
}
