<?php

use App\Exceptions\DomainException;
use App\Exceptions\UnhandledExceptionRenderer;
use App\Support\ApiResponse;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        apiPrefix: 'api/v1',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Stateless token API: no session/cookie stack on api routes.
        $middleware->statefulApi();

        $middleware->alias([
            'active' => \App\Http\Middleware\EnsureUserIsActive::class,
            'audit.context' => \App\Http\Middleware\SetAuditContext::class,
            'role' => \Spatie\Permission\Middleware\RoleMiddleware::class,
            'permission' => \Spatie\Permission\Middleware\PermissionMiddleware::class,
            'ability' => \Laravel\Sanctum\Http\Middleware\CheckForAnyAbility::class,
            'abilities' => \Laravel\Sanctum\Http\Middleware\CheckAbilities::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Force JSON for the whole API surface.
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->render(function (Throwable $e, Request $request) {
            if (! ($request->is('api/*') || $request->expectsJson())) {
                return null; // let the default renderer handle non-API requests
            }

            return match (true) {
                $e instanceof DomainException => ApiResponse::error(
                    $e->getMessage(),
                    $e->errorCode(),
                    $e->status(),
                ),

                $e instanceof ValidationException => ApiResponse::error(
                    'The given data was invalid.',
                    'VALIDATION_ERROR',
                    422,
                    $e->errors(),
                ),

                $e instanceof AuthenticationException => ApiResponse::error(
                    'Unauthenticated.',
                    'UNAUTHENTICATED',
                    401,
                ),

                $e instanceof AuthorizationException => ApiResponse::error(
                    $e->getMessage() ?: 'This action is unauthorized.',
                    'FORBIDDEN',
                    403,
                ),

                $e instanceof ModelNotFoundException,
                $e instanceof NotFoundHttpException => ApiResponse::error(
                    'Resource not found.',
                    'NOT_FOUND',
                    404,
                ),

                $e instanceof TooManyRequestsHttpException => ApiResponse::error(
                    'Too many requests.',
                    'RATE_LIMITED',
                    429,
                ),

                default => UnhandledExceptionRenderer::render($e),
            };
        });
    })->create();
