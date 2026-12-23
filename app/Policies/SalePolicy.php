<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\Sale;
use App\Models\User;

class SalePolicy
{
    /**
     * Determine whether the user can view the sales list.
     */
    public function viewAny(User $user): bool
    {
        return $user->hasPermission(Permission::ManageSales);
    }

    /**
     * Determine whether the user can view the sale detail.
     */
    public function view(User $user, Sale $sale): bool
    {
        return $user->hasPermission(Permission::ManageSales);
    }

    /**
     * Determine whether the user can create a new sale.
     */
    public function create(User $user): bool
    {
        return $user->hasPermission(Permission::ManageSales);
    }

    /**
     * Determine whether the user can void a sale.
     */
    public function void(User $user, Sale $sale): bool
    {
        return $user->hasPermission(Permission::ManageSales);
    }
}
