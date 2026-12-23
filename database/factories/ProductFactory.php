<?php

namespace Database\Factories;

use App\Models\Category;
use App\Models\Product;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Product>
 */
class ProductFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $suffix = fake()->unique()->numberBetween(1000, 99999);

        return [
            'sku' => "BRG-{$suffix}",
            'name' => ucwords(fake()->word().' '.fake()->word())." {$suffix}",
            'category_id' => Category::factory(),
            'base_unit_id' => Unit::factory()->state(['default_conversion_factor' => 1]),
            'base_cost_price' => 10000,
            'stock' => 0,
            'min_stock' => 5,
            'is_active' => true,
            'created_by' => User::factory(),
            'updated_by' => User::factory(),
        ];
    }

    /**
     * Indicate that the product is inactive.
     */
    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_active' => false,
        ]);
    }
}
