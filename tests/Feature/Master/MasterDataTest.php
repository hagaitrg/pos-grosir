<?php

use App\Enums\CashFlowType;
use App\Models\CashCategory;
use App\Models\Category;
use App\Models\Supplier;
use App\Models\Unit;
use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Inertia\Testing\AssertableInertia as Assert;

test('master data seeder seeds default units, cash categories, and categories idempotently', function () {
    $this->seed(MasterDataSeeder::class);
    $this->seed(MasterDataSeeder::class);

    $this->assertDatabaseCount('units', 6);
    $this->assertDatabaseHas('units', ['code' => 'PCS', 'default_conversion_factor' => 1]);
    $this->assertDatabaseHas('units', ['code' => 'HALF_DOZEN', 'default_conversion_factor' => 6]);
    $this->assertDatabaseHas('units', ['code' => 'DOZEN', 'default_conversion_factor' => 12]);
    $this->assertDatabaseHas('units', ['code' => 'DUS', 'default_conversion_factor' => null]);
    $this->assertDatabaseHas('units', ['code' => 'PAK', 'default_conversion_factor' => null]);
    $this->assertDatabaseHas('units', ['code' => 'BAL', 'default_conversion_factor' => null]);

    $this->assertDatabaseCount('cash_categories', 7);
    $this->assertDatabaseHas('cash_categories', [
        'name' => 'Penjualan',
        'type' => CashFlowType::In->value,
        'affects_profit' => false,
        'is_system' => true,
    ]);
    $this->assertDatabaseHas('cash_categories', [
        'name' => 'Kulakan Stok',
        'type' => CashFlowType::Out->value,
        'affects_profit' => false,
        'is_system' => true,
    ]);

    $this->assertDatabaseCount('categories', 4);
    $this->assertDatabaseHas('categories', ['slug' => 'sembako']);
});

test('super admin can crud categories, units, cash categories, and suppliers', function () {
    $superAdmin = User::factory()->superAdmin()->create();

    // Categories
    $this->actingAs($superAdmin)
        ->get(route('master.categories.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('master/categories/index', false));

    $this->actingAs($superAdmin)
        ->post(route('master.categories.store'), [
            'name' => 'Bumbu Dapur',
            'description' => 'Aneka bumbu grosir',
            'is_active' => true,
        ])
        ->assertRedirect(route('master.categories.index'));

    $category = Category::query()->where('slug', 'bumbu-dapur')->firstOrFail();

    $this->actingAs($superAdmin)
        ->put(route('master.categories.update', $category), [
            'name' => 'Bumbu Masak',
            'slug' => 'bumbu-masak',
            'description' => 'Diperbarui',
            'is_active' => true,
        ])
        ->assertRedirect(route('master.categories.index'));

    expect($category->fresh()?->slug)->toBe('bumbu-masak');

    $this->actingAs($superAdmin)
        ->delete(route('master.categories.destroy', $category))
        ->assertRedirect(route('master.categories.index'));

    $this->assertDatabaseMissing('categories', ['id' => $category->id]);

    // Units
    $this->actingAs($superAdmin)
        ->get(route('master.units.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('master/units/index', false));

    $this->actingAs($superAdmin)
        ->post(route('master.units.store'), [
            'name' => 'Karton',
            'code' => 'krt',
            'default_conversion_factor' => 24,
            'is_active' => true,
        ])
        ->assertRedirect(route('master.units.index'));

    $unit = Unit::query()->where('code', 'KRT')->firstOrFail();

    $this->actingAs($superAdmin)
        ->put(route('master.units.update', $unit), [
            'name' => 'Karton Besar',
            'code' => 'krt_bsr',
            'default_conversion_factor' => 48,
            'is_active' => true,
        ])
        ->assertRedirect(route('master.units.index'));

    expect($unit->fresh()?->code)->toBe('KRT_BSR')
        ->and($unit->fresh()?->default_conversion_factor)->toBe(48);

    $this->actingAs($superAdmin)
        ->delete(route('master.units.destroy', $unit))
        ->assertRedirect(route('master.units.index'));

    $this->assertDatabaseMissing('units', ['id' => $unit->id]);

    // Cash Categories
    $this->actingAs($superAdmin)
        ->get(route('master.cash-categories.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('master/cash-categories/index', false));

    $this->actingAs($superAdmin)
        ->post(route('master.cash-categories.store'), [
            'name' => 'Sewa Gudang',
            'type' => CashFlowType::Out->value,
            'affects_profit' => true,
            'is_system' => true,
            'is_active' => true,
        ])
        ->assertRedirect(route('master.cash-categories.index'));

    $cashCategory = CashCategory::query()->where('name', 'Sewa Gudang')->firstOrFail();
    expect($cashCategory->is_system)->toBeFalse();

    $this->actingAs($superAdmin)
        ->put(route('master.cash-categories.update', $cashCategory), [
            'name' => 'Sewa Ruko',
            'type' => CashFlowType::Out->value,
            'affects_profit' => true,
            'is_active' => true,
        ])
        ->assertRedirect(route('master.cash-categories.index'));

    expect($cashCategory->fresh()?->name)->toBe('Sewa Ruko');

    $this->actingAs($superAdmin)
        ->delete(route('master.cash-categories.destroy', $cashCategory))
        ->assertRedirect(route('master.cash-categories.index'));

    $this->assertDatabaseMissing('cash_categories', ['id' => $cashCategory->id]);

    // Suppliers
    $this->actingAs($superAdmin)
        ->get(route('master.suppliers.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('master/suppliers/index', false));

    $this->actingAs($superAdmin)
        ->post(route('master.suppliers.store'), [
            'name' => 'PT Sumber Sembako',
            'phone' => '081234567890',
            'address' => 'Jl. Pasar Induk No. 1',
            'notes' => 'Pengiriman tiap Senin',
            'is_active' => true,
        ])
        ->assertRedirect(route('master.suppliers.index'));

    $supplier = Supplier::query()->where('name', 'PT Sumber Sembako')->firstOrFail();

    $this->actingAs($superAdmin)
        ->put(route('master.suppliers.update', $supplier), [
            'name' => 'PT Sumber Sembako Jaya',
            'phone' => '081234567891',
            'address' => 'Jl. Pasar Induk No. 2',
            'notes' => 'Pengiriman tiap Selasa',
            'is_active' => true,
        ])
        ->assertRedirect(route('master.suppliers.index'));

    expect($supplier->fresh()?->name)->toBe('PT Sumber Sembako Jaya');

    $this->actingAs($superAdmin)
        ->delete(route('master.suppliers.destroy', $supplier))
        ->assertRedirect(route('master.suppliers.index'));

    $this->assertDatabaseMissing('suppliers', ['id' => $supplier->id]);
});

test('admin can view master data lists but cannot create, update, or delete master data', function () {
    $admin = User::factory()->admin()->create();
    $category = Category::factory()->create();
    $unit = Unit::factory()->create();
    $cashCategory = CashCategory::factory()->create();
    $supplier = Supplier::factory()->create();

    $this->actingAs($admin)->get(route('master.categories.index'))->assertOk();
    $this->actingAs($admin)->get(route('master.units.index'))->assertOk();
    $this->actingAs($admin)->get(route('master.cash-categories.index'))->assertOk();
    $this->actingAs($admin)->get(route('master.suppliers.index'))->assertOk();

    $this->actingAs($admin)->post(route('master.categories.store'), ['name' => 'Baru'])->assertForbidden();
    $this->actingAs($admin)->put(route('master.categories.update', $category), ['name' => 'Ubah'])->assertForbidden();
    $this->actingAs($admin)->delete(route('master.categories.destroy', $category))->assertForbidden();

    $this->actingAs($admin)->post(route('master.units.store'), ['name' => 'Pak', 'code' => 'PAK'])->assertForbidden();
    $this->actingAs($admin)->put(route('master.units.update', $unit), ['name' => 'Ubah', 'code' => $unit->code])->assertForbidden();
    $this->actingAs($admin)->delete(route('master.units.destroy', $unit))->assertForbidden();

    $this->actingAs($admin)->post(route('master.cash-categories.store'), [
        'name' => 'Bonus',
        'type' => CashFlowType::Out->value,
        'affects_profit' => true,
    ])->assertForbidden();
    $this->actingAs($admin)->put(route('master.cash-categories.update', $cashCategory), [
        'name' => 'Ubah',
        'type' => $cashCategory->type->value,
        'affects_profit' => true,
    ])->assertForbidden();
    $this->actingAs($admin)->delete(route('master.cash-categories.destroy', $cashCategory))->assertForbidden();

    $this->actingAs($admin)->post(route('master.suppliers.store'), ['name' => 'Supplier Baru'])->assertForbidden();
    $this->actingAs($admin)->put(route('master.suppliers.update', $supplier), ['name' => 'Ubah'])->assertForbidden();
    $this->actingAs($admin)->delete(route('master.suppliers.destroy', $supplier))->assertForbidden();
});

test('system cash category cannot be deleted or have its type changed even by super admin', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    $systemCategory = CashCategory::factory()->income()->system()->nonProfitAffecting()->create([
        'name' => 'Penjualan',
    ]);

    $this->actingAs($superAdmin)
        ->delete(route('master.cash-categories.destroy', $systemCategory))
        ->assertForbidden();

    $this->assertDatabaseHas('cash_categories', ['id' => $systemCategory->id]);

    $this->actingAs($superAdmin)
        ->put(route('master.cash-categories.update', $systemCategory), [
            'name' => 'Penjualan',
            'type' => CashFlowType::Out->value,
            'affects_profit' => false,
        ])
        ->assertSessionHasErrors([
            'type' => 'Jenis kategori kas sistem tidak dapat diubah.',
        ]);

    expect($systemCategory->fresh()?->type)->toBe(CashFlowType::In);
});

test('master data validates unique unit code, category slug, and cash category name per type in Indonesian', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    Unit::factory()->create(['code' => 'DUS']);
    Category::factory()->create(['name' => 'Minuman', 'slug' => 'minuman']);
    CashCategory::factory()->expense()->create(['name' => 'Listrik']);

    $this->actingAs($superAdmin)
        ->post(route('master.units.store'), [
            'name' => 'Dus Duplikat',
            'code' => 'dus',
        ])
        ->assertSessionHasErrors([
            'code' => 'Kode satuan tersebut sudah digunakan.',
        ]);

    $this->actingAs($superAdmin)
        ->post(route('master.categories.store'), [
            'name' => 'Minuman',
        ])
        ->assertSessionHasErrors([
            'slug' => 'Slug kategori tersebut sudah digunakan.',
        ]);

    $this->actingAs($superAdmin)
        ->post(route('master.cash-categories.store'), [
            'name' => 'Listrik',
            'type' => CashFlowType::Out->value,
            'affects_profit' => true,
        ])
        ->assertSessionHasErrors([
            'name' => 'Kategori kas dengan nama dan jenis tersebut sudah ada.',
        ]);

    // Same name with different cash flow type is allowed
    $this->actingAs($superAdmin)
        ->post(route('master.cash-categories.store'), [
            'name' => 'Listrik',
            'type' => CashFlowType::In->value,
            'affects_profit' => true,
        ])
        ->assertRedirect(route('master.cash-categories.index'));
});
