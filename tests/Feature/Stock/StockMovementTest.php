<?php

use App\Enums\Permission;
use App\Enums\StockMovementType;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\ProductUnit;
use App\Models\Supplier;
use App\Models\Unit;
use App\Models\User;
use App\Services\PermissionService;
use Inertia\Testing\AssertableInertia as Assert;

test('stock in using dus converts accurately into base unit stock ledger', function () {
    $admin = User::factory()->admin()->create();
    $supplier = Supplier::factory()->create();
    $pcs = Unit::factory()->create(['name' => 'Pcs', 'code' => 'PCS']);
    $dus = Unit::factory()->create(['name' => 'Dus', 'code' => 'DUS']);
    $product = Product::factory()->create([
        'base_unit_id' => $pcs->id,
        'base_cost_price' => 5000,
        'stock' => 10,
    ]);
    $dusUnit = ProductUnit::factory()->create([
        'product_id' => $product->id,
        'unit_id' => $dus->id,
        'conversion_factor' => 24,
        'selling_price' => 135000,
        'is_base' => false,
        'is_default_sale' => false,
    ]);

    $this->actingAs($admin)
        ->get(route('stock-movements.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('stock-movements/index', false));

    $this->actingAs($admin)
        ->post(route('stock-movements.store'), [
            'product_id' => $product->id,
            'product_unit_id' => $dusUnit->id,
            'type' => StockMovementType::In->value,
            'quantity' => 2,
            'supplier_id' => $supplier->id,
            'notes' => 'Kulakan mingguan',
        ])
        ->assertRedirect(route('stock-movements.index'));

    expect($product->fresh()?->stock)->toBe(58);

    $this->assertDatabaseHas('stock_movements', [
        'product_id' => $product->id,
        'type' => StockMovementType::In->value,
        'input_unit_name' => 'Dus',
        'input_quantity' => 2,
        'conversion_factor' => 24,
        'quantity_delta' => 48,
        'stock_before' => 10,
        'stock_after' => 58,
        'supplier_id' => $supplier->id,
        'created_by' => $admin->id,
    ]);
});

test('stock out in half dozen and signed adjustments update base unit stock accurately', function () {
    $admin = User::factory()->admin()->create();
    $pcs = Unit::factory()->create(['name' => 'Pcs', 'code' => 'PCS']);
    $halfDozen = Unit::factory()->create(['name' => '1/2 Lusin', 'code' => 'HALF_DOZEN']);
    $product = Product::factory()->create([
        'base_unit_id' => $pcs->id,
        'stock' => 20,
    ]);
    $halfDozenUnit = ProductUnit::factory()->create([
        'product_id' => $product->id,
        'unit_id' => $halfDozen->id,
        'conversion_factor' => 6,
        'is_base' => false,
    ]);

    // Out 1 x 1/2 Lusin = -6 pcs (20 -> 14)
    $this->actingAs($admin)
        ->post(route('stock-movements.store'), [
            'product_id' => $product->id,
            'product_unit_id' => $halfDozenUnit->id,
            'type' => StockMovementType::Out->value,
            'quantity' => 1,
            'notes' => 'Barang rusak',
        ])
        ->assertRedirect(route('stock-movements.index'));

    expect($product->fresh()?->stock)->toBe(14);

    // Adjustment +3 pcs (14 -> 17)
    $this->actingAs($admin)
        ->post(route('stock-movements.store'), [
            'product_id' => $product->id,
            'type' => StockMovementType::Adjustment->value,
            'quantity' => 3,
            'notes' => 'Hasil opname lebih',
        ])
        ->assertRedirect(route('stock-movements.index'));

    expect($product->fresh()?->stock)->toBe(17);

    // Adjustment -5 pcs (17 -> 12)
    $this->actingAs($admin)
        ->post(route('stock-movements.store'), [
            'product_id' => $product->id,
            'type' => StockMovementType::Adjustment->value,
            'quantity' => -5,
            'notes' => 'Hasil opname kurang',
        ])
        ->assertRedirect(route('stock-movements.index'));

    expect($product->fresh()?->stock)->toBe(12);
});

test('stock out or negative adjustment exceeding available stock is rejected atomically', function () {
    $admin = User::factory()->admin()->create();
    $pcs = Unit::factory()->create(['name' => 'Pcs']);
    $halfDozen = Unit::factory()->create(['name' => '1/2 Lusin']);
    $product = Product::factory()->create([
        'base_unit_id' => $pcs->id,
        'stock' => 5,
    ]);
    $halfDozenUnit = ProductUnit::factory()->create([
        'product_id' => $product->id,
        'unit_id' => $halfDozen->id,
        'conversion_factor' => 6,
        'is_base' => false,
    ]);

    // 1 x 1/2 Lusin (6 pcs) > 5 pcs available
    $this->actingAs($admin)
        ->post(route('stock-movements.store'), [
            'product_id' => $product->id,
            'product_unit_id' => $halfDozenUnit->id,
            'type' => StockMovementType::Out->value,
            'quantity' => 1,
        ])
        ->assertSessionHasErrors(['quantity']);

    // Negative adjustment -6 > 5 pcs available
    $this->actingAs($admin)
        ->post(route('stock-movements.store'), [
            'product_id' => $product->id,
            'type' => StockMovementType::Adjustment->value,
            'quantity' => -6,
        ])
        ->assertSessionHasErrors(['quantity']);

    expect($product->fresh()?->stock)->toBe(5);
    $this->assertDatabaseCount('stock_movements', 0);
});

test('manual void_reversal movement type is rejected by validation', function () {
    $admin = User::factory()->admin()->create();
    $product = Product::factory()->create(['stock' => 10]);

    $this->actingAs($admin)
        ->post(route('stock-movements.store'), [
            'product_id' => $product->id,
            'type' => StockMovementType::VoidReversal->value,
            'quantity' => 1,
        ])
        ->assertSessionHasErrors(['type']);
});

test('admin without manage_stock permission receives 403 on stock movement routes', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $admin = User::factory()->admin()->create();
    $product = Product::factory()->create(['stock' => 10]);

    app(PermissionService::class)->syncRolePermissions(
        UserRole::Admin,
        [Permission::ViewReports->value],
        $superAdmin,
    );

    $this->actingAs($admin)->get(route('stock-movements.index'))->assertForbidden();
    $this->actingAs($admin)->post(route('stock-movements.store'), [
        'product_id' => $product->id,
        'type' => StockMovementType::In->value,
        'quantity' => 5,
    ])->assertForbidden();
});
