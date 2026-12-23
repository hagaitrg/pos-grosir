<?php

namespace App\Models;

use Database\Factories\ProductPriceHistoryFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $product_id
 * @property int|null $product_unit_id
 * @property string $unit_name_snapshot
 * @property int|null $old_cost_price
 * @property int|null $new_cost_price
 * @property int|null $old_selling_price
 * @property int|null $new_selling_price
 * @property string|null $reason
 * @property int $changed_by
 * @property Carbon|null $created_at
 */
#[Fillable([
    'product_id',
    'product_unit_id',
    'unit_name_snapshot',
    'old_cost_price',
    'new_cost_price',
    'old_selling_price',
    'new_selling_price',
    'reason',
    'changed_by',
    'created_at',
])]
class ProductPriceHistory extends Model
{
    /** @use HasFactory<ProductPriceHistoryFactory> */
    use HasFactory;

    public const ?string UPDATED_AT = null;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'old_cost_price' => 'integer',
            'new_cost_price' => 'integer',
            'old_selling_price' => 'integer',
            'new_selling_price' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    /**
     * Get the product whose price changed.
     *
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * Get the product unit whose selling price changed, if applicable.
     *
     * @return BelongsTo<ProductUnit, $this>
     */
    public function productUnit(): BelongsTo
    {
        return $this->belongsTo(ProductUnit::class);
    }

    /**
     * Get the user who performed the price change.
     *
     * @return BelongsTo<User, $this>
     */
    public function changedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by');
    }
}
