<?php

declare(strict_types=1);

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Super Admin bypasses every permission/policy check — EXCEPT purchase-order
        // approval, where separation of duties (no self-approval) is enforced for
        // everyone, including admins. Returning null defers to normal resolution.
        Gate::before(function ($user, string $ability): ?bool {
            if ($ability === 'approve') {
                return null;
            }

            return $user->hasRole('Super Admin') ? true : null;
        });

        // Default API throttle: 60 req/min per user (or IP when unauthenticated).
        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(60)
            ->by($request->user()?->id ?: $request->ip()));

        // Tight throttle for credential endpoints, keyed by email + IP to blunt
        // both password spraying and per-account brute force.
        RateLimiter::for('auth', fn (Request $request) => Limit::perMinute(5)
            ->by(Str::lower((string) $request->input('email')).'|'.$request->ip()));
    }
}
