<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Http\Resources\Json\ResourceCollection;

/**
 * Builds the platform's standard JSON envelope so every endpoint returns the
 * same shape. See docs/04-api-spec.md.
 *
 *   success:    { "data": ... , "meta": { "pagination": {...} }? }
 *   error:      { "message": ..., "errors": {...}?, "error_code": ... }
 */
final class ApiResponse
{
    /**
     * A single resource or arbitrary payload.
     */
    public static function item(mixed $data, int $status = 200, array $headers = []): JsonResponse
    {
        return response()->json(['data' => $data], $status, $headers);
    }

    /**
     * A paginated collection — flattens Laravel's paginator into our meta shape.
     *
     * @param  LengthAwarePaginator<int, mixed>  $paginator
     */
    public static function paginated(LengthAwarePaginator $paginator, ?callable $transform = null): JsonResponse
    {
        $items = $paginator->getCollection();

        return response()->json([
            'data' => $transform ? $items->map($transform)->values() : $items->values(),
            'meta' => [
                'pagination' => self::pagination($paginator),
            ],
        ]);
    }

    /**
     * Wrap an API Resource / ResourceCollection while still emitting our meta block
     * for paginated collections.
     */
    public static function resource(JsonResource $resource, int $status = 200): JsonResponse
    {
        if ($resource instanceof ResourceCollection
            && $resource->resource instanceof LengthAwarePaginator) {
            $paginator = $resource->resource;

            return $resource
                ->additional(['meta' => ['pagination' => self::pagination($paginator)]])
                ->response()
                ->setStatusCode($status);
        }

        return $resource->response()->setStatusCode($status);
    }

    public static function noContent(): JsonResponse
    {
        return response()->json(null, 204);
    }

    /**
     * Standard error envelope. $errors is only included for validation (422).
     */
    public static function error(
        string $message,
        string $errorCode,
        int $status,
        ?array $errors = null,
    ): JsonResponse {
        $payload = ['message' => $message, 'error_code' => $errorCode];

        if ($errors !== null) {
            $payload['errors'] = $errors;
        }

        return response()->json($payload, $status);
    }

    /**
     * @param  LengthAwarePaginator<int, mixed>  $paginator
     * @return array{page:int, per_page:int, total:int, last_page:int}
     */
    private static function pagination(LengthAwarePaginator $paginator): array
    {
        return [
            'page' => $paginator->currentPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'last_page' => $paginator->lastPage(),
        ];
    }
}
