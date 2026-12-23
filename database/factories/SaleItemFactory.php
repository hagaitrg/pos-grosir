<?php

namespace Database\Factories;

use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SaleItem>
 */
class SaleItemFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $quantity = fake()->numberBetween(1, 5);
        $conversionFactor = 1;
        $baseQuantity = $quantity * $conversionFactor;
        $baseCost = fake()->numberBetween(5, 20) * 1000;
        $unitPrice = $baseCost + 3000;
        $subtotal = $quantity * $unitPrice;
        $totalCost = $baseQuantity * $baseCost;

        return [
            'sale_id' => Sale::factory(),
            'product_id' => Product::factory(),
            'product_unit_id' => null,
            'product_name_snapshot' => fake()->word().' '.fake()->word(),
            'unit_name_snapshot' => 'Pcs',
            'conversion_factor_snapshot' => $conversionFactor,
            'quantity' => $quantity,
            'base_quantity' => $baseQuantity,
            'base_unit_cost_snapshot' => $baseCost,
            'unit_price_snapshot' => $unitPrice,
            'subtotal' => $subtotal,
            'total_cost' => $totalCost,
            'profit' => $subtotal - $totalCost,
        ];
    }
}
