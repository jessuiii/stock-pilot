<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Hardens the Supabase project: Laravel is the ONLY trusted path to the data.
 *
 * Supabase exposes a PostgREST data API over the public `anon` key for every
 * table in the `public` schema. With RLS disabled, that API can read/write our
 * tables directly, bypassing Sanctum + policies. Enabling RLS with NO policies
 * denies all access via the anon/authenticated roles, while Laravel — connecting
 * as the `postgres` role that OWNS these tables — bypasses RLS automatically and
 * keeps full access.
 *
 * We intentionally do NOT use FORCE ROW LEVEL SECURITY, so the owning role
 * (Laravel's connection) continues to bypass RLS.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            DO $$
            DECLARE r RECORD;
            BEGIN
                FOR r IN
                    SELECT tablename
                    FROM pg_tables
                    WHERE schemaname = 'public'
                LOOP
                    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', r.tablename);
                END LOOP;
            END $$;
        SQL);
    }

    public function down(): void
    {
        DB::unprepared(<<<'SQL'
            DO $$
            DECLARE r RECORD;
            BEGIN
                FOR r IN
                    SELECT tablename
                    FROM pg_tables
                    WHERE schemaname = 'public'
                LOOP
                    EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY;', r.tablename);
                END LOOP;
            END $$;
        SQL);
    }
};
