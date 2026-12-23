<?php

namespace Database\Factories;

use App\Enums\CashFlowType;
use App\Models\CashCategory;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CashCategory>
 */
class CashCategoryFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => ucwords(fake()->unique()->word().' '.fake()->word()),
            'type' => CashFlowType::Out,
            'affects_profit' => true,
            'is_system' => false,
            'is_active' => true,
        ];
    }

    /**
     * Indicate that the cash category is for cash inflows.
     */
    public function income(): static
    {
        return $this->state(fn (array $attributes) => [
            'type' => CashFlowType::In,
        ]);
    }

    /**
     * Indicate that the cash category is for cash outflows.
     */
    public function expense(): static
    {
        return $this->state(fn (array $attributes) => [
            'type' => CashFlowType::Out,
        ]);
    }

    /**
     * Indicate that the cash category is a protected system category.
     */
    public function system(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_system' => true,
        ]);
    }

    /**
     * Indicate that the cash category does not affect operational profit.
     */
    public function nonProfitAffecting(): static
    {
        return $this->state(fn (array $attributes) => [
            'affects_profit' => false,
        ]);
    }

    /**
     * Indicate that the cash category is inactive.
     */
    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_active' => false,
        ]);
    }
}
