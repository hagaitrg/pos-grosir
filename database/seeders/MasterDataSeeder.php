<?php

namespace Database\Seeders;

use App\Enums\CashFlowType;
use App\Models\CashCategory;
use App\Models\Category;
use App\Models\Unit;
use Illuminate\Database\Seeder;

class MasterDataSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $units = [
            ['name' => 'Pcs', 'code' => 'PCS', 'default_conversion_factor' => 1],
            ['name' => '1/2 Lusin', 'code' => 'HALF_DOZEN', 'default_conversion_factor' => 6],
            ['name' => 'Lusin', 'code' => 'DOZEN', 'default_conversion_factor' => 12],
            ['name' => 'Dus', 'code' => 'DUS', 'default_conversion_factor' => null],
            ['name' => 'Pak', 'code' => 'PAK', 'default_conversion_factor' => null],
            ['name' => 'Bal', 'code' => 'BAL', 'default_conversion_factor' => null],
        ];

        foreach ($units as $unit) {
            Unit::query()->firstOrCreate(
                ['code' => $unit['code']],
                [
                    'name' => $unit['name'],
                    'default_conversion_factor' => $unit['default_conversion_factor'],
                    'is_active' => true,
                ],
            );
        }

        $cashCategories = [
            ['name' => 'Penjualan', 'type' => CashFlowType::In, 'affects_profit' => false, 'is_system' => true],
            ['name' => 'Pemasukan Lain', 'type' => CashFlowType::In, 'affects_profit' => true, 'is_system' => false],
            ['name' => 'Kulakan Stok', 'type' => CashFlowType::Out, 'affects_profit' => false, 'is_system' => true],
            ['name' => 'Listrik & Air', 'type' => CashFlowType::Out, 'affects_profit' => true, 'is_system' => false],
            ['name' => 'Gaji Karyawan', 'type' => CashFlowType::Out, 'affects_profit' => true, 'is_system' => false],
            ['name' => 'Ongkos Kirim', 'type' => CashFlowType::Out, 'affects_profit' => true, 'is_system' => false],
            ['name' => 'Operasional Lain', 'type' => CashFlowType::Out, 'affects_profit' => true, 'is_system' => false],
        ];

        foreach ($cashCategories as $cashCategory) {
            CashCategory::query()->firstOrCreate(
                [
                    'name' => $cashCategory['name'],
                    'type' => $cashCategory['type'],
                ],
                [
                    'affects_profit' => $cashCategory['affects_profit'],
                    'is_system' => $cashCategory['is_system'],
                    'is_active' => true,
                ],
            );
        }

        $categories = [
            ['name' => 'Sembako', 'slug' => 'sembako'],
            ['name' => 'Minuman', 'slug' => 'minuman'],
            ['name' => 'Makanan Ringan', 'slug' => 'makanan-ringan'],
            ['name' => 'Kebutuhan Rumah Tangga', 'slug' => 'kebutuhan-rumah-tangga'],
        ];

        foreach ($categories as $category) {
            Category::query()->firstOrCreate(
                ['slug' => $category['slug']],
                [
                    'name' => $category['name'],
                    'description' => null,
                    'is_active' => true,
                ],
            );
        }
    }
}
