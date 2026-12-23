<?php

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

test('super admin can list, create, update, and toggle active status of admin users', function () {
    $superAdmin = User::factory()->superAdmin()->create();

    $this->actingAs($superAdmin)
        ->get(route('admin.users.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/users/index', false)
            ->has('users', 1)
            ->has('roles', 2)
        );

    $this->actingAs($superAdmin)
        ->post(route('admin.users.store'), [
            'name' => 'Kasir Satu',
            'email' => 'Kasir1@PosGrosir.Local',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => UserRole::Admin->value,
        ])
        ->assertRedirect(route('admin.users.index'));

    $created = User::query()->where('email', 'kasir1@posgrosir.local')->first();

    expect($created)->not->toBeNull()
        ->and($created?->name)->toBe('Kasir Satu')
        ->and($created?->role)->toBe(UserRole::Admin)
        ->and($created?->is_active)->toBeTrue()
        ->and($created?->email_verified_at)->not->toBeNull()
        ->and(Hash::check('password123', (string) $created?->password))->toBeTrue();

    $this->actingAs($superAdmin)
        ->put(route('admin.users.update', $created), [
            'name' => 'Kasir Utama',
            'email' => 'kasir1@posgrosir.local',
            'password' => '',
            'password_confirmation' => '',
            'role' => UserRole::Admin->value,
        ])
        ->assertRedirect(route('admin.users.index'));

    expect($created?->fresh()?->name)->toBe('Kasir Utama')
        ->and(Hash::check('password123', (string) $created?->fresh()?->password))->toBeTrue();

    $this->actingAs($superAdmin)
        ->put(route('admin.users.update', $created), [
            'name' => 'Kasir Utama',
            'email' => 'kasir1@posgrosir.local',
            'password' => 'passwordBaru123',
            'password_confirmation' => 'passwordBaru123',
            'role' => UserRole::Admin->value,
        ])
        ->assertRedirect(route('admin.users.index'));

    expect(Hash::check('passwordBaru123', (string) $created?->fresh()?->password))->toBeTrue();

    $this->actingAs($superAdmin)
        ->patch(route('admin.users.toggle-active', $created))
        ->assertRedirect(route('admin.users.index'));

    expect($created?->fresh()?->is_active)->toBeFalse();

    $this->actingAs($superAdmin)
        ->patch(route('admin.users.toggle-active', $created))
        ->assertRedirect(route('admin.users.index'));

    expect($created?->fresh()?->is_active)->toBeTrue();
});

test('admin cannot access user management endpoints', function () {
    $admin = User::factory()->admin()->create();
    $otherAdmin = User::factory()->admin()->create();

    $this->actingAs($admin)
        ->get(route('admin.users.index'))
        ->assertForbidden();

    $this->actingAs($admin)
        ->post(route('admin.users.store'), [
            'name' => 'User Baru',
            'email' => 'baru@posgrosir.local',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])
        ->assertForbidden();

    $this->actingAs($admin)
        ->put(route('admin.users.update', $otherAdmin), [
            'name' => 'Ubah Nama',
            'email' => $otherAdmin->email,
        ])
        ->assertForbidden();

    $this->actingAs($admin)
        ->patch(route('admin.users.toggle-active', $otherAdmin))
        ->assertForbidden();
});

test('super admin cannot deactivate or demote self', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    User::factory()->superAdmin()->create();

    $this->actingAs($superAdmin)
        ->patch(route('admin.users.toggle-active', $superAdmin))
        ->assertForbidden();

    expect($superAdmin->fresh()?->is_active)->toBeTrue();

    $this->actingAs($superAdmin)
        ->put(route('admin.users.update', $superAdmin), [
            'name' => $superAdmin->name,
            'email' => $superAdmin->email,
            'role' => UserRole::Admin->value,
        ])
        ->assertSessionHasErrors(['role']);

    expect($superAdmin->fresh()?->role)->toBe(UserRole::SuperAdmin);
});

test('super admin can deactivate another super admin only when more than one is active', function () {
    $primarySuperAdmin = User::factory()->superAdmin()->create();
    $secondarySuperAdmin = User::factory()->superAdmin()->create();

    $this->actingAs($primarySuperAdmin)
        ->patch(route('admin.users.toggle-active', $secondarySuperAdmin))
        ->assertRedirect(route('admin.users.index'));

    expect($secondarySuperAdmin->fresh()?->is_active)->toBeFalse();
});

test('user creation validates duplicate email with Indonesian error message', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    User::factory()->admin()->create(['email' => 'duplikat@posgrosir.local']);

    $this->actingAs($superAdmin)
        ->post(route('admin.users.store'), [
            'name' => 'Duplikat',
            'email' => 'DUPLIKAT@posgrosir.local',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])
        ->assertSessionHasErrors([
            'email' => 'Alamat email tersebut sudah terdaftar.',
        ]);
});
