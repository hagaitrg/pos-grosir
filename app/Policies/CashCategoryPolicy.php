<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\CashCategory;
use App\Models\User;

class CashCategoryPolicy
{
    /**
     * Determine whether the user can view any cash categories.
     */
    public function viewAny(User $user): bool
    {
        return $user->is_active;
    }

    /**
     * Determine whether the user can view the cash category.
     */
    public function view(User $user, CashCategory $cashCategory): bool
    {
        return $user->is_active;
    }

    /**
     * Determine whether the user can create cash categories.
     */
    public function create(User $user): bool
    {
        return $user->hasPermission(Permission::ManageMasterData);
    }

    /**
     * Determine whether the user can update the cash category.
     */
    public function update(User $user, CashCategory $cashCategory): bool
    {
        return $user->hasPermission(Permission::ManageMasterData);
    }

    /**
     * Determine whether the user can delete the cash category.
     */
    public function delete(User $user, CashCategory $cashCategory): bool
    {
        return ! $cashCategory->is_system && $user->hasPermission(Permission::ManageMasterData);
    }
}
