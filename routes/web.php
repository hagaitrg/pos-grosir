<?php

use App\Http\Controllers\Admin\RolePermissionController;
use App\Http\Controllers\Admin\UserManagementController;
use App\Http\Controllers\CashTransactionController;
use App\Http\Controllers\DailyReconciliationController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Master\CashCategoryController;
use App\Http\Controllers\Master\CategoryController;
use App\Http\Controllers\Master\SupplierController;
use App\Http\Controllers\Master\UnitController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ProductPriceHistoryController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SaleController;
use App\Http\Controllers\StockMovementController;
use App\Http\Controllers\VoidCashTransactionController;
use App\Http\Controllers\VoidSaleController;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', function (Request $request): RedirectResponse {
    return $request->user() !== null
        ? to_route('dashboard')
        : to_route('login');
})->name('home');

Route::middleware(['auth', 'verified', 'active'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::get('reports', [ReportController::class, 'index'])->name('reports.index');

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

    Route::resource('products', ProductController::class)->except(['show']);
    Route::get('products/{product}/price-histories', [ProductPriceHistoryController::class, 'index'])->name('products.price-histories.index');

    Route::get('stock-movements', [StockMovementController::class, 'index'])->name('stock-movements.index');
    Route::post('stock-movements', [StockMovementController::class, 'store'])->name('stock-movements.store');

    Route::resource('sales', SaleController::class)->only(['index', 'create', 'store', 'show']);
    Route::post('sales/{sale}/void', VoidSaleController::class)->name('sales.void');

    Route::get('cash-transactions', [CashTransactionController::class, 'index'])->name('cash-transactions.index');
    Route::post('cash-transactions', [CashTransactionController::class, 'store'])->name('cash-transactions.store');
    Route::post('cash-transactions/{cashTransaction}/void', VoidCashTransactionController::class)->name('cash-transactions.void');

    Route::get('reconciliations', [DailyReconciliationController::class, 'index'])->name('reconciliations.index');
    Route::post('reconciliations', [DailyReconciliationController::class, 'store'])->name('reconciliations.store');
});

require __DIR__.'/settings.php';
