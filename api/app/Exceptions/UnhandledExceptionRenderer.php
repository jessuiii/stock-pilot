<?php

declare(strict_types=1);

namespace App\Exceptions;

use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * Last-resort renderer for exceptions the central handler doesn't explicitly map.
 * 4xx HttpExceptions pass through their status; everything else is a logged 500
 * with a trace id, and the message is hidden in production.
 */
final class UnhandledExceptionRenderer
{
    public static function render(Throwable $e): JsonResponse
    {
        $status = $e instanceof HttpExceptionInterface ? $e->getStatusCode() : 500;

        if ($status < 500) {
            return ApiResponse::error($e->getMessage(), 'HTTP_ERROR', $status);
        }

        $traceId = (string) Str::uuid();

        Log::error($e->getMessage(), [
            'trace_id' => $traceId,
            'exception' => $e,
        ]);

        return ApiResponse::error(
            app()->isProduction() ? 'An unexpected error occurred.' : $e->getMessage(),
            'SERVER_ERROR',
            500,
            app()->isProduction() ? null : ['trace_id' => [$traceId]],
        );
    }
}
