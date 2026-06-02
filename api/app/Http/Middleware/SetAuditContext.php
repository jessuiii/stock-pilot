<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Context;
use Symfony\Component\HttpFoundation\Response;

/**
 * Stashes request metadata (ip, user agent) into Laravel's Context so the audit
 * resolvers can attach it to every audit_logs row written during the request,
 * without threading the Request through the service layer.
 */
final class SetAuditContext
{
    public function handle(Request $request, Closure $next): Response
    {
        Context::add('ip_address', $request->ip());
        Context::add('user_agent', (string) $request->userAgent());

        return $next($request);
    }
}
