<?php

namespace App\Http\Controllers;

use App\Enums\Permission;
use App\Enums\ReportPeriod;
use App\Models\CashTransaction;
use App\Models\Product;
use App\Models\Sale;
use App\Models\User;
use App\Services\ReportSummaryService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Display the operational dashboard with today's metrics and period expenses.
     */
    public function __invoke(Request $request, ReportSummaryService $service): Response
    {
        $user = $request->user();
        $canViewReports = $user instanceof User && $user->hasPermission(Permission::ViewReports);

        $now = CarbonImmutable::now(ReportSummaryService::BUSINESS_TIMEZONE);
        $localizedNow = $now->locale('id');
        $todayDateLabel = ($localizedNow instanceof CarbonImmutable ? $localizedNow : $now)->translatedFormat('l, d F Y').' (WIB)';

        if (! $canViewReports) {
            return Inertia::render('dashboard', [
                'canViewReports' => false,
                'todayDateLabel' => $todayDateLabel,
                'todaySummary' => null,
                'expensePeriods' => [],
                'monthlyExpenseCategories' => [],
                'lowStockProducts' => [],
                'recentSales' => [],
                'recentCashTransactions' => [],
            ]);
        }

        $todayBounds = $service->resolveBounds(ReportPeriod::Daily, $now->format('Y-m-d'));
        $monthBounds = $service->resolveBounds(ReportPeriod::Monthly, $now->format('Y-m-d'));

        $lowStockProducts = Product::query()
            ->active()
            ->lowStock()
            ->with('baseUnit:id,name')
            ->orderBy('stock')
            ->limit(8)
            ->get(['id', 'sku', 'name', 'base_unit_id', 'stock', 'min_stock']);

        $recentSales = Sale::query()
            ->with('createdBy:id,name')
            ->withCount('items')
            ->latest('sold_at')
            ->latest('id')
            ->limit(5)
            ->get();

        $recentCashTransactions = CashTransaction::query()
            ->with(['cashCategory:id,name,affects_profit', 'createdBy:id,name'])
            ->latest('transacted_at')
            ->latest('id')
            ->limit(5)
            ->get();

        return Inertia::render('dashboard', [
            'canViewReports' => true,
            'todayDateLabel' => $todayDateLabel,
            'todaySummary' => $service->summarizePeriod($todayBounds['start'], $todayBounds['end']),
            'expensePeriods' => $service->expensePeriods($now),
            'monthlyExpenseCategories' => $service->expenseBreakdown($monthBounds['start'], $monthBounds['end']),
            'lowStockProducts' => $lowStockProducts,
            'recentSales' => $recentSales,
            'recentCashTransactions' => $recentCashTransactions,
        ]);
    }
}
