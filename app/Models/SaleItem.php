<?php

namespace App\Models;

use Database\Factories\SaleItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $sale_id
 * @property int $product_id
 * @property int|null $product_unit_id
 * @property string $product_name_snapshot
 * @property string $unit_name_snapshot
 * @property int $conversion_factor_snapshot
 * @property int $quantity
 * @property int $base_quantity
 * @property int $base_unit_cost_snapshot
 * @property int $unit_price_snapshot
 * @property int $subtotal
 * @property int $total_cost
 * @property int $profit
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'sale_id',
    'product_id',
    'product_unit_id',
    'product_name_snapshot',
    'unit_name_snapshot',
    'conversion_factor_snapshot',
    'quantity',
    'base_quantity',
    'base_unit_cost_snapshot',
    'unit_price_snapshot',
    'subtotal',
    'total_cost',
    'profit',
])]
class SaleItem extends Model
{
    /** @use HasFactory<SaleItemFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'conversion_factor_snapshot' => 'integer',
            'quantity' => 'integer',
            'base_quantity' => 'integer',
            'base_unit_cost_snapshot' => 'integer',
            'unit_price_snapshot' => 'integer',
            'subtotal' => 'integer',
            'total_cost' => 'integer',
            'profit' => 'integer',
        ];
    }

    /**
     * Get the parent sale for this item.
     *
     * @return BelongsTo<Sale, $this>
     */
    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }

    /**
     * Get the product sold in this line item.
     *
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * Get the product unit configuration used at sale time, if still present.
     *
     * @return BelongsTo<ProductUnit, $this>
     */
    public function productUnit(): BelongsTo
    {
        return $this->belongsTo(ProductUnit::class);
    }
}
