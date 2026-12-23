<?php

namespace Database\Factories;

use App\Models\Product;
use App\Models\ProductPriceHistory;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ProductPriceHistory>
 */
class ProductPriceHistoryFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'product_id' => Product::factory(),
            'product_unit_id' => null,
            'unit_name_snapshot' => 'Pcs',
            'old_cost_price' => 10000,
            'new_cost_price' => 11000,
            'old_selling_price' => null,
            'new_selling_price' => null,
            'reason' => 'Penyesuaian harga supplier',
            'changed_by' => User::factory(),
            'created_at' => now(),
        ];
    }
}
