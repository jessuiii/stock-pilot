<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Category;
use App\Models\User;

/** Categories share the products permission set (managing the catalog). */
final class CategoryPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('products:view');
    }

    public function view(User $user, Category $category): bool
    {
        return $user->can('products:view');
    }

    public function create(User $user): bool
    {
        return $user->can('products:create');
    }

    public function update(User $user, Category $category): bool
    {
        return $user->can('products:edit');
    }

    public function delete(User $user, Category $category): bool
    {
        return $user->can('products:delete');
    }
}
