<?php

use App\Http\Controllers\Admin\RolePermissionController;
use App\Http\Controllers\Admin\UserManagementController;
use App\Http\Controllers\Master\CashCategoryController;
use App\Http\Controllers\Master\CategoryController;
use App\Http\Controllers\Master\SupplierController;
use App\Http\Controllers\Master\UnitController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified', 'active'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');

    Route::get('admin/permissions', [RolePermissionController::class, 'index'])->name('admin.permissions.index');
    Route::put('admin/permissions', [RolePermissionController::class, 'update'])->name('admin.permissions.update');

    Route::get('admin/users', [UserManagementController::class, 'index'])->name('admin.users.index');
    Route::post('admin/users', [UserManagementController::class, 'store'])->name('admin.users.store');
    Route::put('admin/users/{user}', [UserManagementController::class, 'update'])->name('admin.users.update');
    Route::patch('admin/users/{user}/toggle-active', [UserManagementController::class, 'toggleActive'])->name('admin.users.toggle-active');

    Route::prefix('master')->name('master.')->group(function () {
        Route::resource('categories', CategoryController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::resource('units', UnitController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::resource('cash-categories', CashCategoryController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::resource('suppliers', SupplierController::class)->only(['index', 'store', 'update', 'destroy']);
    });
});

require __DIR__.'/settings.php';
