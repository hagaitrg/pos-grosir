<?php

namespace App\Http\Controllers;

use App\Enums\ReportPeriod;
use App\Http\Requests\Reports\ReportFilterRequest;
use App\Models\CashTransaction;
use App\Models\Sale;
use App\Models\StockMovement;
use App\Services\ReportSummaryService;
use Carbon\CarbonImmutable;
use Inertia\Inertia;
use Inertia\Response;

class ReportController extends Controller
{
    /**
     * Display period recap reports (daily, weekly, monthly, yearly, or custom date range).
     */
    public function index(ReportFilterRequest $request, ReportSummaryService $service): Response
    {
        /** @var array{
         *     period?: string|null,
         *     date?: string|null,
         *     start_date?: string|null,
         *     end_date?: string|null,
         * } $validated */
        $validated = $request->validated();

        $period = ReportPeriod::from($validated['period'] ?? ReportPeriod::Daily->value);
        $todayWib = CarbonImmutable::now(ReportSummaryService::BUSINESS_TIMEZONE)->format('Y-m-d');
        $dateInput = $validated['date'] ?? $todayWib;
        $startDateInput = $validated['start_date'] ?? $dateInput;
        $endDateInput = $validated['end_date'] ?? $startDateInput;

        $bounds = $service->resolveBounds(
            period: $period,
            date: $dateInput,
            startDate: $startDateInput,
            endDate: $endDateInput,
        );

        $sales = Sale::query()
            ->with('createdBy:id,name')
            ->withCount('items')
            ->whereBetween('sold_at', [$bounds['start'], $bounds['end']])
            ->latest('sold_at')
            ->latest('id')
            ->limit(150)
            ->get();

        $cashTransactions = CashTransaction::query()
            ->with(['cashCategory:id,name,affects_profit', 'createdBy:id,name'])
            ->whereBetween('transacted_at', [$bounds['start'], $bounds['end']])
            ->latest('transacted_at')
            ->latest('id')
            ->limit(150)
            ->get();

        $stockMovements = StockMovement::query()
            ->with([
                'product:id,sku,name,base_unit_id',
                'product.baseUnit:id,name',
                'createdBy:id,name',
            ])
            ->whereBetween('occurred_at', [$bounds['start'], $bounds['end']])
            ->latest('occurred_at')
            ->latest('id')
            ->limit(150)
            ->get();

        return Inertia::render('reports/index', [
            'filters' => [
                'period' => $period->value,
                'date' => $dateInput,
                'start_date' => $bounds['start_date'],
                'end_date' => $bounds['end_date'],
            ],
            'periodMeta' => [
                'label' => $bounds['label'],
                'start_date' => $bounds['start_date'],
                'end_date' => $bounds['end_date'],
            ],
            'periods' => array_map(
                fn (ReportPeriod $case): array => [
                    'value' => $case->value,
                    'label' => $case->label(),
                ],
                ReportPeriod::cases(),
            ),
            'summary' => $service->summarizePeriod($bounds['start'], $bounds['end']),
            'expenseBreakdown' => $service->expenseBreakdown($bounds['start'], $bounds['end']),
            'stockSummary' => $service->summarizeStockMovements($bounds['start'], $bounds['end']),
            'sales' => $sales,
            'cashTransactions' => $cashTransactions,
            'stockMovements' => $stockMovements,
        ]);
    }
}
