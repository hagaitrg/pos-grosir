<?php

namespace App\Http\Controllers;

use App\Http\Requests\Reconciliations\StoreDailyReconciliationRequest;
use App\Models\DailyReconciliation;
use App\Models\User;
use App\Services\DailyReconciliationService;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class DailyReconciliationController extends Controller
{
    /**
     * Display the end-of-day cash drawer, bank transfer, and stock balance reconciliation page.
     */
    public function index(Request $request, DailyReconciliationService $service): Response
    {
        Gate::authorize('viewAny', DailyReconciliation::class);

        $rawDate = $request->query('date');
        $todayWib = CarbonImmutable::now(DailyReconciliationService::BUSINESS_TIMEZONE)->format('Y-m-d');
        $selectedDate = is_string($rawDate) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $rawDate) === 1
            ? $rawDate
            : $todayWib;

        $history = DailyReconciliation::query()
            ->with('closedBy:id,name')
            ->orderByDesc('business_date')
            ->limit(30)
            ->get();

        return Inertia::render('reconciliations/index', [
            'selectedDate' => $selectedDate,
            'preview' => $service->previewForDate($selectedDate),
            'stockRows' => $service->stockBalanceForDate($selectedDate),
            'history' => $history,
        ]);
    }

    /**
     * Close the books for a business date and store its reconciliation snapshot.
     */
    public function store(
        StoreDailyReconciliationRequest $request,
        DailyReconciliationService $service,
    ): RedirectResponse {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(403);
        }

        /** @var array{
         *     business_date: string,
         *     opening_cash: int,
         *     actual_closing_cash: int,
         *     notes?: string|null,
         * } $validated */
        $validated = $request->validated();

        $reconciliation = $service->closeDay(
            businessDate: $validated['business_date'],
            openingCash: $validated['opening_cash'],
            actualClosingCash: $validated['actual_closing_cash'],
            notes: $validated['notes'] ?? null,
            actor: $user,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Tutup buku {$reconciliation->business_date} berhasil disimpan (Status: {$reconciliation->status->label()}).",
        ]);

        return to_route('reconciliations.index', ['date' => $reconciliation->business_date]);
    }
}
