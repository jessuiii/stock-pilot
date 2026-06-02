<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Product;
use App\Models\User;

/**
 * Maps resource-controller abilities to the granular RBAC permissions.
 * Super Admin is short-circuited by the Gate::before rule.
 */
final class ProductPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('products:view');
    }

    public function view(User $user, Product $product): bool
    {
        return $user->can('products:view');
    }

    public function create(User $user): bool
    {
        return $user->can('products:create');
    }

    public function update(User $user, Product $product): bool
    {
        return $user->can('products:edit');
    }

    public function delete(User $user, Product $product): bool
    {
        return $user->can('products:delete');
    }
}
