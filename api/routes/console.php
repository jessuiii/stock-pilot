<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Housekeeping: drop access/refresh tokens that expired more than a day ago so
// the personal_access_tokens table doesn't grow unbounded. Requires the system
// scheduler to invoke `php artisan schedule:run` (e.g. cron) in production.
Schedule::command('sanctum:prune-expired --hours=24')->daily();
