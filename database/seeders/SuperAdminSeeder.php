<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use App\Services\PermissionService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class SuperAdminSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(PermissionService $permissionService): void
    {
        $configuredName = config('pos.super_admin.name', 'Super Admin');
        $configuredEmail = config('pos.super_admin.email');
        $configuredPassword = config('pos.super_admin.password');

        $name = is_string($configuredName) ? trim($configuredName) : 'Super Admin';
        $email = is_string($configuredEmail) ? trim($configuredEmail) : '';
        $password = is_string($configuredPassword) ? $configuredPassword : '';

        if ($email === '' || filter_var($email, FILTER_VALIDATE_EMAIL) === false || $password === '') {
            throw new RuntimeException(
                'Environment variable SU_EMAIL dan SU_PWD wajib diisi dengan valid untuk menjalankan SuperAdminSeeder.'
            );
        }

        if ($name === '') {
            $name = 'Super Admin';
        }

        DB::transaction(function () use ($name, $email, $password, $permissionService): void {
            $permissionService->seedDefaults();

            $superAdmin = User::query()->firstOrNew([
                'email' => strtolower($email),
            ]);

            if (! $superAdmin->exists) {
                $superAdmin->fill([
                    'name' => $name,
                    'password' => $password,
                    'role' => UserRole::SuperAdmin,
                    'is_active' => true,
                ]);
                $superAdmin->forceFill([
                    'email_verified_at' => now(),
                ]);
                $superAdmin->save();
            }
        });
    }
}
