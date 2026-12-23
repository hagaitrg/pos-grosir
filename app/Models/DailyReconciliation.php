<?php

namespace App\Models;

use App\Enums\ReconciliationStatus;
use Carbon\CarbonInterface;
use Database\Factories\DailyReconciliationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $business_date
 * @property int $opening_cash
 * @property int $expected_cash_in
 * @property int $expected_cash_out
 * @property int $expected_closing_cash
 * @property int $actual_closing_cash
 * @property int $cash_difference
 * @property int $bank_in
 * @property int $bank_out
 * @property ReconciliationStatus $status
 * @property string|null $notes
 * @property int $closed_by
 * @property CarbonInterface $closed_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'business_date',
    'opening_cash',
    'expected_cash_in',
    'expected_cash_out',
    'expected_closing_cash',
    'actual_closing_cash',
    'cash_difference',
    'bank_in',
    'bank_out',
    'status',
    'notes',
    'closed_by',
    'closed_at',
])]
class DailyReconciliation extends Model
{
    /** @use HasFactory<DailyReconciliationFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'opening_cash' => 'integer',
            'expected_cash_in' => 'integer',
            'expected_cash_out' => 'integer',
            'expected_closing_cash' => 'integer',
            'actual_closing_cash' => 'integer',
            'cash_difference' => 'integer',
            'bank_in' => 'integer',
            'bank_out' => 'integer',
            'status' => ReconciliationStatus::class,
            'closed_at' => 'datetime',
        ];
    }

    /**
     * Get the user who closed the book for this business date.
     *
     * @return BelongsTo<User, $this>
     */
    public function closedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'closed_by');
    }
}
