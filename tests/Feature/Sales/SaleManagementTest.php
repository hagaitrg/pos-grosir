<?php

use App\Enums\CashFlowType;
use App\Enums\CashTransactionStatus;
use App\Enums\PaymentMethod;
use App\Enums\Permission;
use App\Enums\StockMovementType;
use App\Enums\TransactionStatus;
use App\Enums\UserRole;
use App\Models\CashTransaction;
use App\Models\Product;
use App\Models\ProductUnit;
use App\Models\RolePermission;
use App\Models\Sale;
use App\Models\StockMovement;
use App\Models\Unit;
use App\Models\User;
use App\Services\PermissionService;
use Inertia\Testing\AssertableInertia as Assert;

function createWholesaleProductWithUnits(User $actor, int $initialStock = 20, int $baseCost = 2000): array
{
    $pcs = Unit::factory()->create(['name' => 'Pcs', 'code' => 'PCS_'.uniqid(), 'default_conversion_factor' => 1]);
    $halfDozen = Unit::factory()->create(['name' => '1/2 Lusin', 'code' => 'HALF_DOZEN_'.uniqid(), 'default_conversion_factor' => 6]);
    $dozen = Unit::factory()->create(['name' => 'Lusin', 'code' => 'DOZEN_'.uniqid(), 'default_conversion_factor' => 12]);

    $product = Product::factory()->create([
        'base_unit_id' => $pcs->id,
        'base_cost_price' => $baseCost,
        'stock' => $initialStock,
        'created_by' => $actor->id,
        'updated_by' => $actor->id,
    ]);

    $pcsUnit = ProductUnit::factory()->create([
        'product_id' => $product->id,
        'unit_id' => $pcs->id,
        'conversion_factor' => 1,
        'selling_price' => 3000,
        'is_base' => true,
        'is_default_sale' => true,
        'is_active' => true,
    ]);

    $halfDozenUnit = ProductUnit::factory()->create([
        'product_id' => $product->id,
        'unit_id' => $halfDozen->id,
        'conversion_factor' => 6,
        'selling_price' => 16500,
        'is_base' => false,
        'is_default_sale' => false,
        'is_active' => true,
    ]);

    $dozenUnit = ProductUnit::factory()->create([
        'product_id' => $product->id,
        'unit_id' => $dozen->id,
        'conversion_factor' => 12,
        'selling_price' => 32000,
        'is_base' => false,
        'is_default_sale' => false,
        'is_active' => true,
    ]);

    return [
        'product' => $product,
        'pcs' => $pcsUnit,
        'halfDozen' => $halfDozenUnit,
        'dozen' => $dozenUnit,
    ];
}

test('admin can view sales pages with expected Inertia components', function () {
    $admin = User::factory()->admin()->create();
    $sale = Sale::factory()->create(['created_by' => $admin->id]);

    $this->actingAs($admin)
        ->get(route('sales.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('sales/index')
            ->has('sales', 1)
            ->where('summary.completed_count', 1)
            ->where('summary.voided_count', 0));

    $this->actingAs($admin)
        ->get(route('sales.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('sales/create')
            ->has('paymentMethods', 2));

    $this->actingAs($admin)
        ->get(route('sales.show', $sale))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('sales/show')
            ->where('sale.id', $sale->id));
});

test('multi-unit sale deducts combined base stock, snapshots prices, and auto-creates cash inflow', function () {
    $admin = User::factory()->admin()->create();
    $bundle = createWholesaleProductWithUnits($admin, initialStock: 20, baseCost: 2000);

    $response = $this->actingAs($admin)->post(route('sales.store'), [
        'customer_name' => 'Toko Makmur',
        'payment_method' => PaymentMethod::BankTransfer->value,
        'discount' => 1000,
        'notes' => 'Pengambilan pagi',
        'items' => [
            [
                'product_id' => $bundle['product']->id,
                'product_unit_id' => $bundle['halfDozen']->id,
                'quantity' => 1,
            ],
            [
                'product_id' => $bundle['product']->id,
                'product_unit_id' => $bundle['pcs']->id,
                'quantity' => 2,
            ],
        ],
    ]);

    $sale = Sale::query()->with(['items', 'cashTransactions'])->firstOrFail();

    $response->assertRedirect(route('sales.show', $sale));

    // 1 x 1/2 Lusin (6) + 2 x Pcs (2) = 8 base units deducted from 20 -> 12
    expect($bundle['product']->fresh()->stock)->toBe(12)
        ->and($sale->status)->toBe(TransactionStatus::Completed)
        ->and($sale->payment_method)->toBe(PaymentMethod::BankTransfer)
        ->and($sale->invoice_number)->toStartWith('INV-')
        ->and($sale->subtotal)->toBe(22500) // 16500 + 6000
        ->and($sale->discount)->toBe(1000)
        ->and($sale->total)->toBe(21500)
        ->and($sale->total_cost)->toBe(16000) // 8 * 2000
        ->and($sale->gross_profit)->toBe(5500) // 21500 - 16000
        ->and($sale->items)->toHaveCount(2)
        ->and($sale->cashTransactions)->toHaveCount(1);

    $cash = $sale->cashTransactions->first();
    expect($cash->type)->toBe(CashFlowType::In)
        ->and($cash->status)->toBe(CashTransactionStatus::Posted)
        ->and($cash->payment_method)->toBe(PaymentMethod::BankTransfer)
        ->and($cash->amount)->toBe(21500)
        ->and($cash->reference_type)->toBe($sale->getMorphClass())
        ->and($cash->reference_id)->toBe($sale->id);

    $movements = StockMovement::query()
        ->where('reference_type', $sale->getMorphClass())
        ->where('reference_id', $sale->id)
        ->orderBy('id')
        ->get();

    expect($movements)->toHaveCount(2)
        ->and($movements[0]->type)->toBe(StockMovementType::Out)
        ->and($movements[0]->quantity_delta)->toBe(-6)
        ->and($movements[1]->type)->toBe(StockMovementType::Out)
        ->and($movements[1]->quantity_delta)->toBe(-2)
        ->and($movements[1]->stock_after)->toBe(12);
});

test('changing master product cost and selling prices does not alter historical sale profit', function () {
    $admin = User::factory()->admin()->create();
    $bundle = createWholesaleProductWithUnits($admin, initialStock: 30, baseCost: 2000);

    $this->actingAs($admin)->post(route('sales.store'), [
        'payment_method' => PaymentMethod::Cash->value,
        'discount' => 0,
        'items' => [
            [
                'product_id' => $bundle['product']->id,
                'product_unit_id' => $bundle['dozen']->id,
                'quantity' => 1,
            ],
        ],
    ])->assertRedirect();

    $sale = Sale::query()->with('items')->firstOrFail();

    // Update master cost and selling prices significantly
    $bundle['product']->update(['base_cost_price' => 5000]);
    $bundle['dozen']->update(['selling_price' => 75000]);

    $freshSale = $sale->fresh(['items']);
    expect($freshSale->total)->toBe(32000)
        ->and($freshSale->total_cost)->toBe(24000)
        ->and($freshSale->gross_profit)->toBe(8000)
        ->and($freshSale->items->first()->base_unit_cost_snapshot)->toBe(2000)
        ->and($freshSale->items->first()->unit_price_snapshot)->toBe(32000);
});

test('insufficient stock rolls back the entire sale atomically across all rows', function () {
    $admin = User::factory()->admin()->create();
    $first = createWholesaleProductWithUnits($admin, initialStock: 20, baseCost: 2000);
    $second = createWholesaleProductWithUnits($admin, initialStock: 7, baseCost: 1500);

    // Combined qty for $second is 1 x 1/2 Lusin (6) + 2 x Pcs (2) = 8 > 7 available
    $this->actingAs($admin)
        ->from(route('sales.create'))
        ->post(route('sales.store'), [
            'payment_method' => PaymentMethod::Cash->value,
            'items' => [
                [
                    'product_id' => $first['product']->id,
                    'product_unit_id' => $first['pcs']->id,
                    'quantity' => 3,
                ],
                [
                    'product_id' => $second['product']->id,
                    'product_unit_id' => $second['halfDozen']->id,
                    'quantity' => 1,
                ],
                [
                    'product_id' => $second['product']->id,
                    'product_unit_id' => $second['pcs']->id,
                    'quantity' => 2,
                ],
            ],
        ])
        ->assertRedirect(route('sales.create'))
        ->assertSessionHasErrors('items.1.quantity');

    expect(Sale::query()->count())->toBe(0)
        ->and(StockMovement::query()->count())->toBe(0)
        ->and(CashTransaction::query()->count())->toBe(0)
        ->and($first['product']->fresh()->stock)->toBe(20)
        ->and($second['product']->fresh()->stock)->toBe(7);
});

test('voiding a sale restores exact base stock even if unit was removed, voids cash, and blocks double void', function () {
    $admin = User::factory()->admin()->create();
    $bundle = createWholesaleProductWithUnits($admin, initialStock: 20, baseCost: 2000);

    $this->actingAs($admin)->post(route('sales.store'), [
        'payment_method' => PaymentMethod::Cash->value,
        'items' => [
            [
                'product_id' => $bundle['product']->id,
                'product_unit_id' => $bundle['halfDozen']->id,
                'quantity' => 1,
            ],
        ],
    ])->assertRedirect();

    $sale = Sale::query()->firstOrFail();
    expect($bundle['product']->fresh()->stock)->toBe(14);

    // Modify/delete the product unit to verify VoidSaleAction relies on base_quantity snapshot
    $bundle['halfDozen']->delete();

    $this->actingAs($admin)
        ->post(route('sales.void', $sale), [
            'void_reason' => 'Pelanggan membatalkan pesanan',
        ])
        ->assertRedirect(route('sales.show', $sale));

    $freshSale = $sale->fresh(['cashTransactions']);
    expect($freshSale->status)->toBe(TransactionStatus::Voided)
        ->and($freshSale->voided_by)->toBe($admin->id)
        ->and($freshSale->void_reason)->toBe('Pelanggan membatalkan pesanan')
        ->and($freshSale->voided_at)->not->toBeNull()
        ->and($bundle['product']->fresh()->stock)->toBe(20);

    $reversal = StockMovement::query()
        ->where('reference_type', $sale->getMorphClass())
        ->where('reference_id', $sale->id)
        ->where('type', StockMovementType::VoidReversal)
        ->firstOrFail();

    expect($reversal->quantity_delta)->toBe(6)
        ->and($reversal->stock_before)->toBe(14)
        ->and($reversal->stock_after)->toBe(20);

    $cash = $freshSale->cashTransactions->first();
    expect($cash->status)->toBe(CashTransactionStatus::Voided)
        ->and($cash->voided_by)->toBe($admin->id)
        ->and($cash->void_reason)->toContain('Pelanggan membatalkan pesanan');

    // Attempt double void -> rejected without duplicating reversal movement
    $this->actingAs($admin)
        ->from(route('sales.show', $sale))
        ->post(route('sales.void', $sale), [
            'void_reason' => 'Coba void ulang',
        ])
        ->assertRedirect(route('sales.show', $sale))
        ->assertSessionHasErrors('void_reason');

    expect($bundle['product']->fresh()->stock)->toBe(20)
        ->and(
            StockMovement::query()
                ->where('reference_type', $sale->getMorphClass())
                ->where('reference_id', $sale->id)
                ->where('type', StockMovementType::VoidReversal)
                ->count()
        )->toBe(1);
});

test('invalid payment methods and excessive discount are rejected with Indonesian validation messages', function () {
    $admin = User::factory()->admin()->create();
    $bundle = createWholesaleProductWithUnits($admin, initialStock: 10, baseCost: 2000);

    $this->actingAs($admin)
        ->from(route('sales.create'))
        ->post(route('sales.store'), [
            'payment_method' => 'qris',
            'items' => [
                [
                    'product_id' => $bundle['product']->id,
                    'product_unit_id' => $bundle['pcs']->id,
                    'quantity' => 1,
                ],
            ],
        ])
        ->assertRedirect(route('sales.create'))
        ->assertSessionHasErrors([
            'payment_method' => 'Metode pembayaran hanya mendukung Tunai atau Transfer Bank.',
        ]);

    $this->actingAs($admin)
        ->from(route('sales.create'))
        ->post(route('sales.store'), [
            'payment_method' => PaymentMethod::Cash->value,
            'discount' => 5000, // > 3000 subtotal
            'items' => [
                [
                    'product_id' => $bundle['product']->id,
                    'product_unit_id' => $bundle['pcs']->id,
                    'quantity' => 1,
                ],
            ],
        ])
        ->assertRedirect(route('sales.create'))
        ->assertSessionHasErrors([
            'discount' => 'Diskon tidak boleh melebihi subtotal penjualan.',
        ]);

    expect(Sale::query()->count())->toBe(0);
});

test('admin without ManageSales permission gets 403 and posted sales cannot be edited or deleted', function () {
    $admin = User::factory()->admin()->create();
    $superAdmin = User::factory()->superAdmin()->create();
    $sale = Sale::factory()->create(['created_by' => $superAdmin->id]);

    // Ensure posted sales expose no update/destroy routes (immutable Void + Input Ulang)
    $this->actingAs($superAdmin)->put("/sales/{$sale->id}", [])->assertStatus(405);
    $this->actingAs($superAdmin)->delete("/sales/{$sale->id}")->assertStatus(405);

    RolePermission::query()->updateOrCreate(
        ['role' => UserRole::Admin, 'permission' => Permission::ManageSales],
        ['allowed' => false, 'updated_by' => $superAdmin->id],
    );
    app(PermissionService::class)->clearCache(UserRole::Admin);

    $this->actingAs($admin)->get(route('sales.index'))->assertForbidden();
    $this->actingAs($admin)->get(route('sales.create'))->assertForbidden();
    $this->actingAs($admin)->post(route('sales.store'), [])->assertForbidden();
    $this->actingAs($admin)->get(route('sales.show', $sale))->assertForbidden();
    $this->actingAs($admin)->post(route('sales.void', $sale), ['void_reason' => 'Ditolak'])->assertForbidden();
});
