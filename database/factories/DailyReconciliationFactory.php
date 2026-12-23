<?php

namespace Database\Factories;

use App\Enums\ReconciliationStatus;
use App\Models\DailyReconciliation;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DailyReconciliation>
 */
class DailyReconciliationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $openingCash = 200000;
        $expectedCashIn = 500000;
        $expectedCashOut = 100000;
        $expectedClosing = $openingCash + $expectedCashIn - $expectedCashOut;

        return [
            'business_date' => CarbonImmutable::now('Asia/Jakarta')
                ->subDays(fake()->unique()->numberBetween(1, 365))
                ->format('Y-m-d'),
            'opening_cash' => $openingCash,
            'expected_cash_in' => $expectedCashIn,
            'expected_cash_out' => $expectedCashOut,
            'expected_closing_cash' => $expectedClosing,
            'actual_closing_cash' => $expectedClosing,
            'cash_difference' => 0,
            'bank_in' => 0,
            'bank_out' => 0,
            'status' => ReconciliationStatus::Balanced,
            'notes' => null,
            'closed_by' => User::factory(),
            'closed_at' => now(),
        ];
    }

    /**
     * Indicate that actual cash was higher than expected.
     */
    public function over(int $difference = 10000): static
    {
        return $this->state(function (array $attributes) use ($difference): array {
            $expected = is_int($attributes['expected_closing_cash'] ?? null)
                ? $attributes['expected_closing_cash']
                : 0;

            return [
                'actual_closing_cash' => $expected + abs($difference),
                'cash_difference' => abs($difference),
                'status' => ReconciliationStatus::Over,
            ];
        });
    }

    /**
     * Indicate that actual cash was lower than expected.
     */
    public function short(int $difference = 10000): static
    {
        return $this->state(function (array $attributes) use ($difference): array {
            $expected = is_int($attributes['expected_closing_cash'] ?? null)
                ? $attributes['expected_closing_cash']
                : 0;

            return [
                'actual_closing_cash' => $expected - abs($difference),
                'cash_difference' => -abs($difference),
                'status' => ReconciliationStatus::Short,
            ];
        });
    }
}
