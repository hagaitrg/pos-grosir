<?php

namespace App\Models;

use App\Enums\CashFlowType;
use App\Enums\CashTransactionStatus;
use App\Enums\PaymentMethod;
use Carbon\CarbonInterface;
use Database\Factories\CashTransactionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $code
 * @property CashFlowType $type
 * @property int $cash_category_id
 * @property PaymentMethod $payment_method
 * @property int $amount
 * @property CashTransactionStatus $status
 * @property string|null $reference_type
 * @property int|null $reference_id
 * @property string $description
 * @property CarbonInterface $transacted_at
 * @property int $created_by
 * @property CarbonInterface|null $voided_at
 * @property int|null $voided_by
 * @property string|null $void_reason
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'code',
    'type',
    'cash_category_id',
    'payment_method',
    'amount',
    'status',
    'reference_type',
    'reference_id',
    'description',
    'transacted_at',
    'created_by',
    'voided_at',
    'voided_by',
    'void_reason',
])]
class CashTransaction extends Model
{
    /** @use HasFactory<CashTransactionFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => CashFlowType::class,
            'payment_method' => PaymentMethod::class,
            'status' => CashTransactionStatus::class,
            'amount' => 'integer',
            'transacted_at' => 'datetime',
            'voided_at' => 'datetime',
        ];
    }

    /**
     * Get the cash category this transaction belongs to.
     *
     * @return BelongsTo<CashCategory, $this>
     */
    public function cashCategory(): BelongsTo
    {
        return $this->belongsTo(CashCategory::class);
    }

    /**
     * Get the user who recorded this cash transaction.
     *
     * @return BelongsTo<User, $this>
     */
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * Get the user who voided this cash transaction, if any.
     *
     * @return BelongsTo<User, $this>
     */
    public function voidedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'voided_by');
    }

    /**
     * Get the originating model reference (e.g., Sale), if any.
     *
     * @return MorphTo<Model, $this>
     */
    public function reference(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * Scope a query to only include posted (non-voided) cash transactions.
     *
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    #[Scope]
    protected function posted(Builder $query): Builder
    {
        return $query->where('status', CashTransactionStatus::Posted);
    }

    /**
     * Determine whether this cash transaction originated from a Sale record.
     */
    public function isLinkedToSale(): bool
    {
        return $this->reference_type === (new Sale)->getMorphClass() && $this->reference_id !== null;
    }
}
