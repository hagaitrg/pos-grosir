<?php

use App\Enums\Permission;
use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Support\Facades\Gate;
use Inertia\Testing\AssertableInertia as Assert;

test('super admin has full access to all permissions and can view permissions page', function () {
    $superAdmin = User::factory()->superAdmin()->create();

    foreach (Permission::cases() as $permission) {
        expect($superAdmin->hasPermission($permission))->toBeTrue()
            ->and(Gate::forUser($superAdmin)->allows($permission->value))->toBeTrue();
    }

    $this->actingAs($superAdmin)
        ->get(route('admin.permissions.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/permissions')
            ->where('targetRole.value', UserRole::Admin->value)
            ->has('permissions', count(Permission::configurableForAdmin()))
            ->has('superAdminPermissions', count(Permission::cases()))
        );
});

test('admin only has default operational and report permissions', function () {
    $admin = User::factory()->admin()->create();

    $defaultAllowed = Permission::defaultForRole(UserRole::Admin);

    foreach (Permission::cases() as $permission) {
        $expected = in_array($permission, $defaultAllowed, true);

        expect($admin->hasPermission($permission))->toBe($expected)
            ->and(Gate::forUser($admin)->allows($permission->value))->toBe($expected);
    }

    expect($admin->hasPermission(Permission::ManagePermissions))->toBeFalse()
        ->and($admin->hasPermission(Permission::ManageUsers))->toBeFalse()
        ->and($admin->hasPermission(Permission::ManageMasterData))->toBeFalse();
});

test('super admin can update admin permissions and changes take effect immediately', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $admin = User::factory()->admin()->create();

    expect($admin->hasPermission(Permission::ManageMasterData))->toBeFalse()
        ->and($admin->hasPermission(Permission::ManageCashFlows))->toBeTrue();

    $this->actingAs($superAdmin)
        ->put(route('admin.permissions.update'), [
            'role' => UserRole::Admin->value,
            'permissions' => [
                Permission::ViewReports->value,
                Permission::ManageMasterData->value,
            ],
        ])
        ->assertRedirect(route('admin.permissions.index'));

    expect($admin->hasPermission(Permission::ManageMasterData))->toBeTrue()
        ->and($admin->hasPermission(Permission::ViewReports))->toBeTrue()
        ->and($admin->hasPermission(Permission::ManageCashFlows))->toBeFalse()
        ->and($admin->hasPermission(Permission::ManagePermissions))->toBeFalse();

    $this->assertDatabaseHas('role_permissions', [
        'role' => UserRole::Admin->value,
        'permission' => Permission::ManageMasterData->value,
        'allowed' => true,
        'updated_by' => $superAdmin->id,
    ]);

    $this->assertDatabaseHas('role_permissions', [
        'role' => UserRole::Admin->value,
        'permission' => Permission::ManageCashFlows->value,
        'allowed' => false,
        'updated_by' => $superAdmin->id,
    ]);
});

test('admin cannot view or update role permissions', function () {
    $admin = User::factory()->admin()->create();

    $this->actingAs($admin)
        ->get(route('admin.permissions.index'))
        ->assertForbidden();

    $this->actingAs($admin)
        ->put(route('admin.permissions.update'), [
            'role' => UserRole::Admin->value,
            'permissions' => [Permission::ViewReports->value],
        ])
        ->assertForbidden();
});

test('updating admin permissions rejects invalid keys and manage_permissions escalation', function () {
    $superAdmin = User::factory()->superAdmin()->create();

    $this->actingAs($superAdmin)
        ->put(route('admin.permissions.update'), [
            'role' => UserRole::Admin->value,
            'permissions' => [
                Permission::ManagePermissions->value,
                'unknown_permission',
            ],
        ])
        ->assertSessionHasErrors(['permissions.0', 'permissions.1']);

    $this->actingAs($superAdmin)
        ->put(route('admin.permissions.update'), [
            'role' => UserRole::SuperAdmin->value,
            'permissions' => [Permission::ViewReports->value],
        ])
        ->assertSessionHasErrors(['role']);
});

test('inactive users are blocked from accessing web and json routes and lose all permissions', function () {
    $inactiveUser = User::factory()->superAdmin()->inactive()->create();

    expect($inactiveUser->hasPermission(Permission::ViewReports))->toBeFalse()
        ->and(Gate::forUser($inactiveUser)->allows(Permission::ManagePermissions->value))->toBeFalse();

    $this->actingAs($inactiveUser)
        ->get(route('dashboard'))
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors(['email']);

    $this->assertGuest();

    $this->actingAs($inactiveUser)
        ->getJson(route('admin.permissions.index'))
        ->assertForbidden();
});

test('inertia shared props expose user role and effective permissions', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $admin = User::factory()->admin()->create();

    $this->actingAs($superAdmin)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.role', UserRole::SuperAdmin->value)
            ->where('auth.permissions', array_map(
                fn (Permission $permission): string => $permission->value,
                Permission::cases(),
            ))
        );

    $this->actingAs($admin)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.role', UserRole::Admin->value)
            ->where('auth.permissions', array_map(
                fn (Permission $permission): string => $permission->value,
                Permission::defaultForRole(UserRole::Admin),
            ))
        );
});
