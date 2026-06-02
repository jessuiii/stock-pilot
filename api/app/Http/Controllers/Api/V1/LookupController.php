<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Spatie\Permission\Models\Role;

/**
 * Lightweight id/name lists for form select inputs. Each lookup is permission-
 * gated to the feature that needs it.
 */
final class LookupController extends Controller
{
    /** Active users, for assigning a warehouse manager. */
    public function users(): JsonResponse
    {
        abort_unless(
            request()->user()->canAny(['warehouses:manage', 'users:view']),
            403,
        );

        $users = User::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        return ApiResponse::item($users);
    }

    /** Assignable roles, for the user form. */
    public function roles(): JsonResponse
    {
        abort_unless(request()->user()->can('users:view'), 403);

        return ApiResponse::item(Role::query()->orderBy('name')->get(['id', 'name']));
    }
}
