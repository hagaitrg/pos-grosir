<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Enums\UserRole;
use App\Models\User;

class UserPolicy
{
    /**
     * Determine whether the user can view the user list.
     */
    public function viewAny(User $user): bool
    {
        return $user->hasPermission(Permission::ManageUsers);
    }

    /**
     * Determine whether the user can create a user.
     */
    public function create(User $user): bool
    {
        return $user->hasPermission(Permission::ManageUsers);
    }

    /**
     * Determine whether the user can update the target user.
     */
    public function update(User $user, User $target): bool
    {
        return $user->hasPermission(Permission::ManageUsers)
            && (! $target->isSuperAdmin() || $user->isSuperAdmin());
    }

    /**
     * Determine whether the user can toggle the active status of the target user.
     */
    public function toggleActive(User $user, User $target): bool
    {
        if (! $user->hasPermission(Permission::ManageUsers)) {
            return false;
        }

        if ($user->id === $target->id) {
            return false;
        }

        if ($target->isSuperAdmin() && ! $user->isSuperAdmin()) {
            return false;
        }

        if ($target->is_active && $target->isSuperAdmin()) {
            return User::query()
                ->where('role', UserRole::SuperAdmin->value)
                ->where('is_active', true)
                ->count() > 1;
        }

        return true;
    }
}
