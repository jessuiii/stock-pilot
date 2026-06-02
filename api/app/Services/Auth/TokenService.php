<?php

declare(strict_types=1);

namespace App\Services\Auth;

use App\Models\User;
use Laravel\Sanctum\NewAccessToken;
use Symfony\Component\HttpFoundation\Cookie;

/**
 * Issues the two-token pair used by the auth flow:
 *
 *  - access token  (ability: 'access')  — short-lived, returned in the JSON body,
 *                                          held in memory by the SPA.
 *  - refresh token (ability: 'refresh') — long-lived, delivered in an httpOnly,
 *                                          path-scoped cookie; never visible to JS.
 *
 * Separating abilities means a stolen access token can't mint new tokens, and a
 * refresh token can't call the API.
 */
final class TokenService
{
    public const REFRESH_COOKIE = 'refresh_token';

    public const REFRESH_PATH = '/api/v1/auth';

    public function issueAccessToken(User $user): NewAccessToken
    {
        return $user->createToken(
            'access',
            ['access'],
            now()->addMinutes(config('sanctum.access_ttl_minutes')),
        );
    }

    public function issueRefreshToken(User $user): NewAccessToken
    {
        return $user->createToken(
            'refresh',
            ['refresh'],
            now()->addDays(config('sanctum.refresh_ttl_days')),
        );
    }

    public function accessTtlSeconds(): int
    {
        return (int) config('sanctum.access_ttl_minutes') * 60;
    }

    /**
     * Build the httpOnly refresh cookie. Scoped to the auth path so it's only
     * ever sent to /refresh and /logout. SameSite=None + Secure in non-local so
     * it survives the cross-site Vercel↔API hop; Lax locally for http://localhost.
     */
    public function refreshCookie(string $plainTextToken): Cookie
    {
        $local = app()->environment('local');

        return cookie(
            name: self::REFRESH_COOKIE,
            value: $plainTextToken,
            minutes: (int) config('sanctum.refresh_ttl_days') * 24 * 60,
            path: self::REFRESH_PATH,
            domain: null,
            secure: ! $local,
            httpOnly: true,
            raw: false,
            sameSite: $local ? 'lax' : 'none',
        );
    }

    public function forgetRefreshCookie(): Cookie
    {
        return cookie()->forget(self::REFRESH_COOKIE, self::REFRESH_PATH);
    }
}
