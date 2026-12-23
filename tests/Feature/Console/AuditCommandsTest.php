<?php

use App\Actions\Stock\RecordStockMovementAction;
use App\Enums\CashFlowType;
use App\Enums\PaymentMethod;
use App\Enums\StockMovementType;
use App\Models\CashCategory;
use App\Models\CashTransaction;
use App\Models\Product;
use App\Models\User;
use Carbon\CarbonImmutable;

test('pos:check-balance succeeds when stock ledger is synced and rejects invalid date format', function () {
    $admin = User::factory()->admin()->create();
    $product = Product::factory()->create([
        'stock' => 0,
        'created_by' => $admin->id,
        'updated_by' => $admin->id,
    ]);

    $date = '2026-12-23';
    $occurredAt = CarbonImmutable::create(2026, 12, 23, 9, 0, 0, 'Asia/Jakarta');

    app(RecordStockMovementAction::class)->execute(
        product: $product,
        type: StockMovementType::In,
        inputQuantity: 15,
        productUnit: null,
        actor: $admin,
        occurredAt: $occurredAt,
    );

    $incomeCategory = CashCategory::factory()->create(['type' => CashFlowType::In, 'is_system' => false]);
    CashTransaction::factory()->create([
        'cash_category_id' => $incomeCategory->id,
        'type' => CashFlowType::In,
        'payment_method' => PaymentMethod::Cash,
        'amount' => 125000,
        'transacted_at' => $occurredAt,
        'created_by' => $admin->id,
    ]);

    $this->artisan("pos:check-balance --date={$date}")
        ->expectsOutputToContain("Ringkasan Balance Akhir Hari — {$date} (WIB)")
        ->expectsOutputToContain('Rp 125.000')
        ->expectsOutputToContain('Semua ledger stok sinkron.')
        ->assertSuccessful();

    $this->artisan('pos:check-balance --date=23-12-2026')
        ->expectsOutputToContain('tidak valid')
        ->assertFailed();
});

test('pos:verify-stock-ledger passes when synced and fails when product stock drifts from ledger', function () {
    $admin = User::factory()->admin()->create();
    $product = Product::factory()->create([
        'sku' => 'BRG-AUDIT-01',
        'name' => 'Gula Pasir 1kg',
        'stock' => 0,
        'created_by' => $admin->id,
        'updated_by' => $admin->id,
    ]);

    app(RecordStockMovementAction::class)->execute(
        product: $product,
        type: StockMovementType::In,
        inputQuantity: 25,
        productUnit: null,
        actor: $admin,
    );

    $this->artisan('pos:verify-stock-ledger')
        ->expectsOutputToContain('sinkron dengan ledger mutasi stok')
        ->assertSuccessful();

    // Simulate out-of-band DB corruption where products.stock drifts from SUM(stock_movements)
    $product->forceFill(['stock' => 19])->save();

    $this->artisan('pos:verify-stock-ledger')
        ->expectsOutputToContain('tidak sinkron dengan ledger mutasi stok')
        ->expectsOutputToContain('BRG-AUDIT-01')
        ->assertFailed();

    $this->artisan('pos:check-balance --date='.CarbonImmutable::now('Asia/Jakarta')->format('Y-m-d'))
        ->expectsOutputToContain('selisih antara stok produk dan ledger mutasi')
        ->assertFailed();
});
