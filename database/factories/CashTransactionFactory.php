<?php

namespace Database\Factories;

use App\Enums\CashFlowType;
use App\Enums\CashTransactionStatus;
use App\Enums\PaymentMethod;
use App\Models\CashCategory;
use App\Models\CashTransaction;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CashTransaction>
 */
class CashTransactionFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $datePrefix = now()->timezone('Asia/Jakarta')->format('Ymd');

        return [
            'code' => sprintf('KAS-%s-%04d', $datePrefix, fake()->unique()->numberBetween(1, 9999)),
            'type' => CashFlowType::In,
            'cash_category_id' => CashCategory::factory(),
            'payment_method' => PaymentMethod::Cash,
            'amount' => fake()->numberBetween(10, 500) * 1000,
            'status' => CashTransactionStatus::Posted,
            'reference_type' => null,
            'reference_id' => null,
            'description' => fake()->sentence(3),
            'transacted_at' => now(),
            'created_by' => User::factory(),
            'voided_at' => null,
            'voided_by' => null,
            'void_reason' => null,
        ];
    }

    /**
     * Indicate that the cash transaction is an outflow.
     */
    public function outflow(): static
    {
        return $this->state(fn (array $attributes): array => [
            'type' => CashFlowType::Out,
        ]);
    }

    /**
     * Indicate that the cash transaction has been voided.
     */
    public function voided(?string $reason = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => CashTransactionStatus::Voided,
            'voided_at' => now(),
            'voided_by' => User::factory(),
            'void_reason' => $reason ?? 'Koreksi pencatatan kas.',
        ]);
    }
}
