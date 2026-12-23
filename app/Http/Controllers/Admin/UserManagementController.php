<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreAdminUserRequest;
use App\Http\Requests\Admin\UpdateAdminUserRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class UserManagementController extends Controller
{
    /**
     * Display a listing of users.
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', User::class);

        $users = User::query()
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'role', 'is_active', 'email_verified_at', 'created_at']);

        return Inertia::render('admin/users/index', [
            'users' => $users->map(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->value,
                'role_label' => $user->role->label(),
                'is_active' => $user->is_active,
                'email_verified_at' => $user->email_verified_at?->toIso8601String(),
                'created_at' => $user->created_at?->toIso8601String(),
            ])->all(),
            'roles' => array_map(
                fn (UserRole $role): array => [
                    'value' => $role->value,
                    'label' => $role->label(),
                ],
                UserRole::cases(),
            ),
        ]);
    }

    /**
     * Store a newly created user account.
     */
    public function store(StoreAdminUserRequest $request): RedirectResponse
    {
        /** @var array{name: string, email: string, password: string, role?: string} $validated */
        $validated = $request->validated();

        $role = isset($validated['role'])
            ? UserRole::from($validated['role'])
            : UserRole::Admin;

        DB::transaction(function () use ($validated, $role): void {
            $user = new User([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
                'role' => $role,
                'is_active' => true,
            ]);
            $user->forceFill([
                'email_verified_at' => now(),
            ]);
            $user->save();
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Akun pengguna berhasil ditambahkan.',
        ]);

        return to_route('admin.users.index');
    }

    /**
     * Update the specified user account.
     */
    public function update(UpdateAdminUserRequest $request, User $user): RedirectResponse
    {
        /** @var array{name: string, email: string, password?: string|null, role?: string} $validated */
        $validated = $request->validated();

        DB::transaction(function () use ($validated, $user): void {
            $lockedUser = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            $lockedUser->name = $validated['name'];
            $lockedUser->email = $validated['email'];

            if (isset($validated['role'])) {
                $lockedUser->role = UserRole::from($validated['role']);
            }

            if (isset($validated['password']) && $validated['password'] !== '') {
                $lockedUser->password = $validated['password'];
            }

            $lockedUser->save();
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Data pengguna berhasil diperbarui.',
        ]);

        return to_route('admin.users.index');
    }

    /**
     * Toggle the active status of the specified user account.
     */
    public function toggleActive(User $user): RedirectResponse
    {
        Gate::authorize('toggleActive', $user);

        $isActive = DB::transaction(function () use ($user): bool {
            $lockedUser = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            if ($lockedUser->is_active && $lockedUser->isSuperAdmin()) {
                $activeSuperAdmins = User::query()
                    ->where('role', UserRole::SuperAdmin->value)
                    ->where('is_active', true)
                    ->lockForUpdate()
                    ->count();

                if ($activeSuperAdmins <= 1) {
                    abort(403, 'Tidak dapat menonaktifkan Super Admin aktif terakhir.');
                }
            }

            $lockedUser->is_active = ! $lockedUser->is_active;
            $lockedUser->save();

            return $lockedUser->is_active;
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $isActive
                ? 'Akun pengguna berhasil diaktifkan.'
                : 'Akun pengguna berhasil dinonaktifkan.',
        ]);

        return to_route('admin.users.index');
    }
}
