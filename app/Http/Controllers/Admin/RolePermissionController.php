<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Permission;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateRolePermissionsRequest;
use App\Models\RolePermission;
use App\Models\User;
use App\Services\PermissionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class RolePermissionController extends Controller
{
    public function __construct(private PermissionService $permissionService) {}

    /**
     * Display the role permissions configuration page.
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', RolePermission::class);

        return Inertia::render('admin/permissions', [
            'targetRole' => [
                'value' => UserRole::Admin->value,
                'label' => UserRole::Admin->label(),
            ],
            'allowedPermissions' => $this->permissionService->permissionsForRole(UserRole::Admin),
            'permissions' => array_map(
                fn (Permission $permission): array => [
                    'value' => $permission->value,
                    'label' => $permission->label(),
                    'description' => $permission->description(),
                    'group' => $permission->group(),
                ],
                Permission::configurableForAdmin(),
            ),
            'superAdminPermissions' => array_map(
                fn (Permission $permission): array => [
                    'value' => $permission->value,
                    'label' => $permission->label(),
                    'description' => $permission->description(),
                    'group' => $permission->group(),
                ],
                Permission::cases(),
            ),
        ]);
    }

    /**
     * Update the configurable permissions for the Admin role.
     */
    public function update(UpdateRolePermissionsRequest $request): RedirectResponse
    {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(403);
        }

        /** @var array{role: string, permissions: list<string>} $validated */
        $validated = $request->validated();

        $this->permissionService->syncRolePermissions(
            UserRole::Admin,
            array_values(array_unique($validated['permissions'])),
            $user,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Konfigurasi hak akses berhasil diperbarui.',
        ]);

        return to_route('admin.permissions.index');
    }
}
