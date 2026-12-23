<?php

namespace App\Actions\Stock;

use App\Enums\StockMovementType;
use App\Models\Product;
use App\Models\ProductUnit;
use App\Models\StockMovement;
use App\Models\Unit;
use App\Models\User;
use App\Services\DailyReconciliationService;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RecordStockMovementAction
{
    public function __construct(
        private readonly DailyReconciliationService $reconciliationService,
    ) {}

    /**
     * Record an atomic stock movement and update the product's base-unit stock.
     *
     * @throws ValidationException
     */
    public function execute(
        Product $product,
        StockMovementType $type,
        int $inputQuantity,
        ?ProductUnit $productUnit,
        User $actor,
        ?int $baseUnitCost = null,
        ?int $supplierId = null,
        ?Model $reference = null,
        ?string $notes = null,
        ?CarbonInterface $occurredAt = null,
    ): StockMovement {
        $this->validateQuantity($type, $inputQuantity);

        $this->reconciliationService->assertDateOpenForActor($occurredAt ?? now(), $actor, 'occurred_at');

        if ($productUnit !== null && $productUnit->product_id !== $product->id) {
            throw ValidationException::withMessages([
                'product_unit_id' => 'Satuan yang dipilih tidak terdaftar untuk barang ini.',
            ]);
        }

        $signedInputQuantity = match ($type) {
            StockMovementType::In, StockMovementType::VoidReversal => $inputQuantity,
            StockMovementType::Out => -$inputQuantity,
            StockMovementType::Adjustment => $inputQuantity,
        };

        return DB::transaction(function () use (
            $product,
            $type,
            $signedInputQuantity,
            $productUnit,
            $actor,
            $baseUnitCost,
            $supplierId,
            $reference,
            $notes,
            $occurredAt,
        ): StockMovement {
            $lockedProduct = Product::query()
                ->whereKey($product->id)
                ->lockForUpdate()
                ->firstOrFail();

            $conversionFactor = 1;
            $inputUnitName = $this->resolveUnitName($lockedProduct->base_unit_id);

            if ($productUnit !== null) {
                $lockedUnit = ProductUnit::query()
                    ->whereKey($productUnit->id)
                    ->where('product_id', $lockedProduct->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $conversionFactor = $lockedUnit->conversion_factor;
                $inputUnitName = $this->resolveUnitName($lockedUnit->unit_id);
            }

            $quantityDelta = $signedInputQuantity * $conversionFactor;
            $stockBefore = $lockedProduct->stock;
            $stockAfter = $stockBefore + $quantityDelta;

            if ($stockAfter < 0) {
                throw ValidationException::withMessages([
                    'quantity' => "Stok tidak mencukupi. Stok tersedia: {$stockBefore} satuan dasar.",
                ]);
            }

            $lockedProduct->stock = $stockAfter;
            $lockedProduct->updated_by = $actor->id;
            $lockedProduct->save();

            return StockMovement::query()->create([
                'product_id' => $lockedProduct->id,
                'type' => $type,
                'input_unit_name' => $inputUnitName,
                'input_quantity' => $signedInputQuantity,
                'conversion_factor' => $conversionFactor,
                'quantity_delta' => $quantityDelta,
                'stock_before' => $stockBefore,
                'stock_after' => $stockAfter,
                'base_unit_cost' => $baseUnitCost ?? $lockedProduct->base_cost_price,
                'supplier_id' => $supplierId,
                'reference_type' => $reference?->getMorphClass(),
                'reference_id' => $reference?->getKey(),
                'notes' => $notes,
                'occurred_at' => $occurredAt ?? now(),
                'created_by' => $actor->id,
            ]);
        });
    }

    /**
     * Validate the raw input quantity based on movement type.
     *
     * @throws ValidationException
     */
    private function validateQuantity(StockMovementType $type, int $inputQuantity): void
    {
        if ($type === StockMovementType::Adjustment) {
            if ($inputQuantity === 0) {
                throw ValidationException::withMessages([
                    'quantity' => 'Jumlah penyesuaian stok tidak boleh 0.',
                ]);
            }

            return;
        }

        if ($inputQuantity <= 0) {
            throw ValidationException::withMessages([
                'quantity' => 'Jumlah barang harus lebih dari 0.',
            ]);
        }
    }

    /**
     * Resolve a unit's snapshot name from its ID.
     */
    private function resolveUnitName(int $unitId): string
    {
        $unit = Unit::query()->find($unitId);

        return $unit instanceof Unit ? $unit->name : 'Satuan';
    }
}
