<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\User;

class StockMovementPolicy
{
    /**
     * Determine whether the user can view stock movements.
     */
    public function viewAny(User $user): bool
    {
        return $user->hasPermission(Permission::ManageStock);
    }

    /**
     * Determine whether the user can record stock movements.
     */
    public function create(User $user): bool
    {
        return $user->hasPermission(Permission::ManageStock);
    }
}
