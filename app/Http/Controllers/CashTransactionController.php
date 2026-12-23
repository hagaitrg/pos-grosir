<?php

namespace App\Http\Controllers;

use App\Actions\Cash\RecordCashTransactionAction;
use App\Enums\CashFlowType;
use App\Enums\CashTransactionStatus;
use App\Enums\PaymentMethod;
use App\Http\Requests\Cash\StoreCashTransactionRequest;
use App\Models\CashCategory;
use App\Models\CashTransaction;
use App\Models\Sale;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/**
 * @phpstan-import-type RecordCashTransactionInput from RecordCashTransactionAction
 */
class CashTransactionController extends Controller
{
    /**
     * Display the cash ledger and summary aggregates.
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', CashTransaction::class);

        $transactions = CashTransaction::query()
            ->with([
                'cashCategory:id,name,type,affects_profit,is_system',
                'createdBy:id,name',
                'voidedBy:id,name',
            ])
            ->latest('transacted_at')
            ->latest('id')
            ->limit(150)
            ->get();

        $totalIn = (int) CashTransaction::query()->posted()->where('type', CashFlowType::In)->sum('amount');
        $totalOut = (int) CashTransaction::query()->posted()->where('type', CashFlowType::Out)->sum('amount');
        $voidedCount = CashTransaction::query()->where('status', CashTransactionStatus::Voided)->count();

        $manualCategories = CashCategory::query()
            ->active()
            ->where(function ($query): void {
                $query->where('is_system', false)
                    ->orWhere('type', '!=', CashFlowType::In->value)
                    ->orWhere('name', '!=', 'Penjualan');
            })
            ->orderBy('type')
            ->orderBy('name')
            ->get(['id', 'name', 'type', 'affects_profit', 'is_system']);

        $allCategories = CashCategory::query()
            ->orderBy('type')
            ->orderBy('name')
            ->get(['id', 'name', 'type']);

        return Inertia::render('cash-transactions/index', [
            'transactions' => $transactions,
            'summary' => [
                'total_in' => $totalIn,
                'total_out' => $totalOut,
                'net_cash' => $totalIn - $totalOut,
                'voided_count' => $voidedCount,
            ],
            'manualCategories' => $manualCategories,
            'allCategories' => $allCategories,
            'flowTypes' => array_map(
                fn (CashFlowType $type): array => [
                    'value' => $type->value,
                    'label' => $type->label(),
                ],
                CashFlowType::cases(),
            ),
            'paymentMethods' => array_map(
                fn (PaymentMethod $method): array => [
                    'value' => $method->value,
                    'label' => $method->label(),
                ],
                PaymentMethod::cases(),
            ),
            'saleMorphClass' => (new Sale)->getMorphClass(),
        ]);
    }

    /**
     * Store a new manual cash inflow or outflow transaction.
     */
    public function store(StoreCashTransactionRequest $request, RecordCashTransactionAction $action): RedirectResponse
    {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(403);
        }

        /** @var RecordCashTransactionInput $validated */
        $validated = $request->validated();

        $transaction = $action->execute($validated, $user);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Transaksi kas {$transaction->code} berhasil dicatat.",
        ]);

        return to_route('cash-transactions.index');
    }
}
