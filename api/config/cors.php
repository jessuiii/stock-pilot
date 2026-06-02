<?php

declare(strict_types=1);

return [

    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS) Configuration
    |--------------------------------------------------------------------------
    | Token (Bearer) mode: the SPA sends an Authorization header, so we don't
    | need credentialed cookies for the access token. The refresh token lives in
    | an httpOnly cookie scoped to the API domain, so we DO allow credentials on
    | the refresh endpoint via supports_credentials.
    |
    | Allowed origins come from FRONTEND_URLS (comma-separated) so staging/preview
    | Vercel domains can be whitelisted without code changes.
    */

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_filter(
        explode(',', (string) env('FRONTEND_URLS', 'http://localhost:4200'))
    )),

    'allowed_origins_patterns' => array_values(array_filter([
        // Vercel preview deployments, e.g. https://stockpilot-git-*.vercel.app
        env('FRONTEND_PREVIEW_PATTERN'),
    ])),

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 3600,

    'supports_credentials' => true,
];
