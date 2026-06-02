<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\User;

final class UserPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('users:view');
    }

    public function view(User $user, User $model): bool
    {
        return $user->can('users:view');
    }

    public function create(User $user): bool
    {
        return $user->can('users:manage');
    }

    public function update(User $user, User $model): bool
    {
        return $user->can('users:manage');
    }

    /** Can't delete yourself. */
    public function delete(User $user, User $model): bool
    {
        return $user->can('users:manage') && $user->id !== $model->id;
    }
}
