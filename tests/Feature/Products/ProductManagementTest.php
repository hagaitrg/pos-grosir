<?php

use App\Actions\Products\UpdateProductPricingAction;
use App\Enums\Permission;
use App\Enums\StockMovementType;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductPriceHistory;
use App\Models\ProductUnit;
use App\Models\StockMovement;
use App\Models\Unit;
use App\Models\User;
use App\Services\PermissionService;
use Inertia\Testing\AssertableInertia as Assert;

test('admin can create and update product with multi-unit wholesale pricing and price history', function () {
    $admin = User::factory()->admin()->create();
    $category = Category::factory()->create();
    $pcs = Unit::factory()->create(['name' => 'Pcs', 'code' => 'PCS', 'default_conversion_factor' => 1]);
    $halfDozen = Unit::factory()->create(['name' => '1/2 Lusin', 'code' => 'HALF_DOZEN', 'default_conversion_factor' => 6]);
    $dozen = Unit::factory()->create(['name' => 'Lusin', 'code' => 'DOZEN', 'default_conversion_factor' => 12]);
    $dus = Unit::factory()->create(['name' => 'Dus', 'code' => 'DUS', 'default_conversion_factor' => null]);

    $this->actingAs($admin)
        ->get(route('products.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('products/index', false));

    $this->actingAs($admin)
        ->get(route('products.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('products/create', false));

    $this->actingAs($admin)
        ->post(route('products.store'), [
            'sku' => 'ind-001',
            'name' => 'Indomie Goreng',
            'category_id' => $category->id,
            'base_unit_id' => $pcs->id,
            'base_cost_price' => 2800,
            'min_stock' => 20,
            'initial_stock' => 48,
            'is_active' => true,
            'units' => [
                ['unit_id' => $pcs->id, 'conversion_factor' => 1, 'selling_price' => 3500, 'is_default_sale' => true],
                ['unit_id' => $halfDozen->id, 'conversion_factor' => 6, 'selling_price' => 20000],
                ['unit_id' => $dozen->id, 'conversion_factor' => 12, 'selling_price' => 39000],
                ['unit_id' => $dus->id, 'conversion_factor' => 40, 'selling_price' => 125000],
            ],
        ])
        ->assertRedirect(route('products.index'));

    $product = Product::query()->where('sku', 'IND-001')->firstOrFail();

    expect($product->stock)->toBe(48)
        ->and($product->base_cost_price)->toBe(2800)
        ->and($product->productUnits)->toHaveCount(4);

    $this->assertDatabaseHas('stock_movements', [
        'product_id' => $product->id,
        'type' => StockMovementType::In->value,
        'quantity_delta' => 48,
        'stock_before' => 0,
        'stock_after' => 48,
    ]);

    // Initial history: 1 base cost + 4 unit selling prices
    expect(ProductPriceHistory::query()->where('product_id', $product->id)->count())->toBe(5);

    $this->actingAs($admin)
        ->get(route('products.edit', $product))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('products/edit', false));

    // Update cost price and only Pcs selling price (others unchanged)
    $this->actingAs($admin)
        ->put(route('products.update', $product), [
            'sku' => 'IND-001',
            'name' => 'Indomie Goreng Spesial',
            'category_id' => $category->id,
            'base_unit_id' => $pcs->id,
            'base_cost_price' => 2900,
            'min_stock' => 24,
            'is_active' => true,
            'price_change_reason' => 'Kenaikan harga pabrik',
            'units' => [
                ['unit_id' => $pcs->id, 'conversion_factor' => 1, 'selling_price' => 3600, 'is_default_sale' => true],
                ['unit_id' => $halfDozen->id, 'conversion_factor' => 6, 'selling_price' => 20000],
                ['unit_id' => $dozen->id, 'conversion_factor' => 12, 'selling_price' => 39000],
                ['unit_id' => $dus->id, 'conversion_factor' => 40, 'selling_price' => 125000],
            ],
        ])
        ->assertRedirect(route('products.index'));

    // Only 2 new history entries (cost + Pcs selling price), not unchanged units
    expect(ProductPriceHistory::query()->where('product_id', $product->id)->count())->toBe(7);

    $this->assertDatabaseHas('product_price_histories', [
        'product_id' => $product->id,
        'old_cost_price' => 2800,
        'new_cost_price' => 2900,
        'reason' => 'Kenaikan harga pabrik',
        'changed_by' => $admin->id,
    ]);

    $this->assertDatabaseHas('product_price_histories', [
        'product_id' => $product->id,
        'old_selling_price' => 3500,
        'new_selling_price' => 3600,
        'reason' => 'Kenaikan harga pabrik',
        'changed_by' => $admin->id,
    ]);

    $this->actingAs($admin)
        ->get(route('products.price-histories.index', $product))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('products/price-histories', false)
            ->has('histories', 7)
        );
});

test('product validation enforces base unit presence, factor 1, unique sku, and distinct units', function () {
    $admin = User::factory()->admin()->create();
    $category = Category::factory()->create();
    $pcs = Unit::factory()->create(['code' => 'PCS']);
    $dus = Unit::factory()->create(['code' => 'DUS']);
    Product::factory()->create(['sku' => 'DUPLIKAT', 'category_id' => $category->id, 'base_unit_id' => $pcs->id]);

    // Missing base unit and duplicate SKU
    $this->actingAs($admin)
        ->post(route('products.store'), [
            'sku' => 'duplikat',
            'name' => 'Barang Salah',
            'category_id' => $category->id,
            'base_unit_id' => $pcs->id,
            'base_cost_price' => 5000,
            'units' => [
                ['unit_id' => $dus->id, 'conversion_factor' => 24, 'selling_price' => 130000],
            ],
        ])
        ->assertSessionHasErrors(['sku', 'units']);

    // Base unit factor != 1
    $this->actingAs($admin)
        ->post(route('products.store'), [
            'sku' => 'UNIK-01',
            'name' => 'Barang Faktor Salah',
            'category_id' => $category->id,
            'base_unit_id' => $pcs->id,
            'base_cost_price' => 5000,
            'units' => [
                ['unit_id' => $pcs->id, 'conversion_factor' => 6, 'selling_price' => 30000],
            ],
        ])
        ->assertSessionHasErrors(['units']);

    // Duplicate unit rows in one product
    $this->actingAs($admin)
        ->post(route('products.store'), [
            'sku' => 'UNIK-02',
            'name' => 'Barang Unit Ganda',
            'category_id' => $category->id,
            'base_unit_id' => $pcs->id,
            'base_cost_price' => 5000,
            'units' => [
                ['unit_id' => $pcs->id, 'conversion_factor' => 1, 'selling_price' => 6000],
                ['unit_id' => $pcs->id, 'conversion_factor' => 1, 'selling_price' => 6500],
            ],
        ])
        ->assertSessionHasErrors(['units.0.unit_id', 'units.1.unit_id']);
});

test('update product pricing action updates prices atomically and logs only actual changes', function () {
    $admin = User::factory()->admin()->create();
    $pcs = Unit::factory()->create(['name' => 'Pcs']);
    $product = Product::factory()->create([
        'base_unit_id' => $pcs->id,
        'base_cost_price' => 10000,
        'created_by' => $admin->id,
        'updated_by' => $admin->id,
    ]);
    $unit = ProductUnit::factory()->create([
        'product_id' => $product->id,
        'unit_id' => $pcs->id,
        'selling_price' => 12000,
    ]);

    app(UpdateProductPricingAction::class)->execute(
        product: $product,
        actor: $admin,
        newBaseCostPrice: 10500,
        unitPrices: [$unit->id => 12000],
        reason: 'Modal naik sedikit',
    );

    expect($product->fresh()?->base_cost_price)->toBe(10500)
        ->and($unit->fresh()?->selling_price)->toBe(12000)
        ->and(ProductPriceHistory::query()->where('product_id', $product->id)->count())->toBe(1);
});

test('product with stock movements cannot be deleted while product without movements can', function () {
    $admin = User::factory()->admin()->create();
    $productWithMovements = Product::factory()->create();
    StockMovement::factory()->create(['product_id' => $productWithMovements->id, 'created_by' => $admin->id]);

    $productWithoutMovements = Product::factory()->create();

    $this->actingAs($admin)
        ->delete(route('products.destroy', $productWithMovements))
        ->assertRedirect(route('products.index'));

    $this->assertDatabaseHas('products', ['id' => $productWithMovements->id]);

    $this->actingAs($admin)
        ->delete(route('products.destroy', $productWithoutMovements))
        ->assertRedirect(route('products.index'));

    $this->assertDatabaseMissing('products', ['id' => $productWithoutMovements->id]);
});

test('admin without manage_products permission receives 403 on product routes', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $admin = User::factory()->admin()->create();
    $product = Product::factory()->create();

    app(PermissionService::class)->syncRolePermissions(
        UserRole::Admin,
        [Permission::ViewReports->value],
        $superAdmin,
    );

    $this->actingAs($admin)->get(route('products.index'))->assertForbidden();
    $this->actingAs($admin)->get(route('products.create'))->assertForbidden();
    $this->actingAs($admin)->get(route('products.edit', $product))->assertForbidden();
    $this->actingAs($admin)->get(route('products.price-histories.index', $product))->assertForbidden();
    $this->actingAs($admin)->delete(route('products.destroy', $product))->assertForbidden();
});
