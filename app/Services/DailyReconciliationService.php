<?php

namespace App\Services;

use App\Enums\CashFlowType;
use App\Enums\PaymentMethod;
use App\Enums\ReconciliationStatus;
use App\Enums\StockMovementType;
use App\Enums\TransactionStatus;
use App\Models\CashTransaction;
use App\Models\DailyReconciliation;
use App\Models\Product;
use App\Models\Sale;
use App\Models\StockMovement;
use App\Models\Unit;
use App\Models\User;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * @phpstan-type CashBalancePreview array{
 *     business_date: string,
 *     is_closed: bool,
 *     suggested_opening_cash: int,
 *     opening_cash: int,
 *     expected_cash_in: int,
 *     expected_cash_out: int,
 *     expected_closing_cash: int,
 *     bank_in: int,
 *     bank_out: int,
 *     bank_net: int,
 *     sales_count: int,
 *     sales_total: int,
 *     sales_cash: int,
 *     sales_bank_transfer: int,
 *     voided_sales_count: int,
 *     reconciliation: DailyReconciliation|null,
 * }
 * @phpstan-type StockBalanceRow array{
 *     product_id: int,
 *     sku: string,
 *     name: string,
 *     base_unit_name: string,
 *     opening_stock: int,
 *     stock_in: int,
 *     stock_out: int,
 *     stock_adjustment: int,
 *     void_reversal: int,
 *     expected_closing_stock: int,
 *     current_stock: int,
 *     ledger_total: int,
 *     is_synced: bool,
 * }
 * @phpstan-type StockLedgerAuditMismatch array{
 *     product_id: int,
 *     sku: string,
 *     name: string,
 *     product_stock: int,
 *     ledger_sum: int,
 *     difference: int,
 * }
 * @phpstan-type StockLedgerAuditResult array{
 *     total_products: int,
 *     synced_count: int,
 *     mismatch_count: int,
 *     mismatches: list<StockLedgerAuditMismatch>,
 * }
 */
class DailyReconciliationService
{
    public const string BUSINESS_TIMEZONE = 'Asia/Jakarta';

    /**
     * Determine whether the given business date has already been closed.
     */
    public function isDateClosed(CarbonInterface|string $date): bool
    {
        $businessDate = $this->normalizeBusinessDate($date);

        return DailyReconciliation::query()
            ->where('business_date', $businessDate)
            ->exists();
    }

    /**
     * Prevent non-Super Admin users from posting or voiding transactions on a closed business date.
     *
     * @throws ValidationException
     */
    public function assertDateOpenForActor(
        CarbonInterface|string $date,
        User $actor,
        string $errorKey = 'date',
    ): void {
        if ($actor->isSuperAdmin()) {
            return;
        }

        $businessDate = $this->normalizeBusinessDate($date);

        if ($this->isDateClosed($businessDate)) {
            throw ValidationException::withMessages([
                $errorKey => "Tanggal bisnis {$businessDate} sudah tutup buku. Hanya Super Admin yang dapat mencatat atau membatalkan transaksi pada tanggal yang sudah ditutup.",
            ]);
        }
    }

    /**
     * Return the previous closed day's actual closing cash as the suggested opening cash.
     */
    public function suggestedOpeningCash(string $businessDate): int
    {
        $previousClosing = DailyReconciliation::query()
            ->where('business_date', '<', $businessDate)
            ->orderByDesc('business_date')
            ->value('actual_closing_cash');

        return is_numeric($previousClosing) ? (int) $previousClosing : 0;
    }

    /**
     * Build the end-of-day cash drawer, bank transfer, and sales summary for the given WIB date.
     *
     * @return CashBalancePreview
     */
    public function previewForDate(string $businessDate, ?int $openingCash = null): array
    {
        [$start, $end] = $this->boundsForDate($businessDate);

        $existing = DailyReconciliation::query()
            ->with('closedBy:id,name')
            ->where('business_date', $businessDate)
            ->first();

        $suggestedOpeningCash = $this->suggestedOpeningCash($businessDate);
        $resolvedOpeningCash = $existing instanceof DailyReconciliation
            ? $existing->opening_cash
            : ($openingCash ?? $suggestedOpeningCash);

        $cashTotals = $this->cashTotalsForWindow($start, $end);
        $expectedClosingCash = $resolvedOpeningCash + $cashTotals['expected_cash_in'] - $cashTotals['expected_cash_out'];

        $completedSalesQuery = Sale::query()
            ->completed()
            ->whereBetween('sold_at', [$start, $end]);

        $salesCount = (clone $completedSalesQuery)->count();
        $salesTotal = (int) (clone $completedSalesQuery)->sum('total');
        $salesCash = (int) (clone $completedSalesQuery)->where('payment_method', PaymentMethod::Cash->value)->sum('total');
        $salesBankTransfer = (int) (clone $completedSalesQuery)->where('payment_method', PaymentMethod::BankTransfer->value)->sum('total');
        $voidedSalesCount = Sale::query()
            ->where('status', TransactionStatus::Voided->value)
            ->whereBetween('sold_at', [$start, $end])
            ->count();

        return [
            'business_date' => $businessDate,
            'is_closed' => $existing instanceof DailyReconciliation,
            'suggested_opening_cash' => $suggestedOpeningCash,
            'opening_cash' => $resolvedOpeningCash,
            'expected_cash_in' => $cashTotals['expected_cash_in'],
            'expected_cash_out' => $cashTotals['expected_cash_out'],
            'expected_closing_cash' => $expectedClosingCash,
            'bank_in' => $cashTotals['bank_in'],
            'bank_out' => $cashTotals['bank_out'],
            'bank_net' => $cashTotals['bank_in'] - $cashTotals['bank_out'],
            'sales_count' => $salesCount,
            'sales_total' => $salesTotal,
            'sales_cash' => $salesCash,
            'sales_bank_transfer' => $salesBankTransfer,
            'voided_sales_count' => $voidedSalesCount,
            'reconciliation' => $existing,
        ];
    }

    /**
     * Compute per-product daily stock balance equations for the given WIB date.
     *
     * @return list<StockBalanceRow>
     */
    public function stockBalanceForDate(string $businessDate): array
    {
        [$start, $end] = $this->boundsForDate($businessDate);

        $productIdsWithMovement = StockMovement::query()
            ->whereBetween('occurred_at', [$start, $end])
            ->distinct()
            ->pluck('product_id')
            ->all();

        $products = Product::query()
            ->with('baseUnit:id,name')
            ->where(function ($query) use ($productIdsWithMovement): void {
                $query->where('is_active', true);

                if ($productIdsWithMovement !== []) {
                    $query->orWhereIn('id', $productIdsWithMovement);
                }
            })
            ->orderBy('name')
            ->get(['id', 'sku', 'name', 'base_unit_id', 'stock', 'is_active']);

        if ($products->isEmpty()) {
            return [];
        }

        $productIds = $products->pluck('id')->all();

        /** @var array<int, int> $openingByProduct */
        $openingByProduct = StockMovement::query()
            ->whereIn('product_id', $productIds)
            ->where('occurred_at', '<', $start)
            ->selectRaw('product_id, COALESCE(SUM(quantity_delta), 0) as total_delta')
            ->groupBy('product_id')
            ->pluck('total_delta', 'product_id')
            ->map(fn ($value): int => is_numeric($value) ? (int) $value : 0)
            ->all();

        /** @var array<int, int> $ledgerTotalByProduct */
        $ledgerTotalByProduct = StockMovement::query()
            ->whereIn('product_id', $productIds)
            ->selectRaw('product_id, COALESCE(SUM(quantity_delta), 0) as total_delta')
            ->groupBy('product_id')
            ->pluck('total_delta', 'product_id')
            ->map(fn ($value): int => is_numeric($value) ? (int) $value : 0)
            ->all();

        $dailyMovements = StockMovement::query()
            ->whereIn('product_id', $productIds)
            ->whereBetween('occurred_at', [$start, $end])
            ->selectRaw('product_id, type, COALESCE(SUM(quantity_delta), 0) as total_delta')
            ->groupBy('product_id', 'type')
            ->get();

        /** @var array<int, array{in: int, out: int, adjustment: int, void_reversal: int}> $dailyMap */
        $dailyMap = [];

        foreach ($dailyMovements as $row) {
            $productId = $row->product_id;

            if (! isset($dailyMap[$productId])) {
                $dailyMap[$productId] = [
                    'in' => 0,
                    'out' => 0,
                    'adjustment' => 0,
                    'void_reversal' => 0,
                ];
            }

            $delta = is_numeric($row->getAttribute('total_delta')) ? (int) $row->getAttribute('total_delta') : 0;

            match ($row->type) {
                StockMovementType::In => $dailyMap[$productId]['in'] += $delta,
                StockMovementType::Out => $dailyMap[$productId]['out'] += abs($delta),
                StockMovementType::Adjustment => $dailyMap[$productId]['adjustment'] += $delta,
                StockMovementType::VoidReversal => $dailyMap[$productId]['void_reversal'] += $delta,
            };
        }

        $rows = [];

        foreach ($products as $product) {
            $opening = $openingByProduct[$product->id] ?? 0;
            $bucket = $dailyMap[$product->id] ?? [
                'in' => 0,
                'out' => 0,
                'adjustment' => 0,
                'void_reversal' => 0,
            ];
            $expectedClosing = $opening + $bucket['in'] - $bucket['out'] + $bucket['adjustment'] + $bucket['void_reversal'];
            $ledgerTotal = $ledgerTotalByProduct[$product->id] ?? 0;
            $baseUnit = $product->baseUnit;

            $rows[] = [
                'product_id' => $product->id,
                'sku' => $product->sku,
                'name' => $product->name,
                'base_unit_name' => $baseUnit instanceof Unit ? $baseUnit->name : 'Pcs',
                'opening_stock' => $opening,
                'stock_in' => $bucket['in'],
                'stock_out' => $bucket['out'],
                'stock_adjustment' => $bucket['adjustment'],
                'void_reversal' => $bucket['void_reversal'],
                'expected_closing_stock' => $expectedClosing,
                'current_stock' => $product->stock,
                'ledger_total' => $ledgerTotal,
                'is_synced' => $product->stock === $ledgerTotal,
            ];
        }

        return $rows;
    }

    /**
     * Close the books for a business date atomically and record cash variance status.
     *
     * @throws ValidationException
     */
    public function closeDay(
        string $businessDate,
        int $openingCash,
        int $actualClosingCash,
        ?string $notes,
        User $actor,
    ): DailyReconciliation {
        if ($openingCash < 0) {
            throw ValidationException::withMessages([
                'opening_cash' => 'Kas awal tidak boleh bernilai negatif.',
            ]);
        }

        if ($actualClosingCash < 0) {
            throw ValidationException::withMessages([
                'actual_closing_cash' => 'Kas fisik akhir tidak boleh bernilai negatif.',
            ]);
        }

        [$start, $end] = $this->boundsForDate($businessDate);

        return DB::transaction(function () use ($businessDate, $openingCash, $actualClosingCash, $notes, $actor, $start, $end): DailyReconciliation {
            $alreadyClosed = DailyReconciliation::query()
                ->where('business_date', $businessDate)
                ->lockForUpdate()
                ->exists();

            if ($alreadyClosed) {
                throw ValidationException::withMessages([
                    'business_date' => "Tanggal {$businessDate} sudah pernah ditutup buku. Tutup buku ganda tidak diperbolehkan.",
                ]);
            }

            $cashTotals = $this->cashTotalsForWindow($start, $end);
            $expectedClosingCash = $openingCash + $cashTotals['expected_cash_in'] - $cashTotals['expected_cash_out'];
            $cashDifference = $actualClosingCash - $expectedClosingCash;
            $status = ReconciliationStatus::fromDifference($cashDifference);
            $trimmedNotes = $notes !== null && trim($notes) !== '' ? trim($notes) : null;

            $reconciliation = DailyReconciliation::query()->create([
                'business_date' => $businessDate,
                'opening_cash' => $openingCash,
                'expected_cash_in' => $cashTotals['expected_cash_in'],
                'expected_cash_out' => $cashTotals['expected_cash_out'],
                'expected_closing_cash' => $expectedClosingCash,
                'actual_closing_cash' => $actualClosingCash,
                'cash_difference' => $cashDifference,
                'bank_in' => $cashTotals['bank_in'],
                'bank_out' => $cashTotals['bank_out'],
                'status' => $status,
                'notes' => $trimmedNotes,
                'closed_by' => $actor->id,
                'closed_at' => now()->toImmutable(),
            ]);

            return $reconciliation->load('closedBy:id,name');
        });
    }

    /**
     * Audit every product's cached stock column against the sum of its stock movement ledger.
     *
     * @return StockLedgerAuditResult
     */
    public function auditStockLedger(): array
    {
        $products = Product::query()
            ->orderBy('id')
            ->get(['id', 'sku', 'name', 'stock']);

        /** @var array<int, int> $ledgerSums */
        $ledgerSums = StockMovement::query()
            ->selectRaw('product_id, COALESCE(SUM(quantity_delta), 0) as total_delta')
            ->groupBy('product_id')
            ->pluck('total_delta', 'product_id')
            ->map(fn ($value): int => is_numeric($value) ? (int) $value : 0)
            ->all();

        $mismatches = [];

        foreach ($products as $product) {
            $ledgerSum = $ledgerSums[$product->id] ?? 0;

            if ($product->stock !== $ledgerSum) {
                $mismatches[] = [
                    'product_id' => $product->id,
                    'sku' => $product->sku,
                    'name' => $product->name,
                    'product_stock' => $product->stock,
                    'ledger_sum' => $ledgerSum,
                    'difference' => $product->stock - $ledgerSum,
                ];
            }
        }

        $totalProducts = $products->count();
        $mismatchCount = count($mismatches);

        return [
            'total_products' => $totalProducts,
            'synced_count' => $totalProducts - $mismatchCount,
            'mismatch_count' => $mismatchCount,
            'mismatches' => $mismatches,
        ];
    }

    /**
     * Sum posted cash drawer and bank transfer totals for the given WIB time window.
     *
     * @return array{expected_cash_in: int, expected_cash_out: int, bank_in: int, bank_out: int}
     */
    private function cashTotalsForWindow(CarbonImmutable $start, CarbonImmutable $end): array
    {
        $baseQuery = CashTransaction::query()
            ->posted()
            ->whereBetween('transacted_at', [$start, $end]);

        return [
            'expected_cash_in' => (int) (clone $baseQuery)
                ->where('type', CashFlowType::In->value)
                ->where('payment_method', PaymentMethod::Cash->value)
                ->sum('amount'),
            'expected_cash_out' => (int) (clone $baseQuery)
                ->where('type', CashFlowType::Out->value)
                ->where('payment_method', PaymentMethod::Cash->value)
                ->sum('amount'),
            'bank_in' => (int) (clone $baseQuery)
                ->where('type', CashFlowType::In->value)
                ->where('payment_method', PaymentMethod::BankTransfer->value)
                ->sum('amount'),
            'bank_out' => (int) (clone $baseQuery)
                ->where('type', CashFlowType::Out->value)
                ->where('payment_method', PaymentMethod::BankTransfer->value)
                ->sum('amount'),
        ];
    }

    /**
     * Resolve inclusive start/end WIB CarbonImmutable bounds for a Y-m-d business date.
     *
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    private function boundsForDate(string $businessDate): array
    {
        $parsed = CarbonImmutable::createFromFormat('Y-m-d', $businessDate, self::BUSINESS_TIMEZONE);
        $anchor = $parsed instanceof CarbonImmutable
            ? $parsed
            : CarbonImmutable::now(self::BUSINESS_TIMEZONE);

        return [$anchor->startOfDay(), $anchor->endOfDay()];
    }

    /**
     * Convert a CarbonInterface or date string into a Y-m-d WIB business date string.
     */
    private function normalizeBusinessDate(CarbonInterface|string $date): string
    {
        if ($date instanceof CarbonInterface) {
            return CarbonImmutable::instance($date)
                ->timezone(self::BUSINESS_TIMEZONE)
                ->format('Y-m-d');
        }

        $trimmed = trim($date);
        $parsed = CarbonImmutable::createFromFormat('Y-m-d', $trimmed, self::BUSINESS_TIMEZONE);

        if ($parsed instanceof CarbonImmutable) {
            return $parsed->format('Y-m-d');
        }

        return CarbonImmutable::parse($trimmed, self::BUSINESS_TIMEZONE)->format('Y-m-d');
    }
}
