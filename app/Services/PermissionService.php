<?php

namespace App\Services;

use App\Enums\Permission;
use App\Enums\UserRole;
use App\Models\RolePermission;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class PermissionService
{
    /**
     * Determine whether the given user has the specified permission.
     */
    public function userHasPermission(User $user, Permission $permission): bool
    {
        if (! $user->is_active) {
            return false;
        }

        if ($user->isSuperAdmin()) {
            return true;
        }

        return in_array($permission->value, $this->permissionsForRole($user->role), true);
    }

    /**
     * Get the list of effective permission values for the given user.
     *
     * @return list<string>
     */
    public function permissionsForUser(?User $user): array
    {
        if ($user === null || ! $user->is_active) {
            return [];
        }

        if ($user->isSuperAdmin()) {
            return $this->allPermissionValues();
        }

        return $this->permissionsForRole($user->role);
    }

    /**
     * Get the list of allowed permission values for the given role.
     *
     * @return list<string>
     */
    public function permissionsForRole(UserRole $role): array
    {
        if ($role === UserRole::SuperAdmin) {
            return $this->allPermissionValues();
        }

        /** @var list<string> $permissions */
        $permissions = Cache::rememberForever($this->cacheKey($role), function () use ($role): array {
            $map = [];

            foreach (Permission::cases() as $permission) {
                $map[$permission->value] = in_array($permission, Permission::defaultForRole($role), true);
            }

            $overrides = RolePermission::query()
                ->where('role', $role->value)
                ->get(['permission', 'allowed']);

            foreach ($overrides as $override) {
                $map[$override->permission->value] = $override->allowed;
            }

            $map[Permission::ManagePermissions->value] = false;

            return array_keys(array_filter($map));
        });

        return $permissions;
    }

    /**
     * Synchronize the configurable permissions for the given role.
     *
     * @param  list<string>  $allowedPermissions
     */
    public function syncRolePermissions(UserRole $role, array $allowedPermissions, User $actor): void
    {
        if ($role !== UserRole::Admin) {
            throw new InvalidArgumentException('Hanya hak akses role Admin yang dapat dikonfigurasi.');
        }

        DB::transaction(function () use ($role, $allowedPermissions, $actor): void {
            foreach (Permission::configurableForAdmin() as $permission) {
                RolePermission::query()->updateOrCreate(
                    [
                        'role' => $role->value,
                        'permission' => $permission->value,
                    ],
                    [
                        'allowed' => in_array($permission->value, $allowedPermissions, true),
                        'updated_by' => $actor->id,
                    ],
                );
            }
        });

        $this->clearCache($role);
    }

    /**
     * Seed default permission rows for the Admin role idempotently.
     */
    public function seedDefaults(): void
    {
        $defaults = Permission::defaultForRole(UserRole::Admin);

        foreach (Permission::configurableForAdmin() as $permission) {
            RolePermission::query()->firstOrCreate(
                [
                    'role' => UserRole::Admin->value,
                    'permission' => $permission->value,
                ],
                [
                    'allowed' => in_array($permission, $defaults, true),
                    'updated_by' => null,
                ],
            );
        }

        $this->clearCache(UserRole::Admin);
    }

    /**
     * Clear the cached permission list for the given role.
     */
    public function clearCache(UserRole $role): void
    {
        Cache::forget($this->cacheKey($role));
    }

    /**
     * Build the cache key for a role's permissions.
     */
    private function cacheKey(UserRole $role): string
    {
        return "role_permissions:{$role->value}";
    }

    /**
     * Return all permission string values.
     *
     * @return list<string>
     */
    private function allPermissionValues(): array
    {
        return array_map(
            fn (Permission $permission): string => $permission->value,
            Permission::cases(),
        );
    }
}
