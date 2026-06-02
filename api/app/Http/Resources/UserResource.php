<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin User
 */
final class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'is_active' => $this->is_active,
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'roles' => $this->whenLoaded('roles', fn () => $this->roles->pluck('name')->values()),
            // Effective permissions (role-derived) drive the SPA's *appHasPermission.
            'permissions' => $this->getAllPermissions()->pluck('name')->values(),
            'is_super_admin' => $this->hasRole('Super Admin'),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
