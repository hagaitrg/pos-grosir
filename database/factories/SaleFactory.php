<?php

namespace Database\Factories;

use App\Enums\PaymentMethod;
use App\Enums\TransactionStatus;
use App\Models\Sale;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Sale>
 */
class SaleFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $subtotal = fake()->numberBetween(10, 500) * 1000;
        $discount = 0;
        $total = $subtotal - $discount;
        $totalCost = (int) round($total * 0.8);
        $datePrefix = now()->timezone('Asia/Jakarta')->format('Ymd');

        return [
            'invoice_number' => sprintf('INV-%s-%04d', $datePrefix, fake()->unique()->numberBetween(1, 9999)),
            'sold_at' => now(),
            'customer_name' => fake()->name(),
            'payment_method' => PaymentMethod::Cash,
            'status' => TransactionStatus::Completed,
            'subtotal' => $subtotal,
            'discount' => $discount,
            'total' => $total,
            'total_cost' => $totalCost,
            'gross_profit' => $total - $totalCost,
            'notes' => null,
            'created_by' => User::factory(),
            'voided_at' => null,
            'voided_by' => null,
            'void_reason' => null,
        ];
    }

    /**
     * Indicate that the sale was paid via bank transfer.
     */
    public function bankTransfer(): static
    {
        return $this->state(fn (array $attributes): array => [
            'payment_method' => PaymentMethod::BankTransfer,
        ]);
    }

    /**
     * Indicate that the sale has been voided.
     */
    public function voided(?string $reason = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => TransactionStatus::Voided,
            'voided_at' => now(),
            'voided_by' => User::factory(),
            'void_reason' => $reason ?? 'Salah input jumlah barang.',
        ]);
    }
}
