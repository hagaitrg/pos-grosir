<?php

namespace App\Models;

use App\Enums\PaymentMethod;
use App\Enums\TransactionStatus;
use Carbon\CarbonInterface;
use Database\Factories\SaleFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $invoice_number
 * @property CarbonInterface $sold_at
 * @property string|null $customer_name
 * @property PaymentMethod $payment_method
 * @property TransactionStatus $status
 * @property int $subtotal
 * @property int $discount
 * @property int $total
 * @property int $total_cost
 * @property int $gross_profit
 * @property string|null $notes
 * @property int $created_by
 * @property CarbonInterface|null $voided_at
 * @property int|null $voided_by
 * @property string|null $void_reason
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'invoice_number',
    'sold_at',
    'customer_name',
    'payment_method',
    'status',
    'subtotal',
    'discount',
    'total',
    'total_cost',
    'gross_profit',
    'notes',
    'created_by',
    'voided_at',
    'voided_by',
    'void_reason',
])]
class Sale extends Model
{
    /** @use HasFactory<SaleFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'sold_at' => 'datetime',
            'payment_method' => PaymentMethod::class,
            'status' => TransactionStatus::class,
            'subtotal' => 'integer',
            'discount' => 'integer',
            'total' => 'integer',
            'total_cost' => 'integer',
            'gross_profit' => 'integer',
            'voided_at' => 'datetime',
        ];
    }

    /**
     * Get the line items belonging to this sale.
     *
     * @return HasMany<SaleItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(SaleItem::class);
    }

    /**
     * Get the user who recorded this sale.
     *
     * @return BelongsTo<User, $this>
     */
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * Get the user who voided this sale, if any.
     *
     * @return BelongsTo<User, $this>
     */
    public function voidedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'voided_by');
    }

    /**
     * Get the stock movements linked to this sale and its void reversal.
     *
     * @return MorphMany<StockMovement, $this>
     */
    public function stockMovements(): MorphMany
    {
        return $this->morphMany(StockMovement::class, 'reference');
    }

    /**
     * Get the cash ledger transactions generated from this sale.
     *
     * @return MorphMany<CashTransaction, $this>
     */
    public function cashTransactions(): MorphMany
    {
        return $this->morphMany(CashTransaction::class, 'reference');
    }

    /**
     * Scope a query to only include completed sales.
     *
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    #[Scope]
    protected function completed(Builder $query): Builder
    {
        return $query->where('status', TransactionStatus::Completed);
    }
}
