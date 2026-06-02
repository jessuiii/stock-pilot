<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Blocks authenticated-but-deactivated users. A user can be disabled (is_active=false)
 * without deleting the record — their existing tokens must immediately stop working.
 */
final class EnsureUserIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user !== null && $user->is_active === false) {
            $user->currentAccessToken()?->delete();

            abort(403, 'Your account has been deactivated.');
        }

        return $next($request);
    }
}
