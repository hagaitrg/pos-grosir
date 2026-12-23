<?php

namespace App\Services;

use App\Enums\CashFlowType;
use App\Enums\PaymentMethod;
use App\Enums\ReportPeriod;
use App\Enums\StockMovementType;
use App\Models\CashCategory;
use App\Models\CashTransaction;
use App\Models\Sale;
use App\Models\StockMovement;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

/**
 * @phpstan-type PeriodBounds array{
 *     start: CarbonImmutable,
 *     end: CarbonImmutable,
 *     label: string,
 *     start_date: string,
 *     end_date: string,
 * }
 * @phpstan-type PeriodSummary array{
 *     sales_count: int,
 *     sales_total: int,
 *     sales_cost: int,
 *     sales_gross_profit: int,
 *     sales_cash: int,
 *     sales_bank_transfer: int,
 *     cash_in_total: int,
 *     cash_in_cash: int,
 *     cash_in_bank_transfer: int,
 *     other_profit_income: int,
 *     cash_out_total: int,
 *     cash_out_cash: int,
 *     cash_out_bank_transfer: int,
 *     operational_expense_total: int,
 *     non_profit_expense_total: int,
 *     net_cash_flow: int,
 *     net_profit: int,
 * }
 * @phpstan-type ExpensePeriodBucket array{
 *     period_key: string,
 *     label: string,
 *     start_date: string,
 *     end_date: string,
 *     total: int,
 *     cash_total: int,
 *     bank_transfer_total: int,
 *     operational_total: int,
 *     non_profit_total: int,
 *     count: int,
 * }
 * @phpstan-type ExpenseCategoryRow array{
 *     category_id: int,
 *     category_name: string,
 *     affects_profit: bool,
 *     total: int,
 *     cash_total: int,
 *     bank_transfer_total: int,
 *     count: int,
 * }
 * @phpstan-type StockMovementSummary array{
 *     in_count: int,
 *     in_qty: int,
 *     out_count: int,
 *     out_qty: int,
 *     adjustment_count: int,
 *     adjustment_qty: int,
 *     void_reversal_count: int,
 *     void_reversal_qty: int,
 * }
 */
class ReportSummaryService
{
    public const string BUSINESS_TIMEZONE = 'Asia/Jakarta';

    /**
     * Resolve inclusive WIB date bounds and label for the given reporting period.
     *
     * @return PeriodBounds
     */
    public function resolveBounds(
        ReportPeriod $period,
        ?string $date = null,
        ?string $startDate = null,
        ?string $endDate = null,
    ): array {
        $anchor = $this->parseDate($date) ?? CarbonImmutable::now(self::BUSINESS_TIMEZONE);

        return match ($period) {
            ReportPeriod::Daily => $this->buildBounds(
                start: $anchor->startOfDay(),
                end: $anchor->endOfDay(),
                label: 'Harian — '.$this->formatId($anchor, 'd F Y'),
            ),
            ReportPeriod::Weekly => $this->buildWeeklyBounds($anchor),
            ReportPeriod::Monthly => $this->buildBounds(
                start: $anchor->startOfMonth()->startOfDay(),
                end: $anchor->endOfMonth()->endOfDay(),
                label: 'Bulanan — '.$this->formatId($anchor, 'F Y'),
            ),
            ReportPeriod::Yearly => $this->buildBounds(
                start: $anchor->startOfYear()->startOfDay(),
                end: $anchor->endOfYear()->endOfDay(),
                label: 'Tahunan — '.$anchor->format('Y'),
            ),
            ReportPeriod::Custom => $this->buildCustomBounds($anchor, $startDate, $endDate),
        };
    }

    /**
     * Compute integer Rupiah sales, cash flow, expense, and net profit metrics for the given WIB window.
     *
     * @return PeriodSummary
     */
    public function summarizePeriod(CarbonImmutable $start, CarbonImmutable $end): array
    {
        $salesQuery = Sale::query()
            ->completed()
            ->whereBetween('sold_at', [$start, $end]);

        $salesCount = (clone $salesQuery)->count();
        $salesTotal = (int) (clone $salesQuery)->sum('total');
        $salesCost = (int) (clone $salesQuery)->sum('total_cost');
        $salesGrossProfit = (int) (clone $salesQuery)->sum('gross_profit');
        $salesCash = (int) (clone $salesQuery)->where('payment_method', PaymentMethod::Cash->value)->sum('total');
        $salesBankTransfer = (int) (clone $salesQuery)->where('payment_method', PaymentMethod::BankTransfer->value)->sum('total');

        $cashInQuery = CashTransaction::query()
            ->posted()
            ->where('type', CashFlowType::In->value)
            ->whereBetween('transacted_at', [$start, $end]);

        $cashInTotal = (int) (clone $cashInQuery)->sum('amount');
        $cashInCash = (int) (clone $cashInQuery)->where('payment_method', PaymentMethod::Cash->value)->sum('amount');
        $cashInBankTransfer = (int) (clone $cashInQuery)->where('payment_method', PaymentMethod::BankTransfer->value)->sum('amount');
        $otherProfitIncome = (int) (clone $cashInQuery)
            ->whereHas('cashCategory', fn ($query) => $query->where('affects_profit', true))
            ->sum('amount');

        $cashOutQuery = CashTransaction::query()
            ->posted()
            ->where('type', CashFlowType::Out->value)
            ->whereBetween('transacted_at', [$start, $end]);

        $cashOutTotal = (int) (clone $cashOutQuery)->sum('amount');
        $cashOutCash = (int) (clone $cashOutQuery)->where('payment_method', PaymentMethod::Cash->value)->sum('amount');
        $cashOutBankTransfer = (int) (clone $cashOutQuery)->where('payment_method', PaymentMethod::BankTransfer->value)->sum('amount');
        $operationalExpenseTotal = (int) (clone $cashOutQuery)
            ->whereHas('cashCategory', fn ($query) => $query->where('affects_profit', true))
            ->sum('amount');
        $nonProfitExpenseTotal = $cashOutTotal - $operationalExpenseTotal;

        $netCashFlow = $cashInTotal - $cashOutTotal;
        $netProfit = $salesGrossProfit + $otherProfitIncome - $operationalExpenseTotal;

        return [
            'sales_count' => $salesCount,
            'sales_total' => $salesTotal,
            'sales_cost' => $salesCost,
            'sales_gross_profit' => $salesGrossProfit,
            'sales_cash' => $salesCash,
            'sales_bank_transfer' => $salesBankTransfer,
            'cash_in_total' => $cashInTotal,
            'cash_in_cash' => $cashInCash,
            'cash_in_bank_transfer' => $cashInBankTransfer,
            'other_profit_income' => $otherProfitIncome,
            'cash_out_total' => $cashOutTotal,
            'cash_out_cash' => $cashOutCash,
            'cash_out_bank_transfer' => $cashOutBankTransfer,
            'operational_expense_total' => $operationalExpenseTotal,
            'non_profit_expense_total' => $nonProfitExpenseTotal,
            'net_cash_flow' => $netCashFlow,
            'net_profit' => $netProfit,
        ];
    }

    /**
     * Compute total expenses for today, this week, this month, and this year in WIB.
     *
     * @return list<ExpensePeriodBucket>
     */
    public function expensePeriods(?CarbonImmutable $referenceDate = null): array
    {
        $now = ($referenceDate ?? CarbonImmutable::now(self::BUSINESS_TIMEZONE))
            ->timezone(self::BUSINESS_TIMEZONE);

        $today = $this->expenseBucketFor(
            periodKey: ReportPeriod::Daily->value,
            label: 'Hari Ini',
            start: $now->startOfDay(),
            end: $now->endOfDay(),
        );

        $week = $this->expenseBucketFor(
            periodKey: ReportPeriod::Weekly->value,
            label: 'Minggu Ini',
            start: $now->startOfWeek(CarbonInterface::MONDAY)->startOfDay(),
            end: $now->endOfWeek(CarbonInterface::SUNDAY)->endOfDay(),
        );

        $month = $this->expenseBucketFor(
            periodKey: ReportPeriod::Monthly->value,
            label: 'Bulan Ini',
            start: $now->startOfMonth()->startOfDay(),
            end: $now->endOfMonth()->endOfDay(),
        );

        $year = $this->expenseBucketFor(
            periodKey: ReportPeriod::Yearly->value,
            label: 'Tahun Ini',
            start: $now->startOfYear()->startOfDay(),
            end: $now->endOfYear()->endOfDay(),
        );

        return [$today, $week, $month, $year];
    }

    /**
     * Group posted cash outflows by category sorted by total descending.
     *
     * @return list<ExpenseCategoryRow>
     */
    public function expenseBreakdown(CarbonImmutable $start, CarbonImmutable $end): array
    {
        $outflows = CashTransaction::query()
            ->posted()
            ->where('type', CashFlowType::Out->value)
            ->whereBetween('transacted_at', [$start, $end])
            ->with('cashCategory:id,name,affects_profit')
            ->get(['id', 'cash_category_id', 'payment_method', 'amount']);

        /** @var array<int, ExpenseCategoryRow> $grouped */
        $grouped = [];

        foreach ($outflows as $outflow) {
            $categoryId = $outflow->cash_category_id;

            if (! isset($grouped[$categoryId])) {
                $category = $outflow->cashCategory;
                $grouped[$categoryId] = [
                    'category_id' => $categoryId,
                    'category_name' => $category instanceof CashCategory ? $category->name : 'Lainnya',
                    'affects_profit' => $category instanceof CashCategory ? $category->affects_profit : true,
                    'total' => 0,
                    'cash_total' => 0,
                    'bank_transfer_total' => 0,
                    'count' => 0,
                ];
            }

            $grouped[$categoryId]['total'] += $outflow->amount;
            $grouped[$categoryId]['count']++;

            if ($outflow->payment_method === PaymentMethod::Cash) {
                $grouped[$categoryId]['cash_total'] += $outflow->amount;
            } else {
                $grouped[$categoryId]['bank_transfer_total'] += $outflow->amount;
            }
        }

        $rows = array_values($grouped);
        usort($rows, fn (array $a, array $b): int => $b['total'] <=> $a['total']);

        return $rows;
    }

    /**
     * Summarize stock movement counts and net base-unit deltas for the given WIB window.
     *
     * @return StockMovementSummary
     */
    public function summarizeStockMovements(CarbonImmutable $start, CarbonImmutable $end): array
    {
        $baseQuery = StockMovement::query()->whereBetween('occurred_at', [$start, $end]);

        return [
            'in_count' => (clone $baseQuery)->where('type', StockMovementType::In->value)->count(),
            'in_qty' => (int) (clone $baseQuery)->where('type', StockMovementType::In->value)->sum('quantity_delta'),
            'out_count' => (clone $baseQuery)->where('type', StockMovementType::Out->value)->count(),
            'out_qty' => (int) (clone $baseQuery)->where('type', StockMovementType::Out->value)->sum('quantity_delta'),
            'adjustment_count' => (clone $baseQuery)->where('type', StockMovementType::Adjustment->value)->count(),
            'adjustment_qty' => (int) (clone $baseQuery)->where('type', StockMovementType::Adjustment->value)->sum('quantity_delta'),
            'void_reversal_count' => (clone $baseQuery)->where('type', StockMovementType::VoidReversal->value)->count(),
            'void_reversal_qty' => (int) (clone $baseQuery)->where('type', StockMovementType::VoidReversal->value)->sum('quantity_delta'),
        ];
    }

    /**
     * Compute a single expense bucket for the given WIB date window.
     *
     * @return ExpensePeriodBucket
     */
    private function expenseBucketFor(
        string $periodKey,
        string $label,
        CarbonImmutable $start,
        CarbonImmutable $end,
    ): array {
        $baseQuery = CashTransaction::query()
            ->posted()
            ->where('type', CashFlowType::Out->value)
            ->whereBetween('transacted_at', [$start, $end]);

        $total = (int) (clone $baseQuery)->sum('amount');
        $cashTotal = (int) (clone $baseQuery)->where('payment_method', PaymentMethod::Cash->value)->sum('amount');
        $bankTotal = (int) (clone $baseQuery)->where('payment_method', PaymentMethod::BankTransfer->value)->sum('amount');
        $operationalTotal = (int) (clone $baseQuery)
            ->whereHas('cashCategory', fn ($query) => $query->where('affects_profit', true))
            ->sum('amount');
        $count = (clone $baseQuery)->count();

        return [
            'period_key' => $periodKey,
            'label' => $label,
            'start_date' => $start->format('Y-m-d'),
            'end_date' => $end->format('Y-m-d'),
            'total' => $total,
            'cash_total' => $cashTotal,
            'bank_transfer_total' => $bankTotal,
            'operational_total' => $operationalTotal,
            'non_profit_total' => $total - $operationalTotal,
            'count' => $count,
        ];
    }

    /**
     * Build Monday-to-Sunday bounds for weekly reporting.
     *
     * @return PeriodBounds
     */
    private function buildWeeklyBounds(CarbonImmutable $anchor): array
    {
        $start = $anchor->startOfWeek(CarbonInterface::MONDAY)->startOfDay();
        $end = $anchor->endOfWeek(CarbonInterface::SUNDAY)->endOfDay();

        return $this->buildBounds(
            start: $start,
            end: $end,
            label: sprintf(
                'Mingguan — %s s/d %s',
                $this->formatId($start, 'd M Y'),
                $this->formatId($end, 'd M Y'),
            ),
        );
    }

    /**
     * Build custom date range bounds in WIB.
     *
     * @return PeriodBounds
     */
    private function buildCustomBounds(CarbonImmutable $anchor, ?string $startDate, ?string $endDate): array
    {
        $start = ($this->parseDate($startDate) ?? $anchor)->startOfDay();
        $end = ($this->parseDate($endDate) ?? $start)->endOfDay();

        if ($end->lessThan($start)) {
            $end = $start->endOfDay();
        }

        return $this->buildBounds(
            start: $start,
            end: $end,
            label: sprintf(
                'Periode — %s s/d %s',
                $this->formatId($start, 'd M Y'),
                $this->formatId($end, 'd M Y'),
            ),
        );
    }

    /**
     * Format bounds metadata consistently.
     *
     * @return PeriodBounds
     */
    private function buildBounds(CarbonImmutable $start, CarbonImmutable $end, string $label): array
    {
        return [
            'start' => $start,
            'end' => $end,
            'label' => $label,
            'start_date' => $start->format('Y-m-d'),
            'end_date' => $end->format('Y-m-d'),
        ];
    }

    /**
     * Format a CarbonImmutable instance using the Indonesian locale.
     */
    private function formatId(CarbonImmutable $date, string $format): string
    {
        $localized = $date->locale('id');

        return ($localized instanceof CarbonImmutable ? $localized : $date)->translatedFormat($format);
    }

    /**
     * Parse a Y-m-d date string strictly in WIB timezone.
     */
    private function parseDate(?string $value): ?CarbonImmutable
    {
        if ($value === null || trim($value) === '') {
            return null;
        }

        $parsed = CarbonImmutable::createFromFormat('Y-m-d', trim($value), self::BUSINESS_TIMEZONE);

        return $parsed instanceof CarbonImmutable ? $parsed : null;
    }
}
