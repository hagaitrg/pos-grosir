<?php

use App\Enums\Permission;
use App\Enums\UserRole;
use App\Models\User;
use Database\Seeders\SuperAdminSeeder;
use Illuminate\Support\Facades\Hash;

test('super admin seeder creates a verified active super admin from config idempotently', function () {
    config([
        'pos.super_admin.name' => 'Owner Grosir',
        'pos.super_admin.email' => 'Owner@Example.com',
        'pos.super_admin.password' => 'rahasia-super-aman',
    ]);

    $this->seed(SuperAdminSeeder::class);

    $user = User::query()->where('email', 'owner@example.com')->first();

    expect($user)->not->toBeNull()
        ->and($user?->name)->toBe('Owner Grosir')
        ->and($user?->role)->toBe(UserRole::SuperAdmin)
        ->and($user?->is_active)->toBeTrue()
        ->and($user?->email_verified_at)->not->toBeNull()
        ->and(Hash::check('rahasia-super-aman', (string) $user?->password))->toBeTrue();

    $this->assertDatabaseCount('role_permissions', count(Permission::configurableForAdmin()));

    $user?->update(['password' => 'password-baru-diubah']);

    $this->seed(SuperAdminSeeder::class);

    expect(User::query()->count())->toBe(1)
        ->and(Hash::check('password-baru-diubah', (string) $user?->fresh()?->password))->toBeTrue();
});

test('super admin seeder throws exception when credentials are missing or email is invalid', function (mixed $email, mixed $password) {
    config([
        'pos.super_admin.email' => $email,
        'pos.super_admin.password' => $password,
    ]);

    expect(fn () => $this->seed(SuperAdminSeeder::class))
        ->toThrow(RuntimeException::class);

    $this->assertDatabaseCount('users', 0);
})->with([
    'missing email and password' => [null, null],
    'empty email' => ['', 'rahasia-super-aman'],
    'invalid email' => ['bukan-email', 'rahasia-super-aman'],
    'empty password' => ['owner@example.com', ''],
]);
