<?php

namespace App\Actions\Products;

use App\Models\Product;
use App\Models\ProductPriceHistory;
use App\Models\ProductUnit;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class UpdateProductPricingAction
{
    /**
     * Atomically update a product's base cost and/or unit selling prices and log history.
     *
     * @param  array<int, int>  $unitPrices  Map of product_unit_id => new selling price in Rupiah.
     */
    public function execute(
        Product $product,
        User $actor,
        ?int $newBaseCostPrice = null,
        array $unitPrices = [],
        ?string $reason = null,
    ): Product {
        return DB::transaction(function () use ($product, $actor, $newBaseCostPrice, $unitPrices, $reason): Product {
            $lockedProduct = Product::query()
                ->whereKey($product->id)
                ->lockForUpdate()
                ->firstOrFail();

            $changed = false;

            if ($newBaseCostPrice !== null && $newBaseCostPrice !== $lockedProduct->base_cost_price) {
                $baseUnit = Unit::query()->find($lockedProduct->base_unit_id);

                ProductPriceHistory::query()->create([
                    'product_id' => $lockedProduct->id,
                    'product_unit_id' => null,
                    'unit_name_snapshot' => $baseUnit instanceof Unit ? $baseUnit->name : 'Satuan Dasar',
                    'old_cost_price' => $lockedProduct->base_cost_price,
                    'new_cost_price' => $newBaseCostPrice,
                    'old_selling_price' => null,
                    'new_selling_price' => null,
                    'reason' => $reason,
                    'changed_by' => $actor->id,
                    'created_at' => now(),
                ]);

                $lockedProduct->base_cost_price = $newBaseCostPrice;
                $changed = true;
            }

            foreach ($unitPrices as $productUnitId => $newSellingPrice) {
                $lockedUnit = ProductUnit::query()
                    ->whereKey($productUnitId)
                    ->where('product_id', $lockedProduct->id)
                    ->lockForUpdate()
                    ->first();

                if (! $lockedUnit instanceof ProductUnit || $lockedUnit->selling_price === $newSellingPrice) {
                    continue;
                }

                $unit = Unit::query()->find($lockedUnit->unit_id);

                ProductPriceHistory::query()->create([
                    'product_id' => $lockedProduct->id,
                    'product_unit_id' => $lockedUnit->id,
                    'unit_name_snapshot' => $unit instanceof Unit ? $unit->name : 'Satuan',
                    'old_cost_price' => null,
                    'new_cost_price' => null,
                    'old_selling_price' => $lockedUnit->selling_price,
                    'new_selling_price' => $newSellingPrice,
                    'reason' => $reason,
                    'changed_by' => $actor->id,
                    'created_at' => now(),
                ]);

                $lockedUnit->selling_price = $newSellingPrice;
                $lockedUnit->save();
                $changed = true;
            }

            if ($changed) {
                $lockedProduct->updated_by = $actor->id;
                $lockedProduct->save();
            }

            return $lockedProduct->load(['category', 'baseUnit', 'productUnits.unit']);
        });
    }
}
