<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\DailyReconciliation;
use App\Models\User;

class DailyReconciliationPolicy
{
    /**
     * Determine whether the user can view daily reconciliations.
     */
    public function viewAny(User $user): bool
    {
        return $user->hasPermission(Permission::ManageReconciliation);
    }

    /**
     * Determine whether the user can view a specific reconciliation record.
     */
    public function view(User $user, DailyReconciliation $dailyReconciliation): bool
    {
        return $user->hasPermission(Permission::ManageReconciliation);
    }

    /**
     * Determine whether the user can close the books for a business date.
     */
    public function create(User $user): bool
    {
        return $user->hasPermission(Permission::ManageReconciliation);
    }
}
