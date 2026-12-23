<?php

use App\Actions\Cash\VoidCashTransactionAction;
use App\Enums\CashFlowType;
use App\Enums\CashTransactionStatus;
use App\Enums\PaymentMethod;
use App\Enums\Permission;
use App\Enums\UserRole;
use App\Models\CashCategory;
use App\Models\CashTransaction;
use App\Models\RolePermission;
use App\Models\Sale;
use App\Models\User;
use App\Services\PermissionService;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;

test('admin and super admin can view cash ledger and record manual inflow and outflow transactions', function () {
    $admin = User::factory()->admin()->create();
    $superAdmin = User::factory()->superAdmin()->create();

    $incomeCategory = CashCategory::factory()->create([
        'name' => 'Pemasukan Lain',
        'type' => CashFlowType::In,
        'affects_profit' => true,
        'is_system' => false,
    ]);

    $expenseCategory = CashCategory::factory()->create([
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

    // Manual inflow (Tunai) by Admin
    $this->actingAs($admin)
        ->post(route('cash-transactions.store'), [
            'type' => CashFlowType::In->value,
            'cash_category_id' => $incomeCategory->id,
            'payment_method' => PaymentMethod::Cash->value,
            'amount' => 75000,
            'description' => 'Jual kardus bekas',
        ])
        ->assertRedirect(route('cash-transactions.index'));

    // Operational outflow (Transfer Bank) by Admin
    $this->actingAs($admin)
        ->post(route('cash-transactions.store'), [
            'type' => CashFlowType::Out->value,
            'cash_category_id' => $expenseCategory->id,
            'payment_method' => PaymentMethod::BankTransfer->value,
            'amount' => 250000,
            'description' => 'Bayar listrik toko Desember',
        ])
        ->assertRedirect(route('cash-transactions.index'));

    // System Kulakan Stok outflow (allowed manually) by Super Admin
    $this->actingAs($superAdmin)
        ->post(route('cash-transactions.store'), [
            'type' => CashFlowType::Out->value,
            'cash_category_id' => $restockCategory->id,
            'payment_method' => PaymentMethod::BankTransfer->value,
            'amount' => 1500000,
            'description' => 'Kulakan gula pasir 2 karung',
        ])
        ->assertRedirect(route('cash-transactions.index'));

    expect(CashTransaction::query()->count())->toBe(3);

    $this->actingAs($admin)
        ->get(route('cash-transactions.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('cash-transactions/index')
            ->has('transactions', 3)
            ->where('summary.total_in', 75000)
            ->where('summary.total_out', 1750000)
            ->where('summary.net_cash', -1675000)
            ->where('summary.voided_count', 0));
});

test('validation rejects invalid payment method, non-positive amount, category mismatch, and system sales category', function () {
    $admin = User::factory()->admin()->create();

    $incomeCategory = CashCategory::factory()->create([
        'name' => 'Pemasukan Lain',
        'type' => CashFlowType::In,
        'affects_profit' => true,
        'is_system' => false,
    ]);

    $systemSalesCategory = CashCategory::factory()->create([
        'name' => 'Penjualan',
        'type' => CashFlowType::In,
        'affects_profit' => false,
        'is_system' => true,
    ]);

    $this->actingAs($admin)
        ->from(route('cash-transactions.index'))
        ->post(route('cash-transactions.store'), [
            'type' => CashFlowType::In->value,
            'cash_category_id' => $incomeCategory->id,
            'payment_method' => 'qris',
            'amount' => 0,
            'description' => 'Test tidak valid',
        ])
        ->assertRedirect(route('cash-transactions.index'))
        ->assertSessionHasErrors([
            'payment_method' => 'Metode pembayaran hanya mendukung Tunai atau Transfer Bank.',
            'amount' => 'Nominal transaksi kas minimal Rp 1.',
        ]);

    $this->actingAs($admin)
        ->from(route('cash-transactions.index'))
        ->post(route('cash-transactions.store'), [
            'type' => CashFlowType::Out->value,
            'cash_category_id' => $incomeCategory->id,
            'payment_method' => PaymentMethod::Cash->value,
            'amount' => 50000,
            'description' => 'Salah jenis kategori',
        ])
        ->assertRedirect(route('cash-transactions.index'))
        ->assertSessionHasErrors([
            'cash_category_id' => 'Kategori kas tidak sesuai dengan jenis arus kas yang dipilih.',
        ]);

    $this->actingAs($admin)
        ->from(route('cash-transactions.index'))
        ->post(route('cash-transactions.store'), [
            'type' => CashFlowType::In->value,
            'cash_category_id' => $systemSalesCategory->id,
            'payment_method' => PaymentMethod::Cash->value,
            'amount' => 100000,
            'description' => 'Input manual penjualan',
        ])
        ->assertRedirect(route('cash-transactions.index'))
        ->assertSessionHasErrors([
            'cash_category_id' => 'Kategori Penjualan dicatat otomatis melalui menu Penjualan.',
        ]);

    expect(CashTransaction::query()->count())->toBe(0);
});

test('voiding a manual cash transaction preserves audit record and rejects double void', function () {
    $admin = User::factory()->admin()->create();
    $category = CashCategory::factory()->create([
        'name' => 'Operasional Lain',
        'type' => CashFlowType::Out,
        'affects_profit' => true,
        'is_system' => false,
    ]);

    $transaction = CashTransaction::factory()->outflow()->create([
        'cash_category_id' => $category->id,
        'amount' => 120000,
        'created_by' => $admin->id,
    ]);

    $this->actingAs($admin)
        ->post(route('cash-transactions.void', $transaction), [
            'void_reason' => 'Salah nominal saat pencatatan',
        ])
        ->assertRedirect(route('cash-transactions.index'));

    $fresh = $transaction->fresh();
    expect($fresh->status)->toBe(CashTransactionStatus::Voided)
        ->and($fresh->voided_by)->toBe($admin->id)
        ->and($fresh->voided_at)->not->toBeNull()
        ->and($fresh->void_reason)->toBe('Salah nominal saat pencatatan')
        ->and(CashTransaction::query()->count())->toBe(1);

    // Double void attempt rejected
    $this->actingAs($admin)
        ->from(route('cash-transactions.index'))
        ->post(route('cash-transactions.void', $transaction), [
            'void_reason' => 'Void ulang',
        ])
        ->assertRedirect(route('cash-transactions.index'))
        ->assertSessionHasErrors([
            'void_reason' => 'Transaksi kas ini sudah pernah dibatalkan (void).',
        ]);
});

test('cash transaction linked to a sale cannot be voided directly from the cash menu or action', function () {
    $admin = User::factory()->admin()->create();
    $sale = Sale::factory()->create(['created_by' => $admin->id]);
    $salesCategory = CashCategory::factory()->create([
        'name' => 'Penjualan',
        'type' => CashFlowType::In,
        'affects_profit' => false,
        'is_system' => true,
    ]);

    $linkedCash = CashTransaction::factory()->create([
        'cash_category_id' => $salesCategory->id,
        'type' => CashFlowType::In,
        'payment_method' => PaymentMethod::Cash,
        'amount' => $sale->total,
        'reference_type' => $sale->getMorphClass(),
        'reference_id' => $sale->id,
        'created_by' => $admin->id,
    ]);

    // Blocked by Policy over HTTP (403)
    $this->actingAs($admin)
        ->post(route('cash-transactions.void', $linkedCash), [
            'void_reason' => 'Mencoba void dari menu kas',
        ])
        ->assertForbidden();

    expect($linkedCash->fresh()->status)->toBe(CashTransactionStatus::Posted);

    // Hard guard inside Action when invoked directly
    expect(fn () => app(VoidCashTransactionAction::class)->execute($linkedCash, 'Bypass attempt', $admin))
        ->toThrow(ValidationException::class);

    expect($linkedCash->fresh()->status)->toBe(CashTransactionStatus::Posted);
});

test('posted cash transactions cannot be edited or deleted and revoked permission returns 403', function () {
    $admin = User::factory()->admin()->create();
    $superAdmin = User::factory()->superAdmin()->create();
    $transaction = CashTransaction::factory()->create(['created_by' => $superAdmin->id]);

    // No edit/update/delete routes exposed (returns 404 since no single-record GET/PUT/PATCH/DELETE route exists)
    $this->actingAs($superAdmin)->put("/cash-transactions/{$transaction->id}", [])->assertNotFound();
    $this->actingAs($superAdmin)->patch("/cash-transactions/{$transaction->id}", [])->assertNotFound();
    $this->actingAs($superAdmin)->delete("/cash-transactions/{$transaction->id}")->assertNotFound();

    RolePermission::query()->updateOrCreate(
        ['role' => UserRole::Admin, 'permission' => Permission::ManageCashFlows],
        ['allowed' => false, 'updated_by' => $superAdmin->id],
    );
    app(PermissionService::class)->clearCache(UserRole::Admin);

    $this->actingAs($admin)->get(route('cash-transactions.index'))->assertForbidden();
    $this->actingAs($admin)->post(route('cash-transactions.store'), [])->assertForbidden();
    $this->actingAs($admin)->post(route('cash-transactions.void', $transaction), ['void_reason' => 'Ditolak'])->assertForbidden();
});
