<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\Auth\TokenService;
use App\Support\ApiResponse;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

final class LoginController
{
    public function __construct(private readonly TokenService $tokens) {}

    /**
     * POST /auth/login — verify credentials, issue access + refresh tokens.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::where('email', $request->string('email'))->first();

        if (! $user || ! Hash::check((string) $request->input('password'), $user->password)) {
            // Single generic message — never reveal whether the email exists.
            throw ValidationException::withMessages([
                'email' => ['These credentials do not match our records.'],
            ]);
        }

        if (! $user->is_active) {
            throw ValidationException::withMessages([
                'email' => ['This account has been deactivated.'],
            ]);
        }

        // saveQuietly: a login timestamp shouldn't generate an audit-trail entry
        // (and at this point there's no authenticated actor to attribute it to).
        $user->forceFill(['last_login_at' => now()])->saveQuietly();

        return $this->respondWithTokens($user, 200);
    }

    /**
     * POST /auth/refresh — exchange the httpOnly refresh cookie for a new access
     * token, rotating the refresh token (single-use).
     */
    public function refresh(Request $request): JsonResponse
    {
        $plain = $request->cookie(TokenService::REFRESH_COOKIE);

        $token = $plain ? PersonalAccessToken::findToken($plain) : null;

        if (! $token
            || ! $token->can('refresh')
            || ($token->expires_at && $token->expires_at->isPast())) {
            throw new AuthenticationException('Invalid or expired refresh token.');
        }

        /** @var User|null $user */
        $user = $token->tokenable;

        if (! $user || ! $user->is_active) {
            throw new AuthenticationException('Account is unavailable.');
        }

        $token->delete(); // rotate: the old refresh token can't be reused

        return $this->respondWithTokens($user, 200);
    }

    /**
     * GET /auth/me — the current user with roles + effective permissions.
     */
    public function me(Request $request): JsonResponse
    {
        return ApiResponse::item(
            new UserResource($request->user()->load('roles'))
        );
    }

    /**
     * POST /auth/logout — revoke the current access token + clear refresh cookie.
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        // Also revoke the paired refresh token presented in the httpOnly cookie,
        // so it can't be replayed even if its plaintext was captured. Scoped to
        // this session's token only — other devices stay logged in.
        if ($plain = $request->cookie(TokenService::REFRESH_COOKIE)) {
            PersonalAccessToken::findToken($plain)?->delete();
        }

        return ApiResponse::item(['message' => 'Logged out.'])
            ->withCookie($this->tokens->forgetRefreshCookie());
    }

    private function respondWithTokens(User $user, int $status): JsonResponse
    {
        $access = $this->tokens->issueAccessToken($user);
        $refresh = $this->tokens->issueRefreshToken($user);

        return ApiResponse::item([
            'user' => new UserResource($user->load('roles')),
            'token' => $access->plainTextToken,
            'token_type' => 'Bearer',
            'expires_in' => $this->tokens->accessTtlSeconds(),
        ], $status)->withCookie($this->tokens->refreshCookie($refresh->plainTextToken));
    }
}
