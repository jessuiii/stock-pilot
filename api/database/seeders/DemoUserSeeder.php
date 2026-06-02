<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * One demo user per role so every permission path can be exercised in dev.
 * Password for all: "password". Never runs in production (gated in caller).
 */
class DemoUserSeeder extends Seeder
{
    public const USERS = [
        ['name' => 'Sara Admin', 'email' => 'admin@stockpilot.test', 'role' => 'Super Admin'],
        ['name' => 'Ivan Manager', 'email' => 'inventory@stockpilot.test', 'role' => 'Inventory Manager'],
        ['name' => 'Priya Officer', 'email' => 'procurement@stockpilot.test', 'role' => 'Procurement Officer'],
        ['name' => 'Wes Staff', 'email' => 'warehouse@stockpilot.test', 'role' => 'Warehouse Staff'],
        ['name' => 'Vera Viewer', 'email' => 'viewer@stockpilot.test', 'role' => 'Viewer'],
    ];

    public function run(): void
    {
        foreach (self::USERS as $data) {
            $user = User::firstOrCreate(
                ['email' => $data['email']],
                [
                    'name' => $data['name'],
                    'password' => Hash::make('password'),
                    'is_active' => true,
                    'email_verified_at' => now(),
                ],
            );

            $user->syncRoles([$data['role']]);
        }
    }
}
