<?php

use App\Enums\Permission;
use App\Enums\UserRole;
use App\Models\User;

test('command creates a verified active super admin and seeds default permissions', function () {
    $this->artisan('pos:create-super-admin', [
        '--name' => 'Owner Toko',
        '--email' => 'owner@posgrosir.local',
        '--password' => 'secret1234',
    ])->assertSuccessful();

    $user = User::query()->where('email', 'owner@posgrosir.local')->first();

    expect($user)->not->toBeNull()
        ->and($user?->name)->toBe('Owner Toko')
        ->and($user?->role)->toBe(UserRole::SuperAdmin)
        ->and($user?->is_active)->toBeTrue()
        ->and($user?->email_verified_at)->not->toBeNull();

    $this->assertDatabaseCount('role_permissions', count(Permission::configurableForAdmin()));
});

test('command fails when email already exists or password is too short', function () {
    User::factory()->create([
        'email' => 'existing@posgrosir.local',
    ]);

    $this->artisan('pos:create-super-admin', [
        '--name' => 'Owner Duplikat',
        '--email' => 'existing@posgrosir.local',
        '--password' => '1234',
    ])->assertFailed();

    $this->assertDatabaseCount('users', 1);
});
