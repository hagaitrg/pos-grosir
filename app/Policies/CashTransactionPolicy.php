<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\CashTransaction;
use App\Models\User;

class CashTransactionPolicy
{
    /**
     * Determine whether the user can view the cash transaction ledger.
     */
    public function viewAny(User $user): bool
    {
        return $user->hasPermission(Permission::ManageCashFlows);
    }

    /**
     * Determine whether the user can view a specific cash transaction.
     */
    public function view(User $user, CashTransaction $cashTransaction): bool
    {
        return $user->hasPermission(Permission::ManageCashFlows);
    }

    /**
     * Determine whether the user can record a new manual cash transaction.
     */
    public function create(User $user): bool
    {
        return $user->hasPermission(Permission::ManageCashFlows);
    }

    /**
     * Determine whether the user can void a manual cash transaction directly from the cash menu.
     */
    public function void(User $user, CashTransaction $cashTransaction): bool
    {
        return ! $cashTransaction->isLinkedToSale()
            && $user->hasPermission(Permission::ManageCashFlows);
    }
}
