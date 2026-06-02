<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\StoreUserRequest;
use App\Http\Requests\User\UpdateUserRequest;
use App\Http\Resources\AdminUserResource;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

final class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', User::class);

        $users = QueryBuilder::for(User::class)
            ->with('roles:id,name')
            ->allowedFilters(
                AllowedFilter::callback('search', fn ($q, $v) => $q->where(
                    fn ($w) => $w->where('name', 'ilike', "%{$v}%")->orWhere('email', 'ilike', "%{$v}%")
                )),
                AllowedFilter::exact('is_active'),
            )
            ->allowedSorts('name', 'email', 'created_at', 'last_login_at')
            ->defaultSort('name')
            ->paginate(min($request->integer('per_page', 20), 100))
            ->appends($request->query());

        return ApiResponse::paginated($users, fn (User $u) => new AdminUserResource($u));
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $this->authorize('create', User::class);

        $user = DB::transaction(function () use ($request) {
            $user = User::create([
                'name' => $request->string('name'),
                'email' => $request->string('email'),
                'password' => Hash::make((string) $request->string('password')),
                'is_active' => $request->boolean('is_active', true),
                'email_verified_at' => now(),
            ]);

            $this->assignRoleWithScope($user, $request->string('role'), $request->input('warehouse_id'));

            return $user;
        });

        return ApiResponse::resource(new AdminUserResource($user->load('roles')), 201);
    }

    public function show(User $user): JsonResponse
    {
        $this->authorize('view', $user);

        return ApiResponse::resource(new AdminUserResource($user->load('roles')));
    }

    public function update(UpdateUserRequest $request, User $user): JsonResponse
    {
        $this->authorize('update', $user);

        DB::transaction(function () use ($request, $user) {
            $user->fill([
                'name' => $request->string('name'),
                'email' => $request->string('email'),
                'is_active' => $request->boolean('is_active', true),
            ]);
            if ($request->filled('password')) {
                $user->password = Hash::make((string) $request->string('password'));
            }
            $user->save();

            $this->assignRoleWithScope($user, $request->string('role'), $request->input('warehouse_id'));
        });

        return ApiResponse::resource(new AdminUserResource($user->fresh('roles')));
    }

    public function destroy(User $user): JsonResponse
    {
        $this->authorize('delete', $user);

        $user->tokens()->delete();
        $user->delete();

        return ApiResponse::noContent();
    }

    /**
     * Assign exactly one role and stamp its optional warehouse scope onto the
     * pivot (null = global / acts on every warehouse).
     */
    private function assignRoleWithScope(User $user, string $role, ?int $warehouseId): void
    {
        $user->syncRoles([$role]);

        DB::table('model_has_roles')
            ->where('model_type', $user->getMorphClass())
            ->where('model_id', $user->id)
            ->update(['warehouse_id' => $warehouseId]);

        app(\Spatie\Permission\PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
