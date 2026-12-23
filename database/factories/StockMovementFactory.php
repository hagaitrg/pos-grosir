<?php

namespace Database\Factories;

use App\Enums\StockMovementType;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<StockMovement>
 */
class StockMovementFactory extends Factory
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
            'type' => StockMovementType::In,
            'input_unit_name' => 'Pcs',
            'input_quantity' => 10,
            'conversion_factor' => 1,
            'quantity_delta' => 10,
            'stock_before' => 0,
            'stock_after' => 10,
            'base_unit_cost' => 10000,
            'supplier_id' => null,
            'reference_type' => null,
            'reference_id' => null,
            'notes' => null,
            'occurred_at' => now(),
            'created_by' => User::factory(),
        ];
    }
}
