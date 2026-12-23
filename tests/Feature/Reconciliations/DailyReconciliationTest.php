<?php

use App\Actions\Cash\RecordCashTransactionAction;
use App\Actions\Cash\VoidCashTransactionAction;
use App\Actions\Sales\CreateSaleAction;
use App\Actions\Sales\VoidSaleAction;
use App\Actions\Stock\RecordStockMovementAction;
use App\Enums\CashFlowType;
use App\Enums\PaymentMethod;
use App\Enums\Permission;
use App\Enums\ReconciliationStatus;
use App\Enums\StockMovementType;
use App\Enums\UserRole;
use App\Models\CashCategory;
use App\Models\CashTransaction;
use App\Models\DailyReconciliation;
use App\Models\Product;
use App\Models\ProductUnit;
use App\Models\RolePermission;
use App\Models\Unit;
use App\Models\User;
use App\Services\PermissionService;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;

afterEach(function () {
    CarbonImmutable::setTestNow();
});

test('closing a day computes balanced, over, and short statuses while isolating bank transfers from physical cash drawer', function () {
    $admin = User::factory()->admin()->create();
    $incomeCategory = CashCategory::factory()->create(['type' => CashFlowType::In, 'is_system' => false]);
    $expenseCategory = CashCategory::factory()->create(['type' => CashFlowType::Out, 'is_system' => false]);

    $dayBalanced = '2026-12-20';
    $dayOver = '2026-12-21';
    $dayShort = '2026-12-22';

    // Balanced day: opening 200_000 + cash in 300_000 - cash out 50_000 = expected 450_000
    // Bank transfer in 1_000_000 and out 400_000 must NOT affect cash drawer expected!
    CashTransaction::factory()->create([
        'cash_category_id' => $incomeCategory->id,
        'type' => CashFlowType::In,
        'payment_method' => PaymentMethod::Cash,
        'amount' => 300000,
        'transacted_at' => CarbonImmutable::create(2026, 12, 20, 10, 0, 0, 'Asia/Jakarta'),
        'created_by' => $admin->id,
    ]);
    CashTransaction::factory()->outflow()->create([
        'cash_category_id' => $expenseCategory->id,
        'payment_method' => PaymentMethod::Cash,
        'amount' => 50000,
        'transacted_at' => CarbonImmutable::create(2026, 12, 20, 12, 0, 0, 'Asia/Jakarta'),
        'created_by' => $admin->id,
    ]);
    CashTransaction::factory()->create([
        'cash_category_id' => $incomeCategory->id,
        'type' => CashFlowType::In,
        'payment_method' => PaymentMethod::BankTransfer,
        'amount' => 1000000,
        'transacted_at' => CarbonImmutable::create(2026, 12, 20, 14, 0, 0, 'Asia/Jakarta'),
        'created_by' => $admin->id,
    ]);
    CashTransaction::factory()->outflow()->create([
        'cash_category_id' => $expenseCategory->id,
        'payment_method' => PaymentMethod::BankTransfer,
        'amount' => 400000,
        'transacted_at' => CarbonImmutable::create(2026, 12, 20, 15, 0, 0, 'Asia/Jakarta'),
        'created_by' => $admin->id,
    ]);

    // Voided cash transaction must be ignored
    CashTransaction::factory()->voided()->create([
        'cash_category_id' => $incomeCategory->id,
        'type' => CashFlowType::In,
        'payment_method' => PaymentMethod::Cash,
        'amount' => 999000,
        'transacted_at' => CarbonImmutable::create(2026, 12, 20, 16, 0, 0, 'Asia/Jakarta'),
        'created_by' => $admin->id,
    ]);

    $this->actingAs($admin)
        ->post(route('reconciliations.store'), [
            'business_date' => $dayBalanced,
            'opening_cash' => 200000,
            'actual_closing_cash' => 450000,
            'notes' => 'Pas tanpa selisih',
        ])
        ->assertRedirect(route('reconciliations.index', ['date' => $dayBalanced]));

    $balanced = DailyReconciliation::query()->where('business_date', $dayBalanced)->firstOrFail();
    expect($balanced->expected_cash_in)->toBe(300000)
        ->and($balanced->expected_cash_out)->toBe(50000)
        ->and($balanced->expected_closing_cash)->toBe(450000)
        ->and($balanced->actual_closing_cash)->toBe(450000)
        ->and($balanced->cash_difference)->toBe(0)
        ->and($balanced->bank_in)->toBe(1000000)
        ->and($balanced->bank_out)->toBe(400000)
        ->and($balanced->status)->toBe(ReconciliationStatus::Balanced);

    // Over day: opening 100_000, no cash tx, actual 115_000 -> +15_000 (over)
    $this->actingAs($admin)
        ->post(route('reconciliations.store'), [
            'business_date' => $dayOver,
            'opening_cash' => 100000,
            'actual_closing_cash' => 115000,
        ])
        ->assertRedirect();

    $over = DailyReconciliation::query()->where('business_date', $dayOver)->firstOrFail();
    expect($over->cash_difference)->toBe(15000)
        ->and($over->status)->toBe(ReconciliationStatus::Over);

    // Short day: opening 100_000, no cash tx, actual 92_000 -> -8_000 (short)
    $this->actingAs($admin)
        ->post(route('reconciliations.store'), [
            'business_date' => $dayShort,
            'opening_cash' => 100000,
            'actual_closing_cash' => 92000,
        ])
        ->assertRedirect();

    $short = DailyReconciliation::query()->where('business_date', $dayShort)->firstOrFail();
    expect($short->cash_difference)->toBe(-8000)
        ->and($short->status)->toBe(ReconciliationStatus::Short);

    // Verify page renders cleanly
    $this->actingAs($admin)
        ->get(route('reconciliations.index', ['date' => $dayBalanced]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reconciliations/index')
            ->where('preview.is_closed', true)
            ->where('preview.reconciliation.status', ReconciliationStatus::Balanced->value)
            ->has('history', 3));
});

test('duplicate closing on the same business date is rejected', function () {
    $admin = User::factory()->admin()->create();
    DailyReconciliation::factory()->create([
        'business_date' => '2026-12-23',
        'closed_by' => $admin->id,
    ]);

    $this->actingAs($admin)
        ->from(route('reconciliations.index', ['date' => '2026-12-23']))
        ->post(route('reconciliations.store'), [
            'business_date' => '2026-12-23',
            'opening_cash' => 100000,
            'actual_closing_cash' => 100000,
        ])
        ->assertRedirect(route('reconciliations.index', ['date' => '2026-12-23']))
        ->assertSessionHasErrors([
            'business_date' => 'Tanggal 2026-12-23 sudah pernah ditutup buku. Tutup buku ganda tidak diperbolehkan.',
        ]);

    expect(DailyReconciliation::query()->where('business_date', '2026-12-23')->count())->toBe(1);
});

test('closed business date blocks mutations and voids for Admin while allowing Super Admin corrections', function () {
    $now = CarbonImmutable::create(2026, 12, 23, 14, 0, 0, 'Asia/Jakarta');
    CarbonImmutable::setTestNow($now);

    $admin = User::factory()->admin()->create();
    $superAdmin = User::factory()->superAdmin()->create();

    $unit = Unit::factory()->create(['name' => 'Pcs', 'code' => 'PCS_LOCK', 'default_conversion_factor' => 1]);
    $product = Product::factory()->create([
        'base_unit_id' => $unit->id,
        'base_cost_price' => 2000,
        'stock' => 20,
        'created_by' => $admin->id,
        'updated_by' => $admin->id,
    ]);
    $productUnit = ProductUnit::factory()->create([
        'product_id' => $product->id,
        'unit_id' => $unit->id,
        'conversion_factor' => 1,
        'selling_price' => 3000,
        'is_base' => true,
        'is_default_sale' => true,
        'is_active' => true,
    ]);
    $expenseCategory = CashCategory::factory()->create(['name' => 'Operasional', 'type' => CashFlowType::Out, 'is_system' => false]);

    // Record a sale and manual cash transaction BEFORE closing today
    $sale = app(CreateSaleAction::class)->execute([
        'payment_method' => PaymentMethod::Cash->value,
        'items' => [
            [
                'product_id' => $product->id,
                'product_unit_id' => $productUnit->id,
                'quantity' => 2,
            ],
        ],
    ], $admin);

    $manualCash = app(RecordCashTransactionAction::class)->execute([
        'type' => CashFlowType::Out->value,
        'cash_category_id' => $expenseCategory->id,
        'payment_method' => PaymentMethod::Cash->value,
        'amount' => 10000,
        'description' => 'Beli plastik',
    ], $admin);

    // Close 2026-12-23
    DailyReconciliation::factory()->create([
        'business_date' => '2026-12-23',
        'closed_by' => $admin->id,
    ]);

    // Admin is blocked from creating/voiding sales, cash, or stock on closed date
    expect(fn () => app(CreateSaleAction::class)->execute([
        'payment_method' => PaymentMethod::Cash->value,
        'items' => [['product_id' => $product->id, 'product_unit_id' => $productUnit->id, 'quantity' => 1]],
    ], $admin))->toThrow(ValidationException::class);

    expect(fn () => app(VoidSaleAction::class)->execute($sale, 'Alasan admin', $admin))
        ->toThrow(ValidationException::class);

    expect(fn () => app(RecordCashTransactionAction::class)->execute([
        'type' => CashFlowType::Out->value,
        'cash_category_id' => $expenseCategory->id,
        'payment_method' => PaymentMethod::Cash->value,
        'amount' => 5000,
        'description' => 'Pengeluaran terlambat',
    ], $admin))->toThrow(ValidationException::class);

    expect(fn () => app(VoidCashTransactionAction::class)->execute($manualCash, 'Salah nominal', $admin))
        ->toThrow(ValidationException::class);

    expect(fn () => app(RecordStockMovementAction::class)->execute(
        product: $product,
        type: StockMovementType::In,
        inputQuantity: 5,
        productUnit: null,
        actor: $admin,
        occurredAt: $now,
    ))->toThrow(ValidationException::class);

    // Super Admin IS allowed to void transactions on the closed date for audit corrections
    $voidedSale = app(VoidSaleAction::class)->execute($sale, 'Koreksi Super Admin', $superAdmin);
    expect($voidedSale->status->value)->toBe('voided');

    $voidedCash = app(VoidCashTransactionAction::class)->execute($manualCash, 'Koreksi Super Admin', $superAdmin);
    expect($voidedCash->status->value)->toBe('voided');
});

test('revoking ManageReconciliation returns 403', function () {
    $admin = User::factory()->admin()->create();
    $superAdmin = User::factory()->superAdmin()->create();

    RolePermission::query()->updateOrCreate(
        ['role' => UserRole::Admin, 'permission' => Permission::ManageReconciliation],
        ['allowed' => false, 'updated_by' => $superAdmin->id],
    );
    app(PermissionService::class)->clearCache(UserRole::Admin);

    $this->actingAs($admin)->get(route('reconciliations.index'))->assertForbidden();
    $this->actingAs($admin)->post(route('reconciliations.store'), [
        'business_date' => '2026-12-23',
        'opening_cash' => 0,
        'actual_closing_cash' => 0,
    ])->assertForbidden();
});
