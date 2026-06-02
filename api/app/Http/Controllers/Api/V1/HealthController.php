<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

/**
 * Liveness/readiness probe used by the deployment platform and the frontend
 * bootstrap. Checks the actual backing services this environment depends on
 * (database + the configured cache store) rather than assuming a fixed stack,
 * so a Postgres-cache dev box isn't falsely reported as degraded.
 */
final class HealthController
{
    public function __invoke(): JsonResponse
    {
        $checks = [
            'database' => $this->check(fn () => DB::connection()->getPdo() !== null),
            'cache' => $this->check(fn () => $this->cacheRoundTrips()),
        ];

        $healthy = ! in_array('down', $checks, true);

        return ApiResponse::item([
            'status' => $healthy ? 'ok' : 'degraded',
            'version' => config('app.version', '0.1.0'),
            'cache_driver' => config('cache.default'),
            'time' => now()->toIso8601String(),
            'checks' => $checks,
        ], $healthy ? 200 : 503);
    }

    private function cacheRoundTrips(): bool
    {
        $key = 'health:'.Str::random(8);
        Cache::put($key, 'ok', 5);
        $ok = Cache::get($key) === 'ok';
        Cache::forget($key);

        return $ok;
    }

    private function check(callable $probe): string
    {
        try {
            return $probe() ? 'up' : 'down';
        } catch (Throwable) {
            return 'down';
        }
    }
}
