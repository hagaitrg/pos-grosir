<?php

namespace App\Actions\Products;

use App\Actions\Stock\RecordStockMovementAction;
use App\Enums\StockMovementType;
use App\Models\Product;
use App\Models\ProductPriceHistory;
use App\Models\ProductUnit;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * @phpstan-type ProductUnitInput array{
 *     unit_id: int,
 *     conversion_factor: int,
 *     selling_price: int,
 *     is_default_sale?: bool,
 *     is_active?: bool,
 * }
 * @phpstan-type SaveProductInput array{
 *     sku: string,
 *     name: string,
 *     category_id: int,
 *     base_unit_id: int,
 *     base_cost_price: int,
 *     min_stock?: int,
 *     initial_stock?: int,
 *     is_active?: bool,
 *     price_change_reason?: string|null,
 *     units: list<ProductUnitInput>,
 * }
 */
class SaveProductWithUnitsAction
{
    public function __construct(private RecordStockMovementAction $recordStockMovementAction) {}

    /**
     * Create a product with its multi-unit configurations, initial price history, and optional initial stock.
     *
     * @param  SaveProductInput  $data
     */
    public function create(array $data, User $actor): Product
    {
        return DB::transaction(function () use ($data, $actor): Product {
            $baseUnitId = $data['base_unit_id'];
            $reason = $this->normalizeReason($data['price_change_reason'] ?? null) ?? 'Harga awal produk';

            $product = Product::query()->create([
                'sku' => $data['sku'],
                'name' => $data['name'],
                'category_id' => $data['category_id'],
                'base_unit_id' => $baseUnitId,
                'base_cost_price' => $data['base_cost_price'],
                'stock' => 0,
                'min_stock' => $data['min_stock'] ?? 0,
                'is_active' => $data['is_active'] ?? true,
                'created_by' => $actor->id,
                'updated_by' => $actor->id,
            ]);

            $unitNames = $this->loadUnitNames($data['units'], $baseUnitId);

            ProductPriceHistory::query()->create([
                'product_id' => $product->id,
                'product_unit_id' => null,
                'unit_name_snapshot' => $unitNames[$baseUnitId] ?? 'Satuan Dasar',
                'old_cost_price' => null,
                'new_cost_price' => $product->base_cost_price,
                'old_selling_price' => null,
                'new_selling_price' => null,
                'reason' => $reason,
                'changed_by' => $actor->id,
                'created_at' => now(),
            ]);

            $defaultAssigned = false;

            foreach ($data['units'] as $unitInput) {
                $isBase = $unitInput['unit_id'] === $baseUnitId;
                $isDefault = ($unitInput['is_default_sale'] ?? false) && ! $defaultAssigned;

                if ($isDefault) {
                    $defaultAssigned = true;
                }

                $productUnit = ProductUnit::query()->create([
                    'product_id' => $product->id,
                    'unit_id' => $unitInput['unit_id'],
                    'conversion_factor' => $isBase ? 1 : $unitInput['conversion_factor'],
                    'selling_price' => $unitInput['selling_price'],
                    'is_base' => $isBase,
                    'is_default_sale' => $isDefault,
                    'is_active' => $isBase ? true : ($unitInput['is_active'] ?? true),
                ]);

                ProductPriceHistory::query()->create([
                    'product_id' => $product->id,
                    'product_unit_id' => $productUnit->id,
                    'unit_name_snapshot' => $unitNames[$productUnit->unit_id] ?? 'Satuan',
                    'old_cost_price' => null,
                    'new_cost_price' => null,
                    'old_selling_price' => null,
                    'new_selling_price' => $productUnit->selling_price,
                    'reason' => $reason,
                    'changed_by' => $actor->id,
                    'created_at' => now(),
                ]);
            }

            if (! $defaultAssigned) {
                ProductUnit::query()
                    ->where('product_id', $product->id)
                    ->where('is_base', true)
                    ->update(['is_default_sale' => true]);
            }

            $initialStock = $data['initial_stock'] ?? 0;

            if ($initialStock > 0) {
                $this->recordStockMovementAction->execute(
                    product: $product,
                    type: StockMovementType::In,
                    inputQuantity: $initialStock,
                    productUnit: null,
                    actor: $actor,
                    baseUnitCost: $product->base_cost_price,
                    notes: 'Stok awal produk',
                );
            }

            return $product->fresh(['category', 'baseUnit', 'productUnits.unit']) ?? $product;
        });
    }

    /**
     * Update a product and synchronize its multi-unit configurations while recording price history.
     *
     * @param  SaveProductInput  $data
     */
    public function update(Product $product, array $data, User $actor): Product
    {
        return DB::transaction(function () use ($product, $data, $actor): Product {
            $lockedProduct = Product::query()
                ->whereKey($product->id)
                ->lockForUpdate()
                ->firstOrFail();

            $baseUnitId = $data['base_unit_id'];
            $reason = $this->normalizeReason($data['price_change_reason'] ?? null);
            $unitNames = $this->loadUnitNames($data['units'], $baseUnitId);
            $oldCostPrice = $lockedProduct->base_cost_price;

            $lockedProduct->fill([
                'sku' => $data['sku'],
                'name' => $data['name'],
                'category_id' => $data['category_id'],
                'base_unit_id' => $baseUnitId,
                'base_cost_price' => $data['base_cost_price'],
                'min_stock' => $data['min_stock'] ?? $lockedProduct->min_stock,
                'is_active' => $data['is_active'] ?? $lockedProduct->is_active,
                'updated_by' => $actor->id,
            ]);
            $lockedProduct->save();

            if ($oldCostPrice !== $lockedProduct->base_cost_price) {
                ProductPriceHistory::query()->create([
                    'product_id' => $lockedProduct->id,
                    'product_unit_id' => null,
                    'unit_name_snapshot' => $unitNames[$baseUnitId] ?? 'Satuan Dasar',
                    'old_cost_price' => $oldCostPrice,
                    'new_cost_price' => $lockedProduct->base_cost_price,
                    'old_selling_price' => null,
                    'new_selling_price' => null,
                    'reason' => $reason,
                    'changed_by' => $actor->id,
                    'created_at' => now(),
                ]);
            }

            $existingUnits = ProductUnit::query()
                ->where('product_id', $lockedProduct->id)
                ->lockForUpdate()
                ->get()
                ->keyBy('unit_id');

            $submittedUnitIds = [];
            $defaultAssigned = false;

            foreach ($data['units'] as $unitInput) {
                $unitId = $unitInput['unit_id'];
                $submittedUnitIds[] = $unitId;

                $isBase = $unitId === $baseUnitId;
                $isDefault = ($unitInput['is_default_sale'] ?? false) && ! $defaultAssigned;

                if ($isDefault) {
                    $defaultAssigned = true;
                }

                $conversionFactor = $isBase ? 1 : $unitInput['conversion_factor'];
                $sellingPrice = $unitInput['selling_price'];
                $isActive = $isBase ? true : ($unitInput['is_active'] ?? true);

                $existing = $existingUnits->get($unitId);

                if ($existing instanceof ProductUnit) {
                    $oldSellingPrice = $existing->selling_price;

                    $existing->fill([
                        'conversion_factor' => $conversionFactor,
                        'selling_price' => $sellingPrice,
                        'is_base' => $isBase,
                        'is_default_sale' => $isDefault,
                        'is_active' => $isActive,
                    ]);
                    $existing->save();

                    if ($oldSellingPrice !== $sellingPrice) {
                        ProductPriceHistory::query()->create([
                            'product_id' => $lockedProduct->id,
                            'product_unit_id' => $existing->id,
                            'unit_name_snapshot' => $unitNames[$unitId] ?? 'Satuan',
                            'old_cost_price' => null,
                            'new_cost_price' => null,
                            'old_selling_price' => $oldSellingPrice,
                            'new_selling_price' => $sellingPrice,
                            'reason' => $reason,
                            'changed_by' => $actor->id,
                            'created_at' => now(),
                        ]);
                    }

                    continue;
                }

                $createdUnit = ProductUnit::query()->create([
                    'product_id' => $lockedProduct->id,
                    'unit_id' => $unitId,
                    'conversion_factor' => $conversionFactor,
                    'selling_price' => $sellingPrice,
                    'is_base' => $isBase,
                    'is_default_sale' => $isDefault,
                    'is_active' => $isActive,
                ]);

                ProductPriceHistory::query()->create([
                    'product_id' => $lockedProduct->id,
                    'product_unit_id' => $createdUnit->id,
                    'unit_name_snapshot' => $unitNames[$unitId] ?? 'Satuan',
                    'old_cost_price' => null,
                    'new_cost_price' => null,
                    'old_selling_price' => null,
                    'new_selling_price' => $createdUnit->selling_price,
                    'reason' => $reason ?? 'Penambahan satuan jual baru',
                    'changed_by' => $actor->id,
                    'created_at' => now(),
                ]);
            }

            ProductUnit::query()
                ->where('product_id', $lockedProduct->id)
                ->whereNotIn('unit_id', $submittedUnitIds)
                ->delete();

            if (! $defaultAssigned) {
                ProductUnit::query()
                    ->where('product_id', $lockedProduct->id)
                    ->where('is_base', true)
                    ->update(['is_default_sale' => true]);
            }

            return $lockedProduct->fresh(['category', 'baseUnit', 'productUnits.unit']) ?? $lockedProduct;
        });
    }

    /**
     * Load snapshot names for all referenced unit IDs.
     *
     * @param  list<ProductUnitInput>  $units
     * @return array<int, string>
     */
    private function loadUnitNames(array $units, int $baseUnitId): array
    {
        $unitIds = array_unique([
            $baseUnitId,
            ...array_map(fn (array $unit): int => $unit['unit_id'], $units),
        ]);

        /** @var array<int, string> $names */
        $names = Unit::query()
            ->whereIn('id', $unitIds)
            ->pluck('name', 'id')
            ->all();

        return $names;
    }

    /**
     * Normalize an optional reason string.
     */
    private function normalizeReason(?string $reason): ?string
    {
        if ($reason === null) {
            return null;
        }

        $trimmed = trim($reason);

        return $trimmed === '' ? null : $trimmed;
    }
}
