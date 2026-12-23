<?php

use App\Http\Controllers\Admin\RolePermissionController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified', 'active'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');

    Route::get('admin/permissions', [RolePermissionController::class, 'index'])->name('admin.permissions.index');
    Route::put('admin/permissions', [RolePermissionController::class, 'update'])->name('admin.permissions.update');
});

require __DIR__.'/settings.php';
