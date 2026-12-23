<?php

use App\Enums\CashFlowType;
use App\Enums\CashTransactionStatus;
use App\Enums\PaymentMethod;
use App\Enums\Permission;
use App\Enums\TransactionStatus;
use App\Enums\UserRole;
use App\Models\CashCategory;
use App\Models\CashTransaction;
use App\Models\RolePermission;
use App\Models\Sale;
use App\Models\User;
use App\Services\PermissionService;
use Carbon\CarbonImmutable;
use Inertia\Testing\AssertableInertia as Assert;

afterEach(function () {
    CarbonImmutable::setTestNow();
});

test('dashboard computes today sales, income without double count, expenses, and net profit excluding voided and restock from profit', function () {
    $now = CarbonImmutable::create(2026, 12, 23, 14, 0, 0, 'Asia/Jakarta');
    CarbonImmutable::setTestNow($now);

    $admin = User::factory()->admin()->create();

    $salesCategory = CashCategory::factory()->create([
        'name' => 'Penjualan',
        'type' => CashFlowType::In,
        'affects_profit' => false,
        'is_system' => true,
    ]);
    $otherIncomeCategory = CashCategory::factory()->create([
        'name' => 'Pemasukan Lain',
        'type' => CashFlowType::In,
        'affects_profit' => true,
        'is_system' => false,
    ]);
    $opsExpenseCategory = CashCategory::factory()->create([
        'name' => 'Listrik & Air',
        'type' => CashFlowType::Out,
        'affects_profit' => true,
        'is_system' => false,
    ]);
    $restockCategory = CashCategory::factory()->create([
        'name' => 'Kulakan Stok',
        'type' => CashFlowType::Out,
        'affects_profit' => false,
        'is_system' => true,
    ]);

    // 1. Completed sale: total 200_000, cost 140_000, gross profit 60_000 (cash)
    $sale = Sale::factory()->create([
        'sold_at' => $now->subHours(2),
        'payment_method' => PaymentMethod::Cash,
        'status' => TransactionStatus::Completed,
        'subtotal' => 200000,
        'discount' => 0,
        'total' => 200000,
        'total_cost' => 140000,
        'gross_profit' => 60000,
        'created_by' => $admin->id,
    ]);

    // Auto-created cash inflow linked to the sale (must NOT double count income!)
    CashTransaction::factory()->create([
        'cash_category_id' => $salesCategory->id,
        'type' => CashFlowType::In,
        'payment_method' => PaymentMethod::Cash,
        'amount' => 200000,
        'status' => CashTransactionStatus::Posted,
        'reference_type' => $sale->getMorphClass(),
        'reference_id' => $sale->id,
        'transacted_at' => $now->subHours(2),
        'created_by' => $admin->id,
    ]);

    // 2. Other profit-affecting income: 30_000 (bank transfer)
    CashTransaction::factory()->create([
        'cash_category_id' => $otherIncomeCategory->id,
        'type' => CashFlowType::In,
        'payment_method' => PaymentMethod::BankTransfer,
        'amount' => 30000,
        'status' => CashTransactionStatus::Posted,
        'transacted_at' => $now->subHour(),
        'created_by' => $admin->id,
    ]);

    // 3. Operational expense (reduces profit): 25_000 (cash)
    CashTransaction::factory()->outflow()->create([
        'cash_category_id' => $opsExpenseCategory->id,
        'payment_method' => PaymentMethod::Cash,
        'amount' => 25000,
        'status' => CashTransactionStatus::Posted,
        'transacted_at' => $now->subHour(),
        'created_by' => $admin->id,
    ]);

    // 4. Restock expense (counts in total pengeluaran, does NOT reduce net profit): 500_000 (bank transfer)
    CashTransaction::factory()->outflow()->create([
        'cash_category_id' => $restockCategory->id,
        'payment_method' => PaymentMethod::BankTransfer,
        'amount' => 500000,
        'status' => CashTransactionStatus::Posted,
        'transacted_at' => $now->subMinutes(30),
        'created_by' => $admin->id,
    ]);

    // 5. Voided sale & voided expense (must be ignored!)
    Sale::factory()->voided()->create([
        'sold_at' => $now->subMinutes(15),
        'total' => 999000,
        'total_cost' => 500000,
        'gross_profit' => 499000,
        'created_by' => $admin->id,
    ]);
    CashTransaction::factory()->outflow()->voided()->create([
        'cash_category_id' => $opsExpenseCategory->id,
        'amount' => 888000,
        'transacted_at' => $now->subMinutes(10),
        'created_by' => $admin->id,
    ]);

    // Expected:
    // sales_total = 200_000 (NOT including voided 999_000)
    // cash_in_total = 230_000 (200_000 sale cash + 30_000 other income — NO double count!)
    // cash_out_total = 525_000 (25_000 ops + 500_000 restock — NOT including voided 888_000)
    // net_profit = 60_000 (gross profit) + 30_000 (other income) - 25_000 (ops expense) = 65_000
    $this->actingAs($admin)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('canViewReports', true)
            ->where('todaySummary.sales_count', 1)
            ->where('todaySummary.sales_total', 200000)
            ->where('todaySummary.sales_gross_profit', 60000)
            ->where('todaySummary.cash_in_total', 230000)
            ->where('todaySummary.other_profit_income', 30000)
            ->where('todaySummary.cash_out_total', 525000)
            ->where('todaySummary.operational_expense_total', 25000)
            ->where('todaySummary.non_profit_expense_total', 500000)
            ->where('todaySummary.net_profit', 65000)
            ->where('todaySummary.net_cash_flow', -295000)
            ->has('expensePeriods', 4));
});

test('WIB day, week, month, and year boundaries bucket expenses accurately', function () {
    // Wednesday, 23 Dec 2026 10:00 WIB
    $now = CarbonImmutable::create(2026, 12, 23, 10, 0, 0, 'Asia/Jakarta');
    CarbonImmutable::setTestNow($now);

    $admin = User::factory()->admin()->create();
    $category = CashCategory::factory()->create([
        'name' => 'Operasional',
        'type' => CashFlowType::Out,
        'affects_profit' => true,
        'is_system' => false,
    ]);

    // Today 00:05 WIB -> in today, week, month, year (+10_000)
    CashTransaction::factory()->outflow()->create([
        'cash_category_id' => $category->id,
        'amount' => 10000,
        'transacted_at' => CarbonImmutable::create(2026, 12, 23, 0, 5, 0, 'Asia/Jakarta'),
        'created_by' => $admin->id,
    ]);

    // Yesterday 23:55 WIB (Tuesday, same week!) -> NOT in today, IN week/month/year (+20_000)
    CashTransaction::factory()->outflow()->create([
        'cash_category_id' => $category->id,
        'amount' => 20000,
        'transacted_at' => CarbonImmutable::create(2026, 12, 22, 23, 55, 0, 'Asia/Jakarta'),
        'created_by' => $admin->id,
    ]);

    // Earlier this month (previous week) -> IN month/year (+30_000)
    CashTransaction::factory()->outflow()->create([
        'cash_category_id' => $category->id,
        'amount' => 30000,
        'transacted_at' => CarbonImmutable::create(2026, 12, 5, 12, 0, 0, 'Asia/Jakarta'),
        'created_by' => $admin->id,
    ]);

    // Earlier this year (previous month) -> IN year only (+40_000)
    CashTransaction::factory()->outflow()->create([
        'cash_category_id' => $category->id,
        'amount' => 40000,
        'transacted_at' => CarbonImmutable::create(2026, 6, 15, 12, 0, 0, 'Asia/Jakarta'),
        'created_by' => $admin->id,
    ]);

    // Previous year -> NOT in any bucket (+500_000)
    CashTransaction::factory()->outflow()->create([
        'cash_category_id' => $category->id,
        'amount' => 500000,
        'transacted_at' => CarbonImmutable::create(2025, 12, 31, 23, 59, 0, 'Asia/Jakarta'),
        'created_by' => $admin->id,
    ]);

    $this->actingAs($admin)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('expensePeriods.0.total', 10000)   // Hari Ini
            ->where('expensePeriods.1.total', 30000)   // Minggu Ini (10k + 20k)
            ->where('expensePeriods.2.total', 60000)   // Bulan Ini (10k + 20k + 30k)
            ->where('expensePeriods.3.total', 100000)  // Tahun Ini (10k + 20k + 30k + 40k)
        );
});

test('reports page supports daily, weekly, monthly, yearly, and custom filters', function () {
    $now = CarbonImmutable::create(2026, 12, 23, 10, 0, 0, 'Asia/Jakarta');
    CarbonImmutable::setTestNow($now);

    $admin = User::factory()->admin()->create();
    $category = CashCategory::factory()->create([
        'name' => 'Gaji Karyawan',
        'type' => CashFlowType::Out,
        'affects_profit' => true,
        'is_system' => false,
    ]);

    CashTransaction::factory()->outflow()->create([
        'cash_category_id' => $category->id,
        'amount' => 150000,
        'transacted_at' => CarbonImmutable::create(2026, 12, 10, 9, 0, 0, 'Asia/Jakarta'),
        'created_by' => $admin->id,
    ]);

    foreach (['daily', 'weekly', 'monthly', 'yearly'] as $period) {
        $this->actingAs($admin)
            ->get(route('reports.index', ['period' => $period, 'date' => '2026-12-23']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('reports/index')
                ->where('filters.period', $period));
    }

    $this->actingAs($admin)
        ->get(route('reports.index', [
            'period' => 'custom',
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-15',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reports/index')
            ->where('filters.period', 'custom')
            ->where('summary.cash_out_total', 150000)
            ->has('expenseBreakdown', 1));
});

test('revoking ViewReports blocks /reports with 403 while /dashboard still loads without report metrics', function () {
    $admin = User::factory()->admin()->create();
    $superAdmin = User::factory()->superAdmin()->create();

    RolePermission::query()->updateOrCreate(
        ['role' => UserRole::Admin, 'permission' => Permission::ViewReports],
        ['allowed' => false, 'updated_by' => $superAdmin->id],
    );
    app(PermissionService::class)->clearCache(UserRole::Admin);

    $this->actingAs($admin)
        ->get(route('reports.index'))
        ->assertForbidden();

    $this->actingAs($admin)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('canViewReports', false)
            ->where('todaySummary', null));
});
