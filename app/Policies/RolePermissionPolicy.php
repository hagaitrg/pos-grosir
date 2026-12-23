<?php

namespace App\Policies;

use App\Models\User;

class RolePermissionPolicy
{
    /**
     * Determine whether the user can view role permission settings.
     */
    public function viewAny(User $user): bool
    {
        return $user->is_active && $user->isSuperAdmin();
    }

    /**
     * Determine whether the user can update role permission settings.
     */
    public function update(User $user): bool
    {
        return $user->is_active && $user->isSuperAdmin();
    }
}
